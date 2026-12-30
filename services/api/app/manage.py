"""python -m app.manage admin|driver CODE EMAIL MEMBER_ID NAME   (asks for the password)
python -m app.manage demo   (fictional route and today's trips; refuses to run in production)"""
import getpass, os, sys
from datetime import timedelta
from sqlalchemy import select
from .db import Base, FarePolicy, Institution, Route, RouteStop, SessionLocal, Trip, User, Vehicle, engine, now
from .main import ph

# Approximate, unsurveyed coordinates for a development route. Replace with verified stop positions.
STOPS = [("চিটাগাং রোড", "Chittagong Road", 23.6980, 90.5080, 0, 0), ("কাঁচপুর", "Kanchpur", 23.7050, 90.5210, 6, 15), ("মদনপুর", "Madanpur", 23.6890, 90.5480, 12, 38), ("গাউসিয়া", "Gausia", 23.7890, 90.5680, 20, 70)]


def person(s, role, code, email, member, name, password):
    inst = s.scalar(select(Institution).where(Institution.code == code)) or Institution(code=code, name=code)
    s.add(inst); s.flush()
    u = User(institution_id=inst.id, role=role, status="active", email=email.lower(), member_id=member, name=name, password=ph.hash(password))
    s.add(u); s.flush()
    return inst, u


def world(s, passwords):
    inst, admin = person(s, "admin", "DU01", "admin@example.edu", "AD-1", "Demo Admin", passwords)
    _, driver = person(s, "driver", "DU01", "driver@example.edu", "D-12", "Rafiq", passwords)
    r = Route(institution_id=inst.id, name="Route 03", stops=[RouteStop(position=i, name_bn=b, name_en=e, lat=a, lon=o, km=k, minutes=m) for i, (b, e, a, o, k, m) in enumerate(STOPS)])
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
            world(s, getpass.getpass("One password for the demo accounts: "))
        elif len(sys.argv) == 6 and sys.argv[1] in ("admin", "driver"):
            person(s, *sys.argv[1:], getpass.getpass()); s.commit()
        else:
            sys.exit(__doc__)
    print("Done.")
