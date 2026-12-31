import json, os, pathlib, tempfile, uuid
os.environ.setdefault("DATABASE_URL", f"sqlite:///{tempfile.mkdtemp()}/t.db")
from datetime import timedelta  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from app import core, main  # noqa: E402
from app.db import Base, CurrentLocation, GpsLog, SessionLocal, User, engine, migrate, now  # noqa: E402
from app.manage import STOPS, world  # noqa: E402

V = json.loads((pathlib.Path(__file__).parents[3] / "packages/shared/vectors.json").read_text())
PW = "correct horse battery"
eid = lambda: uuid.uuid4().hex  # noqa: E731


@pytest.mark.parametrize("x", V["fare"])
def test_fare(x):
    f = core.fare(x["km"], x["rate"], x["min"], x["discount"])
    assert (float(f["base"]), float(f["total"])) == (x["base"], x["total"])


@pytest.mark.parametrize("x", V["failure"])
def test_failure(x):
    assert core.failure_risk(x["miss"], x["late"]) == pytest.approx(x["failure"])


@pytest.mark.parametrize("x", V["quality"])
def test_quality(x):
    assert core.gps_quality(x["age"], x["acc"], x["interval"], x["onRoute"]) == x["state"]


@pytest.mark.parametrize("x", V["alarmLeads"])
def test_leads(x):
    assert core.alarm_leads(core.Personal(x["prep"], x["walk"], x["safety"])) == x["leads"]


@pytest.mark.parametrize("x", V["boarding"])
def test_boarding(x):
    assert core.next_journey(x["from"], x["event"]) == x["to"]


class W:
    pass


@pytest.fixture
def w():
    with engine.begin() as c:
        Base.metadata.drop_all(c)
        c.exec_driver_sql("drop table if exists alembic_version")
    migrate()
    main.attempts.clear()
    o = W()
    with TestClient(main.app) as c:
        o.c = c
        with SessionLocal() as s:
            _, _, _, r, trips = world(s, PW)
            o.route, o.trip, o.trip2 = r.id, trips[0].id, trips[1].id
        o.h = {}
        for k in ("admin", "driver"):
            o.h[k] = login(c, f"{k}@example.edu")
        for i in (1, 2):
            add_student(o, i)
        yield o


def login(c, email):
    r = c.post("/api/v1/auth/login", json={"email": email, "password": PW}); assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["access_token"]}


def add_student(o, i):
    e = f"s{i}@example.edu"
    assert o.c.post("/api/v1/auth/register", json=dict(institution_code="DU01", member_id=f"ST-102{i}", name="Test Student", email=e, password=PW)).status_code == 201
    assert o.c.post("/api/v1/auth/login", json=dict(email=e, password=PW)).json()["detail"] == "account_pending"
    uid = next(u["id"] for u in o.c.get("/api/v1/admin/users", headers=o.h["admin"]).json() if u["member_id"] == f"ST-102{i}")
    assert call(o, "admin", "POST", f"/admin/users/{uid}/status", dict(status="active", reason="checked id")).status_code == 200
    o.h[f"s{i}"] = login(o.c, e)


def call(o, who, m, path, body=None):
    return o.c.request(m, "/api/v1" + path, json=body, headers=o.h.get(who, {}))


def choose(o, who="s1", trip=None):
    r = call(o, who, "POST", "/interests", dict(trip_id=trip or o.trip, from_pos=0, to_pos=3)); assert r.status_code == 200, r.text
    return r.json()["id"]


def board(o, j, who="s1", trip=None, event=None):
    q = call(o, "driver", "GET", f"/trips/{trip or o.trip}/qr").json()["payload"]
    return call(o, who, "POST", f"/journeys/{j}/events", dict(event_id=event or eid(), kind="qr", qr=q))


def fix(age=0, stop=0, **k):
    _, _, lat, lon, _, _ = STOPS[stop]
    return {**dict(event_id=eid(), seq=1, lat=lat, lon=lon, accuracy=10, recorded_at=(now() - timedelta(seconds=age)).isoformat()), **k}


