from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Optional

from .database import get_db

# Kroger fiscal year start dates (NRF 4-5-4 calendar, Sunday closest to Feb 1)
FISCAL_YEAR_STARTS = {
    2022: date(2022, 1, 30),
    2023: date(2023, 1, 29),
    2024: date(2024, 2, 4),
    2025: date(2025, 2, 2),
    2026: date(2026, 2, 1),
}

_WEEK_LABEL_RE = re.compile(r"(\d{4})\s+PD\s+\d+\s+WK\s+\d+\s+\((\d+)\)")


def fiscal_week_to_dates(fiscal_year: int, week_sequence: int) -> Optional[tuple]:
    fy_start = FISCAL_YEAR_STARTS.get(fiscal_year)
    if fy_start is None:
        return None
    start = fy_start + timedelta(weeks=week_sequence - 1)
    end = start + timedelta(days=6)
    return start, end


def format_week_date_range(week_label: str) -> Optional[str]:
    m = _WEEK_LABEL_RE.search(week_label)
    if not m:
        return None
    fy = int(m.group(1))
    ws = int(m.group(2))
    dates = fiscal_week_to_dates(fy, ws)
    if dates is None:
        return None
    start, end = dates
    if start.year == end.year and start.month == end.month:
        return f"{start.strftime('%b')} {start.day} - {end.day}, {end.year}"
    if start.year == end.year:
        return f"{start.strftime('%b')} {start.day} - {end.strftime('%b')} {end.day}, {end.year}"
    return f"{start.strftime('%b')} {start.day}, {start.year} - {end.strftime('%b')} {end.day}, {end.year}"


def _get_week_label(db, gwn: int) -> str:
    row = db.execute(
        "SELECT week_label FROM weekly_sales WHERE global_week_number = ? LIMIT 1",
        (gwn,),
    ).fetchone()
    return row["week_label"].strip() if row else ""


def _get_window_ranges(db, mw: int) -> dict:
    """Return the fiscal week ranges for each rolling period."""
    windows = {
        "4wk":  (mw - 3,  mw, mw - 55, mw - 52),
        "13wk": (mw - 12, mw, mw - 64, mw - 52),
        "26wk": (mw - 25, mw, mw - 77, mw - 52),
        "52wk": (mw - 51, mw, mw - 103, mw - 52),
    }
    ranges = {}
    for period, (cy_start, cy_end, ya_start, ya_end) in windows.items():
        cy_s = _get_week_label(db, cy_start)
        cy_e = _get_week_label(db, cy_end)
        ya_s = _get_week_label(db, ya_start)
        ya_e = _get_week_label(db, ya_end)
        ranges[period] = {
            "cy": f"{cy_s} — {cy_e}" if cy_s and cy_e else "",
            "ya": f"{ya_s} — {ya_e}" if ya_s and ya_e else "",
        }
    return ranges


def _check_53rd_week(db, min_gwn: int, max_gwn: int) -> list[str]:
    notes = []
    cursor = db.execute(
        "SELECT DISTINCT week_label FROM weekly_sales WHERE global_week_number BETWEEN ? AND ?",
        (min_gwn, max_gwn),
    )
    for row in cursor:
        label = row[0]
        if "PD 13" in label and "WK 5" in label:
            notes.append(f"Year-ago period includes fiscal week 53 ({label.strip()}).")
    return notes


def get_brand_yoy(group_by: str = "brand") -> dict:
    db = get_db()
    col = "brand" if group_by == "brand" else "segment"

    cursor = db.execute("SELECT MAX(global_week_number) AS mw FROM weekly_sales")
    mw = cursor.fetchone()["mw"]
    if mw is None:
        return {"data": [], "notes": [], "current_week_label": ""}

    # Get current week label
    cursor = db.execute(
        "SELECT week_label FROM weekly_sales WHERE global_week_number = ? LIMIT 1",
        (mw,),
    )
    current_week_label = cursor.fetchone()["week_label"].strip()

    query = f"""
        WITH params AS (
            SELECT MAX(global_week_number) AS mw FROM weekly_sales
        )
        SELECT
            {col} AS group_name,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 3) AND mw THEN scanned_retail ELSE 0 END) AS cy_4wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 55) AND (mw - 52) THEN scanned_retail ELSE 0 END) AS ya_4wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 12) AND mw THEN scanned_retail ELSE 0 END) AS cy_13wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 64) AND (mw - 52) THEN scanned_retail ELSE 0 END) AS ya_13wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 25) AND mw THEN scanned_retail ELSE 0 END) AS cy_26wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 77) AND (mw - 52) THEN scanned_retail ELSE 0 END) AS ya_26wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 51) AND mw THEN scanned_retail ELSE 0 END) AS cy_52wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 103) AND (mw - 52) THEN scanned_retail ELSE 0 END) AS ya_52wk
        FROM weekly_sales, params
        GROUP BY {col}
        ORDER BY cy_52wk DESC
    """
    rows = db.execute(query).fetchall()

    data = []
    for row in rows:
        entry = {"name": row["group_name"]}
        for period in ["4wk", "13wk", "26wk", "52wk"]:
            cy = row[f"cy_{period}"]
            ya = row[f"ya_{period}"]
            yoy = ((cy - ya) / ya) * 100 if ya and ya > 0 else None
            entry[f"cy_{period}"] = round(cy, 2)
            entry[f"ya_{period}"] = round(ya, 2)
            entry[f"yoy_{period}"] = round(yoy, 1) if yoy is not None else None
        data.append(entry)

    # Check for 53rd week in any window used
    min_window = mw - 103  # furthest back (52-wk YA start)
    notes = _check_53rd_week(db, min_window, mw)
    window_ranges = _get_window_ranges(db, mw)

    db.close()
    return {
        "data": data,
        "notes": notes,
        "current_week_label": current_week_label,
        "current_week_date_range": format_week_date_range(current_week_label),
        "window_ranges": window_ranges,
    }


