from __future__ import annotations

import asyncio
import json
import math
import random
from collections import deque
from datetime import datetime, timedelta
from typing import Deque, Dict, List, Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="EcoMind Smart Classroom API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Config / thresholds
# ---------------------------------------------------------------------------

CO2_SAFE_MIN = 400
CO2_SAFE_MAX = 1000
CO2_ALERT_THRESHOLD = 1000          # ppm — triggers "High CO2" alert
KG_CO2_PER_PPM_PER_TICK = 0.0008    # toy conversion: ppm-above-baseline -> kg captured
KG_CO2_PER_TREE_PER_YEAR = 21.0     # rough offset reference used for "trees equivalent"


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class Reading(BaseModel):
    timestamp: datetime
    co2_ppm: float
    temperature_c: float
    humidity_pct: float
    aqi: int
    estimated_o2_ml: float
    power_w: float


class DeviceStatus(BaseModel):
    name: str
    icon: str
    status: str          # "Active" | "Connected" | "Offline"
    detail: Optional[str] = None


class Alert(BaseModel):
    id: str
    level: str            # "good" | "warning" | "critical"
    title: str
    message: str
    timestamp: datetime


class EcoScoreBreakdown(BaseModel):
    air_quality: int
    energy_efficiency: int
    co2_reduction: int
    sustainability: int

    @property
    def overall(self) -> int:
        return round(
            (self.air_quality + self.energy_efficiency + self.co2_reduction + self.sustainability) / 4
        )


# ---------------------------------------------------------------------------
# In-memory rolling state (swap for a real time-series DB in production)
# ---------------------------------------------------------------------------

