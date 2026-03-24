import os
import webbrowser
import threading

from fastapi import FastAPI, UploadFile, File, Query, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse

from .importer import import_csv
from .reports import get_brand_yoy, get_market_share, get_brand_trends, get_status, get_import_history, get_rbp_groups, get_promotions_analysis, get_promo_interaction

app = FastAPI(title="Kroger Sales Reporter")


@app.post("/api/import")
async def import_data(file: UploadFile = File(...)):
    try:
        result = import_csv(file.file, file.filename)
        return JSONResponse(content=result)
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)


@app.get("/api/reports/brand-yoy")
async def brand_yoy_report(group_by: str = Query("brand", pattern="^(brand|segment)$")):
    return get_brand_yoy(group_by)


@app.get("/api/reports/market-share")
async def market_share_report():
    return get_market_share()


@app.get("/api/reports/brand-trends")
async def brand_trends_report():
    return get_brand_trends()


@app.get("/api/status")
async def status():
    return get_status()


@app.get("/api/reports/rbp-groups")
async def rbp_groups():
    return get_rbp_groups()


@app.get("/api/reports/promotions")
async def promotions_report(
    rbp_group: str = Query(...),
    weeks: int = Query(13, ge=1, le=208),
    threshold: float = Query(7.0, ge=0, le=100),
):
    return get_promotions_analysis(rbp_group, weeks, threshold)


@app.get("/api/reports/promo-interaction")
async def promo_interaction_report(
    group1: str = Query(...),
    group2: str = Query(None),
    group3: str = Query(None),
    weeks: int = Query(13, ge=1, le=208),
    threshold: float = Query(7.0, ge=0, le=100),
):
    return get_promo_interaction(group1, group2, group3, weeks, threshold)


@app.get("/api/import-history")
async def import_history():
    return get_import_history()


# Mount frontend static files (built React app) — skip on Vercel (handled by vercel.json)
if not os.environ.get("VERCEL"):
    frontend_dist = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend", "dist")
    if os.path.isdir(frontend_dist):
        # Serve static assets (JS, CSS, images) from dist/assets
        assets_dir = os.path.join(frontend_dist, "assets")
        if os.path.isdir(assets_dir):
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        # SPA catch-all: serve index.html for any non-API route
        @app.get("/{full_path:path}")
        async def spa_fallback(request: Request, full_path: str):
            index_file = os.path.join(frontend_dist, "index.html")
            if os.path.isfile(index_file):
                return FileResponse(index_file)
            return JSONResponse({"detail": "Not Found"}, status_code=404)

    @app.on_event("startup")
    async def open_browser():
        def _open():
            webbrowser.open("http://localhost:8501")
        threading.Timer(1.5, _open).start()
