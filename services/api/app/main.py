from __future__ import annotations
import asyncio, hashlib, hmac, json, os, secrets, time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from . import core
from .db import (AlarmEvent, AuditLog, AuthSession, Base, BoardingEvent, Complaint, CurrentLocation, FarePolicy, GpsLog, Incident,
                 Institution, Journey, Payment, ResearchConsent, Route, SessionLocal, Trip, User, Vehicle, engine, migrate, now, uid)

ACCESS, REFRESH, QR_SECONDS = timedelta(minutes=30), timedelta(days=30), 60
ARRIVE_M, OFF_ROUTE_M, MAX_KMH = 80, 300, 130
QR_SECRET = os.environ.get("QR_SECRET") or secrets.token_hex(32)
ph = PasswordHasher()
DUMMY = ph.hash("no such user")
digest = lambda t: hashlib.sha256(t.encode()).hexdigest()  # noqa: E731


@asynccontextmanager
async def lifespan(_: FastAPI):
    if os.environ.get("ENV") == "production" and not os.environ.get("QR_SECRET"):
        raise RuntimeError("QR_SECRET must be set in production")
    migrate()
    yield


PRODUCTION = os.environ.get("ENV") == "production"
app = FastAPI(title="AI-BTLAS API", version="0.1.0", lifespan=lifespan, **(dict(docs_url=None, redoc_url=None, openapi_url=None) if PRODUCTION else {}))
api = APIRouter(prefix="/api/v1")


def db():
    with SessionLocal() as s:
        yield s


DB = Annotated[Session, Depends(db)]


def fail(code: int, key: str):
    raise HTTPException(code, key)


def by_token(s: Session, token: str) -> AuthSession | None:
    a = s.scalar(select(AuthSession).where(AuthSession.access == digest(token)))
    return a if a and not a.revoked and a.access_until > now() and a.user.status == "active" else None


def auth(s: DB, authorization: Annotated[str, Header()] = "") -> AuthSession:
    a = by_token(s, authorization.removeprefix("Bearer ")) or fail(401, "not_signed_in")
    if a.old_refresh:  # The phone has the new tokens, so the earlier refresh token is finished.
        a.old_refresh = None
        s.commit()
    return a


Auth = Annotated[AuthSession, Depends(auth)]


def need(*roles: str):
    def dep(a: Auth) -> User:
        return a.user if a.user.role in roles else fail(403, "wrong_role")
    return Annotated[User, Depends(dep)]


Student, Driver, Admin, Anyone = need("student"), need("driver"), need("admin"), need("student", "driver", "admin")


def audit(s: Session, u: User, action: str, target: str = "", detail: str = ""):
    s.add(AuditLog(institution_id=u.institution_id, actor_id=u.id, action=action, target=target, detail=detail))


class In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# ---- accounts -------------------------------------------------------------
class Register(In):
    institution_code: str
    member_id: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=128)


class Login(In):
    email: str
    password: str = Field(max_length=128)
    device: str = Field("", max_length=120)


attempts: dict[str, deque] = defaultdict(deque)


def throttle(key: str, limit: int = 8, window: int = 300):
    t = time.monotonic()
    if len(attempts) > 5000:
        for k in [k for k, v in attempts.items() if not v or v[-1] < t - 900]:
            del attempts[k]
    q = attempts[key]
    while q and q[0] < t - window:
        q.popleft()
    if len(q) >= limit:
        fail(429, "too_many_attempts")
    q.append(t)


def issue(s: Session, a: AuthSession) -> dict:
    access, refresh = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    a.old_refresh, a.rotated_at = a.refresh, now()
    a.access, a.refresh, a.access_until, a.refresh_until = digest(access), digest(refresh), now() + ACCESS, now() + REFRESH
    s.commit()
    return {"access_token": access, "refresh_token": refresh, "expires_in": int(ACCESS.total_seconds()), "role": a.user.role}


@api.post("/auth/register", status_code=201)
def register(b: Register, s: DB):
    """Creates students only. Nobody can register as a driver or an administrator."""
    throttle("register", 30)
    inst = s.scalar(select(Institution).where(Institution.code == b.institution_code)) or fail(404, "institution_not_found")
    s.add(User(institution_id=inst.id, role="student", status="pending", email=b.email.lower(), member_id=b.member_id, name=b.name, password=ph.hash(b.password)))
    try:
        s.commit()
    except IntegrityError:
        fail(409, "already_registered")
    return {"status": "pending"}


@api.post("/auth/login")
def login(b: Login, s: DB):
    throttle(b.email.lower())
    u = s.scalar(select(User).where(User.email == b.email.lower()))
    try:
        ph.verify(u.password if u else DUMMY, b.password)
    except Argon2Error:
        fail(401, "wrong_details")
    if not u:
        fail(401, "wrong_details")
    if u.status != "active":
        fail(403, f"account_{u.status}")
    attempts.pop(b.email.lower(), None)
    a = AuthSession(user=u, device=b.device, access=uid(), refresh=uid(), access_until=now(), refresh_until=now())
    s.add(a)
    return issue(s, a)


class RefreshIn(In):
    refresh_token: str


@api.post("/auth/refresh")
def refresh(b: RefreshIn, s: DB):
    d = digest(b.refresh_token)
    a = s.scalar(select(AuthSession).where((AuthSession.refresh == d) | ((AuthSession.old_refresh == d) & (AuthSession.rotated_at > now() - timedelta(minutes=2)))).with_for_update())
    if not a or a.revoked or a.refresh_until < now() or a.user.status != "active":
        fail(401, "not_signed_in")
    return issue(s, a)


@api.post("/auth/logout", status_code=204)
def logout(a: Auth, s: DB, everywhere: bool = False):
    for x in s.scalars(select(AuthSession).where(AuthSession.user_id == a.user_id)) if everywhere else [a]:
        x.revoked = True
    s.commit()


