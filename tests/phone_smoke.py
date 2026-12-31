"""Drives the installed APK on an emulator through adb.

1. Demo student: sign in, see the map, choose a bus, check an alarm on a locked phone.
2. Real server on this machine: a driver signs in, starts a trip, and the phone's GPS reaches the server with the
   screen locked, through a network break, and stops when the trip ends.
Screenshots are printed as small base64 JPEG lines (IMG name data)."""
import base64, io, json, os, re, subprocess, sys, time, urllib.request
import xml.etree.ElementTree as ET

PKG = "org.btlas.app"


def adb(*a):
    return subprocess.run(["adb", "shell", *a], capture_output=True, text=True, timeout=90).stdout


def nodes():
    for _ in range(6):
        adb("rm", "-f", "/sdcard/u.xml")
        adb("uiautomator", "dump", "/sdcard/u.xml")
        try:
            return list(ET.fromstring(adb("cat", "/sdcard/u.xml")).iter("node"))
        except ET.ParseError:
            time.sleep(2)
    return []


def words():
    return [x for n in nodes() for x in (n.get("text"), n.get("content-desc")) if x]


def tap(label, tries=10):
    for i in range(tries):
        # The last match wins: a heading can carry the same words as the button below it.
        for n in reversed(nodes()):
            if label in (n.get("text"), n.get("content-desc")):
                x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
                if y2 > y1:
                    adb("input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
                    print("tapped:", label, flush=True)
                    time.sleep(2)
                    return
        if i > 3:
            adb("input", "swipe", "500", "1100", "500", "700", "300")
        time.sleep(2)
    shot("failure")
    crash()
    sys.exit(f"FAIL: '{label}' not found. On screen: {words()}")


def crash():
    log = subprocess.run(["adb", "logcat", "-d", "-s", "AndroidRuntime:E", "ReactNativeJS:V", "ReactNative:E"], capture_output=True, text=True).stdout
    print(log[-6000:])
    return "FATAL EXCEPTION" in log


def shot(name):
    from PIL import Image
    im = Image.open(io.BytesIO(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=60).stdout)).convert("RGB")
    im.thumbnail((330, 760))
    out = io.BytesIO()
    im.save(out, "JPEG", quality=60)
    print("IMG", name, base64.b64encode(out.getvalue()).decode(), flush=True)


def fill(label, value):
    tap(label)
    adb("input", "text", value)
    adb("input", "keyevent", "111")
    time.sleep(1)


def awake():
    adb("input", "keyevent", "224")
    adb("wm", "dismiss-keyguard")
    time.sleep(3)


