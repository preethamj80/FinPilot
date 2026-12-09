"""Live Official Indian Financial Information Retrieval Service.

Prioritizes official Indian regulatory and market sources (RBI, SEBI, AMFI, IRDAI,
PFRDA, Income Tax Department of India, GST Portal, EPFO, NPCI, NSE, BSE, NSI).
When live retrieval is unavailable or returns no grounded sources, explicitly marks
verified=False with a transparent disclosure so FinPilot never fabricates current rates.
"""

from __future__ import annotations

from datetime import date
import logging
import os
import re
from typing import Any
from urllib.parse import urlparse
import urllib.request

from google import genai
from google.genai import types

from src.formatting import format_inr

logger = logging.getLogger(__name__)

OFFICIAL_INDIAN_DOMAINS: tuple[str, ...] = (
    "rbi.org.in",
    "sebi.gov.in",
    "amfiindia.com",
    "portal.amfiindia.com",
    "irdai.gov.in",
    "pfrda.org.in",
    "incometax.gov.in",
    "incometaxindia.gov.in",
    "gst.gov.in",
    "epfindia.gov.in",
    "npci.org.in",
    "nseindia.com",
    "bseindia.com",
    "nsiindia.gov.in",
    "indiabudget.gov.in",
    "dicgc.org.in",
    "pib.gov.in",
)

OFFICIAL_PORTAL_CATALOG: dict[str, list[dict[str, str]]] = {
    "tax": [
        {"name": "Income Tax Department of India", "url": "https://www.incometax.gov.in/iec/foportal/"},
        {"name": "Income Tax Rules & Acts", "url": "https://incometaxindia.gov.in/"},
        {"name": "GST Portal", "url": "https://www.gst.gov.in/"},
    ],
    "banking": [
        {"name": "Reserve Bank of India (RBI)", "url": "https://www.rbi.org.in/"},
        {"name": "NPCI (UPI / IMPS)", "url": "https://www.npci.org.in/"},
        {"name": "DICGC", "url": "https://www.dicgc.org.in/"},
    ],
    "mutual_funds": [
        {"name": "AMFI India (NAVs & Scheme Info)", "url": "https://www.amfiindia.com/"},
        {"name": "SEBI Investor Portal", "url": "https://investor.sebi.gov.in/"},
    ],
    "retirement": [
        {"name": "EPFO", "url": "https://www.epfindia.gov.in/"},
        {"name": "PFRDA (NPS & APY)", "url": "https://www.pfrda.org.in/"},
        {"name": "National Savings Institute (PPF / SSY / SCSS)", "url": "https://www.nsiindia.gov.in/"},
    ],
    "insurance": [
        {"name": "IRDAI", "url": "https://irdai.gov.in/"},
    ],
    "markets": [
        {"name": "NSE India", "url": "https://www.nseindia.com/"},
        {"name": "BSE India", "url": "https://www.bseindia.com/"},
        {"name": "SEBI", "url": "https://www.sebi.gov.in/"},
    ],
}


def current_indian_financial_year(as_of: date | None = None) -> str:
    dt = as_of or date.today()
    start = dt.year if dt.month >= 4 else dt.year - 1
    return f"FY {start}-{str(start + 1)[-2:]}"


def is_official_indian_url(url: str) -> bool:
    try:
        host = (urlparse(url).hostname or "").lower()
    except Exception:
        return False
    return any(host == dom or host.endswith(f".{dom}") for dom in OFFICIAL_INDIAN_DOMAINS)