def get_market_share() -> dict:
    db = get_db()

    cursor = db.execute("SELECT MAX(global_week_number) AS mw FROM weekly_sales")
    mw = cursor.fetchone()["mw"]
    if mw is None:
        return {"data": [], "notes": [], "current_week_label": ""}

    cursor = db.execute(
        "SELECT week_label FROM weekly_sales WHERE global_week_number = ? LIMIT 1",
        (mw,),
    )
    current_week_label = cursor.fetchone()["week_label"].strip()

    query = """
        WITH params AS (
            SELECT MAX(global_week_number) AS mw FROM weekly_sales
        )
        SELECT
            brand,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 3) AND mw THEN scanned_retail ELSE 0 END) AS cy_4wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 55) AND (mw - 52) THEN scanned_retail ELSE 0 END) AS ya_4wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 51) AND mw THEN scanned_retail ELSE 0 END) AS cy_52wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw - 103) AND (mw - 52) THEN scanned_retail ELSE 0 END) AS ya_52wk
        FROM weekly_sales, params
        GROUP BY brand
        ORDER BY cy_4wk DESC
    """
    rows = db.execute(query).fetchall()

    # Calculate totals
    total_cy_4wk = sum(r["cy_4wk"] for r in rows)
    total_ya_4wk = sum(r["ya_4wk"] for r in rows)
    total_cy_52wk = sum(r["cy_52wk"] for r in rows)
    total_ya_52wk = sum(r["ya_52wk"] for r in rows)

    def share(val, total):
        return round((val / total) * 100, 1) if total > 0 else 0.0

    # Top 4 by CY 4-week revenue
    top4 = rows[:4]
    others = rows[4:]

    data = []
    for row in top4:
        cy_4wk_share = share(row["cy_4wk"], total_cy_4wk)
        ya_4wk_share = share(row["ya_4wk"], total_ya_4wk)
        cy_52wk_share = share(row["cy_52wk"], total_cy_52wk)
        ya_52wk_share = share(row["ya_52wk"], total_ya_52wk)
        data.append({
            "brand": row["brand"],
            "cy_4wk_share": cy_4wk_share,
            "ya_4wk_share": ya_4wk_share,
            "delta_4wk": round(cy_4wk_share - ya_4wk_share, 1),
            "cy_52wk_share": cy_52wk_share,
            "ya_52wk_share": ya_52wk_share,
            "delta_52wk": round(cy_52wk_share - ya_52wk_share, 1),
        })

    # All Other
    other_cy_4wk = sum(r["cy_4wk"] for r in others)
    other_ya_4wk = sum(r["ya_4wk"] for r in others)
    other_cy_52wk = sum(r["cy_52wk"] for r in others)
    other_ya_52wk = sum(r["ya_52wk"] for r in others)

    other_cy_4wk_share = share(other_cy_4wk, total_cy_4wk)
    other_ya_4wk_share = share(other_ya_4wk, total_ya_4wk)
    other_cy_52wk_share = share(other_cy_52wk, total_cy_52wk)
    other_ya_52wk_share = share(other_ya_52wk, total_ya_52wk)

    data.append({
        "brand": "All Other",
        "cy_4wk_share": other_cy_4wk_share,
        "ya_4wk_share": other_ya_4wk_share,
        "delta_4wk": round(other_cy_4wk_share - other_ya_4wk_share, 1),
        "cy_52wk_share": other_cy_52wk_share,
        "ya_52wk_share": other_ya_52wk_share,
        "delta_52wk": round(other_cy_52wk_share - other_ya_52wk_share, 1),
    })

    min_window = mw - 103
    notes = _check_53rd_week(db, min_window, mw)
    window_ranges = _get_window_ranges(db, mw)

    db.close()
    return {
        "data": data,
        "notes": notes,
        "current_week_label": current_week_label,
        "current_week_date_range": format_week_date_range(current_week_label),
        "window_ranges": window_ranges,
    }


def get_status() -> dict:
    db = get_db()
    cursor = db.execute("""
        SELECT
            COUNT(DISTINCT global_week_number) AS total_weeks,
            COUNT(*) AS total_rows,
            MAX(week_label) AS latest_week_label,
            MIN(week_label) AS earliest_week_label
        FROM weekly_sales
    """)
    row = cursor.fetchone()

    last_import = db.execute(
        "SELECT import_date FROM import_log ORDER BY id DESC LIMIT 1"
    ).fetchone()

    db.close()

    if row["total_rows"] == 0:
        return {
            "total_weeks": 0,
            "total_rows": 0,
            "latest_week_label": None,
            "earliest_week_label": None,
            "last_import_date": None,
            "current_week_date_range": None,
        }

    latest_label = row["latest_week_label"].strip() if row["latest_week_label"] else None
    return {
        "total_weeks": row["total_weeks"],
        "total_rows": row["total_rows"],
        "latest_week_label": latest_label,
        "earliest_week_label": row["earliest_week_label"].strip() if row["earliest_week_label"] else None,
        "last_import_date": last_import["import_date"] if last_import else None,
        "current_week_date_range": format_week_date_range(latest_label) if latest_label else None,
    }