def send(o, *f):
    return call(o, "driver", "POST", f"/trips/{o.trip}/positions/batch", dict(fixes=list(f)))


occ = lambda o, t=None: call(o, "s1", "GET", f"/trips/{t or o.trip}").json()["occupancy"]  # noqa: E731
start = lambda o, t=None: call(o, "driver", "POST", f"/trips/{t or o.trip}/start")  # noqa: E731


def test_roles_cannot_be_self_assigned(w):
    r = w.c.post("/api/v1/auth/register", json=dict(institution_code="DU01", member_id="X-1", name="Eve", email="e@e.co", password=PW, role="admin"))
    assert r.status_code == 422


def test_tc24_wrong_role_and_no_token(w):
    assert call(w, "s1", "GET", "/admin/analytics").status_code == 403
    assert call(w, "s1", "POST", f"/trips/{w.trip}/start").status_code == 403
    assert call(w, "nobody", "GET", "/users/me").status_code == 401
    assert call(w, "admin", "POST", "/interests", dict(trip_id=w.trip, from_pos=0, to_pos=3)).status_code == 403


def test_passwords_hashed_logout_and_refresh_rotation(w):
    with SessionLocal() as s:
        assert all(u.password.startswith("$argon2id$") for u in s.query(User))
    r = w.c.post("/api/v1/auth/login", json=dict(email="s1@example.edu", password=PW)).json()
    new = w.c.post("/api/v1/auth/refresh", json=dict(refresh_token=r["refresh_token"])); assert new.status_code == 200
    assert w.c.get("/api/v1/users/me", headers={"Authorization": "Bearer " + new.json()["access_token"]}).status_code == 200
    assert w.c.post("/api/v1/auth/refresh", json=dict(refresh_token=r["refresh_token"])).status_code == 401
    h = {"Authorization": "Bearer " + new.json()["access_token"]}
    assert w.c.post("/api/v1/auth/logout", headers=h).status_code == 204
    assert w.c.get("/api/v1/users/me", headers=h).status_code == 401


def test_login_is_rate_limited(w):
    codes = [w.c.post("/api/v1/auth/login", json=dict(email="x@y.zz", password="wrong")).status_code for _ in range(9)]
    assert codes[:8] == [401] * 8 and codes[8] == 429


def test_suspension_ends_sessions(w):
    uid = call(w, "s1", "GET", "/users/me").json()["id"]
    call(w, "admin", "POST", f"/admin/users/{uid}/status", dict(status="suspended", reason="test"))
    assert call(w, "s1", "GET", "/users/me").status_code == 401


def test_tc27_changing_bus_moves_the_wait(w):
    choose(w); choose(w); assert occ(w)["waiting"][0] == 1
    choose(w, trip=w.trip2); assert occ(w)["waiting"][0] == 0 and occ(w, w.trip2)["waiting"][0] == 1
    choose(w); assert occ(w)["waiting"][0] == 1 and occ(w, w.trip2)["waiting"][0] == 0


def test_tc23_tc10_repeat_scan_and_reboarding_count_once(w):
    j = choose(w); start(w); e = eid()
    assert board(w, j, event=e).json()["state"] == "confirmed"
    assert board(w, j, event=e).status_code == 200 and board(w, j).status_code == 200
    assert occ(w)["onboard"] == 1 and occ(w)["waiting"][0] == 0
    f = call(w, "s1", "GET", f"/journeys/{j}/fare").json(); assert f["total"] == "21.50"
    call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="temp_exit")); assert occ(w)["onboard"] == 0
    board(w, j); assert occ(w)["onboard"] == 1 and call(w, "s1", "GET", f"/journeys/{j}/fare").json() == f


def test_tc09_wrong_bus_expired_and_forged_codes(w, monkeypatch):
    j = choose(w); start(w)
    ev = lambda q: call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="qr", qr=q))  # noqa: E731
    exp = int(main.time.time()) + 50
    assert ev(f"BTLAS1|{w.trip2}|{exp}|{main.qr_sign(w.trip2, exp)}").json()["detail"] == "wrong_bus"
    assert ev(f"BTLAS1|{w.trip}|100|{main.qr_sign(w.trip, 100)}").status_code == 410
    assert ev(f"BTLAS1|{w.trip}|{exp}|{'0' * 32}").status_code == 422
    assert occ(w)["onboard"] == 0