class PasswordIn(In):
    current: str = Field(max_length=128)
    new: str = Field(min_length=10, max_length=128)


@api.post("/auth/password", status_code=204)
def change_password(b: PasswordIn, a: Auth, s: DB):
    """Signs out every other device, in case the old password was known to someone."""
    throttle(f"password:{a.user_id}", 5)
    try:
        ph.verify(a.user.password, b.current)
    except Argon2Error:
        fail(403, "wrong_password")
    a.user.password = ph.hash(b.new)
    for x in s.scalars(select(AuthSession).where(AuthSession.user_id == a.user_id, AuthSession.id != a.id)):
        x.revoked = True
    audit(s, a.user, "password_changed", a.user_id)
    s.commit()


@api.get("/auth/sessions")
def sessions(a: Auth, s: DB):
    return [{"id": x.id, "device": x.device, "current": x.id == a.id} for x in s.scalars(select(AuthSession).where(AuthSession.user_id == a.user_id, AuthSession.revoked.is_(False), AuthSession.refresh_until > now()))]


@api.get("/users/me")
def me(u: Anyone):
    return {"id": u.id, "name": u.name, "email": u.email, "member_id": u.member_id, "role": u.role}


@api.delete("/users/me", status_code=202)
def delete_me(u: Anyone, s: DB):
    u.status = "deletion_requested"
    for a in s.scalars(select(AuthSession).where(AuthSession.user_id == u.id)):
        a.revoked = True
    audit(s, u, "deletion_requested", u.id)
    s.commit()
    return {"status": u.status}


# ---- routes, trips and location ------------------------------------------
def trip_for(s: Session, u: User, trip_id: str, lock: bool = False) -> Trip:
    q = select(Trip).where(Trip.id == trip_id, Trip.institution_id == u.institution_id)
    t = s.scalar(q.with_for_update() if lock else q) or fail(404, "trip_not_found")
    if u.role == "driver" and t.driver_id != u.id:
        fail(403, "not_your_trip")
    return t


def stop_time(t: Trip, pos: int) -> datetime:
    return t.departs_at + timedelta(minutes=t.route.stops[pos].minutes)


def occupancy(s: Session, t: Trip) -> dict:
    rows = s.execute(select(Journey.state, Journey.from_pos, func.count()).where(Journey.trip_id == t.id).group_by(Journey.state, Journey.from_pos)).all()
    waiting = [sum(n for st, p, n in rows if p == i and st in ("waiting", "pending")) for i in range(len(t.route.stops))]
    onboard = sum(n for st, _, n in rows if st == "confirmed")
    return {"capacity": t.vehicle.capacity, "onboard": onboard, "free": max(0, t.vehicle.capacity - onboard), "waiting": waiting, "temporarily_off": sum(n for st, _, n in rows if st == "temp_exit")}


def location(s: Session, t: Trip) -> dict:
    cur = s.get(CurrentLocation, t.id) if t.status in ("active", "paused") else None
    if not cur:
        return {"quality": "UNKNOWN", "lat": None, "lon": None, "at_stop": None, "recorded_at": None}
    f = cur.fix
    age = (now() - f.recorded_at).total_seconds()
    q = core.gps_quality(age, f.accuracy, f.interval_s, f.off_route_m <= OFF_ROUTE_M)
    at = None
    if q == "LIVE":
        last = s.scalars(select(GpsLog).where(GpsLog.trip_id == t.id, GpsLog.review.is_(False)).order_by(GpsLog.recorded_at.desc()).limit(2)).all()
        for x in t.route.stops:
            if len(last) == 2 and all(core.metres((g.lat, g.lon), (x.lat, x.lon)) <= ARRIVE_M for g in last):
                at = x.position
    return {"quality": q, "lat": f.lat, "lon": f.lon, "accuracy": f.accuracy, "speed": f.speed, "km": round(f.km, 2), "age_s": round(age, 1), "recorded_at": f.recorded_at, "at_stop": at}


def eta(s: Session, t: Trip, pos: int) -> dict:
    """Remaining distance over recent progress; the timetable is returned separately and labelled as such."""
    loc, sched = location(s, t), stop_time(t, pos)
    out = {"stop": pos, "scheduled": sched, "quality": loc["quality"], "source": "schedule", "eta": None, "arrived": loc["at_stop"] == pos}
    if loc["quality"] in ("LIVE", "DEGRADED") and t.status == "active":
        stops = t.route.stops
        rem = stops[pos].km - loc["km"]
        if rem < -0.15:
            return {**out, "source": "gps", "passed": True}
        first = s.scalar(select(GpsLog).where(GpsLog.trip_id == t.id, GpsLog.review.is_(False), GpsLog.recorded_at >= loc["recorded_at"] - timedelta(minutes=10)).order_by(GpsLog.recorded_at).limit(1))
        hours = (loc["recorded_at"] - first.recorded_at).total_seconds() / 3600
        pace = stops[-1].km / max(1, stops[-1].minutes) * 60
        # Under five minutes of history a normal stop looks like a jam, so the timetable pace is used alone.
        kmh = 0.5 * max(3.0, (loc["km"] - first.km) / hours) + 0.5 * pace if hours > 5 / 60 else pace
        out.update(source="gps", eta=core.eta_interval(max(0.0, rem) / kmh * 60, loc["quality"]))
    return out


