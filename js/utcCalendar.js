// A datetime-local value is a UTC wall time here. Always use UTC date arithmetic
// so the computer's time zone and DST cannot move the selected day or hour.
const dayMs = 86400000;
const heading = new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
const label = new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'});
export const calendarButton = `<button type="button" id="timeWarpCalendar" title="Open calendar and set UTC"
    aria-label="Open UTC calendar" aria-haspopup="dialog" aria-controls="utcEditor">
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h1m4 0h1m4 0h.1M7 17h1m4 0h1"/>
  </svg>
</button>`;
export const calendarMarkup = `<div id="utcCalendar" role="group" aria-label="UTC calendar">
    <div class="month-navigation">
        <button type="button" data-months="-12" aria-label="Previous year">«</button>
        <button type="button" data-months="-1" aria-label="Previous month">‹</button>
        <strong aria-live="polite"></strong>
        <button type="button" data-months="1" aria-label="Next month">›</button>
        <button type="button" data-months="12" aria-label="Next year">»</button>
    </div>
    <div class="weekdays" aria-hidden="true">${'Su Mo Tu We Th Fr Sa'.split(' ').map(day=>'<span>'+day+'</span>').join('')}</div>
    <div class="month-days"></div>
</div>`;

// Some WebKit builds expose datetime-local as text. Check the round trip
// so that a date such as February 30 cannot silently roll into March.
export function parseUtc(value) {
    const iso=value.length===16 ? value+':00' : value;
    const ms=Date.parse(iso+'Z');
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,19)===iso ? ms : NaN;
}

export function shiftMonth(ms, delta) {
    const date = new Date(ms), day = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth()+delta+1,0);
    return date.setUTCDate(Math.min(day,date.getUTCDate()));
}

export function mountCalendar(editor,input) {
    const calendar = editor.querySelector('#utcCalendar');
    const days = calendar.querySelector('.month-days');
    const nav = calendar.querySelectorAll('[data-months]');
    const min = () => Date.parse(input.min+'Z');
    const max = () => Date.parse(input.max+'Z');
    const bounded = ms => Math.max(min(),Math.min(max(),ms));
    const midnight = ms => Math.floor(ms/dayMs)*dayMs;
    function choose(ms, focus=false) {
        if (!Number.isFinite(ms)) return;
        input.value = new Date(bounded(ms)).toISOString().slice(0,19);
        render();
        if (focus) days.querySelector('[aria-pressed=true]')?.focus();
    }
    function render() {
        const ms=parseUtc(input.value);
        if (!editor.open) return;
        const valid=Number.isFinite(ms) && ms===bounded(ms);
        input.setCustomValidity(valid ? '' : 'Enter an available UTC date and time (YYYY-MM-DDThh:mm:ss).');
        if (!valid) return;
        const first = new Date(midnight(ms));
        first.setUTCDate(1);
        const next = shiftMonth(+first,1);
        const title = calendar.querySelector('strong');
        const month = heading.format(ms);
        if (title.textContent!==month) title.textContent=month;
        for (const button of nav) {
            const target=shiftMonth(+first,Number(button.dataset.months));
            button.disabled=target>max() || shiftMonth(target,1)<=min();
        }
        const today=midnight(Date.now());
        const fragment=document.createDocumentFragment();
        for (let day=+first; day<next; day+=dayMs) {
            const button=document.createElement('button');
            button.type='button';
            const selected=day===midnight(ms);
            button.textContent=String(new Date(day).getUTCDate());
            button.setAttribute('aria-label',label.format(day));
            button.setAttribute('aria-pressed',String(selected));
            button.tabIndex=selected ? 0 : -1;
            if (day===today) button.setAttribute('aria-current','date');
            if (day===+first) button.style.gridColumnStart=String(first.getUTCDay()+1);
            button.disabled=day>max() || day+dayMs<=min();
            button.onclick=()=>choose(day+(ms-midnight(ms)),true);
            fragment.append(button);
        }
        days.replaceChildren(fragment);
    }
    for (const button of nav) button.onclick=()=>choose(shiftMonth(parseUtc(input.value),Number(button.dataset.months)));
    days.onkeydown=event=>{
        const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if (!step) return;
        event.preventDefault();
        choose(parseUtc(input.value)+step*dayMs,true);
    };
    input.addEventListener('input',render);
    return render;
}