def test_cannot_touch_another_students_journey(w):
    j = choose(w); start(w); board(w, j)
    assert call(w, "s2", "GET", f"/journeys/{j}/fare").status_code == 404
    assert call(w, "s2", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="complete")).status_code == 404
    assert call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="manual_approve")).status_code == 403


def test_manual_boarding_needs_the_driver(w):
    j = choose(w); start(w)
    call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="manual_request")); assert occ(w)["onboard"] == 0
    r = call(w, "driver", "GET", f"/trips/{w.trip}/requests").json()["boarding"]; assert r[0]["student"] == "ST-••21"
    assert call(w, "driver", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="manual_approve")).json()["state"] == "confirmed"


def test_tc16_tc28_payment_once_and_old_fare_kept(w):
    j = choose(w); start(w); board(w, j)
    assert call(w, "admin", "POST", "/admin/fare-policies", dict(rate="9.00", minimum="10", discount="0", source="test")).json()["version"] == 2
    assert call(w, "driver", "POST", f"/payments/{j}/verify").status_code == 409
    for _ in range(2): assert call(w, "s1", "POST", f"/payments/{j}/claim").json()["status"] == "claimed"
    assert call(w, "s1", "POST", f"/payments/{j}/verify").status_code == 403
    for _ in range(2): r = call(w, "driver", "POST", f"/payments/{j}/verify").json()
    assert (r["status"], r["total"], r["policy_version"]) == ("verified", "21.50", 1)
    assert call(w, "admin", "GET", "/admin/analytics").json()["fares"] == {"verified": "21.50"}
    assert [a["action"] for a in call(w, "admin", "GET", "/admin/audit").json()].count("payment_verified") == 1


def test_tc25_old_and_duplicate_points(w):
    start(w); a, b = fix(2, 0), fix(600, 1)
    assert send(w, a).json()["accepted"] == 1
    assert send(w, a, b).json() == dict(accepted=1, duplicate=1, rejected=0, review=0)
    with SessionLocal() as s:
        assert s.get(CurrentLocation, w.trip).event_id == a["event_id"] and s.query(GpsLog).count() == 2


def test_tc13_invalid_points(w):
    assert send(w, fix()).status_code == 409
    start(w)
    assert send(w, fix(lat=120)).status_code == 422
    assert send(w, fix(-600)).json()["rejected"] == 1
    send(w, fix(20)); assert send(w, fix(1, lat=24.9)).json()["review"] == 1


def test_eta_needs_fresh_gps_and_arrival_needs_two_fixes(w):
    e = lambda: call(w, "s1", "GET", f"/trips/{w.trip}/eta?stop=0").json()  # noqa: E731
    assert e()["source"] == "schedule" and e()["eta"] is None
    start(w); send(w, fix(200)); assert e()["quality"] == "STALE" and e()["eta"] is None and not e()["arrived"]
    send(w, fix(1)); assert e()["quality"] == "LIVE" and e()["arrived"] and e()["eta"]["mid"] < 0.5
    d = call(w, "s1", "GET", f"/trips/{w.trip}/eta?stop=3").json(); assert 60 < d["eta"]["mid"] < 80 and not d["arrived"]


def test_one_fix_is_not_an_arrival(w):
    start(w); send(w, fix(1)); assert not call(w, "s1", "GET", f"/trips/{w.trip}/eta?stop=0").json()["arrived"]


def test_trip_cannot_end_with_people_on_board(w):
    j = choose(w); choose(w, "s2"); start(w); board(w, j)
    assert call(w, "driver", "POST", f"/trips/{w.trip}/end").json()["detail"] == "passengers_unresolved"
    call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="complete"))
    assert call(w, "driver", "POST", f"/trips/{w.trip}/end").json()["status"] == "ended"
    assert call(w, "s2", "GET", "/journeys").json()[0]["state"] == "missed"
    assert send(w, fix()).status_code == 409 and call(w, "s1", "GET", f"/trips/{w.trip}").json()["location"]["lat"] is None


