"""Vercel serverless entry point — exposes the FastAPI app."""

import os
import shutil

# Copy bundled SQLite DB to /tmp on cold start (Vercel's deploy filesystem is read-only)
_SRC_DB = os.path.join(os.path.dirname(__file__), '..', 'data', 'kroger_sales.db')
_DST_DB = '/tmp/kroger_sales.db'

if os.path.exists(_SRC_DB) and not os.path.exists(_DST_DB):
    shutil.copy2(_SRC_DB, _DST_DB)

# Import the FastAPI app — Vercel looks for an `app` variable
from backend.app import app