def traffic(s: Session, r: Route) -> list[dict]:
    """Speed of our own buses between stops in the last 20 minutes against the timetable. No recent bus means unknown."""
    rows = s.execute(select(GpsLog.trip_id, GpsLog.km, GpsLog.recorded_at).join(Trip).where(Trip.route_id == r.id, GpsLog.review.is_(False), GpsLog.off_route_m <= OFF_ROUTE_M, GpsLog.recorded_at > now() - timedelta(minutes=20)).order_by(GpsLog.trip_id, GpsLog.recorded_at)).all()
    out = []
    for a, b in zip(r.stops, r.stops[1:]):
        km = hours = 0.0
        for x, y in zip(rows, rows[1:]):
            gap = (y.recorded_at - x.recorded_at).total_seconds()
            if x.trip_id == y.trip_id and a.km <= x.km < b.km and 0 < gap <= 60:
                km, hours = km + max(0.0, y.km - x.km), hours + gap / 3600
        usual = (b.km - a.km) / max(1, b.minutes - a.minutes) * 60
        v = km / hours if hours > 2 / 60 else None
        out.append({"from": a.position, "kmh": v and round(v, 1), "level": "unknown" if v is None else "free" if v >= 0.8 * usual else "moderate" if v >= 0.5 * usual else "heavy"})
    return out


@api.get("/routes")
def routes(u: Anyone, s: DB):
    return [{"id": r.id, "name": r.name, "direction": r.direction, "line": json.loads(r.line), "traffic": traffic(s, r), "stops": [{"position": x.position, "name_bn": x.name_bn, "name_en": x.name_en, "lat": x.lat, "lon": x.lon, "km": x.km, "minutes": x.minutes} for x in r.stops]} for r in s.scalars(select(Route).where(Route.institution_id == u.institution_id))]


def close_trip(s: Session, t: Trip, status: str):
    """Leaves no journey open: riders on board are completed, everyone else is released."""
    for j in s.scalars(select(Journey).where(Journey.trip_id == t.id, Journey.state.not_in(core.TERMINAL))):
        if j.state in ("confirmed", "temp_exit"):
            j.state, j.completed_at = "completed", now()
        else:
            j.state = "missed" if status == "ended" else "cancelled"
    t.status = status


def sweep(s: Session, institution_id: str):
    """Closes trips nobody started within two hours, and trips left running without any position for six hours."""
    old = s.scalars(select(Trip).where(Trip.institution_id == institution_id, Trip.departs_at < now() - timedelta(hours=2), Trip.status.in_(("scheduled", "active", "paused")))).all()
    for t in old:
        cur = s.get(CurrentLocation, t.id)
        if t.status == "scheduled":
            close_trip(s, t, "cancelled")
        elif max(t.departs_at, cur.recorded_at if cur else t.departs_at) < now() - timedelta(hours=6):
            close_trip(s, t, "ended")
    if s.dirty:
        s.commit()


def trip_out(s: Session, t: Trip) -> dict:
    return {"id": t.id, "bus": t.vehicle.number, "route_id": t.route_id, "departs_at": t.departs_at, "status": t.status, "occupancy": occupancy(s, t)}


@api.get("/schedules")
def schedules(u: Anyone, s: DB, hours: Annotated[int, Field(ge=1, le=48)] = 24):
    sweep(s, u.institution_id)
    q = select(Trip).where(Trip.institution_id == u.institution_id, Trip.departs_at.between(now() - timedelta(hours=4), now() + timedelta(hours=hours))).order_by(Trip.departs_at)
    return [{**trip_out(s, t), "location": location(s, t)} for t in s.scalars(q.where(Trip.driver_id == u.id) if u.role == "driver" else q)]


class Fix(In):
    event_id: str = Field(min_length=8, max_length=64)
    seq: int = Field(ge=0)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    accuracy: float = Field(ge=0, le=5000)
    speed: float | None = Field(None, ge=0, le=300)
    heading: float | None = Field(None, ge=0, le=360)
    interval_s: float = Field(5, ge=1, le=60)
    recorded_at: AwareDatetime


class Fixes(In):
    fixes: list[Fix] = Field(min_length=1, max_length=200)


sign = lambda *x: hmac.new(QR_SECRET.encode(), "|".join(map(str, x)).encode(), hashlib.sha256).hexdigest()  # noqa: E731


@api.post("/trips/{trip_id}/upload-token")
def upload_token(trip_id: str, u: Driver, s: DB):
    """Lets the phone's location service send points for this trip only, without holding the driver's sign-in."""
    t = trip_for(s, u, trip_id)
    if t.status not in ("active", "paused"):
        fail(409, f"trip_is_{t.status}")
    exp = int(time.time()) + 12 * 3600
    return {"token": f"{exp}.{sign('upload', t.id, u.id, exp)}"}


def uploader(trip_id: str, s: DB, authorization: Annotated[str, Header()] = "", x_trip_token: Annotated[str, Header()] = "") -> User:
    if x_trip_token:
        exp, _, sig = x_trip_token.partition(".")
        t = s.get(Trip, trip_id)
        d = t and s.get(User, t.driver_id)
        if d and d.status == "active" and exp.isdigit() and int(exp) > time.time() and hmac.compare_digest(sig, sign("upload", t.id, d.id, exp)):
            return d
        fail(401, "not_signed_in")
    u = auth(s, authorization).user
    return u if u.role == "driver" else fail(403, "wrong_role")


