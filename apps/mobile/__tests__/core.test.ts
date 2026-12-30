import v from '../../../packages/shared/vectors.json';
import { alarmLeads, dueStage, etaInterval, failureRisk, fare, gpsQuality, nextJourney } from '../src/core';
import { act, busView, etaTo, getState, options, trip, TRIPS } from '../src/demo/engine';

describe('shared vectors', () => {
  test.each(v.fare)('fare %o', x => { const f = fare(x.km, { version: 1, rate: x.rate, min: x.min, discount: x.discount }); expect([f.base, f.total]).toEqual([x.base, x.total]); });
  test.each(v.failure)('failure %o', x => expect(failureRisk(x.miss, x.late)).toBeCloseTo(x.failure, 6));
  test.each(v.quality)('quality %o', x => expect(gpsQuality(x.age, x.acc, x.interval, x.onRoute)).toBe(x.state));
  test.each(v.alarmLeads)('leads %o', x => expect(alarmLeads(x)).toEqual(x.leads));
  test.each(v.boarding)('boarding %o', x => expect(nextJourney(x.from as never, x.event as never)).toBe(x.to));
});

test('stale data gives no ETA, weak data a wider one', () => {
  expect(etaInterval(8, 'STALE')).toBeNull();
  const a = etaInterval(8, 'LIVE')!, b = etaInterval(8, 'DEGRADED')!;
  expect(b.hi - b.lo).toBeGreaterThan(a.hi - a.lo);
});
test('an early bus fires only the most urgent stage', () => {
  expect(dueStage(4, [15, 10, 5], [true, true, true], [])).toBe(3);
  expect(dueStage(4, [15, 10, 5], [true, true, true], [3])).toBe(0);
  expect(dueStage(12, [15, 10, 5], [true, true, true], [1])).toBe(0);
});