def get_brand_trends() -> dict:
    db = get_db()

    cursor = db.execute("SELECT MAX(global_week_number) AS mw FROM weekly_sales")
    mw = cursor.fetchone()["mw"]
    if mw is None:
        return {"data": [], "category": {}, "analysis": {"bullets": [], "detail": ""}, "notes": [], "current_week_label": "", "current_week_date_range": None, "window_ranges": {}}

    cursor = db.execute(
        "SELECT week_label FROM weekly_sales WHERE global_week_number = ? LIMIT 1", (mw,)
    )
    current_week_label = cursor.fetchone()["week_label"].strip()

    query = """
        WITH params AS (SELECT MAX(global_week_number) AS mw FROM weekly_sales)
        SELECT brand,
            SUM(CASE WHEN global_week_number BETWEEN (mw-3) AND mw THEN scanned_retail ELSE 0 END) AS cy_4wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-55) AND (mw-52) THEN scanned_retail ELSE 0 END) AS ya_4wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-12) AND mw THEN scanned_retail ELSE 0 END) AS cy_13wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-64) AND (mw-52) THEN scanned_retail ELSE 0 END) AS ya_13wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-25) AND mw THEN scanned_retail ELSE 0 END) AS cy_26wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-77) AND (mw-52) THEN scanned_retail ELSE 0 END) AS ya_26wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-51) AND mw THEN scanned_retail ELSE 0 END) AS cy_52wk,
            SUM(CASE WHEN global_week_number BETWEEN (mw-103) AND (mw-52) THEN scanned_retail ELSE 0 END) AS ya_52wk
        FROM weekly_sales, params
        GROUP BY brand
        ORDER BY cy_52wk DESC
    """
    all_rows = db.execute(query).fetchall()

    # Category totals
    cat = {}
    for period in ["4wk", "13wk", "26wk", "52wk"]:
        cat_cy = sum(r[f"cy_{period}"] for r in all_rows)
        cat_ya = sum(r[f"ya_{period}"] for r in all_rows)
        cat_yoy = ((cat_cy - cat_ya) / cat_ya) * 100 if cat_ya > 0 else None
        cat[f"cy_{period}"] = round(cat_cy, 2)
        cat[f"ya_{period}"] = round(cat_ya, 2)
        cat[f"yoy_{period}"] = round(cat_yoy, 1) if cat_yoy is not None else None
        cat[f"chg_{period}"] = round(cat_cy - cat_ya, 2)

    # Top 4 brands
    top4_rows = all_rows[:4]
    data = []
    for row in top4_rows:
        entry = {"brand": row["brand"]}
        for period in ["4wk", "13wk", "26wk", "52wk"]:
            cy = row[f"cy_{period}"]
            ya = row[f"ya_{period}"]
            yoy = ((cy - ya) / ya) * 100 if ya and ya > 0 else None
            entry[f"cy_{period}"] = round(cy, 2)
            entry[f"ya_{period}"] = round(ya, 2)
            entry[f"yoy_{period}"] = round(yoy, 1) if yoy is not None else None
            entry[f"chg_{period}"] = round(cy - ya, 2)
        data.append(entry)

    # Generate analysis
    analysis = _generate_trend_analysis(data, cat)

    min_window = mw - 103
    notes = _check_53rd_week(db, min_window, mw)
    window_ranges = _get_window_ranges(db, mw)

    db.close()
    return {
        "data": data,
        "category": cat,
        "analysis": analysis,
        "notes": notes,
        "current_week_label": current_week_label,
        "current_week_date_range": format_week_date_range(current_week_label),
        "window_ranges": window_ranges,
    }