def select_reference_portals(query: str) -> list[dict[str, str]]:
    q = (query or "").lower()
    portals: list[dict[str, str]] = []
    seen_urls: set[str] = set()

    mapping = [
        (("tax", "slab", "80c", "80d", "itr", "tds", "gst", "regime", "capital gain"), "tax"),
        (("rbi", "repo", "fd", "rd", "upi", "neft", "imps", "rtgs", "bank", "dicgc"), "banking"),
        (("nav", "mutual fund", "amfi", "sip", "sebi", "etf", "index fund"), "mutual_funds"),
        (("epf", "ppf", "nps", "apy", "ssy", "scss", "pension", "retirement"), "retirement"),
        (("insurance", "irdai", "term", "health", "mediclaim", "claim"), "insurance"),
        (("nse", "bse", "nifty", "sensex", "ipo", "stock"), "markets"),
    ]
    for keywords, group in mapping:
        if any(kw in q for kw in keywords):
            for item in OFFICIAL_PORTAL_CATALOG[group]:
                if item["url"] not in seen_urls:
                    seen_urls.add(item["url"])
                    portals.append(item)

    if not portals:
        for default_group in ("banking", "tax", "mutual_funds"):
            for item in OFFICIAL_PORTAL_CATALOG[default_group]:
                if item["url"] not in seen_urls:
                    seen_urls.add(item["url"])
                    portals.append(item)
    return portals[:5]


def lookup_amfi_nav(scheme_query: str, timeout_s: float = 6.0) -> dict[str, Any]:
    """Attempt official daily Mutual Fund NAV lookup from AMFI NAVAll.txt."""
    tokens = [
        tok for tok in re.findall(r"[a-z0-9]+", (scheme_query or "").lower())
        if len(tok) >= 3 and tok not in {"what", "current", "latest", "today", "nav", "fund", "mutual", "india"}
    ]
    today_iso = date.today().isoformat()
    fy = current_indian_financial_year()
    if not tokens:
        return {
            "verified": False,
            "financial_year": fy,
            "retrieved_at": today_iso,
            "matches": [],
            "disclosure": "Please share the full mutual fund scheme name (including Direct/Regular and Growth/IDCW) to look up its official AMFI NAV.",
        }

    urls = (
        "https://portal.amfiindia.com/spages/NAVAll.txt",
        "https://www.amfiindia.com/spages/NAVAll.txt",
    )
    text_data = ""
    source_url = ""
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "FinPilot-India/1.0"})
            with urllib.request.urlopen(req, timeout=timeout_s) as resp:
                if getattr(resp, "status", 200) == 200:
                    text_data = resp.read().decode("utf-8", errors="ignore")
                    source_url = url
                    break
        except Exception as exc:
            logger.debug("AMFI NAV fetch failed from %s: %s", url, type(exc).__name__)

    if not text_data:
        return {
            "verified": False,
            "financial_year": fy,
            "retrieved_at": today_iso,
            "matches": [],
            "official_reference_portals": OFFICIAL_PORTAL_CATALOG["mutual_funds"],
            "disclosure": "Live AMFI NAV portal could not be reached right now; official scheme NAV could not be verified.",
        }

    matches: list[dict[str, Any]] = []
    for line in text_data.splitlines():
        if ";" not in line:
            continue
        parts = [p.strip() for p in line.split(";")]
        if len(parts) < 6 or not parts[0].isdigit():
            continue
        scheme_name = parts[3]
        nav_raw = parts[4]
        nav_date = parts[5]
        lower_name = scheme_name.lower()
        if all(tok in lower_name for tok in tokens):
            try:
                nav_val = float(nav_raw)
            except ValueError:
                continue
            matches.append({
                "scheme_code": parts[0],
                "scheme_name": scheme_name,
                "nav": nav_val,
                "nav_inr": format_inr(nav_val, decimals=4),
                "nav_date": nav_date,
            })
            if len(matches) >= 5:
                break

    if not matches:
        return {
            "verified": False,
            "financial_year": fy,
            "retrieved_at": today_iso,
            "matches": [],
            "sources": [{"title": "AMFI Daily NAV Feed", "url": source_url, "official": True}],
            "disclosure": f"No exact mutual fund scheme matched '{scheme_query}' in today's AMFI NAV feed. Provide a clearer scheme name or check amfiindia.com.",
        }

    return {
        "verified": True,
        "financial_year": fy,
        "retrieved_at": today_iso,
        "matches": matches,
        "sources": [{"title": "AMFI India Official NAV Feed", "url": source_url, "official": True}],
        "summary": f"Matched {len(matches)} scheme(s) in official AMFI feed (top: {matches[0]['scheme_name']} at {matches[0]['nav_inr']} as of {matches[0]['nav_date']}).",
    }


