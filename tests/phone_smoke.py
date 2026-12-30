"""Drives the installed APK on an emulator through adb: opens it, picks a bus, then checks an alarm on a locked phone."""
import re, subprocess, sys, time
import xml.etree.ElementTree as ET

PKG = "org.btlas.app"


def adb(*a):
    return subprocess.run(["adb", "shell", *a], capture_output=True, text=True, timeout=90).stdout


def nodes():
    for _ in range(6):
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
        for n in nodes():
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
    crash()
    sys.exit(f"FAIL: '{label}' not found. On screen: {words()}")


def crash():
    log = subprocess.run(["adb", "logcat", "-d", "-s", "AndroidRuntime:E", "ReactNativeJS:V", "ReactNative:E"], capture_output=True, text=True).stdout
    print(log[-6000:])
    return "FATAL EXCEPTION" in log


adb("am", "start", "-W", "-n", f"{PKG}/.MainActivity")
time.sleep(12)
for x in ("Switch to English", "Get started", "Start as a student", "Find my bus", "Find buses", "View Bus 02", "I will take this bus"):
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
if crash():
    sys.exit("FAIL: the app crashed")