# A slow emulator can report that its own launcher hangs; that message would cover the app.
adb("settings", "put", "global", "hide_error_dialogs", "1")
# Android 13 and later start with notifications off, and Android 14 and later with exact alarms off.
adb("appops", "set", PKG, "SCHEDULE_EXACT_ALARM", "allow")
for x in ("POST_NOTIFICATIONS", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"):
    adb("pm", "grant", PKG, f"android.permission.{x}")
adb("am", "start", "-W", "-n", f"{PKG}/.MainActivity")
time.sleep(12)
tap("Switch to English")
shot("login")
tap("Student demo")
tap("Sign in")
time.sleep(20)
shot("student-map")
seen = words()
print(subprocess.run("adb logcat -d | grep -iE 'mbgl|maplibre|glyph' | tail -25 | cut -c1-260", shell=True, capture_output=True, text=True).stdout)
if os.environ.get("STYLE"):
    st = json.load(urllib.request.urlopen(urllib.request.Request("https://tiles.openfreemap.org/styles/liberty", headers={"User-Agent": "AI-BTLAS check"}), timeout=30))
    print("glyphs", st["glyphs"], [(l["id"], l["layout"]["text-field"], l["layout"].get("text-font"), l.get("minzoom")) for l in st["layers"] if "text-field" in l.get("layout", {})])
print("map note:", [x for x in seen if "map" in x.lower() or "OpenFreeMap" in x])
MAP_OK = not any("Road map unavailable" in x for x in seen)
assert "Driver" not in seen and "Admin" not in seen, "another role is visible to the student"
for x in ("Demo controls", "Pause time", "Demo controls", "Find my bus", "Find buses", "View Bus 02", "I will take this bus"):
    tap(x)
tap("Test the alarm on this phone")
print("alarm screen:", words(), flush=True)
tap("30-second test")
print("after start:", words()[-3:], flush=True)
print(adb("dumpsys", "alarm").count(PKG), "alarm entries for the app")
adb("input", "keyevent", "26")
t = time.time()
while time.time() - t < 80:
    n = adb("dumpsys", "notification", "--noredact")
    if PKG in n and "Test alarm" in n:
        print(f"PASS: alarm notification on a locked screen after about {time.time() - t:.0f} s")
        break
    time.sleep(2)
else:
    crash()
    sys.exit("FAIL: no alarm within 80 seconds")

# ---- real server ----
B, PW = "http://127.0.0.1:8000/api/v1", os.environ["DEMO_PASSWORD"]


def call(m, p, b=None, tok=""):
    r = urllib.request.Request(B + p, method=m, data=json.dumps(b).encode() if b else None, headers={"Content-Type": "application/json", "Authorization": "Bearer " + tok})
    return json.load(urllib.request.urlopen(r, timeout=20))


awake()
adb("am", "force-stop", PKG)
adb("am", "start", "-W", "-n", f"{PKG}/.MainActivity")
time.sleep(8)
assert "Sign in" not in words(), "the sign-in was not remembered"
print("PASS: sign-in is remembered after a restart")
awake()
tap("Switch to English") if "Switch to English" in words() else None
tap("Profile")
tap("Log out")
tap("Server")
fill("Email", "driver@example.edu")
fill("Password", PW)
fill("Server address", "10.0.2.2:8000")
tap("Sign in")
time.sleep(6)
shot("driver-before")
st = call("POST", "/auth/login", dict(email="student@example.edu", password=PW, device="check"))["access_token"]
line = call("GET", "/routes", tok=st)[0]["line"]


def move(i):
    """Places the emulator i steps of 90 m along the road, so one step in six seconds is about 54 km/h."""
    km = 0.09 * i
    a, b = next((p, q) for p, q in zip(line, line[1:]) if p[2] <= km <= q[2])
    f = (km - a[2]) / (b[2] - a[2] or 1)
    subprocess.run(["adb", "emu", "geo", "fix", str(a[1] + f * (b[1] - a[1])), str(a[0] + f * (b[0] - a[0]))], capture_output=True)


move(0)
tap("Start trip")
trip = [t for t in call("GET", "/schedules", tok=st) if t["status"] == "active"][0]["id"]


def loc():
    return call("GET", f"/trips/{trip}", tok=st)["location"]


def drive(a, b):
    for i in range(a, b):
        move(i)
        time.sleep(6)


drive(0, 5)
shot("driver-live")
first = loc()
print("server sees:", first)
assert first["quality"] == "LIVE", "FAIL: no live position reached the server"
adb("input", "keyevent", "223")
drive(5, 11)
second = loc()
print("locked phone:", second)
assert second["quality"] == "LIVE" and second["km"] > first["km"], "FAIL: no movement while locked"
print("PASS: the bus position reaches the server while the driver's phone is locked")
adb("svc", "wifi", "disable")
adb("svc", "data", "disable")
drive(11, 15)
cut = loc()
print("network off:", cut["quality"], cut["age_s"])
adb("svc", "wifi", "enable")
adb("svc", "data", "enable")
for _ in range(15):
    time.sleep(6)
    if loc()["recorded_at"] > cut["recorded_at"]:
        break
import sqlite3
rows = sqlite3.connect(os.environ["DB_FILE"]).execute("select recorded_at from gps_logs order by recorded_at").fetchall()
from datetime import datetime
at = [datetime.fromisoformat(str(r[0])) for r in rows]
gap = max((b - a).total_seconds() for a, b in zip(at, at[1:]))
print(len(at), "points stored, longest gap", gap, "s; server silence", cut["age_s"], "s")
assert cut["age_s"] > 15 and gap < 15, "FAIL: points from the network break were lost"
print("PASS: points saved during a network break arrive later")
awake()
shot("driver-after")
tap("End trip")
tap("Yes, end it")
time.sleep(4)
assert "TripLocationService" not in adb("dumpsys", "activity", "services", PKG), "FAIL: location service still running"
print("PASS: location sharing stops when the trip ends")
if crash():
    sys.exit("FAIL: the app crashed")
if not MAP_OK:
    sys.exit("FAIL: the road map did not load")
