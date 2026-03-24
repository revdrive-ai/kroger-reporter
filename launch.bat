@echo off
cd /d "%~dp0"
if not exist data mkdir data
echo Starting Kroger Sales Reporter...
echo.
echo The application will open in your browser at http://localhost:8501
echo Close this window to stop the server.
echo.
pip install -r backend/requirements.txt --quiet 2>nul
cd frontend && npm install --silent 2>nul && npm run build --silent 2>nul && cd ..
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8501
