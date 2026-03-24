# Kroger Sales Reporter

Local web app for analyzing Kroger Sherlock Enterprise Matrix data — Brand YoY, Market Share, and Brand Trends reports.

## Prerequisites

- **Python 3.9+** — [python.org](https://www.python.org/downloads/)
- **Node.js 18+** — [nodejs.org](https://nodejs.org/)

## Quick Start

**Mac:** Double-click `launch.command`
**Windows:** Double-click `launch.bat`

The script installs dependencies, builds the frontend, and opens the app at **http://localhost:8501**.

## Importing Data

1. Export an **Enterprise Matrix** CSV from Kroger Sherlock
2. Go to the **Import** page in the app
3. Upload the CSV — it will parse weeks, brands, segments, and UPC-level sales data
4. Navigate to the report tabs to view Brand YoY, Brand Trends, and Market Share

## Manual Setup (if launch scripts don't work)

```bash
# Install Python dependencies
pip3 install -r backend/requirements.txt

# Install and build frontend
cd frontend
npm install
npm run build
cd ..

# Start the server
python3 -m uvicorn backend.app:app --host 127.0.0.1 --port 8501
```

## Project Structure

```
backend/          Python FastAPI backend
  app.py          API routes
  importer.py     CSV parser
  database.py     SQLite database
  reports.py      Report queries and analysis
frontend/         React frontend (Vite + Tailwind)
  src/components/ Report components
data/             SQLite database (created on first import)
launch.command    Mac launcher
launch.bat        Windows launcher
```
