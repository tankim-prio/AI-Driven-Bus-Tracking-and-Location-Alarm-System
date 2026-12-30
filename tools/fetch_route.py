"""Fetches the road line for the demo route from the public OSRM server (OpenStreetMap data, ODbL). Run rarely."""
import json, time, urllib.request
A, C = [(90.4345, 23.7104), (90.5094, 23.6979), (90.5257, 23.7040)], [(90.5688, 23.7853)]
for name, mid, straight in (("a", (90.5467, 23.6905), "true"), ("b", (90.5467, 23.6905), "default"), ("c", (90.5455, 23.6913), "true"), ("d", (90.5440, 23.6923), "true"), ("e", (90.5462, 23.6920), "true"), ("f", (90.5470, 23.6930), "true"), ("g", None, "true")):
    pts = A + ([mid] if mid else []) + C
    u = "https://router.project-osrm.org/route/v1/driving/" + ";".join(f"{a},{b}" for a, b in pts) + f"?overview=full&geometries=geojson&steps=true&continue_straight={straight}"
    r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "AI-BTLAS route setup"}), timeout=60))
    w, r = r["waypoints"], r["routes"][0]
    print("SUM", name, [round(l["distance"]) for l in r["legs"]], [x["location"] + [x["name"]] for x in w][3:], [(s["name"], s.get("ref"), round(s["distance"]), s["maneuver"].get("modifier")) for l in r["legs"][2:] for s in l["steps"]])
    print("ROUTE_" + name + " " + json.dumps(dict(legs=[l["distance"] for l in r["legs"]], way=[x["location"] for x in w], line=[[round(x, 5), round(y, 5)] for x, y in r["geometry"]["coordinates"]]), separators=(",", ":")))
    time.sleep(2)