def _generate_trend_analysis(brands: list, category: dict) -> dict:
    bullets = []
    details_parts = []

    # Category context
    cat_4 = category.get("yoy_4wk")
    cat_52 = category.get("yoy_52wk")
    cat_chg_4 = category.get("chg_4wk", 0)
    if cat_4 is not None and cat_52 is not None:
        direction = "declining" if cat_4 < 0 else "growing"
        trend_word = "accelerating" if abs(cat_4) > abs(cat_52) else "stabilizing"
        if (cat_4 < 0 and cat_52 > 0) or (cat_4 > 0 and cat_52 < 0):
            trend_word = "reversing"
        bullets.append(
            f"The total category is {direction} at {cat_4:+.1f}% in the latest 4 weeks "
            f"({trend_word} vs {cat_52:+.1f}% over 52 weeks), "
            f"a ${abs(cat_chg_4):,.0f} {'loss' if cat_chg_4 < 0 else 'gain'} in the short term."
        )

    gainers = []
    losers = []

    for b in brands:
        name = b["brand"]
        yoy4 = b.get("yoy_4wk")
        yoy13 = b.get("yoy_13wk")
        yoy26 = b.get("yoy_26wk")
        yoy52 = b.get("yoy_52wk")
        chg4 = b.get("chg_4wk", 0)
        chg52 = b.get("chg_52wk", 0)

        if yoy4 is None:
            continue

        periods = [yoy4, yoy13, yoy26, yoy52]
        valid = [p for p in periods if p is not None]

        # Classify trend
        if yoy4 > 0 and chg4 > 0:
            gainers.append(name)
        elif yoy4 < 0 and chg4 < 0:
            losers.append(name)

        # Detect momentum pattern
        if len(valid) >= 3:
            if yoy4 > yoy13 > yoy26:
                if yoy52 is not None and yoy52 < 0 and yoy4 > 0:
                    bullets.append(
                        f"{name} is recovering: {yoy4:+.1f}% in the latest 4 weeks vs {yoy52:+.1f}% over 52 weeks, "
                        f"adding ${chg4:+,.0f} in the short term."
                    )
                else:
                    bullets.append(
                        f"{name} momentum is accelerating: {yoy4:+.1f}% (4wk) vs {yoy13:+.1f}% (13wk) vs {yoy52:+.1f}% (52wk). "
                        f"Latest 4-week dollar change: ${chg4:+,.0f}."
                    )
            elif yoy4 < yoy13 < yoy26:
                bullets.append(
                    f"{name} is decelerating: {yoy4:+.1f}% (4wk) vs {yoy13:+.1f}% (13wk) vs {yoy52:+.1f}% (52wk). "
                    f"Latest 4-week dollar change: ${chg4:+,.0f}."
                )
            elif all(p < 0 for p in valid):
                bullets.append(
                    f"{name} is in consistent decline across all periods: "
                    f"4wk {yoy4:+.1f}%, 13wk {yoy13:+.1f}%, 52wk {yoy52:+.1f}%. "
                    f"52-week dollar loss: ${abs(chg52):,.0f}."
                )
            elif all(p > 0 for p in valid):
                bullets.append(
                    f"{name} is growing across all periods: "
                    f"4wk {yoy4:+.1f}%, 13wk {yoy13:+.1f}%, 52wk {yoy52:+.1f}%. "
                    f"52-week dollar gain: ${chg52:+,.0f}."
                )
            else:
                bullets.append(
                    f"{name} shows mixed performance: 4wk {yoy4:+.1f}%, 13wk {yoy13:+.1f}%, "
                    f"26wk {yoy26:+.1f}%, 52wk {yoy52:+.1f}%."
                )

    # Share shift narrative
    if gainers and losers:
        bullets.append(
            f"Sales are shifting from {', '.join(losers)} toward {', '.join(gainers)} in the latest 4-week period."
        )

    # Build detailed paragraph
    detail_parts = []
    detail_parts.append(
        f"The frozen vegetable category at Kroger is trending at {cat_4:+.1f}% in the most recent 4-week period "
        f"compared to {cat_52:+.1f}% on a 52-week basis."
    )

    for b in brands:
        name = b["brand"]
        yoy4 = b.get("yoy_4wk")
        yoy52 = b.get("yoy_52wk")
        chg4 = b.get("chg_4wk", 0)
        cy4 = b.get("cy_4wk", 0)
        if yoy4 is None:
            continue

        if yoy4 > 0:
            detail_parts.append(
                f"{name} is a bright spot, posting {yoy4:+.1f}% growth in the latest 4 weeks "
                f"(${cy4:,.0f} in revenue, ${chg4:+,.0f} vs year ago). "
            )
        elif yoy4 < -10:
            detail_parts.append(
                f"{name} faces significant headwinds, down {yoy4:+.1f}% in the latest 4 weeks "
                f"(${abs(chg4):,.0f} lost vs year ago). "
            )
        else:
            detail_parts.append(
                f"{name} is relatively flat at {yoy4:+.1f}% in the latest 4 weeks "
                f"(${chg4:+,.0f} vs year ago). "
            )

        # Add trend context
        if yoy52 is not None and yoy4 is not None:
            if yoy4 > yoy52 + 5:
                detail_parts.append(
                    f"This represents a meaningful improvement from the {yoy52:+.1f}% 52-week trend. "
                )
            elif yoy4 < yoy52 - 5:
                detail_parts.append(
                    f"This is a deterioration from the {yoy52:+.1f}% 52-week trend, suggesting recent headwinds. "
                )

    if gainers and losers:
        detail_parts.append(
            f"The net effect is a shift of category dollars away from {', '.join(losers)} "
            f"and toward {', '.join(gainers)}."
        )

    detail = " ".join(detail_parts)

    return {"bullets": bullets, "detail": detail}


def get_rbp_groups() -> list[str]:
    """Return all distinct Rules Based Pricing group names."""
    db = get_db()
    rows = db.execute(
        "SELECT DISTINCT rules_based_pricing FROM weekly_sales "
        "WHERE rules_based_pricing IS NOT NULL AND rules_based_pricing != '' "
        "ORDER BY rules_based_pricing"
    ).fetchall()
    db.close()
    return [r["rules_based_pricing"] for r in rows]


