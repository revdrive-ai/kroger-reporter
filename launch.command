#!/bin/bash
cd "$(dirname "$0")"
mkdir -p data
echo "Starting Kroger Sales Reporter..."
echo ""
echo "The application will open in your browser at http://localhost:8501"
echo "Close this window to stop the server."
echo ""
pip3 install -r backend/requirements.txt --quiet 2>/dev/null
cd frontend && npm install --silent 2>/dev/null && npm run build --silent 2>/dev/null && cd ..
python3 -m uvicorn backend.app:app --host 127.0.0.1 --port 8501
