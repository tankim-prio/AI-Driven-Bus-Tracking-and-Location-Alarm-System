from __future__ import annotations
import os, uuid
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, Text, TypeDecorator, UniqueConstraint, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker


class UTC(TypeDecorator):
    """Always aware UTC in Python, whichever database is behind it."""
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, v, dialect):
        return v if v is None else v.astimezone(timezone.utc)

    def process_result_value(self, v, dialect):
        return v if v is None else (v.replace(tzinfo=timezone.utc) if v.tzinfo is None else v.astimezone(timezone.utc))


now = lambda: datetime.now(timezone.utc)  # noqa: E731
uid = lambda: uuid.uuid4().hex  # noqa: E731


class Base(DeclarativeBase):
    type_annotation_map = {datetime: UTC, Decimal: Numeric(10, 2)}


class Institution(Base):
    __tablename__ = "institutions"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(120))


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role in ('student','driver','admin')"), CheckConstraint("status in ('pending','active','suspended','deletion_requested','deleted')"), UniqueConstraint("institution_id", "member_id"))
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"), index=True)
    role: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    email: Mapped[str] = mapped_column(String(200), unique=True)
    member_id: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(120))
    password: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(default=now)


class AuthSession(Base):
    __tablename__ = "sessions"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    access: Mapped[str] = mapped_column(String(64), unique=True)
    refresh: Mapped[str] = mapped_column(String(64), unique=True)
    # The previous refresh token works for two minutes or until the new tokens are used, in case the reply that carried them was lost.
    old_refresh: Mapped[str | None] = mapped_column(String(64), index=True)
    rotated_at: Mapped[datetime | None]
    access_until: Mapped[datetime]
    refresh_until: Mapped[datetime]
    revoked: Mapped[bool] = mapped_column(default=False)
    device: Mapped[str] = mapped_column(String(120), default="")
    user: Mapped[User] = relationship()


class Route(Base):
    __tablename__ = "routes"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    direction: Mapped[str] = mapped_column(String(10), default="outbound")
    # Road line as JSON [[lat, lon, route km], ...]. Empty means straight lines between stops.
    line: Mapped[str] = mapped_column(Text, default="[]")
    stops: Mapped[list[RouteStop]] = relationship(order_by="RouteStop.position", cascade="all, delete-orphan")


class RouteStop(Base):
    __tablename__ = "route_stops"
    __table_args__ = (UniqueConstraint("route_id", "position"), CheckConstraint("lat between -90 and 90 and lon between -180 and 180"))
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    route_id: Mapped[str] = mapped_column(ForeignKey("routes.id"), index=True)
    position: Mapped[int]
    name_bn: Mapped[str] = mapped_column(String(120))
    name_en: Mapped[str] = mapped_column(String(120))
    lat: Mapped[float]
    lon: Mapped[float]
    km: Mapped[float]
    minutes: Mapped[int]


class Vehicle(Base):
    __tablename__ = "vehicles"
    __table_args__ = (UniqueConstraint("institution_id", "number"), CheckConstraint("capacity > 0"))
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"))
    number: Mapped[str] = mapped_column(String(10))
    registration: Mapped[str] = mapped_column(String(40))
    capacity: Mapped[int]


class Trip(Base):
    __tablename__ = "trips"
    __table_args__ = (CheckConstraint("status in ('scheduled','active','paused','ended','cancelled')"), Index("ix_trips_day", "institution_id", "departs_at"))
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"))
    route_id: Mapped[str] = mapped_column(ForeignKey("routes.id"))
    vehicle_id: Mapped[str] = mapped_column(ForeignKey("vehicles.id"))
    driver_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    departs_at: Mapped[datetime]
    status: Mapped[str] = mapped_column(String(12), default="scheduled")
    route: Mapped[Route] = relationship()
    vehicle: Mapped[Vehicle] = relationship()


class GpsLog(Base):
    __tablename__ = "gps_logs"
    __table_args__ = (Index("ix_gps_trip_time", "trip_id", "recorded_at"),)
    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id"))
    seq: Mapped[int]
    lat: Mapped[float]
    lon: Mapped[float]
    accuracy: Mapped[float]
    speed: Mapped[float | None]
    heading: Mapped[float | None]
    interval_s: Mapped[float]
    recorded_at: Mapped[datetime]
    received_at: Mapped[datetime] = mapped_column(default=now)
    km: Mapped[float]
    off_route_m: Mapped[float]
    review: Mapped[bool] = mapped_column(default=False)