describe('demo journey', () => {
  beforeEach(() => act.reset());
  const toArrival = () => { act.choose('TR-208'); const seen: number[] = []; while (getState().alarm?.stage !== 4) { act.nextEvent(); seen.push(getState().alarm!.stage); } return seen; };

  test('recommends bus 02 for the 10:15 target', () => { expect(options().find(o => o.best)!.t.bus).toBe('02'); expect(options().find(o => o.t.bus === '04')!.risk.level).toBe('high'); });
  test('four stages in order at 15, 10, 5 and arrival', () => { expect(toArrival()).toEqual([1, 2, 3, 4]); expect(Math.floor(getState().now)).toBe(525); });
  test('a bus I am already waiting for stays the advice when it arrives', () => { toArrival(); expect(options().find(o => o.best)!.t.bus).toBe('02'); });
  test('TC-27 changing or cancelling corrects the waiting count', () => {
    act.choose('TR-208'); expect(busView(trip('TR-208')).waiting[0]).toBe(5);
    act.choose('TR-209'); expect(busView(trip('TR-208')).waiting[0]).toBe(4); expect(busView(trip('TR-209')).waiting[0]).toBe(7);
    act.cancel(); expect(busView(trip('TR-209')).waiting[0]).toBe(6);
  });
  test('TC-09, TC-23, TC-10 wrong bus, repeated QR, temporary exit', () => {
    toArrival();
    expect(act.scan(act.qr('TR-209'))).toBe('wrong'); expect(getState().journey!.state).toBe('waiting');
    expect(act.scan('BTLAS-DEMO|TR-208|00:01')).toBe('expired');
    expect(busView(trip('TR-208')).onboard).toBe(37);
    expect(act.scan(act.qr('TR-208'))).toBe('ok'); expect(busView(trip('TR-208')).onboard).toBe(38); expect(busView(trip('TR-208')).waiting[0]).toBe(4);
    expect(act.scan(act.qr('TR-208'))).toBe('already'); expect(busView(trip('TR-208')).onboard).toBe(38);
    const f = getState().journey!.fare; act.tempExit(); expect(busView(trip('TR-208')).onboard).toBe(37);
    act.scan(act.qr('TR-208')); expect(busView(trip('TR-208')).onboard).toBe(38); expect(getState().journey!.fare).toBe(f);
  });
  test('destination stages, then claim is not payment until the driver verifies; TC-16, TC-28', () => {
    toArrival(); act.scan(act.qr('TR-208'));
    const seen: number[] = []; while (getState().alarm?.kind !== 'dest' || getState().alarm!.stage < 4) { act.nextEvent(); seen.push(getState().alarm!.stage); }
    expect(seen).toEqual([1, 2, 3, 4]); expect(Math.round(getState().now)).toBe(595);
    act.complete(); act.newPolicy(9, 10, 0);
    expect(getState().journey!.fare!.total).toBe(21.5);
    expect(act.claim()).toBe(true); expect(act.claim()).toBe(false); expect(getState().journey!.pay).toBe('claimed');
    act.verifyPay(); act.verifyPay(); expect(getState().journey!.pay).toBe('verified'); expect(getState().past).toHaveLength(1);
  });
  test('TC-11 leaving without boarding is a miss, TC-19 cancel is not', () => {
    toArrival(); act.notBoarded(); expect(getState().journey!.state).toBe('missed'); expect(options().every(o => o.t.bus !== '02')).toBe(true);
    act.choose('TR-209'); act.cancel(); act.advance(30); expect(getState().journey!.state).toBe('cancelled'); expect(getState().alarm).toBeNull();
  });
  test('TC-07, TC-26 lost GPS stops the ETA and stage 4, then recovers', () => {
    act.choose('TR-208'); act.advance(8); act.gps(false); act.setSpeed(0); act.advance(2);
    expect(busView(trip('TR-208')).quality).toBe('STALE'); expect(etaTo(trip('TR-208'), 0)).toBeNull();
    for (let i = 0; i < 6; i++) act.advance(4);
    expect(getState().fired).not.toContain(4);
    act.gps(true); expect(busView(trip('TR-208')).quality).toBe('LIVE');
  });
  test('TC-02 a paused bus is late for everyone', () => { act.choose('TR-208'); act.advance(6); const a = etaTo(trip('TR-208'), 0)!.mid; act.pause('TR-208'); act.advance(3); act.pause(null); expect(etaTo(trip('TR-208'), 0)!.mid).toBeCloseTo(a, 1); expect(busView(trip('TR-208')).late).toBe(3); });
  test('manual boarding stays pending until approved; trip cannot end with me onboard', () => {
    toArrival(); act.manualRequest(); expect(busView(trip('TR-208')).onboard).toBe(37); act.manualDecide(true); expect(busView(trip('TR-208')).onboard).toBe(38); expect(act.end('TR-208')).toBe(false);
  });
  test('counts never exceed capacity', () => { for (let i = 0; i < 130; i++) { act.advance(1); TRIPS.forEach(t => { const b = busView(t); expect(b.onboard).toBeLessThanOrEqual(t.cap); expect(b.onboard).toBeGreaterThanOrEqual(0); }); } });
});

test('the demo morning repeats until a bus is chosen', () => {
  const { act, getState } = require('../src/demo/engine'); act.reset(); act.setSpeed(60);
  for (let i = 0; i < 60; i++) act.tick(1);
  expect(getState().now).toBeLessThan(523);
  act.choose('TR-208'); for (let i = 0; i < 25; i++) act.tick(1);
  expect(getState().alarm).not.toBeNull(); act.reset();
});
test('the app and the server use the same road line', () => {
  const a = require('../src/demo/route03.json'), b = require('../../../packages/shared/route03.json');
  expect(a).toEqual(b);
});
test('road line: stops fall on their approved distances', () => {
  const { makeLine, pointAt, slice, metres } = require('../src/core/geo'); const { segments } = require('../src/demo/route03.json');
  const l = makeLine(segments, [-8.5, 0, 2, 4.8, 17.2]);
  expect(metres(pointAt(l, 4.8), [90.54726, 23.69151])).toBeLessThan(1);
  expect(metres(pointAt(l, 99), [90.56879, 23.7853])).toBeLessThan(1);
  expect(slice(l, 0, 2)[0]).toEqual(pointAt(l, 0));
});
test.each([['192.168.0.5:8000', 'http://192.168.0.5:8000'], ['https://bus.example.edu/', 'https://bus.example.edu'], ['bus.example.edu', 'https://bus.example.edu'], ['http://bus.example.edu', null], ['http://192.168.0.5.evil.com', null], ['http://10.0.2.2:8000', 'http://10.0.2.2:8000'], ['', null], ['javascript:alert(1)', null]])('server address %s', (a, b) => {
  expect(require('../src/core/address').serverAddress(a)).toBe(b);
});
