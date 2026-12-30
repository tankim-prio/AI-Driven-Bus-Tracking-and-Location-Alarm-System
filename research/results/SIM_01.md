# Simulation result 01

**Synthetic data only.** Buses, riders and GPS faults are invented by `services/ai/sim.py`. This tests the pipeline and the logic; it says nothing about real passengers and must not be reported as evidence of effect.

Setup: 6 independent worlds of 120 days. First 60% of days train, next 15% tune, last 25% test. Route 2 is held out entirely. Settings were chosen on tuning days only, using cost = 20 x miss rate + mean wait (minutes). The weight 20 is an assumption.

| Method | Missed bus | Wait (min) | Cost |
|---|---|---|---|
| B1 fixed schedule | 23.3% | 10.8 | 15.45 |
| B2 fixed distance | 40.4% | 5.4 | 13.54 |
| B3 speed ETA, 15 min | 41.3% | 4.5 | 12.73 |
| B4 speed ETA + stated times | 64.2% | 2.8 | 15.62 |
| B5 B4 with tuned buffer | 18.4% | 6.5 | 10.14 |
| B6 ML ETA with tuned lead | 17.3% | 6.6 | 10.06 |
| RAPAB (full) | 13.1% | 5.5 | 8.17 |
| RAPAB without reliability | 14.0% | 5.5 | 8.27 |
| RAPAB without personalisation | 15.7% | 7.1 | 10.22 |

Mean over worlds, test days, known routes. RAPAB minus alternative, with the number of worlds whose 95% interval (days resampled) excludes zero:

| Against | Missed bus | Clear in | Wait (min) | Clear in |
|---|---|---|---|---|
| B1 fixed schedule | -10.2 pts | 6/6 | -5.23 | 6/6 |
| B2 fixed distance | -27.3 pts | 6/6 | +0.10 | 5/6 |
| B3 speed ETA, 15 min | -28.2 pts | 6/6 | +1.07 | 5/6 |
| B4 speed ETA + stated times | -51.0 pts | 6/6 | +2.76 | 6/6 |
| B5 B4 with tuned buffer | -5.3 pts | 6/6 | -0.92 | 5/6 |
| B6 ML ETA with tuned lead | -4.2 pts | 6/6 | -1.05 | 6/6 |
| RAPAB without reliability | -0.9 pts | 4/6 | +0.08 | 4/6 |
| RAPAB without personalisation | -2.5 pts | 3/6 | -1.55 | 5/6 |

ETA mean absolute error: trained model 3.9 min, speed only 9.7, timetable 9.9. The 10-90% range covered 75% of arrivals instead of 80%, so it is overconfident and needs calibration.

## Reading
- Personal getting-ready time does most of the work: removing it raises cost by about 2 minutes.
- The reliability part adds little here (cost 8.17 against 8.27, and worse in one of six worlds). The ETA model already sees GPS age and accuracy, which may explain it. As it stands this does not support a separate reliability contribution; it needs a redesign or an honest negative result.
- Deadline choice, adaptive sampling and feedback are not simulated yet.
- Riders here follow every alarm at once and every alarm is delivered. Real people and phones will do worse.

Reproduce: `python -m services.ai.evaluate 7 11 12 13 14 15`. The tables are means of the JSON files in this folder.