def test_sos_sent_is_not_received(w):
    i = eid()
    for _ in range(2): r = call(w, "s1", "POST", "/incidents", dict(id=i, kind="sos", trip_id=w.trip))
    assert r.json()["acknowledged_at"] is None and len(call(w, "admin", "GET", "/incidents").json()) == 1
    assert call(w, "s2", "GET", "/incidents").json() == []
    assert call(w, "admin", "POST", f"/admin/incidents/{i}/acknowledge").json()["acknowledged_at"]


def test_options_suggest_and_flag_uncalibrated(w):
    q = lambda m: call(w, "s1", "GET", f"/journeys/options?route_id={w.route}&from_pos=0&to_pos=3&deadline=" + (now() + timedelta(minutes=m)).isoformat().replace("+", "%2B")).json()  # noqa: E731
    r = q(130); assert r["alarm_leads_min"] == [15, 10, 5] and [o["suggested"] for o in r["options"]] == [True, False] and r["options"][0]["risk"]["calibrated"] is False
    assert not any(o["suggested"] for o in q(60)["options"])


def test_alarm_log_and_consent(w):
    j = choose(w); b = dict(journey_id=j, kind="pickup", stage=1, scheduled_for=now().isoformat())
    assert call(w, "s1", "PUT", "/alarms", b).json() == dict(stage=1, delivered=False, answered=False)
    assert call(w, "s1", "PUT", "/alarms", {**b, "delivered_at": now().isoformat()}).json()["delivered"]
    assert call(w, "s1", "PUT", "/research/consent", dict(text_version="v1", agree=False)).json() == {"consented": False}


def test_websocket_auth_and_snapshot(w):
    start(w); send(w, fix(1))
    with w.c.websocket_connect(f"/api/v1/ws/trips/{w.trip}") as ws:
        ws.send_json({"token": w.h["s1"]["Authorization"][7:]}); assert ws.receive_json()["location"]["quality"] == "LIVE"
    with w.c.websocket_connect(f"/api/v1/ws/trips/{w.trip}") as ws:
        ws.send_json({"token": "bad"}); assert ws.receive()["code"] == 4401


def test_upload_token_is_limited_to_one_trip(w):
    p = f"/api/v1/trips/{w.trip}"
    assert call(w, "driver", "POST", f"/trips/{w.trip}/upload-token").status_code == 409
    start(w); k = call(w, "driver", "POST", f"/trips/{w.trip}/upload-token").json()["token"]
    ok = lambda url, tok: w.c.post(url + "/positions/batch", json=dict(fixes=[fix(1)]), headers={"X-Trip-Token": tok}).status_code  # noqa: E731
    assert ok(p, k) == 200 and ok(f"/api/v1/trips/{w.trip2}", k) == 401 and ok(p, k[:-1] + "x") == 401
    assert w.c.get("/api/v1/users/me", headers={"X-Trip-Token": k}).status_code == 401
    call(w, "driver", "POST", f"/trips/{w.trip}/end"); assert ok(p, k) == 409


def test_six_digit_code(w):
    j = choose(w); start(w)
    ev = lambda c: call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="code", code=c))  # noqa: E731
    good = call(w, "driver", "GET", f"/trips/{w.trip}/qr").json()["code"]
    assert ev("12").status_code == 422 and ev(good).json()["state"] == "confirmed" and occ(w)["onboard"] == 1
    assert [ev("000").status_code for _ in range(5)][-1] == 429


def test_position_follows_the_road_not_a_straight_line(w):
    start(w); send(w, fix(1, lat=23.7360, lon=90.5686))
    loc = call(w, "s1", "GET", f"/trips/{w.trip}").json()["location"]
    r = call(w, "s1", "GET", "/routes").json()[0]
    assert len(r["line"]) > 40 and 5 < loc["km"] < 20 and {x["level"] for x in r["traffic"]} == {"unknown"}


