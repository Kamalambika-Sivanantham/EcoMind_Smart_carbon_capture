# EcoMind — Smart Classroom Dashboard

## What changed in this update
1. **Multi-page navigation** — every sidebar link now opens its own page with content relevant to that section:
   `dashboard.html`, `co2-monitoring.html`, `air-quality.html`, `devices.html`, `ai-prediction.html`,
   `alerts.html`, `analytics.html`, `reports.html`, `settings.html`.
2. **Removed features** — *Current Power*, *Estimated O2*, and *Energy Saved* were removed from the UI and
   from all frontend JS logic. (The backend model still tracks power/O2 internally because `power_w` also
   feeds the existing Eco Score energy-efficiency calculation — that endpoint was left untouched.)
3. **Preserved features** — CO₂ Monitoring, Temperature, Humidity, Air Quality Index, CO₂ Overview,
   7-Day CO₂ history charts, Device Status, AI Prediction, Alerts & Notifications, Eco Score, and all
   Chart.js visualizations continue to work exactly as before.
4. **Backend** — `backend/main.py` is unmodified. All existing REST endpoints and the `/ws/live` WebSocket
   still work as-is, so the frontend remains fully compatible with the current FastAPI backend.

## Project structure
```
backend/
  main.py            FastAPI backend (unchanged)
  requirements.txt
frontend/
  index.html         redirects to dashboard.html
  dashboard.html
  co2-monitoring.html
  air-quality.html
  devices.html
  ai-prediction.html
  alerts.html
  analytics.html
  reports.html
  settings.html
  css/styles.css      shared styles (same visual design as before)
  js/common.js         shared helpers (API base, sidebar system status)
  js/<page>.js          per-page logic
```

## Running it

### 1. Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
The API will be available at `http://localhost:8000` (CORS is open to all origins).

### 2. Frontend
Just open `frontend/dashboard.html` in a browser, or serve the folder:
```bash
cd frontend
python -m http.server 8080
```
Then visit `http://localhost:8080/dashboard.html`.

By default the frontend calls the backend at `http://localhost:8000`. If your backend runs elsewhere,
open the **Settings** page in the dashboard and update the "API Base URL" field — it's saved to the
browser and used on every page.