def get_promotions_analysis(rbp_group: str, weeks: int = 13, threshold: float = 7.0) -> dict:
    """Analyse promotional frequency for an RBP group over a rolling window."""
    import math

    db = get_db()

    cursor = db.execute("SELECT MAX(global_week_number) AS mw FROM weekly_sales")
    mw = cursor.fetchone()["mw"]
    if mw is None:
        db.close()
        return {"data": [], "error": "No data loaded"}

    # ---- 1. All-time weekly weighted avg prices for this RBP group ----
    rows = db.execute(
        """
        SELECT global_week_number, week_label,
               SUM(scanned_retail) AS total_retail,
               SUM(scanned_movement) AS total_movement
        FROM weekly_sales
        WHERE rules_based_pricing = ?
          AND scanned_retail > 0 AND scanned_movement > 0
        GROUP BY global_week_number, week_label
        ORDER BY global_week_number
        """,
        (rbp_group,),
    ).fetchall()

    if not rows:
        db.close()
        return {"data": [], "error": "No data for this RBP group"}

    all_weeks = []
    for r in rows:
        gwn = r["global_week_number"]
        movement = r["total_movement"]
        if movement and movement > 0:
            all_weeks.append({
                "global_week_number": gwn,
                "week_label": r["week_label"].strip(),
                "weighted_avg_price": r["total_retail"] / movement,
                "total_retail": r["total_retail"],
                "total_movement": movement,
            })

    # ---- 2. Regular price = avg of top 25% of prices ----
    prices_sorted = sorted([w["weighted_avg_price"] for w in all_weeks], reverse=True)
    top_count = max(1, math.ceil(len(prices_sorted) * 0.25))
    regular_price = sum(prices_sorted[:top_count]) / top_count
    promo_threshold_price = regular_price * (1 - threshold / 100)

    # ---- 3. Define windows ----
    cy_start = mw - weeks + 1
    cy_end = mw
    ya_start = mw - weeks - 51
    ya_end = mw - 52

    # ---- 4. Classify weeks ----
    def classify(week_list):
        detail = []
        for w in week_list:
            on_promo = w["weighted_avg_price"] <= promo_threshold_price
            depth = ((regular_price - w["weighted_avg_price"]) / regular_price * 100) if on_promo else None
            detail.append({
                "global_week_number": w["global_week_number"],
                "week_label": w["week_label"],
                "weighted_avg_price": round(w["weighted_avg_price"], 2),
                "sales": round(w["total_retail"], 2),
                "units": round(w["total_movement"], 0),
                "on_promo": on_promo,
                "depth_pct": round(depth, 1) if depth is not None else None,
            })
        return detail

    cy_weeks = [w for w in all_weeks if cy_start <= w["global_week_number"] <= cy_end]
    ya_weeks = [w for w in all_weeks if ya_start <= w["global_week_number"] <= ya_end]

    detail_cy = classify(cy_weeks)
    detail_ya = classify(ya_weeks)

    # ---- 5. Build summaries ----
    def build_summary(detail):
        total = len(detail)
        promo = [d for d in detail if d["on_promo"]]
        non_promo = [d for d in detail if not d["on_promo"]]
        promo_count = len(promo)
        non_promo_count = len(non_promo)
        pct_on_deal = (promo_count / total * 100) if total > 0 else 0

        avg_promo_price = (sum(d["weighted_avg_price"] for d in promo) / promo_count) if promo else None
        avg_non_promo_price = (sum(d["weighted_avg_price"] for d in non_promo) / non_promo_count) if non_promo else None
        avg_promo_depth = (sum(d["depth_pct"] for d in promo) / promo_count) if promo else None
        deepest = min((d["weighted_avg_price"] for d in promo), default=None)
        deepest_depth = max((d["depth_pct"] for d in promo), default=None)

        promo_sales = sum(d["sales"] for d in promo)
        non_promo_sales = sum(d["sales"] for d in non_promo)
        promo_units = sum(d["units"] for d in promo)
        non_promo_units = sum(d["units"] for d in non_promo)
        total_sales = promo_sales + non_promo_sales
        pct_sales_on_deal = (promo_sales / total_sales * 100) if total_sales > 0 else 0

        # Depth tiers
        tiers = {"7_15": 0, "15_25": 0, "25_35": 0, "35_plus": 0}
        for d in promo:
            dp = d["depth_pct"]
            if dp is not None:
                if dp < 15:
                    tiers["7_15"] += 1
                elif dp < 25:
                    tiers["15_25"] += 1
                elif dp < 35:
                    tiers["25_35"] += 1
                else:
                    tiers["35_plus"] += 1

        return {
            "total_weeks": total,
            "promo_weeks": promo_count,
            "non_promo_weeks": non_promo_count,
            "pct_on_deal": round(pct_on_deal, 1),
            "avg_promo_price": round(avg_promo_price, 2) if avg_promo_price is not None else None,
            "avg_non_promo_price": round(avg_non_promo_price, 2) if avg_non_promo_price is not None else None,
            "avg_promo_depth": round(avg_promo_depth, 1) if avg_promo_depth is not None else None,
            "deepest_promo_price": round(deepest, 2) if deepest is not None else None,
            "deepest_promo_depth": round(deepest_depth, 1) if deepest_depth is not None else None,
            "promo_sales": round(promo_sales, 2),
            "non_promo_sales": round(non_promo_sales, 2),
            "promo_units": round(promo_units, 0),
            "non_promo_units": round(non_promo_units, 0),
            "pct_sales_on_deal": round(pct_sales_on_deal, 1),
            "depth_tiers": tiers,
        }

    summary_cy = build_summary(detail_cy)
    summary_ya = build_summary(detail_ya)

    # ---- 6. Chart data (YA start through CY end) ----
    chart_data = []
    for w in all_weeks:
        gwn = w["global_week_number"]
        if gwn < ya_start or gwn > cy_end:
            continue
        on_promo = w["weighted_avg_price"] <= promo_threshold_price
        chart_data.append({
            "global_week_number": gwn,
            "week_label": w["week_label"],
            "weighted_avg_price": round(w["weighted_avg_price"], 2),
            "on_promo": on_promo,
            "in_cy": cy_start <= gwn <= cy_end,
            "in_ya": ya_start <= gwn <= ya_end,
        })

    # ---- 7. Range labels ----
    cy_start_label = _get_week_label(db, cy_start)
    cy_end_label = _get_week_label(db, cy_end)
    ya_start_label = _get_week_label(db, ya_start)
    ya_end_label = _get_week_label(db, ya_end)

    # ---- 8. Generate key analysis ----
    analysis = _generate_promo_analysis(summary_cy, summary_ya, detail_cy, detail_ya, regular_price, weeks, threshold)

    db.close()
    return {
        "rbp_group": rbp_group,
        "regular_price": round(regular_price, 2),
        "threshold": threshold,
        "weeks": weeks,
        "promo_threshold_price": round(promo_threshold_price, 2),
        "summary_cy": summary_cy,
        "summary_ya": summary_ya,
        "detail_cy": detail_cy,
        "detail_ya": detail_ya,
        "chart_data": chart_data,
        "analysis": analysis,
        "cy_range": f"{cy_start_label} — {cy_end_label}" if cy_start_label and cy_end_label else "",
        "ya_range": f"{ya_start_label} — {ya_end_label}" if ya_start_label and ya_end_label else "",
    }