def test_traffic_from_our_own_buses(w):
    start(w); L = [x for x in call(w, "s1", "GET", "/routes").json()[0]["line"] if x[2] < 2]
    a, b = L[0], L[-1]
    pts = [fix(400 - 20 * i, lat=a[0] + (b[0] - a[0]) * i / 200, lon=a[1] + (b[1] - a[1]) * i / 200) for i in range(20)]
    send(w, *pts); assert call(w, "s1", "GET", "/routes").json()[0]["traffic"][0]["level"] == "heavy"


def test_admin_schedules_without_double_booking(w):
    o = call(w, "admin", "GET", "/admin/setup").json()
    assert call(w, "admin", "POST", "/admin/drivers", dict(name="Karim", member_id="D-18", email="k@example.edu", password=PW)).status_code == 201
    b = dict(route_id=o["routes"][0]["id"], vehicle_id=o["vehicles"][0]["id"], driver_id=o["drivers"][0]["id"], departs_at=(now() + timedelta(hours=6)).isoformat())
    assert call(w, "admin", "POST", "/admin/trips", b).status_code == 201
    assert call(w, "admin", "POST", "/admin/trips", b).json()["detail"] == "driver_or_bus_already_booked"
    assert call(w, "driver", "POST", "/admin/trips", b).status_code == 403


