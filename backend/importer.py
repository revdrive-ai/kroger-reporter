import csv
import io
import re
from typing import BinaryIO

from .database import get_db

VALID_METRICS = {"Scanned Retail $", "Scanned Movement", "Average Price"}
WEEK_PATTERN = re.compile(r"(\d{4})\s+PD\s+(\d+)\s+WK\s+(\d+)\s+\((\d+)\)")
METADATA_ROWS = 17  # rows 1-17 are metadata; row 18 (0-indexed 17) is the header


def parse_float(value: str) -> float:
    if not value or not value.strip():
        return 0.0
    cleaned = value.strip().replace("$", "").replace(",", "").strip()
    if not cleaned:
        return 0.0
    try:
        return float(cleaned)
    except ValueError:
        return 0.0


def clean_text(value: str) -> str:
    return value.strip().strip('"').strip("'").strip()


def import_csv(file: BinaryIO, filename: str) -> dict:
    content = file.read()
    text = content.decode("utf-8-sig")
    reader = csv.reader(io.StringIO(text))

    rows = list(reader)

    # Skip metadata rows, get header
    header_row = rows[METADATA_ROWS]
    data_rows = rows[METADATA_ROWS + 1:]

    # Parse week columns (index 6 onward)
    week_columns = []
    for col_idx in range(6, len(header_row)):
        header = header_row[col_idx].strip()
        if not header:
            continue
        match = WEEK_PATTERN.search(header)
        if match:
            week_columns.append({
                "col_idx": col_idx,
                "fiscal_year": int(match.group(1)),
                "fiscal_period": int(match.group(2)),
                "fiscal_week": int(match.group(3)),
                "week_sequence": int(match.group(4)),
                "global_week_number": len(week_columns) + 1,  # 1-based sequential
                "week_label": header,
            })

    # Group data rows by UPC
    upc_groups = {}
    for row in data_rows:
        if len(row) < 6:
            continue
        metric = row[5].strip()
        if metric not in VALID_METRICS:
            continue
        upc = row[3].strip()
        if upc not in upc_groups:
            upc_groups[upc] = {
                "rules_based_pricing": clean_text(row[0]),
                "brand": clean_text(row[1]),
                "segment": clean_text(row[2]),
                "item_description": clean_text(row[4]),
                "metrics": {},
            }
        upc_groups[upc]["metrics"][metric] = row

    # Get high-water mark from DB
    db = get_db()
    cursor = db.execute("SELECT MAX(global_week_number) FROM weekly_sales")
    result = cursor.fetchone()
    high_water = result[0] if result[0] is not None else 0

    # Build insert records
    weeks_added_set = set()
    weeks_skipped = 0
    insert_rows = []

    for upc, group in upc_groups.items():
        retail_row = group["metrics"].get("Scanned Retail $")
        movement_row = group["metrics"].get("Scanned Movement")
        price_row = group["metrics"].get("Average Price")

        for wk in week_columns:
            gwn = wk["global_week_number"]
            if gwn <= high_water:
                continue

            col = wk["col_idx"]

            def safe_get(r, idx):
                if r is None or idx >= len(r):
                    return ""
                return r[idx]

            insert_rows.append((
                upc,
                group["item_description"],
                group["rules_based_pricing"],
                group["brand"],
                group["segment"],
                wk["fiscal_year"],
                wk["fiscal_period"],
                wk["fiscal_week"],
                wk["week_sequence"],
                gwn,
                wk["week_label"],
                parse_float(safe_get(retail_row, col)),
                parse_float(safe_get(movement_row, col)),
                parse_float(safe_get(price_row, col)),
            ))
            weeks_added_set.add(gwn)

    # Count skipped weeks
    if high_water > 0:
        total_week_numbers = {wk["global_week_number"] for wk in week_columns}
        skipped = {w for w in total_week_numbers if w <= high_water}
        weeks_skipped = len(skipped)

    # Insert
    if insert_rows:
        db.executemany("""
            INSERT OR IGNORE INTO weekly_sales
            (upc, item_description, rules_based_pricing, brand, segment,
             fiscal_year, fiscal_period, fiscal_week, week_sequence,
             global_week_number, week_label,
             scanned_retail, scanned_movement, average_price)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, insert_rows)

    # Log the import
    db.execute("""
        INSERT INTO import_log (filename, weeks_added, weeks_skipped, total_rows)
        VALUES (?, ?, ?, ?)
    """, (filename, len(weeks_added_set), weeks_skipped, len(insert_rows)))

    db.commit()
    db.close()

    weeks_added = len(weeks_added_set)
    latest_label = ""
    if weeks_added > 0 and week_columns:
        max_added = max(weeks_added_set)
        for wk in week_columns:
            if wk["global_week_number"] == max_added:
                latest_label = wk["week_label"]
                break

    if weeks_added == 0:
        message = "This file contains no new data beyond what's already imported."
    else:
        message = f"Imported {weeks_added} new week(s) ({latest_label}). {weeks_skipped} existing weeks skipped."

    return {
        "weeks_added": weeks_added,
        "weeks_skipped": weeks_skipped,
        "total_rows": len(insert_rows),
        "message": message,
    }
