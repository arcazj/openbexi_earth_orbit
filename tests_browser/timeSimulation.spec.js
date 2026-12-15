import { expect, test } from '@playwright/test';
import { routeTimeCatalog } from './fixtures/timeCatalog.js';

const ENFORCE_TIMING_BUDGETS = process.env.OPENBEXI_ENFORCE_TIMING_BUDGETS === '1';

async function bootTimeFixture(page, requestCounts) {
  await routeTimeCatalog(page, requestCounts);
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (
    window.openbexiStartupPerformance
      ?.summary()
      .some(entry => entry.name === 'first-interactive-ui') &&
    typeof window.openbexiSimulation?.snapshot === 'function'
  ));
  await expect.poll(() => requestCounts.trackedManifest).toBeGreaterThan(0);
  await expect.poll(() => page.locator('#trackedCatalogStatus').getAttribute('data-state'))
    .not.toBe('loading');
}

function vectorDistance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

test('Time x keeps selected satellite fluid and drives bounded Solar System ephemeris motion', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const requestCounts = { gp: 0, trackedManifest: 0 };
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await bootTimeFixture(page, requestCounts);

  await page.locator('#orbitTypeFilter [data-orbit-filter="ALL"]').click();
  const search = page.locator('#trackedResultsSearch');
  await expect(search).toBeEnabled();
  await search.fill('100011');
  await page.locator('#trackedResultsRows [data-norad-id="100011"]').click();
  await page.waitForFunction(() => {
    const state = window.openbexiSimulation.snapshot();
    return state.selectedNoradId === '100011' && state.selectedDetailedModelVisible;
  });

  const originalFilters = await page.locator('#orbitTypeFilter button[aria-pressed="true"]')
    .evaluateAll(buttons => buttons.map(button => button.dataset.orbitFilter));
  const gpRequestsAfterStartup = requestCounts.gp;
  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:00:00Z'));
  const identityBefore = await page.evaluate(() => window.openbexiSimulation.snapshot());

  const timeSlider = page.locator('#timeWarpSlider');
  await page.locator('#timeWarpUnit').selectOption('60000');
  await timeSlider.fill('20');
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().rate === 20);
  await expect(timeSlider).toHaveAttribute('aria-valuetext', 'Forward, 20 simulated minutes per real second');
  await page.waitForTimeout(150);
  await page.locator('#timeWarpPause').click();
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().rate === 0);
  await expect(timeSlider).toHaveValue('0');
  const pausedFrames = await page.evaluate(() => new Promise(resolve => {
    const frames = [];
    const collect = () => {
      const state = window.openbexiSimulation.snapshot();
      frames.push({ timeMs: state.timeMs, position: state.selectedPosition });
      if (frames.length >= 12) resolve(frames);
      else requestAnimationFrame(collect);
    };
    requestAnimationFrame(collect);
  }));
  expect(new Set(pausedFrames.map(frame => frame.timeMs)).size).toBe(1);
  pausedFrames.forEach(frame => {
    expect(vectorDistance(frame.position, pausedFrames[0].position)).toBeLessThan(1e-9);
  });

  await timeSlider.fill('-30');
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().rate === -30);
  await expect(timeSlider).toHaveAttribute('aria-valuetext', 'Reverse, 30 simulated minutes per real second');
  const reverseFrames = await page.evaluate(() => new Promise(resolve => {
    const frames = [];
    const collect = timestamp => {
      const state = window.openbexiSimulation.snapshot();
      frames.push({ timestamp, timeMs: state.timeMs, position: state.selectedPosition });
      if (frames.length >= 30) resolve(frames);
      else requestAnimationFrame(collect);
    };
    requestAnimationFrame(collect);
  }));
  await timeSlider.fill('0');
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().rate === 0);
  const reverseSteps = reverseFrames.slice(1).map((frame, index) => ({
    timeDeltaMs: frame.timeMs - reverseFrames[index].timeMs,
    distance: vectorDistance(frame.position, reverseFrames[index].position)
  }));
  expect(reverseSteps.filter(step => step.timeDeltaMs < 0).length).toBeGreaterThanOrEqual(25);
  expect(reverseSteps.filter(step => step.distance > 0).length).toBeGreaterThanOrEqual(25);
  const normalizedReverseSpeeds = reverseSteps
    .filter(step => step.timeDeltaMs < 0 && step.distance > 0)
    .map(step => step.distance / Math.abs(step.timeDeltaMs))
    .sort((a, b) => a - b);
  const medianReverseSpeed = normalizedReverseSpeeds[Math.floor(normalizedReverseSpeeds.length / 2)];
  expect(Math.max(...normalizedReverseSpeeds)).toBeLessThan(medianReverseSpeed * 3);

  await page.waitForTimeout(2000);
  await page.evaluate(() => window.openbexiSimulation.setRate(30));
  const motionFrames = await page.evaluate(() => new Promise(resolve => {
    const frames = [];
    let previousTimestamp = null;
    const collect = timestamp => {
      const state = window.openbexiSimulation.snapshot();
      frames.push({
        frameGapMs: previousTimestamp == null ? 0 : timestamp - previousTimestamp,
        timeMs: state.timeMs,
        position: state.selectedPosition,
        mesh: state.selectedMeshUuid,
        material: state.selectedMaterialUuid
      });
      previousTimestamp = timestamp;
      if (frames.length >= 30) resolve(frames);
      else requestAnimationFrame(collect);
    };
    requestAnimationFrame(collect);
  }));
  await page.evaluate(() => window.openbexiSimulation.setRate(0));

  expect(new Set(motionFrames.map(frame => frame.position.map(value => value.toFixed(7)).join(','))).size)
    .toBeGreaterThanOrEqual(25);
  expect(new Set(motionFrames.map(frame => frame.mesh))).toEqual(new Set([identityBefore.selectedMeshUuid]));
  expect(new Set(motionFrames.map(frame => frame.material))).toEqual(new Set([identityBefore.selectedMaterialUuid]));
  const forwardSteps = motionFrames.slice(1).map((frame, index) => ({
    timeDeltaMs: frame.timeMs - motionFrames[index].timeMs,
    distance: vectorDistance(frame.position, motionFrames[index].position)
  }));
  expect(forwardSteps.filter(step => step.timeDeltaMs > 0).length).toBeGreaterThanOrEqual(25);
  expect(forwardSteps.filter(step => step.distance > 0).length).toBeGreaterThanOrEqual(25);
  const normalizedForwardSpeeds = forwardSteps
    .filter(step => step.timeDeltaMs > 0 && step.distance > 0)
    .map(step => step.distance / step.timeDeltaMs)
    .sort((a, b) => a - b);
  const medianForwardSpeed = normalizedForwardSpeeds[Math.floor(normalizedForwardSpeeds.length / 2)];
  expect(Math.max(...normalizedForwardSpeeds)).toBeLessThan(medianForwardSpeed * 3);
  const sortedFrameGaps = motionFrames.slice(1).map(frame => frame.frameGapMs).sort((a, b) => a - b);
  const frameCadence = {
    p95FrameGapMs: sortedFrameGaps[Math.floor(sortedFrameGaps.length * 0.95)],
    maximumFrameGapMs: Math.max(...sortedFrameGaps),
    timingBudgetEnforced: ENFORCE_TIMING_BUDGETS
  };
  await testInfo.attach('time-simulation-frame-cadence', {
    body: Buffer.from(JSON.stringify(frameCadence, null, 2)),
    contentType: 'application/json'
  });
  console.log(`[time-simulation-frame-cadence] ${JSON.stringify(frameCadence)}`);
  if (ENFORCE_TIMING_BUDGETS) {
    expect(frameCadence.p95FrameGapMs).toBeLessThan(100);
    expect(frameCadence.maximumFrameGapMs).toBeLessThan(250);
  }

  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:00:00Z'));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const originalPosition = (await page.evaluate(() => window.openbexiSimulation.snapshot())).selectedPosition;
  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:10:00Z'));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  const futurePosition = (await page.evaluate(() => window.openbexiSimulation.snapshot())).selectedPosition;
  expect(vectorDistance(originalPosition, futurePosition)).toBeGreaterThan(0.01);
  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:00:00Z'));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  const returnedPosition = (await page.evaluate(() => window.openbexiSimulation.snapshot())).selectedPosition;
  expect(vectorDistance(originalPosition, returnedPosition)).toBeLessThan(1e-9);
  const closeView = await page.evaluate(() => window.openbexiSimulation.snapshot());

  await page.locator('#solarSystemOverviewToggle').check();
  await page.locator('#solarEducational').uncheck();
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().ephemerisMode === 'JPL-derived ephemeris');
  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:00:00Z'));
  const planets = ['Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
  const planetPositionsBefore = await page.evaluate(names => Object.fromEntries(
    names.map(name => [name, window.openbexiSimulation.planetPosition(name)])
  ), planets);
  await page.evaluate(() => window.openbexiSimulation.setRate(60));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.openbexiSimulation.setRate(0));
  const planetPositionsAfter = await page.evaluate(names => Object.fromEntries(
    names.map(name => [name, window.openbexiSimulation.planetPosition(name)])
  ), planets);
  planets.forEach(name => expect(vectorDistance(planetPositionsBefore[name], planetPositionsAfter[name])).toBeGreaterThan(1e-8));
  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:00:00Z'));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  const planetPositionsReturned = await page.evaluate(names => Object.fromEntries(
    names.map(name => [name, window.openbexiSimulation.planetPosition(name)])
  ), planets);
  planets.forEach(name => expect(vectorDistance(planetPositionsBefore[name], planetPositionsReturned[name])).toBeLessThan(1e-9));

  await page.locator('#solarSystemOverviewToggle').uncheck();
  await page.waitForFunction(originalMesh => {
    const snapshot = window.openbexiSimulation.snapshot();
    return snapshot.selectedNoradId === '100011' && snapshot.selectedMeshUuid === originalMesh &&
      snapshot.selectedDetailedModelVisible && !snapshot.drawnNoradIds.includes('100011');
  }, identityBefore.selectedMeshUuid);
  const restoredView = await page.evaluate(() => window.openbexiSimulation.snapshot());
  expect(vectorDistance(restoredView.cameraPosition, closeView.cameraPosition)).toBeLessThan(1e-8);
  await page.evaluate(() => window.openbexiSimulation.setTime('2026-08-23T00:10:00Z'));
  await page.waitForFunction(expectedPosition => {
    const state = window.openbexiSimulation.snapshot();
    return Math.hypot(...state.selectedPosition.map((v, i) => v - expectedPosition[i])) < 1e-8 &&
      Math.hypot(...state.cameraTarget.map((v, i) => v - state.selectedPosition[i])) < 1e-8 &&
      Math.hypot(...state.cameraPosition.map((v, i) => v - state.selectedPosition[i])) < .001;
  }, futurePosition);
  await page.locator('#solarSystemOverviewToggle').check();
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().ephemerisMode === 'JPL-derived ephemeris');

  await page.evaluate(() => window.openbexiSimulation.setTime('2035-12-30T23:59:55Z'));
  await page.evaluate(() => window.openbexiSimulation.setRate(60));
  await page.waitForFunction(() => window.openbexiSimulation.snapshot().boundary === 'end');
  const boundary = await page.evaluate(() => window.openbexiSimulation.snapshot());
  expect(boundary.dateUtc).toBe('2035-12-31T00:00:00.000Z');
  expect(boundary.rate).toBe(0);
  expect(boundary.ephemerisMode).toContain('range boundary');
  await expect(page.locator('#timeWarpStatus')).toContainText('Ephemeris end reached; paused');
  await page.evaluate(() => window.openbexiSimulation.setRate(-60));
  await page.waitForFunction(endTime => window.openbexiSimulation.snapshot().timeMs < endTime, boundary.timeMs);
  expect((await page.evaluate(() => window.openbexiSimulation.snapshot())).boundary).toBeNull();

  const filtersAfter = await page.locator('#orbitTypeFilter button[aria-pressed="true"]')
    .evaluateAll(buttons => buttons.map(button => button.dataset.orbitFilter));
  expect(filtersAfter).toEqual(originalFilters);
  expect(requestCounts.gp).toBe(gpRequestsAfterStartup);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileTimeControls = await page.locator('#timeWarpBox').evaluate(box => {
    const bounds = box.getBoundingClientRect();
    const status = box.querySelector('#timeWarpStatus');
    // The unused unit selector and an empty status have display:none.
    const controls = Array.from(box.querySelectorAll('label, input, select, button, span'))
      .filter(element => element.getClientRects().length > 0);
    const visibleIds = controls.map(element => element.id);
    return {
      viewportWidth: window.innerWidth,
      bounds: { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom },
      statusFits: status.scrollWidth <= status.clientWidth,
      visibleIds,
      controlsFit: controls.map(element => element.getBoundingClientRect()).every(rect => (
        rect.left >= bounds.left - 0.5 && rect.right <= bounds.right + 0.5 &&
        rect.top >= bounds.top - 0.5 && rect.bottom <= bounds.bottom + 0.5
      ))
    };
  });
  expect(mobileTimeControls.bounds.left).toBeGreaterThanOrEqual(0);
  expect(mobileTimeControls.bounds.right).toBeLessThanOrEqual(mobileTimeControls.viewportWidth);
  expect(mobileTimeControls.visibleIds).toEqual(expect.arrayContaining([
    'rateDown', 'timeWarpSlider', 'rateUp', 'solarTimeUnit', 'timeWarpVal',
    'timeWarpPause', 'timeWarpCalendar', 'timeWarpReset', 'timeWarpNow'
  ]));
  expect(mobileTimeControls.statusFits).toBe(true);
  expect(mobileTimeControls.controlsFit).toBe(true);
  expect(pageErrors).toEqual([]);
});