@api.post("/trips/{trip_id}/positions/batch")
def positions(trip_id: str, b: Fixes, u: Annotated[User, Depends(uploader)], s: DB):
    """Accepts queued points after an outage. Repeats are ignored and an older point never replaces a newer one."""
    t = trip_for(s, u, trip_id, lock=True)
    if t.status not in ("active", "paused"):
        fail(409, f"trip_is_{t.status}")
    line = [tuple(x) for x in json.loads(t.route.line)] or [(x.lat, x.lon, x.km) for x in t.route.stops]
    cur = s.get(CurrentLocation, t.id)
    known = set(s.scalars(select(GpsLog.event_id).where(GpsLog.event_id.in_([f.event_id for f in b.fixes]))))
    res = {"accepted": 0, "duplicate": 0, "rejected": 0, "review": 0}
    for f in sorted(b.fixes, key=lambda x: x.recorded_at):
        if f.event_id in known:
            res["duplicate"] += 1
            continue
        known.add(f.event_id)
        if f.recorded_at > now() + timedelta(seconds=60) or f.recorded_at < now() - timedelta(hours=12) or (f.lat == 0 and f.lon == 0):
            res["rejected"] += 1
            continue
        km, off = core.project((f.lat, f.lon), line)
        prev = s.scalar(select(GpsLog).where(GpsLog.trip_id == t.id, GpsLog.recorded_at < f.recorded_at, GpsLog.review.is_(False)).order_by(GpsLog.recorded_at.desc()).limit(1))
        jump = False
        if prev:
            h = max(1.0, (f.recorded_at - prev.recorded_at).total_seconds()) / 3600
            jump = max(0.0, core.metres((prev.lat, prev.lon), (f.lat, f.lon)) - prev.accuracy - f.accuracy) / 1000 / h > MAX_KMH
        s.add(GpsLog(trip_id=t.id, km=km, off_route_m=off, review=jump, **f.model_dump()))
        s.flush()
        res["review" if jump else "accepted"] += 1
        if not jump and (cur is None or f.recorded_at > cur.recorded_at):
            if cur is None:
                cur = CurrentLocation(trip_id=t.id, event_id=f.event_id, recorded_at=f.recorded_at)
                s.add(cur)
            cur.event_id, cur.recorded_at = f.event_id, f.recorded_at
    s.commit()
    return res


@api.post("/trips/{trip_id}/{action}")
def drive(trip_id: str, action: Literal["start", "pause", "resume", "end"], u: Driver, s: DB, everyone_off: bool = False):
    """Ending asks once about riders who never confirmed getting off. With everyone_off the driver confirms it for them."""
    t = trip_for(s, u, trip_id, lock=True)
    src, dst = {"start": ({"scheduled"}, "active"), "pause": ({"active"}, "paused"), "resume": ({"paused"}, "active"), "end": ({"active", "paused"}, "ended")}[action]
    if t.status == dst:
        return trip_out(s, t)
    if t.status not in src:
        fail(409, f"trip_is_{t.status}")
    if action == "start" and s.scalar(select(Trip.id).where(Trip.driver_id == u.id, Trip.status.in_(("active", "paused")))):
        fail(409, "another_trip_is_active")
    if action == "start" and t.departs_at > now() + timedelta(hours=3):
        fail(409, "too_early")
    if action == "end":
        left = s.scalar(select(func.count()).select_from(Journey).where(Journey.trip_id == t.id, Journey.state.in_(("confirmed", "temp_exit", "pending"))))
        if left and not everyone_off:
            fail(409, "passengers_unresolved")
        if left:
            audit(s, u, "trip_end_confirmed_everyone_off", t.id, str(left))
        close_trip(s, t, "ended")
    t.status = dst
    audit(s, u, f"trip_{action}", t.id)
    s.commit()
    return trip_out(s, t)


@api.get("/trips/{trip_id}")
def one_trip(trip_id: str, u: Anyone, s: DB):
    t = trip_for(s, u, trip_id)
    return {**trip_out(s, t), "location": location(s, t)}


@api.get("/trips/{trip_id}/eta")
def trip_eta(trip_id: str, stop: int, u: Anyone, s: DB):
    t = trip_for(s, u, trip_id)
    return eta(s, t, stop) if 0 <= stop < len(t.route.stops) else fail(422, "no_such_stop")


# ---- journeys --------------------------------------------------------------
@api.get("/journeys/options")
def journey_options(u: Student, s: DB, route_id: str, from_pos: int, to_pos: int, deadline: AwareDatetime, prep: float = 5, walk: float = 7, safety: float = 3):
    r = s.scalar(select(Route).where(Route.id == route_id, Route.institution_id == u.institution_id)) or fail(404, "route_not_found")
    if not 0 <= from_pos < to_pos < len(r.stops) or min(prep, walk, safety) < 0 or max(prep, walk, safety) > 180:
        fail(422, "bad_stops_or_times")
    t0, p = now(), core.Personal(prep, walk, safety)
    m = lambda d: (d - t0).total_seconds() / 60  # noqa: E731
    out = []
    for t in s.scalars(select(Trip).where(Trip.route_id == r.id, Trip.status.in_(("scheduled", "active")), Trip.departs_at.between(t0 - timedelta(hours=4), t0 + timedelta(hours=24))).order_by(Trip.departs_at)):
        board, arrive = m(stop_time(t, from_pos)), m(stop_time(t, to_pos))
        e = eta(s, t, from_pos)
        if e.get("passed"):
            continue
        if e["eta"]:
            arrive, board = arrive + e["eta"]["mid"] - board, e["eta"]["mid"]
        if board < 0:
            continue
        risk = core.trip_risk(max(0, board - prep - walk - safety), p, board + 1, arrive, m(deadline), "LIVE" if e["source"] == "schedule" else e["quality"])
        out.append({"trip": trip_out(s, t), "boards_at": t0 + timedelta(minutes=board), "arrives_at": t0 + timedelta(minutes=arrive), "source": e["source"], "risk": risk})
    best = min((o["risk"]["failure"] for o in out), default=None)
    for o in out:
        o["suggested"] = o["risk"]["failure"] == best and o["risk"]["level"] != "high"
    return {"alarm_leads_min": core.alarm_leads(p), "options": out}


class Interest(In):
    trip_id: str
    from_pos: int = Field(ge=0)
    to_pos: int = Field(ge=1)


def journey_out(j: Journey) -> dict:
    return {"id": j.id, "trip_id": j.trip_id, "from_pos": j.from_pos, "to_pos": j.to_pos, "state": j.state, "boarded_at": j.boarded_at, "completed_at": j.completed_at}


