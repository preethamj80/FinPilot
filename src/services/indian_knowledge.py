"""Modular Indian Personal Finance Domain Knowledge & Intent Retriever (Domains A-I).

Keeps Gemini prompts compact by retrieving only the 1-2 relevant domain guides
per user query (including conversational follow-up continuity), foreign-country
switching detection, and residency/citizenship nuances.
"""

from __future__ import annotations

import re
from typing import Any


DOMAIN_MODULES: dict[str, dict[str, Any]] = {
    "personal_finance": {
        "title": "A. Indian Personal Finance & Salary Planning",
        "keywords": {
            "budget", "budgeting", "salary", "divide", "expense", "spending",
            "emergency", "goal", "save", "saving", "savings", "afford", "affordability",
            "inflation", "purchasing power", "fire", "financial independence", "safe to spend",
        },
        "official_sources": ["RBI Financial Literacy (rbi.org.in)", "SEBI Investor Portal (investor.sebi.gov.in)"],
        "guidance": (
            "Use INR budgeting principles (e.g., 50% Needs / 30% Wants / 20% Savings guideline adapted to city rent & dependents). "
            "Emergency funds in India typically cover 3-6 months of essential expenses (6-9+ months for irregular/single income) parked in liquid savings, sweep-in FDs, or liquid/overnight mutual funds. "
            "For affordability or new recurring SIPs, check actual safe-to-spend balance, upcoming bills, debt EMIs, and savings targets—never treat total bank cash as wholly disposable."
        ),
    },
    "investments": {
        "title": "B. Indian Investments & Asset Comparison",
        "keywords": {
            "invest", "investment", "mutual fund", "mutual funds", "sip", "lumpsum", "lump sum",
            "index fund", "etf", "equity", "debt fund", "hybrid", "small cap", "small-cap",
            "mid cap", "mid-cap", "large cap", "large-cap", "flexi cap", "bond", "g-sec",
            "gold", "sgb", "sovereign gold", "reit", "invit", "swp", "stp", "cagr", "xirr",
        },
        "official_sources": ["SEBI (sebi.gov.in)", "AMFI (amfiindia.com)", "RBI Retail Direct (rbiretaildirect.org.in)"],
        "guidance": (
            "Understand Indian investment categories: Equity/Hybrid/Debt mutual funds, Index funds, ETFs (equity & gold), Sovereign Gold Bonds (note new primary RBI tranches depend on government issuance; secondary trading occurs on NSE/BSE), G-Secs/bonds, REITs, InvITs, PPF, NPS, and EPF. "
            "Whenever comparing investments, address: (1) Risk profile, (2) Ideal horizon, (3) Liquidity/lock-in, (4) Costs (Direct vs Regular expense ratio, exit loads, brokerage/STT), (5) Tax treatment by asset class & residency, and (6) Key limitations. Never assure returns or claim one option fits everyone."
        ),
    },
    "taxation": {
        "title": "C. Indian Taxation, Regimes & Compliance",
        "keywords": {
            "tax", "income tax", "old regime", "new regime", "regime", "tds", "gst",
            "capital gain", "capital gains", "stcg", "ltcg", "itr", "advance tax",
            "80c", "80d", "80ccd", "hra", "standard deduction", "financial year", "assessment year",
            "pan", "aadhaar", "tax saving", "elss", "rebate", "take home", "in hand", "ctc",
        },
        "official_sources": ["Income Tax Department of India (incometax.gov.in / incometaxindia.gov.in)", "GST Portal (gst.gov.in)"],
        "guidance": (
            "India follows an April 1 to March 31 Financial Year (FY), assessed in the following Assessment Year (AY). "
            "Compare New vs Old Tax Regime conceptually (New Regime offers lower concessional slabs with limited deductions; Old Regime allows Chapter VI-A deductions like 80C/80D/HRA/home loan interest). "
            "Explain Capital Gains (equity vs debt/gold holding period & STCG/LTCG distinction), TDS, GST, Advance Tax, and ITR filing without inventing or relying on outdated static statutory rupee limits/slabs—retrieve live verified official figures or disclose if live verification is unavailable. Distinguish Resident (ROR/RNOR) vs NRI/OCI tax rules."
        ),
    },
    "banking_payments": {
        "title": "D. Indian Banking & Digital Payments",
        "keywords": {
            "upi", "gpay", "google pay", "phonepe", "paytm", "bhim", "neft", "imps", "rtgs",
            "fd", "fixed deposit", "rd", "recurring deposit", "savings account", "current account",
            "debit card", "credit card", "bank", "ifsc", "vpa", "dicgc", "sweep",
        },
        "official_sources": ["RBI (rbi.org.in)", "NPCI (npci.org.in)", "DICGC (dicgc.org.in)"],
        "guidance": (
            "Explain NPCI/RBI rails clearly: UPI (24x7 instant mobile/VPA/QR/Autopay up to applicable bank/NPCI caps), IMPS (24x7 instant account+IFSC or MMID), NEFT (24x7 half-hourly batch settlement with no floor), RTGS (24x7 real-time high-value settlement). "
            "Explain Savings vs Current accounts, quarterly-compounded FDs vs monthly-installment RDs, DICGC bank deposit protection framework, and credit card grace periods vs revolving interest risk."
        ),
    },
    "loans_credit": {
        "title": "E. Indian Loans, EMIs, Prepayment & CIBIL Credit",
        "keywords": {
            "loan", "emi", "home loan", "car loan", "vehicle loan", "personal loan",
            "education loan", "gold loan", "prepay", "prepayment", "foreclosure", "amortization",
            "cibil", "credit score", "credit card", "minimum due", "revolving", "apr", "eblr",
        },
        "official_sources": ["RBI Fair Practices / EBLR Guidelines (rbi.org.in)", "TransUnion CIBIL / Credit Bureaus"],
        "guidance": (
            "Use reducing-balance EMI math. Highlight total interest burden over long tenures, early prepayment power (reducing tenure typically saves more interest than reducing EMI), and RBI rules restricting prepayment/foreclosure penalties on individual floating-rate home/non-business loans. "
            "Explain CIBIL score factors (payment timeliness, keeping credit utilization well below ~30%, credit age & mix, minimizing hard inquiries) and warn about paying only credit card minimum due."
        ),
    },
    "insurance": {
        "title": "F. Indian Insurance Planning & Claims",
        "keywords": {
            "insurance", "term insurance", "term plan", "life insurance", "health insurance",
            "mediclaim", "vehicle insurance", "car insurance", "motor insurance", "premium",
            "claim", "waiting period", "exclusion", "exclusions", "ulip", "endowment", "irdai",
            "super top up", "top-up", "co-pay", "copay",
        },
        "official_sources": ["IRDAI (irdai.gov.in)"],
        "guidance": (
            "Distinguish pure protection (Term Life for dependents; Health Insurance/Family Floater + Super Top-Up) from investment-linked policies (endowment/ULIPs, which carry higher charges and lower flexibility). "
            "Always explain policy nuances regulated by IRDAI: pre-existing disease (PED) and specific-illness waiting periods, room-rent sub-limits/proportionate deductions, co-pay, deductibles, exclusions, honest disclosure to avoid claim rejection, and checking claim settlement & grievance track records."
        ),
    },
    "retirement_schemes": {
        "title": "G. Indian Retirement & Government Schemes",
        "keywords": {
            "epf", "pf", "vpf", "ppf", "nps", "apy", "atal pension", "scss",
            "senior citizen", "sukanya", "ssy", "retirement", "pension", "annuity", "corpus", "epfo",
        },
        "official_sources": ["EPFO (epfindia.gov.in)", "PFRDA (pfrda.org.in)", "National Savings Institute (nsiindia.gov.in)"],
        "guidance": (
            "Explain government & statutory schemes in India accurately: EPF/VPF (salaried retirement accumulation via EPFO), PPF (long-term small savings with EEE tax status; check resident/NRI continuation rules), NPS (PFRDA-regulated Tier-I/II equity-corporate-govt allocation & annuity rules at exit), APY, Senior Citizens Savings Scheme (SCSS), and Sukanya Samriddhi Yojana (SSY for girl child, residency criteria apply). "
            "Never hardcode mutable quarterly small-savings interest rates as fixed facts—verify via official retrieval or prompt verification against National Savings Institute / Ministry of Finance / EPFO notifications."
        ),
    },
    "markets": {
        "title": "H. Indian Financial Markets (NSE, BSE, IPOs, Equities)",
        "keywords": {
            "nse", "bse", "nifty", "nifty 50", "sensex", "ipo", "stock", "stocks",
            "share market", "dividend", "dividends", "nav", "equity market", "asba", "demat",
        },
        "official_sources": ["NSE India (nseindia.com)", "BSE India (bseindia.com)", "SEBI (sebi.gov.in)", "AMFI (amfiindia.com)"],
        "guidance": (
            "Explain NIFTY 50 (NSE) and SENSEX (BSE) as market-cap-weighted benchmark indices, primary IPO mechanics (ASBA/UPI block, allotment risk, grey market hype caution), Demat/trading accounts, dividend taxation & TDS rules, stock fundamentals (earnings quality, ROCE, leverage, valuation), and mutual fund NAV (per-unit net asset value; a lower ₹10 NFO NAV does not make a fund 'cheaper' than an existing higher-NAV fund)."
        ),
    },
    "financial_security": {
        "title": "I. Indian Digital Financial Security & Fraud Prevention",
        "keywords": {
            "fraud", "scam", "scams", "phishing", "fake scheme", "ponzi", "otp",
            "cybercrime", "hacked", "unauthorized", "upi fraud", "collect request", "qr scam", "sachet", "1930",
        },
        "official_sources": ["National Cyber Crime Portal (cybercrime.gov.in / Helpline 1930)", "RBI Sachet (sachet.rbi.org.in)", "SEBI SCORES (scores.sebi.gov.in)"],
        "guidance": (
            "Warn clearly against common Indian scams: approving UPI 'collect' or PIN entry expecting to RECEIVE money (entering UPI PIN always DEBITS money), AnyDesk/screen-sharing KYC calls, fake SEBI-registration claims, guaranteed high-return Telegram/WhatsApp groups, and predatory loan apps. "
            "Provide actionable official Indian steps on suspected fraud: call bank immediately to freeze card/account/UPI, dial National Cyber Crime Helpline 1930, file on cybercrime.gov.in, and verify unregistered deposit/investment entities on RBI Sachet or SEBI intermediary list."
        ),
    },
}

