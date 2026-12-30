"""SYNTHETIC data only. Every number here is an assumption made to exercise the pipeline, not a measurement."""
from __future__ import annotations
import numpy as np
import pandas as pd

HORIZON = 60


def riders(rng, n):
    prep, walk = rng.gamma(6, 1.1, n), rng.gamma(9, 0.8, n)
    # People misjudge themselves; what they tell the app differs from what they do.
    return pd.DataFrame(dict(prep=prep, walk=walk, said_prep=np.maximum(1, np.round(prep * rng.normal(0.85, 0.2, n))), said_walk=np.maximum(1, np.round(walk * rng.normal(0.95, 0.12, n)))))


def world(seed=7, days=120, routes=3, trips=6, n_riders=150, per_trip=6):
    """Returns observations (one row per trip-minute before arrival), trips and rider-trip rows."""
    rng = np.random.default_rng(seed)
    who = riders(rng, n_riders)
    obs, tr, rt, tid = [], [], [], 0
    km0 = rng.uniform(9, 16, routes); base = rng.uniform(17, 24, routes); jam = rng.uniform(0.25, 0.6, routes)
    for d in range(days):
        rain, day = rng.random() < 0.25, rng.normal(0, 0.1)
        for r in range(routes):
            for k in range(trips):
                dep = 420 + k * 45
                peak = np.exp(-((dep - 520) / 55) ** 2)
                speed = base[r] * (1 - jam[r] * peak) * (0.85 if rain else 1) * np.exp(day + rng.normal(0, 0.08))
                # The timetable knows the usual rush hour but nothing about today.
                sched = dep + km0[r] / (base[r] * (1 - jam[r] * peak)) * 60
                t, x, log, e = dep + max(-1, rng.normal(1.5, 2.5)), 0.0, [], 0.0
                hist = []
                while x < km0[r]:
                    e = 0.85 * e + rng.normal(0, 0.16)
                    v = 0.0 if rng.random() < 0.07 else speed * np.exp(e)
                    x += v / 60; t += 1; hist.append((t, x))
                over = (x - km0[r]) / max(v / 60, 1e-6)
                arr = t - over
                weak = rng.random() < 0.3
                a0, a1 = (sorted(rng.uniform(dep, arr, 2)) if weak else (0, 0))
                last, acc = None, 0
                for i, (tm, xm) in enumerate(hist[:-1]):
                    lost = a0 <= tm <= a1
                    if not lost or last is None or rng.random() < 0.1:
                        acc = float(rng.gamma(4, 12)) if weak and rng.random() < 0.4 else float(rng.gamma(4, 3))
                        j = max(0, i - 8)
                        last = (tm, xm + rng.normal(0, acc / 1000), (xm - hist[j][1]) / max(1, tm - hist[j][0]) * 60)
                    log.append((tid, d, r, tm, last[1], last[2], (tm - last[0]) * 60, acc))
                o = pd.DataFrame(log, columns="trip day route now km kmh age acc".split())
                o["rem"], o["dep"], o["rain"], o["sched"], o["arrive"] = km0[r] - o.km, dep, int(rain), sched, arr
                obs.append(o[o.now >= arr - HORIZON])
                tr.append((tid, d, r, dep, sched, arr))
                for w in rng.choice(n_riders, per_trip, replace=False):
                    rt.append((tid, d, r, w, who.prep[w] * rng.lognormal(0, 0.22), who.walk[w] * rng.lognormal(0, 0.1), who.said_prep[w], who.said_walk[w]))
                tid += 1
    return pd.concat(obs, ignore_index=True), pd.DataFrame(tr, columns="trip day route dep sched arrive".split()), pd.DataFrame(rt, columns="trip day route rider prep walk said_prep said_walk".split())