class ClassroomState:
    def __init__(self) -> None:
        self.readings: Deque[Reading] = deque(maxlen=7 * 24 * 60)  # last 7 days at 1/min
        self.alerts: List[Alert] = []
        self.last_calibration = datetime.utcnow() - timedelta(days=2)
        self.co2_emitted_today_kg = 0.0
        self.co2_captured_today_kg = 0.0
        self._seed_history()

    def _seed_history(self) -> None:
        """Pre-populate a believable last-7-days curve and a starting point."""
        now = datetime.utcnow()
        base = 650
        for i in range(7 * 24 * 60, 0, -1):
            t = now - timedelta(minutes=i)
            day_progress = (i % (24 * 60)) / (24 * 60)
            wave = 150 * math.sin(day_progress * math.pi * 2 - math.pi / 2)
            ppm = max(420, base + wave + random.uniform(-15, 15))
            self.readings.append(
                Reading(
                    timestamp=t,
                    co2_ppm=round(ppm, 1),
                    temperature_c=round(26 + math.sin(day_progress * 6.28) * 2 + random.uniform(-0.3, 0.3), 1),
                    humidity_pct=round(55 + math.cos(day_progress * 6.28) * 5 + random.uniform(-1, 1), 1),
                    aqi=int(max(10, min(80, 42 + random.uniform(-10, 10)))),
                    estimated_o2_ml=round(150 + random.uniform(-5, 15), 1),
                    power_w=round(15 + random.uniform(-3, 6), 1),
                )
            )

    def push_reading(self, r: Reading) -> None:
        self.readings.append(r)
        if r.co2_ppm > CO2_SAFE_MIN:
            self.co2_emitted_today_kg += (r.co2_ppm - CO2_SAFE_MIN) * KG_CO2_PER_PPM_PER_TICK
        self.co2_captured_today_kg += KG_CO2_PER_PPM_PER_TICK * 600  # ventilation/filtration baseline
        self._refresh_alerts(r)

    def _refresh_alerts(self, r: Reading) -> None:
        now = r.timestamp

        def add(level: str, title: str, message: str, alert_id: str):
            # avoid duplicate spam: drop if same id was raised in the last 5 min
            recent = [a for a in self.alerts if a.id == alert_id and (now - a.timestamp) < timedelta(minutes=5)]
            if not recent:
                self.alerts.insert(0, Alert(id=alert_id, level=level, title=title, message=message, timestamp=now))

        if r.co2_ppm > CO2_ALERT_THRESHOLD:
            add("critical", "High CO2 Alert", "CO2 level may increase above 1000 ppm in the next 30 minutes.", "high_co2")
        elif CO2_SAFE_MIN <= r.co2_ppm <= CO2_SAFE_MAX:
            add("good", "Good Air Quality", "CO2 level is within safe range.", "good_air")

        add("good", "System Optimal", "All systems are running efficiently.", "system_optimal")

        self.alerts = self.alerts[:30]

    # ---- derived metrics -------------------------------------------------

    def latest(self) -> Reading:
        return self.readings[-1]

    def history_last_n_minutes(self, minutes: int) -> List[Reading]:
        cutoff = self.readings[-1].timestamp - timedelta(minutes=minutes)
        return [r for r in self.readings if r.timestamp >= cutoff]

    def history_7_days_daily(self) -> List[Dict]:
        """Average CO2 per day for the last 7 days, for the line chart."""
        by_day: Dict[str, List[float]] = {}
        for r in self.readings:
            key = r.timestamp.strftime("%Y-%m-%d")
            by_day.setdefault(key, []).append(r.co2_ppm)
        days = list(by_day.items())[-7:]
        return [
            {"date": datetime.strptime(d, "%Y-%m-%d").strftime("%d %b"), "co2_ppm": round(sum(v) / len(v), 1)}
            for d, v in days
        ]

    def predict_next_30_min(self) -> Dict:
        """Simple linear-trend extrapolation over the last 30 minutes of data,
        as a stand-in for a trained forecasting model."""
        recent = self.history_last_n_minutes(30)
        if len(recent) < 2:
            latest = self.latest().co2_ppm
            return {"predicted_ppm": latest, "trend_pct": 0.0, "confidence": 70, "status": "Stable"}

        xs = list(range(len(recent)))
        ys = [r.co2_ppm for r in recent]
        n = len(xs)
        mean_x = sum(xs) / n
        mean_y = sum(ys) / n
        cov = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
        var = sum((x - mean_x) ** 2 for x in xs) or 1
        slope = cov / var

        predicted = ys[-1] + slope * 30
        trend_pct = ((predicted - ys[-1]) / ys[-1]) * 100 if ys[-1] else 0

        residuals = [y - (mean_y + slope * (x - mean_x)) for x, y in zip(xs, ys)]
        mse = sum(e ** 2 for e in residuals) / n
        confidence = max(60, min(98, round(98 - mse / 10)))

        status = "Good" if predicted <= 700 else "Moderate" if predicted <= 1000 else "High"
        return {
            "predicted_ppm": round(predicted, 0),
            "trend_pct": round(trend_pct, 1),
            "confidence": confidence,
            "status": status,
        }

    def device_status(self) -> List[DeviceStatus]:
        return [
            DeviceStatus(name="CO2 Sensor", icon="cloud", status="Active", detail=f"{self.latest().co2_ppm:.0f} ppm"),
            DeviceStatus(name="Wi-Fi Connection", icon="wifi", status="Connected"),
            DeviceStatus(name="Data Logging", icon="log", status="Active"),
            DeviceStatus(
                name="Last Calibration", icon="calibrate",
                status=f"{(datetime.utcnow() - self.last_calibration).days} days ago",
            ),
        ]

    def eco_score(self) -> EcoScoreBreakdown:
        latest = self.latest()
        air_quality = max(0, min(100, round(100 - (latest.aqi - 20))))
        energy_efficiency = max(0, min(100, round(100 - latest.power_w)))
        co2_reduction = max(0, min(100, round(100 - (latest.co2_ppm - CO2_SAFE_MIN) / 6)))
        sustainability = round((air_quality + energy_efficiency + co2_reduction) / 3 * 0.95)
        return EcoScoreBreakdown(
            air_quality=air_quality,
            energy_efficiency=energy_efficiency,
            co2_reduction=co2_reduction,
            sustainability=sustainability,
        )

    def trees_equivalent(self, kg: float) -> float:
        return round(kg / KG_CO2_PER_TREE_PER_YEAR, 2)


state = ClassroomState()

# ---------------------------------------------------------------------------
# WebSocket manager
# ---------------------------------------------------------------------------

