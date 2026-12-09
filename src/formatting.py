"""Centralized Indian Rupee (INR / en-IN) currency and number formatting."""

from __future__ import annotations

import math
from typing import Any

CURRENCY_CODE = "INR"
CURRENCY_SYMBOL = "₹"
LOCALE_CODE = "en-IN"
COUNTRY_CONTEXT = "India"


def _group_indian_digits(int_digits: str) -> str:
    """Group non-negative integer digits using the Indian numbering system (3, then 2s)."""
    if len(int_digits) <= 3:
        return int_digits
    last_three = int_digits[-3:]
    rest = int_digits[:-3]
    groups: list[str] = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    groups.reverse()
    return f"{','.join(groups)},{last_three}"


def format_inr(
    amount: Any,
    decimals: int = 0,
    include_symbol: bool = True,
    show_plus: bool = False,
) -> str:
    """Format a numeric amount as Indian Rupees using en-IN lakh/crore grouping.

    Examples:
        format_inr(1500) -> "₹1,500"
        format_inr(125000) -> "₹1,25,000"
        format_inr(10000000) -> "₹1,00,00,000"
        format_inr(125000, decimals=2) -> "₹1,25,000.00"
        format_inr(-25000) -> "-₹25,000"
    """
    decimals = max(0, int(decimals))
    symbol = CURRENCY_SYMBOL if include_symbol else ""
    zero_formatted = f"{symbol}0" + (f".{'0' * decimals}" if decimals > 0 else "")

    if amount is None:
        return zero_formatted

    try:
        value = float(amount)
    except (TypeError, ValueError):
        return zero_formatted

    if math.isnan(value) or math.isinf(value):
        return zero_formatted

    is_negative = value < 0
    rounded_str = f"{abs(value):.{decimals}f}"
    if "." in rounded_str:
        int_part, frac_part = rounded_str.split(".", 1)
    else:
        int_part, frac_part = rounded_str, ""

    # Avoid emitting "-₹0" or "-₹0.00" when tiny negative values round to zero.
    if int_part == "0" and (not frac_part or set(frac_part) == {"0"}):
        return zero_formatted

    grouped = _group_indian_digits(int_part)
    number_str = f"{grouped}.{frac_part}" if frac_part else grouped

    prefix = "-" if is_negative else ("+" if show_plus else "")
    return f"{prefix}{symbol}{number_str}"


def format_inr_auto(amount: Any) -> str:
    """Format INR with 2 decimals below ₹1,00,000 and whole rupees at or above ₹1,00,000."""
    try:
        value = float(amount)
    except (TypeError, ValueError):
        return format_inr(0, decimals=2)
    if math.isnan(value) or math.isinf(value):
        return format_inr(0, decimals=2)
    decimals = 0 if abs(value) >= 100000 else 2
    return format_inr(value, decimals=decimals)
