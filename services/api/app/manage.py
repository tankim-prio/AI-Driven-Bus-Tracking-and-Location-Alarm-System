"""python -m app.manage admin|driver CODE EMAIL MEMBER_ID NAME   (asks for the password)
python -m app.manage demo   (fictional route and today's trips; refuses to run in production)"""
import getpass, json, os, pathlib, sys
from datetime import timedelta
from sqlalchemy import select
from .db import Base, FarePolicy, Institution, Route, RouteStop, SessionLocal, Trip, User, Vehicle, engine, now
from .main import ph

# Positions read from OpenStreetMap. Exact boarding points still need checking on the ground.
STOPS = [("চিটাগাং রোড", "Chittagong Road", 23.6979, 90.5094, 0, 0), ("কাঁচপুর", "Kanchpur", 23.70395, 90.52565, 2, 8), ("মদনপুর", "Madanpur", 23.69151, 90.54726, 4.8, 19), ("গাউসিয়া", "Gausia", 23.7853, 90.56879, 17.2, 70)]


def road_line():
    """The road line with route km, stretched so that each stop falls on its approved distance."""
    from .core import metres
    f = pathlib.Path(__file__).parents[3] / "packages/shared/route03.json"
    if not f.exists():
        return "[]"
    out = []
    for seg, a, b in zip(json.loads(f.read_text())["segments"][1:], STOPS, STOPS[1:]):
        c = [0.0]
        for p, q in zip(seg, seg[1:]):
            c.append(c[-1] + metres((p[1], p[0]), (q[1], q[0])))
        out += [[y, x, round(a[4] + (b[4] - a[4]) * d / c[-1], 4)] for (x, y), d in zip(seg, c)]
    return json.dumps(out)


def person(s, role, code, email, member, name, password):
    inst = s.scalar(select(Institution).where(Institution.code == code)) or Institution(code=code, name=code)
    s.add(inst); s.flush()
    u = User(institution_id=inst.id, role=role, status="active", email=email.lower(), member_id=member, name=name, password=ph.hash(password))
    s.add(u); s.flush()
    return inst, u


def world(s, passwords):
    inst, admin = person(s, "admin", "DU01", "admin@example.edu", "AD-1", "Demo Admin", passwords)
    _, driver = person(s, "driver", "DU01", "driver@example.edu", "D-12", "Rafiq", passwords)
    r = Route(institution_id=inst.id, name="Route 03", line=road_line(), stops=[RouteStop(position=i, name_bn=b, name_en=e, lat=a, lon=o, km=k, minutes=m) for i, (b, e, a, o, k, m) in enumerate(STOPS)])
    v = [Vehicle(institution_id=inst.id, number=f"0{i}", registration=f"DEMO-0{i}", capacity=50) for i in (2, 3)]
    s.add_all([r, *v]); s.flush()
    s.add(FarePolicy(institution_id=inst.id, version=1, rate="2.50", minimum="10.00", discount="0.50", source="Fictional example", approved_by=admin.id))
    trips = [Trip(institution_id=inst.id, route_id=r.id, vehicle_id=x.id, driver_id=driver.id, departs_at=now() + timedelta(minutes=30 + 15 * i)) for i, x in enumerate(v)]
    s.add_all(trips); s.commit()
    return inst, admin, driver, r, trips


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        if sys.argv[1:] == ["demo"]:
            if os.environ.get("ENV") == "production":
                sys.exit("Refusing to add demo data in production.")
            pw = os.environ.get("DEMO_PASSWORD") or getpass.getpass("One password (10+ letters) for the test accounts: ")
            if len(pw) < 10:
                sys.exit("The password needs at least 10 characters.")
            inst = world(s, pw)[0]
            s.add(User(institution_id=inst.id, role="student", status="active", email="student@example.edu", member_id="ST-1025", name="Tanvir", password=ph.hash(pw))); s.commit()
            print("Accounts: student@example.edu, driver@example.edu, admin@example.edu")
        elif len(sys.argv) == 6 and sys.argv[1] in ("admin", "driver"):
            person(s, *sys.argv[1:], getpass.getpass()); s.commit()
        else:
            sys.exit(__doc__)
    print("Done.")