class ConnectionManager:
    def __init__(self) -> None:
        self.active: List[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.active:
            self.active.remove(ws)

    async def broadcast(self, payload: dict) -> None:
        dead = []
        for ws in self.active:
            try:
                await ws.send_text(json.dumps(payload, default=str))
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()

# ---------------------------------------------------------------------------
# REST endpoints — one per dashboard widget, plus a combined /api/dashboard
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    return {"status": "ok", "service": "EcoMind Smart Classroom API"}


@app.get("/api/live")
def get_live():
    """Top KPI cards: CO2, Temperature, Humidity, AQI, Estimated O2, Power."""
    latest = state.latest()
    prev_day = [r for r in state.readings if r.timestamp <= latest.timestamp - timedelta(hours=24)]
    prev = prev_day[-1] if prev_day else latest

    def pct_change(curr, old):
        return round(((curr - old) / old) * 100, 1) if old else 0.0

    return {
        "timestamp": latest.timestamp,
        "co2_ppm": round(latest.co2_ppm),
        "co2_status": "Good" if latest.co2_ppm <= CO2_SAFE_MAX else "High",
        "co2_change_pct": pct_change(latest.co2_ppm, prev.co2_ppm),
        "temperature_c": latest.temperature_c,
        "temperature_change_c": round(latest.temperature_c - prev.temperature_c, 1),
        "humidity_pct": latest.humidity_pct,
        "humidity_change_pct": round(latest.humidity_pct - prev.humidity_pct, 1),
        "aqi": latest.aqi,
        "aqi_status": "Good" if latest.aqi <= 50 else "Moderate",
        "aqi_change": round(latest.aqi - prev.aqi),
        "estimated_o2_ml": round(latest.estimated_o2_ml),
        "power_w": latest.power_w,
    }


@app.get("/api/co2-overview")
def get_co2_overview():
    latest = state.latest()
    net_reduction = round(state.co2_captured_today_kg - state.co2_emitted_today_kg, 2)
    return {
        "co2_ppm": round(latest.co2_ppm),
        "status": "Good" if CO2_SAFE_MIN <= latest.co2_ppm <= CO2_SAFE_MAX else "High",
        "safe_range": {"min": CO2_SAFE_MIN, "max": CO2_SAFE_MAX},
        "co2_captured_today_kg": round(state.co2_captured_today_kg, 2),
        "co2_emitted_today_kg": round(state.co2_emitted_today_kg, 2),
        "estimated_co2_reduction_kg": round(state.co2_captured_today_kg, 2),
        "net_co2_reduction_kg": net_reduction,
        "system_efficiency_pct": 89,
        "carbon_saved_kg": max(0, net_reduction),
        "trees_equivalent": state.trees_equivalent(max(0, net_reduction)),
    }


@app.get("/api/history/7days")
def get_history_7days():
    return state.history_7_days_daily()


@app.get("/api/devices")
def get_devices():
    return [d.model_dump() for d in state.device_status()]


@app.get("/api/prediction")
def get_prediction():
    return state.predict_next_30_min()


@app.get("/api/alerts")
def get_alerts(limit: int = 10):
    return [a.model_dump() for a in state.alerts[:limit]]


@app.get("/api/eco-score")
def get_eco_score():
    s = state.eco_score()
    return {**s.model_dump(), "overall": s.overall}


@app.get("/api/dashboard")
def get_dashboard():
    """Single combined payload — handy for first paint / initial load."""
    s = state.eco_score()
    return {
        "live": get_live(),
        "co2_overview": get_co2_overview(),
        "history_7days": get_history_7days(),
        "devices": get_devices(),
        "prediction": get_prediction(),
        "alerts": get_alerts(),
        "eco_score": {**s.model_dump(), "overall": s.overall},
    }


@app.websocket("/ws/live")
async def websocket_live(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(ws)


# ---------------------------------------------------------------------------
# Sensor simulator — replace with real ingestion in production
# ---------------------------------------------------------------------------

async def _simulate_tick():
    drift = 0.0
    while True:
        latest = state.latest()
        drift += random.uniform(-8, 9)
        drift = max(-200, min(350, drift))
        ppm = max(420, 650 + drift + random.uniform(-5, 5))

        reading = Reading(
            timestamp=datetime.utcnow(),
            co2_ppm=round(ppm, 1),
            temperature_c=round(27.8 + random.uniform(-0.3, 0.3), 1),
            humidity_pct=round(58 + random.uniform(-1.5, 1.5), 1),
            aqi=int(max(15, min(90, 42 + random.uniform(-6, 6)))),
            estimated_o2_ml=round(160 + random.uniform(-4, 8), 1),
            power_w=round(18 + random.uniform(-2, 3), 1),
        )
        state.push_reading(reading)
        await manager.broadcast({"event": "dashboard_update", "data": get_dashboard()})
        await asyncio.sleep(5)


@app.on_event("startup")
async def start_simulator():
    asyncio.create_task(_simulate_tick())