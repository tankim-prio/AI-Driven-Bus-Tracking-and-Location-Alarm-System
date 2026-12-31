# Research gaps (first pass, 31 December 2026)
Based on about 30 searches and 19 records in `literature.csv`. Most records were checked from abstracts or previews only. "Not found" means not found in this pass; it is not proof of novelty.

| Direction | State of the field | Judgement |
|---|---|---|
| Bus tracking app | Many papers | Not a contribution |
| ETA range | L01, L14 | Use as a component |
| Deadline-aware bus choice | L15, L16 | Not new alone |
| Boarding by Bluetooth | L17 and others | Not new alone |
| Traffic from few buses | Probe-vehicle work is old | Only with real local data |
| Alert limits | L10 and general notification work | Component |
| Learning each rider's preparation time | L03 asks for more work | Useful, contested |
| **Does the alarm reach the person in time, by phone model** | No transport study found; L18 is nearest | Strongest candidate |
| **One alert decision over GPS age, ETA range, rider and phone delivery, able to say "live data is not reliable"** | Not found | Main contribution candidate |
| **Field trial with students in Bangladesh** | L03 notes few Global South studies | Strong support |

## Candidate papers
1. Main: the joint alert decision with a field trial.
2. Early: a measurement study of alarm delay on common phones. Needs phones, not riders' travel data.
3. Data: an open, anonymised data set from university buses.
4. Later: traffic from a few buses.

## Trial size (rough)
Missed buses falling from 15% to 10%, 80% power, two-sided 5%: about 680 journeys per condition. With a design effect of 3 for repeated journeys, about 4,100 in total, for example 50 students for 8 weeks at 10 journeys a week. The real miss rate and correlation must come from a pilot.

## Before claiming novelty
L02 was read as a preprint; compare it with the final version. Read L18; search Scopus and Google Scholar with a written protocol; repeat before submission.

## After reading L02, L05 and L19 in full
- L02 assumes the prediction is accurate and says larger errors belong to the algorithm. Our case starts there. In our re-computation (`check_optimal_release.py`), if the bus is really 4 minutes earlier than shown, its best rule misses 14.4% instead of 1.3%. This is an illustration with an assumed error, not evidence.
- L02 recommends asking for the trip purpose: exam, class or other.
- L05 supports simple models and recording boardings and stop time. Its sensors are not available to us.
- L19 supports showing "about 9 min (8 to 13)". A field test is still open.
