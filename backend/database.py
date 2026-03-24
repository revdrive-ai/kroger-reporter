import sqlite3
import os
import asyncio
import re

# Turso config — set these env vars to use cloud DB
TURSO_URL = os.environ.get("TURSO_DATABASE_URL", "")
TURSO_TOKEN = os.environ.get("TURSO_AUTH_TOKEN", "")

# Local SQLite fallback
if os.environ.get("VERCEL"):
    DB_DIR = "/tmp"
    DB_PATH = "/tmp/kroger_sales.db"
else:
    DB_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    DB_PATH = os.path.join(DB_DIR, "kroger_sales.db")


def _use_turso():
    return bool(TURSO_URL and TURSO_TOKEN)


class TursoRow:
    """Mimics sqlite3.Row for compatibility."""
    def __init__(self, columns, values):
        self._columns = columns
        self._values = values
        self._map = dict(zip(columns, values))

    def __getitem__(self, key):
        if isinstance(key, int):
            return self._values[key]
        return self._map[key]

    def keys(self):
        return self._columns


class TursoCursor:
    """Mimics sqlite3.Cursor for compatibility."""
    def __init__(self, columns, rows):
        self._rows = [TursoRow(columns, list(r)) for r in rows]
        self._idx = 0
        self.description = [(c, None, None, None, None, None, None) for c in columns] if columns else None

    def fetchall(self):
        return self._rows

    def fetchone(self):
        if self._idx < len(self._rows):
            row = self._rows[self._idx]
            self._idx += 1
            return row
        return None

    def __iter__(self):
        return iter(self._rows)


def _run_async(coro):
    """Run async code from sync context."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None

    if loop and loop.is_running():
        # We're inside an async context (FastAPI) — create a new thread
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor() as pool:
            future = pool.submit(asyncio.run, coro)
            return future.result()
    else:
        return asyncio.run(coro)


class TursoConnection:
    """Wraps libsql_client to mimic sqlite3.Connection interface."""

    def __init__(self):
        self.row_factory = TursoRow

    def execute(self, sql, params=None):
        import libsql_client

        async def _exec():
            async with libsql_client.create_client(
                url=TURSO_URL,
                auth_token=TURSO_TOKEN,
            ) as client:
                if params:
                    # Convert named params (:name) to positional (?)
                    if isinstance(params, dict):
                        ordered = []
                        def replacer(m):
                            ordered.append(params[m.group(1)])
                            return '?'
                        sql_converted = re.sub(r':(\w+)', replacer, sql)
                        result = await client.execute(
                            libsql_client.Statement(sql_converted, ordered)
                        )
                    elif isinstance(params, (list, tuple)):
                        result = await client.execute(
                            libsql_client.Statement(sql, list(params))
                        )
                    else:
                        result = await client.execute(sql)
                else:
                    result = await client.execute(sql)
                return result

        result = _run_async(_exec())
        columns = result.columns if hasattr(result, 'columns') and result.columns else []
        rows = result.rows if hasattr(result, 'rows') else []
        return TursoCursor(columns, rows)

    def executescript(self, sql):
        """Execute multiple SQL statements."""
        import libsql_client

        # Split on semicolons, filter empty
        statements = [s.strip() for s in sql.split(';') if s.strip()]

        async def _exec():
            async with libsql_client.create_client(
                url=TURSO_URL,
                auth_token=TURSO_TOKEN,
            ) as client:
                await client.batch(statements)

        _run_async(_exec())

    def commit(self):
        pass  # Turso auto-commits

    def close(self):
        pass  # No persistent connection to close


def get_db():
    if _use_turso():
        conn = TursoConnection()
        return conn
    else:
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