class CurrentLocation(Base):
    __tablename__ = "current_vehicle_locations"
    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id"), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("gps_logs.event_id"))
    recorded_at: Mapped[datetime]
    fix: Mapped[GpsLog] = relationship()


class Journey(Base):
    __tablename__ = "passenger_journeys"
    __table_args__ = (UniqueConstraint("trip_id", "student_id"), CheckConstraint("to_pos > from_pos"))
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id"), index=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    from_pos: Mapped[int]
    to_pos: Mapped[int]
    state: Mapped[str] = mapped_column(String(12), default="waiting")
    created_at: Mapped[datetime] = mapped_column(default=now)
    boarded_at: Mapped[datetime | None]
    completed_at: Mapped[datetime | None]
    trip: Mapped[Trip] = relationship()


class BoardingEvent(Base):
    __tablename__ = "boarding_events"
    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    journey_id: Mapped[str] = mapped_column(ForeignKey("passenger_journeys.id"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    state_after: Mapped[str] = mapped_column(String(12))
    actor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    received_at: Mapped[datetime] = mapped_column(default=now)


class FarePolicy(Base):
    __tablename__ = "fare_policies"
    __table_args__ = (UniqueConstraint("institution_id", "version"), CheckConstraint("rate > 0 and minimum >= 0 and discount between 0 and 1"))
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"))
    version: Mapped[int]
    rate: Mapped[Decimal]
    minimum: Mapped[Decimal]
    discount: Mapped[Decimal]
    source: Mapped[str] = mapped_column(String(300))
    approved_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(default=now)


class Payment(Base):
    """One per journey. The amount is fixed at boarding and keeps its policy version."""
    __tablename__ = "payments"
    __table_args__ = (CheckConstraint("status in ('unpaid','claimed','verified','waived','sponsored','disputed')"),)
    journey_id: Mapped[str] = mapped_column(ForeignKey("passenger_journeys.id"), primary_key=True)
    policy_id: Mapped[str] = mapped_column(ForeignKey("fare_policies.id"))
    km: Mapped[Decimal]
    base: Mapped[Decimal]
    discount: Mapped[Decimal]
    total: Mapped[Decimal]
    status: Mapped[str] = mapped_column(String(12), default="unpaid")
    verified_by: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
    policy: Mapped[FarePolicy] = relationship()


class Incident(Base):
    __tablename__ = "incidents"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"), index=True)
    trip_id: Mapped[str | None] = mapped_column(ForeignKey("trips.id"))
    reporter_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    kind: Mapped[str] = mapped_column(String(12))
    note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(default=now)
    acknowledged_at: Mapped[datetime | None]
    resolved_at: Mapped[datetime | None]


class Complaint(Base):
    __tablename__ = "complaints"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[str] = mapped_column(String(20))
    text: Mapped[str] = mapped_column(Text)
    reply: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)


class AlarmEvent(Base):
    """Scheduled, delivered and answered are separate facts. A missing time means unknown, not failed."""
    __tablename__ = "alarm_events"
    __table_args__ = (UniqueConstraint("journey_id", "kind", "stage"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    journey_id: Mapped[str] = mapped_column(ForeignKey("passenger_journeys.id"))
    kind: Mapped[str] = mapped_column(String(8))
    stage: Mapped[int]
    scheduled_for: Mapped[datetime]
    delivered_at: Mapped[datetime | None]
    answered_at: Mapped[datetime | None]


class ResearchConsent(Base):
    __tablename__ = "research_consents"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    text_version: Mapped[str] = mapped_column(String(20))
    given_at: Mapped[datetime] = mapped_column(default=now)
    withdrawn_at: Mapped[datetime | None]


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    institution_id: Mapped[str] = mapped_column(ForeignKey("institutions.id"), index=True)
    actor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(60))
    target: Mapped[str] = mapped_column(String(80), default="")
    detail: Mapped[str] = mapped_column(Text, default="")
    at: Mapped[datetime] = mapped_column(default=now)


URL = os.environ.get("DATABASE_URL", "sqlite:///./btlas-dev.db")
engine = create_engine(URL, pool_pre_ping=True, **({"connect_args": {"check_same_thread": False}} if URL.startswith("sqlite") else {}))
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def migrate():
    """Brings the database to the newest version. Migrations live in services/api/migrations."""
    from pathlib import Path
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import inspect
    have = set(inspect(engine).get_table_names())
    if have and "alembic_version" not in have:
        raise SystemExit("This database is from an older test version. Delete btlas-dev.db and start again.")
    c = Config()
    c.set_main_option("script_location", str(Path(__file__).parents[1] / "migrations"))
    command.upgrade(c, "head")
