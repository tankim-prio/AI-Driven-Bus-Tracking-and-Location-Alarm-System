"""Fetches the road line for the demo route from the public OSRM server (OpenStreetMap data, ODbL). Run rarely."""
import json, urllib.request
VIA = [(90.4345, 23.7104), (90.5094, 23.6979), (90.5257, 23.7040), (90.5462, 23.6920), (90.5688, 23.7853)]
u = "https://router.project-osrm.org/route/v1/driving/" + ";".join(f"{a},{b}" for a, b in VIA) + "?overview=full&geometries=geojson&continue_straight=true"
r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "AI-BTLAS route setup"}), timeout=60))["routes"][0]
print("ROUTE " + json.dumps(dict(legs=[l["distance"] for l in r["legs"]], stops=VIA[1:], line=[[round(x, 5), round(y, 5)] for x, y in r["geometry"]["coordinates"]]), separators=(",", ":")))
