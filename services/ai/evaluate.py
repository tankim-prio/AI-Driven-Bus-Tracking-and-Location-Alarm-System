"""python -m services.ai.evaluate   Trains on early days, tunes on later days, reports once on the last days."""
from __future__ import annotations
import hashlib, json, pathlib, sys
from datetime import date
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor as GB
from .sim import world

X = ["rem", "kmh", "age", "acc", "dep", "rain", "sched_left"]
DWELL, QS = 1.0, (0.1, 0.25, 0.5, 0.9)
HELD_ROUTE = 2


def fit(o):
    y = o.arrive - o.now
    return {q: GB(loss="quantile", quantile=q, max_iter=200, learning_rate=0.06, max_leaf_nodes=24, min_samples_leaf=60, random_state=0).fit(o[X], y) for q in QS}


def features(o, models):
    o = o.copy()
    p = np.sort(np.column_stack([m.predict(o[X]) for m in models.values()]), axis=1).clip(0)
    for i, q in enumerate(QS):
        o[f"q{int(q * 100)}"] = p[:, i]
    # A plain speed ETA trusts the last point as if it were current.
    o["speed_eta"] = (o.rem.clip(lower=0) / o.kmh.clip(lower=4) * 60)
    o["bad"] = (o.age > 90) | (o.acc > 100)
    return o


def personal(hist):
    """Per rider: median and spread of past getting-ready time, shrunk towards everyone while data is scarce."""
    h = hist.assign(t=hist.prep + hist.walk)
    allm, alls = h.t.median(), h.t.std()
    g = h.groupby("rider").t.agg(["median", "std", "size"])
    w = g["size"] / (g["size"] + 5)
    return (w * g["median"] + (1 - w) * allm), (w * g["std"].fillna(alls) + (1 - w) * alls), allm, alls


def simulate(o, rt, signal, lead):
    """Alarm at the first minute when the signal falls to the lead. No alarm by arrival counts as a miss."""
    out = np.full(len(rt), np.nan)
    by = {k: (g.now.to_numpy(), g[signal].to_numpy(), g.arrive.iloc[0]) for k, g in o.groupby("trip")}
    for i, (t, L) in enumerate(zip(rt.trip.to_numpy(), np.asarray(lead, float))):
        now, s, _ = by[t]
        hit = np.flatnonzero(s <= L)
        if len(hit):
            out[i] = now[hit[0]]
    arr = rt.trip.map({k: v[2] for k, v in by.items()}).to_numpy()
    ready = out + rt.prep.to_numpy() + rt.walk.to_numpy()
    miss = ~(ready <= arr + DWELL)
    return pd.DataFrame(dict(day=rt.day.to_numpy(), rider=rt.rider.to_numpy(), miss=miss, wait=np.where(miss, np.nan, np.maximum(0, arr - ready))))


cost = lambda r, k=20: k * r.miss.mean() + r.wait.mean()  # noqa: E731  one missed bus is worth twenty minutes of waiting


def policies(o, rt, stats):
    med, sd, am, asd = stats
    m, s = rt.rider.map(med).fillna(am), rt.rider.map(sd).fillna(asd)
    said = rt.said_prep + rt.said_walk
    o["sched_eta"] = o.sched - o.now
    o["safe25"] = np.where(o.bad, o.q10, o.q25)
    return {
        "B1 fixed schedule": ("sched_eta", lambda b: 15 + 0 * said, [0]),
        "B2 fixed distance": ("rem", lambda b: 4 + 0 * said, [0]),
        "B3 speed ETA, 15 min": ("speed_eta", lambda b: 15 + 0 * said, [0]),
        "B4 speed ETA + stated times": ("speed_eta", lambda b: said, [0]),
        "B5 B4 with tuned buffer": ("speed_eta", lambda b: said + b, np.arange(-4, 16)),
        "B6 ML ETA with tuned lead": ("q50", lambda b: b + 0 * said, np.arange(8, 34)),
        "RAPAB (full)": ("safe25", lambda b: m + b * s, np.arange(-1, 3.1, 0.25)),
        "RAPAB without reliability": ("q50", lambda b: m + b * s, np.arange(-1, 3.1, 0.25)),
        "RAPAB without personalisation": ("safe25", lambda b: b + 0 * said, np.arange(8, 34)),
    }