def test_driver_sees_a_cash_claim_before_verifying(w):
    j = choose(w)
    start(w)
    code = call(w, "driver", "GET", f"/trips/{w.trip}/qr").json()["code"]
    call(w, "s1", "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="code", code=code))
    call(w, "s1", "POST", f"/payments/{j}/claim")
    assert [x["journey_id"] for x in call(w, "driver", "GET", f"/trips/{w.trip}/requests").json()["cash"]] == [j]


def test_password_change_signs_out_other_devices(w):
    other = w.c.post("/api/v1/auth/login", json=dict(email="s1@example.edu", password=PW)).json()["access_token"]
    assert call(w, "s1", "POST", "/auth/password", dict(current="wrong", new="another-pass-99")).status_code == 403
    assert call(w, "s1", "POST", "/auth/password", dict(current=PW, new="short")).status_code == 422
    assert call(w, "s1", "POST", "/auth/password", dict(current=PW, new="another-pass-99")).status_code == 204
    assert w.c.get("/api/v1/users/me", headers={"Authorization": "Bearer " + other}).status_code == 401
    assert call(w, "s1", "GET", "/users/me").status_code == 200
    assert w.c.post("/api/v1/auth/login", json=dict(email="s1@example.edu", password="another-pass-99")).status_code == 200


def test_complaint_and_reply_stay_private(w):
    x = call(w, "s1", "POST", "/complaints", dict(category="bus", text="The bus was late")).json()["id"]
    assert call(w, "s2", "GET", "/complaints").json() == []
    assert call(w, "s1", "POST", f"/admin/complaints/{x}/reply", dict(text="no")).status_code == 403
    assert call(w, "admin", "POST", f"/admin/complaints/{x}/reply", dict(text="We will check")).status_code == 200
    assert call(w, "s1", "GET", "/complaints").json()[0]["reply"] == "We will check"


# ---- things that go wrong on a real day -----------------------------------------
def get_on(w, who="s1"):
    j = choose(w, who)
    code = call(w, "driver", "GET", f"/trips/{w.trip}/qr").json()["code"]
    assert call(w, who, "POST", f"/journeys/{j}/events", dict(event_id=eid(), kind="code", code=code)).status_code == 200
    return j


def test_a_forgotten_get_off_does_not_trap_the_driver(w):
    start(w)
    j = get_on(w)
    assert call(w, "driver", "POST", f"/trips/{w.trip}/end").json()["detail"] == "passengers_unresolved"
    assert call(w, "driver", "POST", f"/trips/{w.trip}/end?everyone_off=true").json()["status"] == "ended"
    assert [x["state"] for x in call(w, "s1", "GET", "/journeys").json() if x["id"] == j] == ["completed"]
    assert call(w, "s1", "POST", f"/payments/{j}/claim").status_code == 200


def test_a_trip_nobody_started_releases_the_student(w):
    choose(w)
    with SessionLocal() as s:
        s.get(main.Trip, w.trip).departs_at = now() - timedelta(hours=3)
        s.commit()
    assert [t["status"] for t in call(w, "s1", "GET", "/schedules").json() if t["id"] == w.trip] == ["cancelled"]
    assert call(w, "s1", "GET", "/journeys").json()[0]["state"] == "cancelled"
    assert call(w, "s1", "POST", "/interests", dict(trip_id=w.trip2, from_pos=0, to_pos=3)).status_code == 200


def test_office_can_close_and_cancel_trips(w):
    j = choose(w)
    assert call(w, "s1", "POST", f"/admin/trips/{w.trip}/cancel").status_code == 403
    assert call(w, "admin", "POST", f"/admin/trips/{w.trip}/cancel").json()["status"] == "cancelled"
    assert [x["state"] for x in call(w, "s1", "GET", "/journeys").json() if x["id"] == j] == ["cancelled"]
    assert call(w, "admin", "POST", f"/admin/trips/{w.trip}/cancel").status_code == 409


def test_tomorrows_trip_cannot_be_started_today(w):
    with SessionLocal() as s:
        s.get(main.Trip, w.trip).departs_at = now() + timedelta(hours=20)
        s.commit()
    assert call(w, "driver", "POST", f"/trips/{w.trip}/start").json()["detail"] == "too_early"


def test_a_lost_refresh_reply_does_not_sign_the_phone_out(w):
    a = w.c.post("/api/v1/auth/login", json=dict(email="s1@example.edu", password=PW)).json()
    again = lambda: w.c.post("/api/v1/auth/refresh", json=dict(refresh_token=a["refresh_token"]))  # noqa: E731
    assert again().status_code == 200 and again().status_code == 200
    with SessionLocal() as s:
        for x in s.query(main.AuthSession):
            x.rotated_at = now() - timedelta(minutes=3)
        s.commit()
    assert again().status_code == 401


def test_password_reset_and_account_removal(w):
    people = call(w, "admin", "GET", "/admin/users?status=all").json()
    s1 = next(x["id"] for x in people if x["member_id"].endswith("21"))
    assert [x["id"] for x in call(w, "admin", "GET", "/admin/users?status=all&q=21").json()] == [s1]
    assert call(w, "admin", "POST", f"/admin/users/{s1}/delete").status_code == 404
    assert call(w, "admin", "POST", f"/admin/users/{s1}/password", dict(password="temporary-pass")).status_code == 204
    assert call(w, "s1", "GET", "/users/me").status_code == 401
    w.h["s1"] = {"Authorization": "Bearer " + w.c.post("/api/v1/auth/login", json=dict(email="s1@example.edu", password="temporary-pass")).json()["access_token"]}
    assert call(w, "s1", "DELETE", "/users/me").status_code == 202
    assert call(w, "admin", "POST", f"/admin/users/{s1}/status", dict(status="active", reason="again")).status_code == 409
    assert call(w, "admin", "POST", f"/admin/users/{s1}/delete").status_code == 204
    assert all(x["id"] != s1 for x in call(w, "admin", "GET", "/admin/users?status=all").json())


def test_vehicle_and_fare_policy_lists(w):
    v = dict(number="09", registration="TEST-09", capacity=40)
    assert call(w, "admin", "POST", "/admin/vehicles", v).status_code == 201 and call(w, "admin", "POST", "/admin/vehicles", v).status_code == 409
    assert call(w, "admin", "GET", "/admin/fare-policies").json()[0]["version"] == 1


def test_migrations_match_the_models(tmp_path):
    import subprocess, sys
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{tmp_path}/m.db"}
    root = pathlib.Path(__file__).parents[1]
    for cmd in ("upgrade head", "check"):
        r = subprocess.run([sys.executable, "-m", "alembic", *cmd.split()], cwd=root, env=env, capture_output=True, text=True)
        assert r.returncode == 0, r.stdout + r.stderr
