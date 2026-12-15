import assert from 'assert';
import fs from 'fs';
import { shiftMonth, parseUtc } from '../js/utcCalendar.js';
import { sliderValueToTimeWarp, timeControls } from '../js/timeNavigation.js';
import { createSimulationClock, SIMULATION_CLOCK_DEFAULTS, simulationRateLabel, simulationRateDescription } from '../js/simulationClock.js';

function run() {
  const start = Date.parse('2026-08-23T00:00:00Z');
  const clock = createSimulationClock({
    initialTimeMs: start,
    initialRate: 2
  });
  const stableState = clock.state();

  assert.strictEqual(clock.tick(0.5), stableState, 'clock tick reuses its state object');
  assert.strictEqual(SIMULATION_CLOCK_DEFAULTS.millisecondsPerWarpSecond, 1000);
  assert.strictEqual(stableState.timeMs, start + 1000, '2× advances two seconds per real second');
  clock.setRate(-2);
  clock.tick(0.5);
  assert.strictEqual(stableState.timeMs, start, 'equal reverse Time x returns to the exact original UTC instant');
  clock.setRate(0);
  clock.tick(5);
  assert.strictEqual(stableState.timeMs, start, 'Time x zero pauses the authoritative clock');

  const gapClock = createSimulationClock({ initialTimeMs: start, initialRate: 60 });
  gapClock.tick(30);
  assert.strictEqual(
    gapClock.state().timeMs,
    start + 60 * 1000 * 30,
    'background-tab elapsed time is retained at the chosen playback speed'
  );

  const bounded = createSimulationClock({
    initialTimeMs: start,
    initialRate: 1,
    bounds: { minTimeMs: start - 60_000, maxTimeMs: start + 60_000 }
  });
  bounded.tick(120);
  assert.strictEqual(bounded.state().timeMs, start + 60_000, 'clock clamps at the supported ephemeris end');
  assert.strictEqual(bounded.state().boundary, 'end', 'clock reports the reached ephemeris boundary');
  assert.strictEqual(bounded.state().rate, 0, 'clock pauses instead of extrapolating beyond ephemeris data');
  bounded.setRate(-1);
  assert.strictEqual(bounded.state().boundary, null, 'an inward reverse rate leaves the end boundary');
  bounded.tick(120);
  assert.strictEqual(bounded.state().timeMs, start - 60_000, 'reverse time clamps at the supported start');
  assert.strictEqual(bounded.state().boundary, 'start', 'reverse boundary is explicit');
  assert.throws(
    () => bounded.setBounds({ minTimeMs: start + 1, maxTimeMs: start }),
    /minimum time cannot exceed maximum time/,
    'invalid ephemeris bounds fail closed'
  );

  let wallTime = start;
  const live = createSimulationClock({ initialLive: true, now: () => wallTime });
  assert.equal(live.state().timeMs, start);
  assert.equal(live.state().rate, 1);
  assert.equal(simulationRateLabel(live), 'Live · 1 sec/s');
  assert.equal(simulationRateDescription(live), 'Live, 1 simulated second per real second');
  wallTime += 120000;
  live.tick(0.016);
  assert.equal(live.state().timeMs, wallTime, 'Live resynchronizes after sleep or a system clock correction');
  live.setRate(0);
  wallTime += 60000;
  live.tick(60);
  assert.equal(live.state().timeMs, start + 120000, 'pause freezes the UTC instant');
  assert.equal(live.state().live, false);
  live.setRate(1); live.tick(60);
  assert.equal(live.state().timeMs, start + 180000, 'manual 1× retains full elapsed time');
  assert.equal(simulationRateLabel(live), '1 sec/s');
  assert.equal(simulationRateDescription(live), 'Forward, 1 simulated second per real second');
  live.setTimeScale(86400000); live.tick(1);
  assert.equal(live.state().timeMs, start + 180000 + 86400000);
  assert.equal(simulationRateLabel(live, 'day'), '1 day/s');
  live.setRate(-2);
  const unchangedTime = live.state().timeMs;
  live.setTimeScale(3600000);
  assert.equal(live.state().timeMs, unchangedTime, 'changing units does not seek');
  assert.equal(live.state().rate, -2, 'changing units preserves signed multiplier');
  assert.equal(simulationRateLabel(live, 'hour'), '-2 hour/s');
  assert.equal(simulationRateDescription(live, 'hour'), 'Reverse, 2 simulated hours per real second');
  live.setRate(0); live.setTimeScale(60000); live.tick(10);
  assert.equal(live.state().timeMs, unchangedTime, 'changing units while paused keeps the clock frozen');
  assert.equal(simulationRateDescription(live, 'minute'), 'Paused, minutes per second selected');
  live.goLive();
  assert.equal(live.timeScale(), 1000, 'Live resets accelerated units');
  assert.equal(live.state().timeMs, wallTime);
  live.setBounds({ minTimeMs: start, maxTimeMs: wallTime + 1000 });
  wallTime += 2000; live.tick(2);
  assert.equal(live.state().timeMs, wallTime - 1000, 'Live respects validated coverage');
  assert.equal(live.state().boundary, 'end');
  assert.equal(live.state().live, false);
  assert.equal(live.state().rate, 0);
  live.goLive();
  assert.equal(live.state().live, false, 'Live cannot bypass a dataset boundary');
  live.clearBounds(); live.goLive();
  wallTime -= 5000; live.tick(1);
  assert.equal(live.state().timeMs, wallTime, 'Live follows corrected system UTC in either direction');
  live.reset(start, 0); live.tick(100);
  assert.equal(live.state().timeMs, start, 'manual date selection leaves Live');

  const indexHtml = fs.readFileSync('index.html', 'utf8');
  assert(indexHtml.includes("from './js/simulationClock.js'"), 'index imports the authoritative simulation clock');
  assert(timeControls.includes('min="-60" max="60" step="0.1"'), 'The slider supports fractional forward and reverse rates');
  assert.deepEqual([-61,-25.09,0,.099,61,NaN].map(sliderValueToTimeWarp),[-60,-25.1,0,.1,60,0]);
  assert(indexHtml.includes('simulationClock.tick(dtReal)'), 'animation advances the shared clock once per frame');
  assert(!indexHtml.includes('advanceSolarSystemSimulationMillis'), 'obsolete duplicate Solar System clock code is removed');

  const leapDay = Date.parse('2024-02-29T23:58:01Z');
  assert.equal(parseUtc('2024-02-29T23:58:01'),leapDay);
  assert.equal(parseUtc('2024-02-29T23:58'),leapDay-1000);
  for (const bad of ['2023-02-29T23:58','2024-02-30T12:00','2024-02-12T24:01','no date','']) {
    assert.ok(Number.isNaN(parseUtc(bad)));
  }
  assert.equal(shiftMonth(Date.parse('2024-01-31T23:58:01Z'),1),leapDay);
  assert.equal(shiftMonth(leapDay,12),Date.parse('2025-02-28T23:58:01Z'));
  assert.equal(shiftMonth(leapDay,-2),Date.parse('2023-12-29T23:58:01Z'));
  assert.equal(shiftMonth(Date.parse('0099-12-31T12:00:00Z'),1),Date.parse('0100-01-31T12:00:00Z'));
  console.log('Simulation clock tests passed');
}

run();
