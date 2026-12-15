import {calendarButton, calendarMarkup, mountCalendar, parseUtc} from './utcCalendar.js';

// The rate control and UTC editor share the simulation clock, never the camera.
export const timeControls = `
<div id="timeWarpBox" role="group" aria-label="Simulation playback">
  <button type="button" id="rateDown" aria-label="Decrease playback rate" title="Decrease rate by 0.1">−</button>
  <div class="rate-track">
    <input type="range" id="timeWarpSlider" min="-60" max="60" step="0.1" value="1"
           aria-label="Simulation time rate" aria-valuetext="Live, 1 simulated second per real second"
           title="Drag left to reverse or right to advance. Hold Shift for fine control.">
  </div>
  <button type="button" id="rateUp" aria-label="Increase playback rate" title="Increase rate by 0.1">+</button>
  <select id="timeWarpUnit" aria-label="Satellite playback unit"><option value="1000">sec/s</option><option value="60000">min/s</option><option value="3600000">hour/s</option></select>
  <select id="solarTimeUnit" aria-label="Solar System playback unit" hidden></select>
  <span id="timeWarpVal">Live · 1 sec/s</span>
  <button type="button" id="timeWarpPause" aria-label="Pause simulation" title="Pause or resume">||</button>
  ${calendarButton}
  <button type="button" id="timeWarpReset" aria-label="Now, reset to current UTC and pause" title="Reset to current UTC and pause">↺ Now</button>
  <button type="button" id="timeWarpNow" aria-pressed="true" title="Follow current UTC at 1 sec/s">Live</button>
  <span id="timeWarpStatus" role="status" aria-live="polite"></span>
</div>
<dialog id="utcEditor" aria-labelledby="utcEditorTitle">
  <form>
    <h2 id="utcEditorTitle">Go to UTC</h2>
    ${calendarMarkup}
    <label for="utcEntry">Simulation date and time in UTC</label>
    <input id="utcEntry" required type="datetime-local" step="1">
    <div class="utc-steps">
      <button type="button" data-delta="-3600">−1 h</button>
      <button type="button" data-delta="-60">−1 min</button>
      <button type="button" data-delta="-1">−1 s</button>
      <button type="button" data-delta="1">+1 s</button>
      <button type="button" data-delta="60">+1 min</button>
      <button type="button" data-delta="3600">+1 h</button>
    </div>
    <p id="utcHint">Playback pauses at the selected time.</p>
    <div class="utc-actions"><button type="button" id="utcCancel">Cancel</button><button type="submit">Go to UTC</button></div>
  </form>
</dialog>`;

export function sliderValueToTimeWarp(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.round(Math.max(-60, Math.min(60, number))*10)/10 : 0;
}

export function mountTimeNavigation(clock, setRate, seek) {
    const get = id => document.getElementById(id);
    const slider = get('timeWarpSlider');
    const box = get('timeWarpBox');
    const active = () => box.contains(slider);
    const change = step => setRate(sliderValueToTimeWarp(clock.state().rate + step));
    get('rateDown').onclick = () => change(-.1);
    get('rateUp').onclick = () => change(.1);
    get('timeWarpReset').onclick = () => seek(Date.now());
    slider.addEventListener('keydown', e => {
        if (!active()) return; // Docking replay temporarily borrows this input.
        const sign = {ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];
        if (!sign) return;
        e.preventDefault();
        change(sign * (e.shiftKey ? .1 : 1));
    });
    let drag;
    slider.addEventListener('pointerdown', e => {
        if (!active() || !e.isPrimary || e.button !== 0) return;
        drag = {x:e.clientX, rate:clock.state().rate, fine:e.shiftKey, id:e.pointerId};
        if (drag.fine) {
            e.preventDefault();
            slider.focus();
            slider.setPointerCapture(e.pointerId);
        }
    });
    slider.addEventListener('pointermove', e => {
        if (!active() || !drag?.fine || drag.id !== e.pointerId) return;
        setRate(sliderValueToTimeWarp(drag.rate + (e.clientX-drag.x)*12/slider.clientWidth));
    });
    const stop = event => { if (event.pointerId === drag?.id) drag = null; };
    for (const event of ['pointerup','pointercancel','lostpointercapture']) window.addEventListener(event,stop,true);
    slider.addEventListener('input', () => {
        if (active() && drag && !drag.fine && Math.abs(slider.valueAsNumber) < 1) slider.value = '0';
    },true);

    // At small rates the thumb covers zero, so a center click may emit no input.
    slider.addEventListener('click', e => {
        if (!active() || !e.detail || e.shiftKey) return;
        const rect = slider.getBoundingClientRect();
        if (Math.abs(e.clientX-rect.left-rect.width/2) <= 3) setRate(0);
    });

    const editor = get('utcEditor'), input = get('utcEntry');
    const format = ms => new Date(ms).toISOString().slice(0,19);
    const render = mountCalendar(editor,input);
    get('utcClockDisplay').onclick = get('timeWarpCalendar').onclick = () => {
        const {minTimeMs,maxTimeMs} = clock.bounds();
        input.min = Number.isFinite(minTimeMs) ? format(minTimeMs) : '0001-01-01T00:00:00';
        input.max = Number.isFinite(maxTimeMs) ? format(maxTimeMs) : '9999-12-31T23:59:59';
        input.value = format(clock.state().timeMs);
        editor.showModal();
        render();
        editor.querySelector('.month-days [aria-pressed=true]')?.focus();
    };
    editor.querySelectorAll('[data-delta]').forEach(button => {
        button.onclick = () => {
            const ms = parseUtc(input.value) + Number(button.dataset.delta)*1000;
            if (!Number.isFinite(ms)) return;
            input.value = format(Math.max(Date.parse(input.min+'Z'),Math.min(Date.parse(input.max+'Z'),ms)));
            render();
        };
    });
    get('utcCancel').onclick = () => editor.close();
    editor.querySelector('form').onsubmit = e => {
        e.preventDefault();
        if (!input.reportValidity()) return;
        seek(parseUtc(input.value));
        editor.close();
    };
}