def retrieve_official_indian_finance_info(
    query: str,
    financial_year: str | None = None,
    api_key: str | None = None,
    model_name: str | None = None,
) -> dict[str, Any]:
    """Retrieve live official Indian financial regulations/rates using Gemini Google Search grounding."""
    fy = financial_year or current_indian_financial_year()
    today_iso = date.today().isoformat()
    portals = select_reference_portals(query)

    # Check if user explicitly asks for a specific mutual fund's NAV first.
    if re.search(r"\bnav\b", (query or "").lower()):
        amfi_res = lookup_amfi_nav(query)
        if amfi_res.get("verified"):
            return amfi_res

    resolved_key = (api_key if api_key is not None else os.getenv("GEMINI_API_KEY", "")).strip()
    if not resolved_key:
        return {
            "verified": False,
            "financial_year": fy,
            "retrieved_at": today_iso,
            "sources": [],
            "official_reference_portals": portals,
            "summary": "",
            "disclosure": (
                "Live official retrieval is unavailable (no active AI/search key configured). "
                "Do not guess current slabs, policy rates, or limits; advise the user to verify directly on official Indian portals."
            ),
        }

    target_model = model_name or os.getenv("FINPILOT_SEARCH_MODEL", "gemini-2.5-flash")
    search_prompt = (
        f"Current date: {today_iso} ({fy} in India). Query: {query}\n"
        "Search authoritative official Indian sources first (incometax.gov.in, rbi.org.in, sebi.gov.in, "
        "amfiindia.com, irdai.gov.in, pfrda.org.in, epfindia.gov.in, npci.org.in, gst.gov.in, nsiindia.gov.in, nseindia.com, bseindia.com). "
        "Return ONLY verified factual rates, slabs, limits, or rules with exact effective dates / financial year and source names. "
        "If exact current official numbers cannot be confirmed from search results, explicitly state that."
    )

    try:
        client = genai.Client(
            api_key=resolved_key,
            http_options=types.HttpOptions(timeout=15_000),
        )
        response = client.models.generate_content(
            model=target_model,
            contents=search_prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())],
                temperature=0.1,
                max_output_tokens=600,
            ),
        )
        text = (getattr(response, "text", None) or "").strip()

        sources: list[dict[str, Any]] = []
        seen: set[str] = set()
        candidates = getattr(response, "candidates", None) or []
        if candidates:
            gm = getattr(candidates[0], "grounding_metadata", None)
            chunks = getattr(gm, "grounding_chunks", None) or []
            for ch in chunks:
                web = getattr(ch, "web", None)
                uri = getattr(web, "uri", None) or ""
                title = getattr(web, "title", None) or "Official/Web Source"
                if uri and uri not in seen:
                    seen.add(uri)
                    sources.append({
                        "title": title,
                        "url": uri,
                        "official": is_official_indian_url(uri),
                    })

        # Sort official Indian sources before general references.
        sources.sort(key=lambda s: (not s["official"], s["title"]))

        if not text or not sources:
            return {
                "verified": False,
                "financial_year": fy,
                "retrieved_at": today_iso,
                "sources": sources,
                "official_reference_portals": portals,
                "summary": text,
                "disclosure": (
                    "Live search did not return grounded official sources right now. "
                    "Present any uncertainty transparently and direct the user to the official portals."
                ),
            }

        return {
            "verified": True,
            "financial_year": fy,
            "retrieved_at": today_iso,
            "sources": sources[:6],
            "official_reference_portals": portals,
            "summary": text,
        }
    except Exception as exc:
        logger.warning("Live official Indian finance retrieval failed: %s", type(exc).__name__)
        return {
            "verified": False,
            "financial_year": fy,
            "retrieved_at": today_iso,
            "sources": [],
            "official_reference_portals": portals,
            "summary": "",
            "disclosure": (
                f"Live official retrieval could not verify current figures right now ({type(exc).__name__}). "
                "Do not pretend current slabs/rates were checked; share official portal links and clearly note manual verification is needed."
            ),
        }
