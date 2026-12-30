import numpy as np
from services.ai.evaluate import X, run, simulate
from services.ai.sim import world


def test_same_seed_same_world_and_no_future_columns():
    a, b = world(3, 6)[0], world(3, 6)[0]
    assert a.equals(b) and not {"arrive", "km", "day", "trip"} & set(X)
    assert (a.arrive > a.now).all() and (a.age >= 0).all()


def test_earlier_alarm_never_misses_more():
    o, _, rt = world(3, 8)
    o["left"] = o.arrive - o.now
    r = [simulate(o, rt, "left", np.full(len(rt), L)).miss.mean() for L in (5, 15, 30)]
    assert r[0] >= r[1] >= r[2] and r[0] > r[2]


def test_report_is_labelled_and_split_by_time():
    r = run(3, 40)
    assert r["DATA"].startswith("SYNTHETIC") and r["split"]["test"] == "30-39"
