import sqlite3
import os

# On Vercel, the deploy filesystem is read-only — use /tmp for the DB
if os.environ.get("VERCEL"):
    DB_DIR = "/tmp"
    DB_PATH = "/tmp/kroger_sales.db"
else:
    DB_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    DB_PATH = os.path.join(DB_DIR, "kroger_sales.db")


def get_db() -> sqlite3.Connection:
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    _create_tables(conn)
    return conn


def _create_tables(conn: sqlite3.Connection):
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS weekly_sales (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            upc TEXT NOT NULL,
            item_description TEXT,
            rules_based_pricing TEXT,
            brand TEXT NOT NULL,
            segment TEXT NOT NULL,
            fiscal_year INTEGER NOT NULL,
            fiscal_period INTEGER NOT NULL,
            fiscal_week INTEGER NOT NULL,
            week_sequence INTEGER NOT NULL,
            global_week_number INTEGER NOT NULL,
            week_label TEXT NOT NULL,
            scanned_retail REAL DEFAULT 0,
            scanned_movement REAL DEFAULT 0,
            average_price REAL DEFAULT 0,
            UNIQUE(upc, global_week_number)
        );

        CREATE TABLE IF NOT EXISTS import_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            import_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            filename TEXT,
            weeks_added INTEGER,
            weeks_skipped INTEGER,
            total_rows INTEGER
        );

        CREATE INDEX IF NOT EXISTS idx_brand ON weekly_sales(brand);
        CREATE INDEX IF NOT EXISTS idx_segment ON weekly_sales(segment);
        CREATE INDEX IF NOT EXISTS idx_global_week ON weekly_sales(global_week_number);
        CREATE INDEX IF NOT EXISTS idx_upc ON weekly_sales(upc);
        CREATE INDEX IF NOT EXISTS idx_brand_week ON weekly_sales(brand, global_week_number);
        CREATE INDEX IF NOT EXISTS idx_segment_week ON weekly_sales(segment, global_week_number);
        CREATE INDEX IF NOT EXISTS idx_rbp_week ON weekly_sales(rules_based_pricing, global_week_number);
    """)