_FOREIGN_COUNTRY_PATTERNS = [
    r"\b401\s*\(?k\)?\b", r"\broth\s+ira\b", r"\btraditional\s+ira\b", r"\birs\b",
    r"\bu\.?s\.?a?\b", r"\bunited\s+states\b", r"\bsocial\s+security\b",
    r"\bunited\s+kingdom\b", r"\buk\s+(tax|isa|pension)\b", r"\bhmrc\b",
    r"\bcanada\b", r"\btfsa\b", r"\brrsp\b", r"\bsingapore\b", r"\bcpf\b",
    r"\bdubai\b", r"\buae\b", r"\baustralia\b", r"\bsuperannuation\b",
]

_RESIDENCY_PATTERNS = [
    r"\bnri\b", r"\boci\b", r"\brnor\b", r"\bnre\b", r"\bnro\b", r"\bfema\b",
    r"\bresident\b", r"\bnon-resident\b", r"\bcitizen\b", r"\babroad\b", r"\boverseas\b",
]

_LIVE_INFO_PATTERNS = [
    r"\bcurrent\b", r"\blatest\b", r"\btoday\b", r"\brepo\s+rate\b", r"\bslab\b", r"\bslabs\b",
    r"\binterest\s+rate\b", r"\bnav\b", r"\bbudget\b", r"\bnew\s+rule", r"\b202[5-9]\b",
    r"\bfy\s*20\d{2}\b", r"\btax\s+limit\b", r"\bdeduction\s+limit\b", r"\bfd\s+rate",
    r"\bppf\s+rate\b", r"\bepf\s+rate\b", r"\bssy\s+rate\b", r"\bupi\s+limit",
]


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").lower()).strip()