def _generate_promo_analysis(cy: dict, ya: dict, detail_cy: list, detail_ya: list,
                              regular_price: float, weeks: int, threshold: float) -> list[str]:
    """Generate key insight bullets comparing CY vs YA promotional activity."""
    bullets = []

    if not cy.get("total_weeks") or not ya.get("total_weeks"):
        return bullets

    # ---- 1. Promo frequency headline ----
    freq_delta = cy["promo_weeks"] - ya["promo_weeks"]
    pct_delta = cy["pct_on_deal"] - ya["pct_on_deal"]
    if abs(freq_delta) <= 1:
        bullets.append(
            f"Promotional frequency is essentially flat — {cy['promo_weeks']} promo weeks "
            f"vs {ya['promo_weeks']} a year ago ({cy['pct_on_deal']:.1f}% vs {ya['pct_on_deal']:.1f}% of weeks on deal)."
        )
    elif freq_delta > 0:
        bullets.append(
            f"Promotional frequency increased — {cy['promo_weeks']} promo weeks vs {ya['promo_weeks']} a year ago "
            f"(+{freq_delta} weeks, {pct_delta:+.1f}pp on-deal rate)."
        )
    else:
        bullets.append(
            f"Promotional frequency decreased — {cy['promo_weeks']} promo weeks vs {ya['promo_weeks']} a year ago "
            f"({freq_delta} weeks, {pct_delta:+.1f}pp on-deal rate)."
        )

    # ---- 2. Promo depth comparison ----
    cy_depth = cy.get("avg_promo_depth")
    ya_depth = ya.get("avg_promo_depth")
    cy_deepest = cy.get("deepest_promo_price")
    ya_deepest = ya.get("deepest_promo_price")
    if cy_depth is not None and ya_depth is not None:
        depth_delta = cy_depth - ya_depth
        if abs(depth_delta) < 2:
            bullets.append(
                f"Promo depth is similar YoY — averaging {cy_depth:.1f}% off vs {ya_depth:.1f}% a year ago."
            )
        elif depth_delta > 0:
            bullets.append(
                f"Promotions are running deeper this year — averaging {cy_depth:.1f}% off vs {ya_depth:.1f}% a year ago "
                f"({depth_delta:+.1f}pp)."
            )
        else:
            bullets.append(
                f"Promotions are shallower this year — averaging {cy_depth:.1f}% off vs {ya_depth:.1f}% a year ago "
                f"({depth_delta:+.1f}pp)."
            )
        # Deepest price point
        if cy_deepest is not None and ya_deepest is not None:
            if abs(cy_deepest - ya_deepest) > 0.05:
                deeper_label = "CY" if cy_deepest < ya_deepest else "YA"
                deeper_price = min(cy_deepest, ya_deepest)
                bullets.append(
                    f"Deepest single-week price: ${cy_deepest:.2f} (CY) vs ${ya_deepest:.2f} (YA) — "
                    f"{deeper_label} hit the lower absolute price floor."
                )

    # ---- 3. Promo pattern / consecutive week blocks ----
    def count_promo_runs(detail):
        runs = []
        current_run = 0
        for w in detail:
            if w["on_promo"]:
                current_run += 1
            else:
                if current_run > 0:
                    runs.append(current_run)
                current_run = 0
        if current_run > 0:
            runs.append(current_run)
        return runs

    cy_runs = count_promo_runs(detail_cy)
    ya_runs = count_promo_runs(detail_ya)
    cy_longest = max(cy_runs) if cy_runs else 0
    ya_longest = max(ya_runs) if ya_runs else 0

    if cy_runs or ya_runs:
        cy_run_desc = f"{len(cy_runs)} promo block{'s' if len(cy_runs) != 1 else ''} (longest: {cy_longest} consecutive weeks)" if cy_runs else "no promo blocks"
        ya_run_desc = f"{len(ya_runs)} promo block{'s' if len(ya_runs) != 1 else ''} (longest: {ya_longest} consecutive weeks)" if ya_runs else "no promo blocks"
        bullets.append(
            f"CY ran {cy_run_desc}; YA ran {ya_run_desc}."
        )

    # ---- 4. Regular shelf price stability ----
    cy_reg = cy.get("avg_non_promo_price")
    ya_reg = ya.get("avg_non_promo_price")
    if cy_reg is not None and ya_reg is not None:
        reg_delta = cy_reg - ya_reg
        if abs(reg_delta) < 0.03:
            bullets.append(
                f"Non-promo shelf price is stable at ~${cy_reg:.2f} in both periods."
            )
        elif reg_delta > 0:
            bullets.append(
                f"Non-promo shelf price increased from ${ya_reg:.2f} to ${cy_reg:.2f} (+${reg_delta:.2f})."
            )
        else:
            bullets.append(
                f"Non-promo shelf price decreased from ${ya_reg:.2f} to ${cy_reg:.2f} (${reg_delta:.2f})."
            )

    # ---- 5. Sales and unit velocity ----
    cy_promo_sales = cy.get("promo_sales", 0)
    ya_promo_sales = ya.get("promo_sales", 0)
    cy_promo_units = cy.get("promo_units", 0)
    ya_promo_units = ya.get("promo_units", 0)
    sales_delta = cy_promo_sales - ya_promo_sales
    units_delta = cy_promo_units - ya_promo_units

    if cy["promo_weeks"] > 0 and ya["promo_weeks"] > 0:
        cy_units_per_wk = cy_promo_units / cy["promo_weeks"]
        ya_units_per_wk = ya_promo_units / ya["promo_weeks"]
        velocity_delta = cy_units_per_wk - ya_units_per_wk
        velocity_pct = (velocity_delta / ya_units_per_wk * 100) if ya_units_per_wk > 0 else 0

        if abs(velocity_pct) < 5:
            bullets.append(
                f"Promo unit velocity per week is comparable — "
                f"{cy_units_per_wk:,.0f} units/wk (CY) vs {ya_units_per_wk:,.0f} (YA)."
            )
        elif velocity_pct > 0:
            bullets.append(
                f"Promo unit velocity per week is up {velocity_pct:+.1f}% — "
                f"{cy_units_per_wk:,.0f} units/wk (CY) vs {ya_units_per_wk:,.0f} (YA), "
                f"suggesting deeper deals are driving stronger lifts."
            )
        else:
            bullets.append(
                f"Promo unit velocity per week is down {velocity_pct:+.1f}% — "
                f"{cy_units_per_wk:,.0f} units/wk (CY) vs {ya_units_per_wk:,.0f} (YA)."
            )

    # ---- 6. % sales on deal shift ----
    cy_pct_sales = cy.get("pct_sales_on_deal", 0)
    ya_pct_sales = ya.get("pct_sales_on_deal", 0)
    pct_sales_delta = cy_pct_sales - ya_pct_sales
    if abs(pct_sales_delta) > 3:
        direction = "more" if pct_sales_delta > 0 else "less"
        bullets.append(
            f"Overall sales mix is {direction} promo-dependent — "
            f"{cy_pct_sales:.1f}% of $ sales on deal (CY) vs {ya_pct_sales:.1f}% (YA), "
            f"a {pct_sales_delta:+.1f}pp shift."
        )

    return bullets


