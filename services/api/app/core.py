"""Pure decision logic. Mirrors apps/mobile/src/core/index.ts; both are tested against packages/shared/vectors.json.
All thresholds are initial engineering values, not calibrated ones."""
from __future__ import annotations
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from math import asin, cos, erf, hypot, radians, sin, sqrt


def gps_quality(age_s: float, accuracy_m: float, interval_s: float = 5, on_route: bool = True) -> str:
    if age_s > 90:
        return "STALE"
    if not on_route or accuracy_m > 100:
        return "UNKNOWN"
    return "LIVE" if age_s <= max(15, 1.5 * interval_s) and accuracy_m <= 30 else "DEGRADED"


def eta_interval(mid: float, quality: str) -> dict | None:
    if quality in ("STALE", "UNKNOWN"):
        return None
    mid = max(0.0, mid)
    spread = (0.5 + 0.12 * mid) * (2.5 if quality == "DEGRADED" else 1)
    return {"lo": round(max(0.0, mid - spread), 1), "mid": round(mid, 1), "hi": round(mid + spread * 1.3, 1)}


def cdf(z: float) -> float:
    return 0.5 * (1 + erf(z / sqrt(2)))


def failure_risk(miss: float, late_given_boarded: float) -> float:
    return miss + (1 - miss) * late_given_boarded


@dataclass(frozen=True)
class Personal:
    prep: float
    walk: float
    safety: float


def trip_risk(leave_at: float, p: Personal, board_by: float, arrive: float, deadline: float, quality: str = "LIVE") -> dict:
    """Uncalibrated prior model with normal errors. Every time is in minutes on one clock."""
    w = 1 if quality == "LIVE" else 1.8
    ready_sd = hypot(0.25 * p.prep, 0.15 * p.walk, 2 * w)
    miss = 1 - cdf((board_by - (leave_at + p.prep + p.walk)) / ready_sd)
    late = 1 - cdf((deadline - arrive) / (max(3, 0.12 * (arrive - board_by)) * w))
    f = failure_risk(miss, late)
    return {"miss": miss, "late": late, "failure": f, "level": "low" if f < 0.2 else "medium" if f < 0.5 else "high", "calibrated": False}


def alarm_leads(p: Personal) -> list[float]:
    s1, s2 = p.prep + p.walk + p.safety, p.walk + p.safety
    return [s1, s2, 5 if s2 > 5 else max(1, s2 - 2)]


TRANSITIONS = {
    "waiting": {"qr_ok": "confirmed", "manual_request": "pending", "cancel": "cancelled", "bus_departed": "missed"},
    "pending": {"qr_ok": "confirmed", "manual_approve": "confirmed", "manual_reject": "waiting", "cancel": "cancelled"},
    "confirmed": {"temp_exit": "temp_exit", "complete": "completed"},
    "temp_exit": {"qr_ok": "confirmed", "complete": "completed"},
}
TERMINAL = {"completed", "cancelled", "missed"}


def next_journey(state: str, event: str) -> str:
    return TRANSITIONS.get(state, {}).get(event, state)


def fare(km, rate, minimum, discount) -> dict:
    q = lambda x: x.quantize(Decimal("0.01"), ROUND_HALF_UP)  # noqa: E731
    km, rate, minimum, discount = (Decimal(str(x)) for x in (km, rate, minimum, discount))
    base = q(max(minimum, km * rate))
    total = q(base * (1 - discount))
    return {"km": km, "base": base, "discount": base - total, "total": total}


def metres(a: tuple[float, float], b: tuple[float, float]) -> float:
    la1, lo1, la2, lo2 = map(radians, (*a, *b))
    h = sin((la2 - la1) / 2) ** 2 + cos(la1) * cos(la2) * sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371008.8 * asin(sqrt(h))


def project(p: tuple[float, float], stops: list[tuple[float, float, float]]) -> tuple[float, float]:
    """Returns (route km, metres off route) for the closest point on the stop-to-stop line. stops: (lat, lon, km)."""
    k = cos(radians(p[0]))
    best = (0.0, float("inf"))
    for (a, b, ka), (c, d, kc) in zip(stops, stops[1:]):
        ax, ay, cx, cy = b * k, a, d * k, c
        dx, dy = cx - ax, cy - ay
        t = max(0.0, min(1.0, ((p[1] * k - ax) * dx + (p[0] - ay) * dy) / ((dx * dx + dy * dy) or 1e-12)))
        off = metres(p, (ay + t * dy, (ax + t * dx) / k))
        if off < best[1]:
            best = (ka + t * (kc - ka), off)
    return best