@api.post("/interests")
def choose(b: Interest, u: Student, s: DB):
    """Choosing another bus releases the earlier wait, so one student never waits for two."""
    s.scalar(select(User).where(User.id == u.id).with_for_update())
    t = trip_for(s, u, b.trip_id)
    if t.status not in ("scheduled", "active") or not b.from_pos < b.to_pos < len(t.route.stops):
        fail(409, "trip_not_available")
    mine = s.scalars(select(Journey).where(Journey.student_id == u.id, Journey.state.not_in(core.TERMINAL))).all()
    if any(j.state in ("confirmed", "temp_exit") for j in mine):
        fail(409, "already_travelling")
    for j in mine:
        if j.trip_id != t.id:
            j.state = "cancelled"
    j = s.scalar(select(Journey).where(Journey.trip_id == t.id, Journey.student_id == u.id))
    if j and j.state in ("completed", "missed"):
        fail(409, f"journey_{j.state}")
    if not j:
        j = Journey(trip_id=t.id, student_id=u.id, from_pos=b.from_pos, to_pos=b.to_pos)
        s.add(j)
    elif j.state != "pending":
        j.state, j.from_pos, j.to_pos = "waiting", b.from_pos, b.to_pos
    s.commit()
    return journey_out(j)


@api.get("/journeys")
def my_journeys(u: Student, s: DB):
    return [journey_out(j) for j in s.scalars(select(Journey).where(Journey.student_id == u.id).order_by(Journey.created_at.desc()).limit(100))]


def qr_sign(trip_id: str, exp: int) -> str:
    return hmac.new(QR_SECRET.encode(), f"{trip_id}|{exp}".encode(), hashlib.sha256).hexdigest()[:32]


def board_code(trip_id: str, slot: int) -> str:
    """Six digits shown on the driver's phone, for riders whose camera cannot scan. Changes every minute."""
    return f"{int(sign('code', trip_id, slot), 16) % 1_000_000:06d}"