def retrieve_indian_domain_context(
    query: str,
    history: list[dict[str, str]] | None = None,
    max_topics: int = 2,
) -> dict[str, Any]:
    """Select the top matching Indian finance domain modules and context flags."""
    q_norm = _normalize(query)
    hist_text = " ".join(
        _normalize(item.get("content", ""))
        for item in (history or [])[-4:]
    )

    scores: list[tuple[int, str]] = []
    for key, mod in DOMAIN_MODULES.items():
        score = 0
        for kw in mod["keywords"]:
            pattern = r"\b" + re.escape(kw) + r"\b"
            if re.search(pattern, q_norm):
                score += 3 if len(kw.split()) > 1 else 2
            elif hist_text and re.search(pattern, hist_text):
                score += 1
        if score > 0:
            scores.append((score, key))

    scores.sort(key=lambda pair: (-pair[0], pair[1]))
    selected_keys = [key for _, key in scores[:max(1, max_topics)]]

    explicit_foreign_country = any(re.search(pat, q_norm) for pat in _FOREIGN_COUNTRY_PATTERNS)
    residency_sensitive = any(re.search(pat, q_norm) for pat in _RESIDENCY_PATTERNS)
    likely_needs_live_info = any(re.search(pat, q_norm) for pat in _LIVE_INFO_PATTERNS)

    matched_modules = [
        {
            "domain": key,
            "title": DOMAIN_MODULES[key]["title"],
            "guidance": DOMAIN_MODULES[key]["guidance"],
            "official_sources": DOMAIN_MODULES[key]["official_sources"],
        }
        for key in selected_keys
    ]

    return {
        "matched_domains": selected_keys,
        "modules": matched_modules,
        "explicit_foreign_country_requested": explicit_foreign_country,
        "residency_citizenship_nuance_needed": residency_sensitive,
        "likely_needs_live_verification": likely_needs_live_info,
    }