def ci(a, b, col, rng, n=1000):
    """Paired difference a - b with whole days resampled, because trips on one day are not independent."""
    ga, gb = a.groupby("day")[col], b.groupby("day")[col]
    t = pd.DataFrame(dict(sa=ga.sum(), na=ga.count(), sb=gb.sum(), nb=gb.count())).to_numpy(float)
    d = []
    for _ in range(n):
        z = t[rng.integers(0, len(t), len(t))].sum(0)
        d.append(z[0] / z[1] - z[2] / z[3])
    z = t.sum(0)
    return [round(float(x), 4) for x in (z[0] / z[1] - z[2] / z[3], *np.percentile(d, [2.5, 97.5]))]


def run(seed=7, days=120):
    o, _, rt = world(seed, days)
    o["sched_left"] = o.sched - o.now
    a, b = int(days * 0.6), int(days * 0.75)
    known = o.route != HELD_ROUTE
    models = fit(o[known & (o.day < a)])
    o = features(o, models)
    cut = lambda f, lo, hi, held: f[(f.day >= lo) & (f.day < hi) & ((f.route == HELD_ROUTE) == held)].reset_index(drop=True)  # noqa: E731
    chosen, res = {}, {}
    vo, vr = cut(o, a, b, False), cut(rt, a, b, False)
    for name, (sig, lead, grid) in policies(vo, vr, personal(rt[(rt.day < a) & (rt.route != HELD_ROUTE)])).items():
        chosen[name] = float(min(grid, key=lambda g: cost(simulate(vo, vr, sig, lead(g)))))
    final = personal(rt[(rt.day < b) & (rt.route != HELD_ROUTE)])
    for part, held in (("test_days", False), ("unseen_route", True)):
        to, tr = cut(o, b, days, held), cut(rt, b, days, held)
        runs = {n: simulate(to, tr, s, l(chosen[n])) for n, (s, l, _) in policies(to, tr, final).items()}
        rng = np.random.default_rng(1)
        y = to.arrive - to.now
        res[part] = dict(
            rider_trips=len(tr),
            policies={n: dict(setting=chosen[n], miss_rate=round(float(r.miss.mean()), 4), mean_wait_min=round(float(r.wait.mean()), 2), cost=round(float(cost(r)), 2)) for n, r in runs.items()},
            rapab_minus={n: dict(miss=ci(runs["RAPAB (full)"], runs[n], "miss", rng), wait=ci(runs["RAPAB (full)"], runs[n], "wait", rng)) for n in runs if n != "RAPAB (full)"},
            eta=dict(mae_ml=round(float((to.q50 - y).abs().mean()), 2), mae_speed=round(float((to.speed_eta - y).abs().mean()), 2), mae_schedule=round(float((to.sched_eta - y).abs().mean()), 2), coverage_10_90=round(float(((y >= to.q10) & (y <= to.q90)).mean()), 3), mae_ml_bad_gps=round(float((to.q50 - y)[to.bad].abs().mean()), 2), mae_speed_bad_gps=round(float((to.speed_eta - y)[to.bad].abs().mean()), 2)),
        )
    return dict(DATA="SYNTHETIC. Not evidence about real passengers or buses.", date=str(date.today()), seed=seed, days=days, split=dict(train=f"0-{a - 1}", validation=f"{a}-{b - 1}", test=f"{b}-{days - 1}", held_out_route=HELD_ROUTE), libraries=dict(sklearn=sklearn.__version__, numpy=np.__version__), code_sha256=hashlib.sha256(b"".join((pathlib.Path(__file__).parent / f).read_bytes() for f in ("sim.py", "evaluate.py"))).hexdigest()[:16], results=res)


if __name__ == "__main__":
    seeds = [int(x) for x in sys.argv[1:]] or [7]
    for sd in seeds:
        r = run(sd)
        p = pathlib.Path(__file__).parents[2] / f"research/results/sim_seed{sd}.json"
        p.write_text(json.dumps(r, indent=1))
        for part, v in r["results"].items():
            print(f"\nseed {sd} {part} n={v['rider_trips']} eta={v['eta']}")
            for n, q in v["policies"].items():
                print(f"  {n:32s} miss {q['miss_rate']:.3f}  wait {q['mean_wait_min']:5.2f}  cost {q['cost']:5.2f}  set {q['setting']}")
        for n in ("B5 B4 with tuned buffer", "B6 ML ETA with tuned lead", "RAPAB without reliability", "RAPAB without personalisation"):
            print("  diff vs", n, r["results"]["test_days"]["rapab_minus"][n])