@api.get("/trips/{trip_id}/qr")
def qr(trip_id: str, u: Driver, s: DB):
    t = trip_for(s, u, trip_id)
    if t.status not in ("active", "paused"):
        fail(409, f"trip_is_{t.status}")
    exp = int(time.time()) + QR_SECONDS
    slot = int(time.time() // QR_SECONDS)
    return {"payload": f"BTLAS1|{t.id}|{exp}|{qr_sign(t.id, exp)}", "expires_in": QR_SECONDS, "code": board_code(t.id, slot), "code_expires_in": QR_SECONDS - int(time.time() % QR_SECONDS)}


class Event(In):
    event_id: str = Field(min_length=8, max_length=64)
    kind: Literal["qr", "code", "manual_request", "manual_approve", "manual_reject", "temp_exit", "complete", "cancel"]
    qr: str | None = None
    code: str | None = None


def set_fare(s: Session, u: User, j: Journey):
    p = s.scalar(select(FarePolicy).where(FarePolicy.institution_id == u.institution_id).order_by(FarePolicy.version.desc()).limit(1)) or fail(409, "no_fare_policy")
    st = j.trip.route.stops
    s.add(Payment(journey_id=j.id, policy_id=p.id, **core.fare(st[j.to_pos].km - st[j.from_pos].km, p.rate, p.minimum, p.discount)))


@api.post("/journeys/{journey_id}/events")
def journey_event(journey_id: str, b: Event, u: Anyone, s: DB):
    j = s.scalar(select(Journey).where(Journey.id == journey_id).with_for_update())
    staff = b.kind in ("manual_approve", "manual_reject")
    if not j or j.trip.institution_id != u.institution_id or (u.role == "student" and j.student_id != u.id):
        fail(404, "journey_not_found")
    if staff != (u.role == "driver" and j.trip.driver_id == u.id) or (not staff and u.role != "student"):
        fail(403, "wrong_role")
    if (seen := s.get(BoardingEvent, b.event_id)):
        return journey_out(j) if seen.journey_id == j.id and seen.kind == b.kind else fail(409, "event_id_reused")
    kind = b.kind
    if kind == "qr":
        part = (b.qr or "").split("|")
        if len(part) != 4 or part[0] != "BTLAS1" or not part[2].isdigit() or not hmac.compare_digest(part[3], qr_sign(part[1], int(part[2]))):
            fail(422, "qr_invalid")
        if part[1] != j.trip_id:
            fail(409, "wrong_bus")
        if int(part[2]) < time.time():
            fail(410, "qr_expired")
        kind = "qr_ok"
    if kind == "code":
        throttle(f"code:{u.id}", 6)
        slot = int(time.time() // QR_SECONDS)
        if not any(hmac.compare_digest(b.code or "", board_code(j.trip_id, n)) for n in (slot, slot - 1)):
            fail(422, "code_invalid")
        kind = "qr_ok"
    if kind in ("qr_ok", "manual_approve") and j.trip.status not in ("active", "paused"):
        fail(409, f"trip_is_{j.trip.status}")
    after = core.next_journey(j.state, kind)
    if after == j.state and j.state != "confirmed":
        fail(409, f"journey_is_{j.state}")
    if after == "confirmed" and not j.boarded_at:
        j.boarded_at = now()
        set_fare(s, u, j)
    if after == "completed":
        j.completed_at = now()
    j.state = after
    s.add(BoardingEvent(event_id=b.event_id, journey_id=j.id, kind=b.kind, state_after=after, actor_id=u.id))
    if staff:
        audit(s, u, b.kind, j.id)
    s.commit()
    return journey_out(j)


@api.get("/trips/{trip_id}/requests")
def requests(trip_id: str, u: Driver, s: DB):
    t = trip_for(s, u, trip_id)
    rows = s.execute(select(Journey, User.member_id, Payment).join(User, User.id == Journey.student_id).outerjoin(Payment, Payment.journey_id == Journey.id).where(Journey.trip_id == t.id)).all()
    mask = lambda m: m[:3] + "••" + m[-2:]  # noqa: E731
    return {"boarding": [{"journey_id": j.id, "student": mask(m)} for j, m, _ in rows if j.state == "pending"], "cash": [{"journey_id": j.id, "student": mask(m), "total": str(p.total)} for j, m, p in rows if p and p.status == "claimed"]}


# ---- fares ------------------------------------------------------------------
def payment_for(s: Session, u: User, journey_id: str) -> Payment:
    j = s.get(Journey, journey_id)
    ok = j and j.trip.institution_id == u.institution_id and (u.role == "admin" or (u.role == "student" and j.student_id == u.id) or (u.role == "driver" and j.trip.driver_id == u.id))
    return (ok and s.scalar(select(Payment).where(Payment.journey_id == journey_id).with_for_update())) or fail(404, "fare_not_found")


def pay_out(p: Payment) -> dict:
    return {"journey_id": p.journey_id, "km": str(p.km), "base": str(p.base), "discount": str(p.discount), "total": str(p.total), "status": p.status, "policy_version": p.policy.version}


@api.get("/journeys/{journey_id}/fare")
def get_fare(journey_id: str, u: Anyone, s: DB):
    return pay_out(payment_for(s, u, journey_id))


@api.post("/payments/{journey_id}/{action}")
def pay(journey_id: str, action: Literal["claim", "verify", "dispute"], u: Anyone, s: DB):
    """A claim is not a payment. Only the trip's driver or an administrator can verify."""
    p = payment_for(s, u, journey_id)
    if (action == "verify") == (u.role == "student"):
        fail(403, "wrong_role")
    src, dst = {"claim": ({"unpaid"}, "claimed"), "verify": ({"claimed"}, "verified"), "dispute": ({"unpaid", "claimed", "verified"}, "disputed")}[action]
    if p.status != dst:
        if p.status not in src:
            fail(409, f"payment_is_{p.status}")
        p.status = dst
        if action == "verify":
            p.verified_by = u.id
            audit(s, u, "payment_verified", journey_id, str(p.total))
        s.commit()
    return pay_out(p)


# ---- help, alarms and consent --------------------------------------------
class IncidentIn(In):
    id: str = Field(min_length=8, max_length=64)
    kind: Literal["sos", "breakdown", "route"]
    trip_id: str | None = None
    note: str = Field("", max_length=1000)


def inc_out(i: Incident) -> dict:
    return {"id": i.id, "kind": i.kind, "trip_id": i.trip_id, "note": i.note, "created_at": i.created_at, "acknowledged_at": i.acknowledged_at, "resolved_at": i.resolved_at}


@api.post("/incidents", status_code=201)
def report(b: IncidentIn, u: Anyone, s: DB):
    """201 means the server stored it, not that a person has seen it."""
    if (i := s.get(Incident, b.id)):
        return inc_out(i) if i.reporter_id == u.id else fail(409, "id_reused")
    if b.trip_id:
        trip_for(s, u, b.trip_id)
    i = Incident(institution_id=u.institution_id, reporter_id=u.id, **b.model_dump())
    s.add(i)
    s.commit()
    return inc_out(i)


@api.get("/incidents")
def incidents(u: Anyone, s: DB):
    q = select(Incident).where(Incident.institution_id == u.institution_id).order_by(Incident.created_at.desc()).limit(100)
    return [inc_out(i) for i in s.scalars(q if u.role == "admin" else q.where(Incident.reporter_id == u.id))]


@api.post("/admin/incidents/{incident_id}/{action}")
def handle(incident_id: str, action: Literal["acknowledge", "resolve"], u: Admin, s: DB):
    i = s.scalar(select(Incident).where(Incident.id == incident_id, Incident.institution_id == u.institution_id)) or fail(404, "incident_not_found")
    i.acknowledged_at = i.acknowledged_at or now()
    if action == "resolve":
        i.resolved_at = i.resolved_at or now()
    audit(s, u, f"incident_{action}", i.id)
    s.commit()
    return inc_out(i)


class ComplaintIn(In):
    category: Literal["bus", "fare", "alarm", "ai", "account"]
    text: str = Field(min_length=3, max_length=2000)


@api.post("/complaints", status_code=201)
def complain(b: ComplaintIn, u: Anyone, s: DB):
    x = Complaint(user_id=u.id, **b.model_dump())
    s.add(x)
    s.commit()
    return {"id": x.id}


def complaint_out(x: Complaint, name: str = "") -> dict:
    return {"id": x.id, "category": x.category, "text": x.text, "reply": x.reply, "created_at": x.created_at, "from": name}


@api.get("/complaints")
def complaints(u: Anyone, s: DB):
    q = select(Complaint, User.name).join(User, User.id == Complaint.user_id).where(User.institution_id == u.institution_id).order_by(Complaint.created_at.desc()).limit(100)
    return [complaint_out(x, n) for x, n in s.execute(q if u.role == "admin" else q.where(Complaint.user_id == u.id))]


class ReplyIn(In):
    text: str = Field(min_length=2, max_length=2000)


@api.post("/admin/complaints/{complaint_id}/reply")
def reply(complaint_id: str, b: ReplyIn, u: Admin, s: DB):
    x = s.scalar(select(Complaint).join(User, User.id == Complaint.user_id).where(Complaint.id == complaint_id, User.institution_id == u.institution_id)) or fail(404, "complaint_not_found")
    x.reply = b.text
    audit(s, u, "complaint_answered", x.id)
    s.commit()
    return complaint_out(x)


class AlarmIn(In):
    journey_id: str
    kind: Literal["pickup", "dest"]
    stage: int = Field(ge=1, le=4)
    scheduled_for: AwareDatetime
    delivered_at: AwareDatetime | None = None
    answered_at: AwareDatetime | None = None


@api.put("/alarms")
def alarm_log(b: AlarmIn, u: Student, s: DB):
    j = s.get(Journey, b.journey_id)
    if not j or j.student_id != u.id:
        fail(404, "journey_not_found")
    a = s.scalar(select(AlarmEvent).where(AlarmEvent.journey_id == j.id, AlarmEvent.kind == b.kind, AlarmEvent.stage == b.stage))
    if not a:
        a = AlarmEvent(journey_id=j.id, kind=b.kind, stage=b.stage)
        s.add(a)
    a.scheduled_for, a.delivered_at, a.answered_at = b.scheduled_for, a.delivered_at or b.delivered_at, a.answered_at or b.answered_at
    s.commit()
    return {"stage": a.stage, "delivered": a.delivered_at is not None, "answered": a.answered_at is not None}


class ConsentIn(In):
    text_version: str = Field(max_length=20)
    agree: bool


@api.put("/research/consent")
def consent(b: ConsentIn, u: Student, s: DB):
    cur = s.scalars(select(ResearchConsent).where(ResearchConsent.user_id == u.id, ResearchConsent.withdrawn_at.is_(None))).all()
    if not b.agree:
        for c in cur:
            c.withdrawn_at = now()
    elif not any(c.text_version == b.text_version for c in cur):
        s.add(ResearchConsent(user_id=u.id, text_version=b.text_version))
    s.commit()
    return {"consented": b.agree}


# ---- administration ---------------------------------------------------------
@api.get("/admin/users")
def users(u: Admin, s: DB, status: str = "pending", q: Annotated[str, Field(max_length=60)] = ""):
    """status=all lists everyone except removed accounts. Accounts that need a decision come first."""
    w = select(User).where(User.institution_id == u.institution_id, User.status != "deleted" if status == "all" else User.status == status)
    if q.strip():
        w = w.where(User.name.icontains(q.strip(), autoescape=True) | User.member_id.icontains(q.strip(), autoescape=True))
    return [{"id": x.id, "name": x.name, "member_id": x.member_id, "role": x.role, "status": x.status} for x in s.scalars(w.order_by(User.status.not_in(("pending", "deletion_requested")), User.name).limit(200))]


class StatusIn(In):
    status: Literal["active", "suspended"]
    reason: str = Field(min_length=3, max_length=300)


@api.post("/admin/users/{user_id}/status")
def set_status(user_id: str, b: StatusIn, u: Admin, s: DB):
    x = s.scalar(select(User).where(User.id == user_id, User.institution_id == u.institution_id)) or fail(404, "user_not_found")
    if x.id == u.id:
        fail(409, "cannot_change_yourself")
    if x.status in ("deletion_requested", "deleted"):
        fail(409, f"account_{x.status}")
    x.status = b.status
    if b.status == "suspended":
        for a in s.scalars(select(AuthSession).where(AuthSession.user_id == x.id)):
            a.revoked = True
    audit(s, u, f"user_{b.status}", x.id, b.reason)
    s.commit()
    return {"id": x.id, "status": x.status}


class ResetIn(In):
    password: str = Field(min_length=10, max_length=128)


@api.post("/admin/users/{user_id}/password", status_code=204)
def reset_password(user_id: str, b: ResetIn, u: Admin, s: DB):
    """There is no email service, so the office sets a temporary password and tells the person."""
    x = s.scalar(select(User).where(User.id == user_id, User.institution_id == u.institution_id, User.role != "admin")) or fail(404, "user_not_found")
    x.password = ph.hash(b.password)
    for a in s.scalars(select(AuthSession).where(AuthSession.user_id == x.id)):
        a.revoked = True
    attempts.pop(x.email, None)
    audit(s, u, "password_reset", x.id)
    s.commit()


@api.post("/admin/users/{user_id}/delete", status_code=204)
def finish_deletion(user_id: str, u: Admin, s: DB):
    """Removes the person's details after their own request. Trip and fare totals stay, without a name."""
    x = s.scalar(select(User).where(User.id == user_id, User.institution_id == u.institution_id, User.status == "deletion_requested")) or fail(404, "user_not_found")
    x.status, x.name, x.member_id, x.email, x.password = "deleted", "Removed", f"X-{x.id[:12]}", f"{x.id}@removed.invalid", DUMMY
    for c in s.scalars(select(Complaint).where(Complaint.user_id == x.id)):
        c.text, c.reply = "Removed", c.reply and "Removed"
    audit(s, u, "account_removed", x.id)
    s.commit()


class DriverIn(In):
    name: str = Field(min_length=2, max_length=120)
    member_id: str = Field(min_length=2, max_length=40)
    email: str = Field(max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=128)


@api.post("/admin/drivers", status_code=201)
def add_driver(b: DriverIn, u: Admin, s: DB):
    x = User(institution_id=u.institution_id, role="driver", status="active", email=b.email.lower(), member_id=b.member_id, name=b.name, password=ph.hash(b.password))
    s.add(x)
    audit(s, u, "driver_added", b.member_id)
    try:
        s.commit()
    except IntegrityError:
        fail(409, "already_registered")
    return {"id": x.id}


@api.get("/admin/setup")
def setup(u: Admin, s: DB):
    mine = lambda m: select(m).where(m.institution_id == u.institution_id)  # noqa: E731
    return {"routes": [{"id": r.id, "name": r.name} for r in s.scalars(mine(Route))], "vehicles": [{"id": v.id, "number": v.number, "capacity": v.capacity} for v in s.scalars(mine(Vehicle))], "drivers": [{"id": d.id, "name": d.name, "member_id": d.member_id} for d in s.scalars(mine(User).where(User.role == "driver", User.status == "active"))]}


class VehicleIn(In):
    number: str = Field(min_length=1, max_length=10)
    registration: str = Field(min_length=2, max_length=40)
    capacity: int = Field(ge=1, le=200)


@api.post("/admin/vehicles", status_code=201)
def add_vehicle(b: VehicleIn, u: Admin, s: DB):
    v = Vehicle(institution_id=u.institution_id, **b.model_dump())
    s.add(v)
    audit(s, u, "vehicle_added", b.number)
    try:
        s.commit()
    except IntegrityError:
        fail(409, "already_registered")
    return {"id": v.id}


class TripIn(In):
    route_id: str
    vehicle_id: str
    driver_id: str
    departs_at: AwareDatetime


@api.post("/admin/trips", status_code=201)
def add_trip(b: TripIn, u: Admin, s: DB):
    r, v, d = (s.get(m, i) for m, i in ((Route, b.route_id), (Vehicle, b.vehicle_id), (User, b.driver_id)))
    if not all(x and x.institution_id == u.institution_id for x in (r, v, d)) or d.role != "driver" or d.status != "active":
        fail(404, "route_vehicle_or_driver_not_found")
    if b.departs_at < now() - timedelta(minutes=5):
        fail(422, "time_is_past")
    length = timedelta(minutes=r.stops[-1].minutes)
    if s.scalar(select(Trip.id).where(Trip.status.in_(("scheduled", "active", "paused")), Trip.departs_at.between(b.departs_at - length, b.departs_at + length), (Trip.vehicle_id == v.id) | (Trip.driver_id == d.id)).limit(1)):
        fail(409, "driver_or_bus_already_booked")
    t = Trip(institution_id=u.institution_id, route_id=r.id, vehicle_id=v.id, driver_id=d.id, departs_at=b.departs_at)
    s.add(t)
    s.flush()
    audit(s, u, "trip_added", t.id)
    s.commit()
    return trip_out(s, t)


@api.post("/admin/trips/{trip_id}/cancel")
def cancel_trip(trip_id: str, u: Admin, s: DB):
    """Cancels a planned trip, or closes one whose driver can no longer do it. Waiting students are released."""
    t = trip_for(s, u, trip_id, lock=True)
    if t.status in ("ended", "cancelled"):
        fail(409, f"trip_is_{t.status}")
    was = t.status
    close_trip(s, t, "cancelled" if was == "scheduled" else "ended")
    audit(s, u, "trip_cancelled" if was == "scheduled" else "trip_closed_by_office", t.id)
    s.commit()
    return trip_out(s, t)


@api.get("/admin/fare-policies")
def policies(u: Admin, s: DB):
    return [{"version": p.version, "rate": str(p.rate), "minimum": str(p.minimum), "discount": str(p.discount), "source": p.source} for p in s.scalars(select(FarePolicy).where(FarePolicy.institution_id == u.institution_id).order_by(FarePolicy.version.desc()))]


class PolicyIn(In):
    rate: Decimal = Field(gt=0, le=1000, decimal_places=2)
    minimum: Decimal = Field(ge=0, le=10000, decimal_places=2)
    discount: Decimal = Field(ge=0, le=1, decimal_places=2)
    source: str = Field(min_length=3, max_length=300)


@api.post("/admin/fare-policies", status_code=201)
def new_policy(b: PolicyIn, u: Admin, s: DB):
    v = (s.scalar(select(func.max(FarePolicy.version)).where(FarePolicy.institution_id == u.institution_id)) or 0) + 1
    s.add(FarePolicy(institution_id=u.institution_id, version=v, approved_by=u.id, **b.model_dump()))
    audit(s, u, "fare_policy_created", f"V{v}", b.source)
    try:
        s.commit()
    except IntegrityError:
        fail(409, "policy_changed_try_again")
    return {"version": v}


@api.get("/admin/analytics")
def analytics(u: Admin, s: DB):
    trips = s.scalars(select(Trip).where(Trip.institution_id == u.institution_id, Trip.status.in_(("active", "paused")))).all()
    occ = [occupancy(s, t) for t in trips]
    paid = dict(s.execute(select(Payment.status, func.coalesce(func.sum(Payment.total), 0)).join(Journey).join(Trip).where(Trip.institution_id == u.institution_id).group_by(Payment.status)).all())
    return {"as_of": now(), "active_trips": len(trips), "onboard": sum(o["onboard"] for o in occ), "waiting": sum(sum(o["waiting"]) for o in occ), "open_incidents": s.scalar(select(func.count()).select_from(Incident).where(Incident.institution_id == u.institution_id, Incident.resolved_at.is_(None))), "fares": {k: str(v) for k, v in paid.items()}, "fleet": [{**trip_out(s, t), "location": location(s, t)} for t in trips]}


@api.get("/admin/audit")
def audit_list(u: Admin, s: DB):
    return [{"at": a.at, "actor": a.actor_id, "action": a.action, "target": a.target, "detail": a.detail} for a in s.scalars(select(AuditLog).where(AuditLog.institution_id == u.institution_id).order_by(AuditLog.id.desc()).limit(200))]


# ---- live stream -------------------------------------------------------------
@api.websocket("/ws/trips/{trip_id}")
async def stream(ws: WebSocket, trip_id: str):
    """The first message carries the token, so it never appears in a URL or an access log."""
    await ws.accept()

    def snapshot(token: str) -> dict | None:
        with SessionLocal() as s:
            a = by_token(s, token)
            if not a:
                return None
            try:
                t = trip_for(s, a.user, trip_id)
            except HTTPException:
                return None
            loc = location(s, t)
            return {"status": t.status, "location": {k: v.isoformat() if isinstance(v, datetime) else v for k, v in loc.items()}, "occupancy": occupancy(s, t)}

    try:
        token = (await asyncio.wait_for(ws.receive_json(), 10)).get("token", "")
        while True:
            m = await run_in_threadpool(snapshot, token)
            if m is None:
                return await ws.close(4401)
            await ws.send_json(m)
            if m["status"] in ("ended", "cancelled"):
                return await ws.close(1000)
            await asyncio.sleep(2)
    except (WebSocketDisconnect, asyncio.TimeoutError, ValueError, AttributeError):
        return


@app.get("/health")
def health(s: DB):
    s.execute(text("select 1"))
    return {"ok": True}


app.include_router(api)