def get_promo_interaction(
    group1: str,
    group2: Optional[str] = None,
    group3: Optional[str] = None,
    weeks: int = 13,
    threshold: float = 7.0,
) -> dict:
    """Compare promotional behaviour across up to 3 RBP groups."""
    groups = [g for g in [group1, group2, group3] if g]
    groups_data = []
    for g in groups:
        data = get_promotions_analysis(g, weeks, threshold)
        groups_data.append({"name": g, "data": data})

    # Build unified chart data keyed by global_week_number
    # Collect all week numbers across all groups
    all_gwn: dict[int, dict] = {}
    for idx, gd in enumerate(groups_data):
        chart = gd["data"].get("chart_data", [])
        for pt in chart:
            gwn = pt["global_week_number"]
            if gwn not in all_gwn:
                # Compute calendar start date from week_label
                wl = pt["week_label"]
                m = _WEEK_LABEL_RE.search(wl)
                week_start = None
                if m:
                    fy = int(m.group(1))
                    ws = int(m.group(2))
                    dates = fiscal_week_to_dates(fy, ws)
                    if dates:
                        week_start = dates[0].isoformat()
                all_gwn[gwn] = {
                    "global_week_number": gwn,
                    "week_label": wl,
                    "week_start_date": week_start,
                    "in_cy": pt.get("in_cy", False),
                    "in_ya": pt.get("in_ya", False),
                }
            row = all_gwn[gwn]
            price = pt.get("weighted_avg_price")
            reg = gd["data"].get("regular_price", 0)
            depth = round((reg - price) / reg * 100, 1) if (price is not None and reg > 0) else None

            if row.get("in_cy"):
                row[f"price_g{idx}_cy"] = price
                row[f"depth_g{idx}_cy"] = depth
            if row.get("in_ya"):
                row[f"price_g{idx}_ya"] = price
                row[f"depth_g{idx}_ya"] = depth

    # Merge units from detail_cy / detail_ya into unified chart
    for idx, gd in enumerate(groups_data):
        for detail_key, suffix in [("detail_cy", "_cy"), ("detail_ya", "_ya")]:
            for w in gd["data"].get(detail_key, []):
                gwn = w["global_week_number"]
                if gwn in all_gwn:
                    all_gwn[gwn][f"units_g{idx}{suffix}"] = round(w.get("units", 0))

    unified_chart = sorted(all_gwn.values(), key=lambda r: r["global_week_number"])

    # Cross-group analysis
    cross_analysis = []
    if len(groups_data) >= 2:
        cross_analysis = _generate_cross_group_analysis(groups_data, weeks, threshold)

    return {
        "groups": groups_data,
        "unified_chart": unified_chart,
        "cross_analysis": cross_analysis,
    }


def _generate_cross_group_analysis(groups_data: list[dict], weeks: int, threshold: float) -> list[str]:
    """Generate insight bullets comparing multiple RBP groups against each other."""
    bullets = []
    names = [g["name"] for g in groups_data]
    summaries_cy = []
    summaries_ya = []
    for gd in groups_data:
        d = gd["data"]
        summaries_cy.append(d.get("summary_cy", {}))
        summaries_ya.append(d.get("summary_ya", {}))

    # Guard: need at least 2 groups with data
    if len(summaries_cy) < 2 or not all(s.get("total_weeks") for s in summaries_cy):
        return bullets

    # ---- 1. Frequency comparison ----
    freq_parts = []
    for i, s in enumerate(summaries_cy):
        freq_parts.append(f"{names[i]} ({s.get('promo_weeks', 0)} of {s.get('total_weeks', 0)} weeks, {s.get('pct_on_deal', 0):.1f}%)")
    bullets.append(f"Promo frequency (CY): {'; '.join(freq_parts)}.")

    # Identify most/least promoted
    sorted_by_freq = sorted(range(len(summaries_cy)), key=lambda i: summaries_cy[i].get("pct_on_deal", 0), reverse=True)
    most = sorted_by_freq[0]
    least = sorted_by_freq[-1]
    diff = summaries_cy[most].get("pct_on_deal", 0) - summaries_cy[least].get("pct_on_deal", 0)
    if diff > 5:
        bullets.append(
            f"{names[most]} promotes {diff:.0f}pp more frequently than {names[least]} in the current period."
        )

    # ---- 2. Depth comparison ----
    depth_parts = []
    for i, s in enumerate(summaries_cy):
        d_val = s.get("avg_promo_depth")
        if d_val is not None:
            depth_parts.append(f"{names[i]} ({d_val:.1f}% avg depth)")
    if depth_parts:
        bullets.append(f"Avg promo depth (CY): {'; '.join(depth_parts)}.")

    # Deepest price points
    deepest_parts = []
    for i, s in enumerate(summaries_cy):
        dp = s.get("deepest_promo_price")
        dd = s.get("deepest_promo_depth")
        if dp is not None:
            deepest_parts.append(f"{names[i]} hit ${dp:.2f} ({dd:.1f}% off)")
    if deepest_parts:
        bullets.append(f"Deepest single-week price (CY): {'; '.join(deepest_parts)}.")

    # ---- 3. Regular price comparison ----
    reg_parts = []
    for i, gd in enumerate(groups_data):
        rp = gd["data"].get("regular_price")
        if rp:
            reg_parts.append(f"{names[i]} (${rp:.2f})")
    if reg_parts:
        bullets.append(f"Regular (non-promo) price: {'; '.join(reg_parts)}.")

    # ---- 4. Timing overlap — weeks where multiple groups are simultaneously on promo ----
    detail_lists_cy = []
    for gd in groups_data:
        promo_gwns = set()
        for w in gd["data"].get("detail_cy", []):
            if w.get("on_promo"):
                promo_gwns.add(w["global_week_number"])
        detail_lists_cy.append(promo_gwns)

    if len(detail_lists_cy) >= 2:
        overlap = detail_lists_cy[0]
        for s in detail_lists_cy[1:]:
            overlap = overlap & s
        overlap_count = len(overlap)
        total_wks = summaries_cy[0].get("total_weeks", 0)
        if overlap_count > 0:
            bullets.append(
                f"All {len(groups_data)} groups were simultaneously on promo in {overlap_count} of {total_wks} CY weeks — "
                f"suggesting coordinated promotional timing."
            )
        else:
            bullets.append(
                f"No weeks where all selected groups were simultaneously on promo in CY — "
                f"promotional windows do not overlap."
            )

        # Pairwise overlaps if 3 groups
        if len(detail_lists_cy) == 3:
            for a in range(len(detail_lists_cy)):
                for b in range(a + 1, len(detail_lists_cy)):
                    pair_overlap = len(detail_lists_cy[a] & detail_lists_cy[b])
                    if pair_overlap > 0:
                        bullets.append(
                            f"{names[a]} and {names[b]} overlapped on promo in {pair_overlap} CY weeks."
                        )

    # ---- 5. Sales mix comparison ----
    mix_parts = []
    for i, s in enumerate(summaries_cy):
        pct = s.get("pct_sales_on_deal", 0)
        mix_parts.append(f"{names[i]} ({pct:.1f}%)")
    bullets.append(f"% of $ sales on deal (CY): {'; '.join(mix_parts)}.")

    # Identify most promo-reliant
    sorted_by_mix = sorted(range(len(summaries_cy)), key=lambda i: summaries_cy[i].get("pct_sales_on_deal", 0), reverse=True)
    most_reliant = sorted_by_mix[0]
    least_reliant = sorted_by_mix[-1]
    mix_diff = summaries_cy[most_reliant].get("pct_sales_on_deal", 0) - summaries_cy[least_reliant].get("pct_sales_on_deal", 0)
    if mix_diff > 5:
        bullets.append(
            f"{names[most_reliant]} is the most promo-dependent ({mix_diff:.0f}pp more deal-driven revenue than {names[least_reliant]})."
        )

    return bullets


def get_import_history() -> list[dict]:
    db = get_db()
    rows = db.execute(
        "SELECT * FROM import_log ORDER BY id DESC"
    ).fetchall()
    db.close()
    return [dict(r) for r in rows]
