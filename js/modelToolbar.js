import {addLiveButton} from './livePlayback.js';
// The same controls work in a single row or in the expanded overflow panel.
export function setupModelToolbar(bar) {
    addLiveButton(bar);
    const presets = bar.querySelector('.pair-main-presets');
    const actions = bar.querySelector('.pair-main-actions');
    const rail = document.createElement('div');
    rail.className = 'model-rail';
    rail.append(actions, presets);
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'model-more';
    more.hidden = true;
    bar.append(rail, more);
    for (const label of actions.querySelectorAll('label')) {
        const input = label.querySelector('input');
        if (!input || !label.textContent.trim().startsWith('Show ')) continue;
        const name = label.textContent.trim();
        input.setAttribute('aria-label',name);
        label.title = name;
        label.replaceChildren(input, name.slice(5));
    }
    function expand(open) {
        bar.classList.toggle('views-open',open);
        more.setAttribute('aria-expanded',String(open));
        more.title = open ? 'Fewer views' : 'More views';
        more.setAttribute('aria-label',more.title);
        more.textContent = open ? '×' : '•••';
        if (!open) rail.scrollTop = 0;
    }
    expand(false);
    function measure() {
        if (!rail.clientWidth || bar.classList.contains('views-open')) return;
        const extra = more.hidden ? 0 : more.offsetWidth + parseFloat(getComputedStyle(bar).columnGap);
        more.hidden = rail.scrollWidth <= rail.clientWidth + extra + 1;
    }
    const size = new ResizeObserver(measure);
    size.observe(rail);
    // Soften partial controls while keeping them clickable and keyboard accessible.
    const edges = new IntersectionObserver(entries=>{
        for (const e of entries) e.target.classList.toggle('rail-clipped',e.intersectionRatio<.97);
    },{root:rail,threshold:.97});
    function observe() {
        rail.querySelectorAll('label,button,a').forEach(control=>edges.observe(control));
        measure();
    }
    observe();
    const items = new MutationObserver(observe);
    items.observe(rail,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    more.onclick = () => expand(!bar.classList.contains('views-open'));
    bar.addEventListener('click', event => {
        if (event.target.closest('button,a') && event.target!==more && bar.classList.contains('views-open')) expand(false);
    },true);
    bar.addEventListener('keydown', event => {
        if (event.key==='Escape' && bar.classList.contains('views-open')) {
            event.stopPropagation();
            expand(false);
            more.focus();
        }
    });
    bar.addEventListener('focusout', event => {
        if (event.relatedTarget && !bar.contains(event.relatedTarget)) expand(false);
    });
}

// Use the same names and docking axis in the tracking and model viewers.
export function cameraSubjects(name, flight) {
    const pair = flight?.shownPair && flight.attachment;
    if (!pair) return {primary:name || 'object'};
    const hostFirst = String(flight.selectedKey) === pair.host.key;
    return {
        primary: (hostFirst ? pair.host : pair.vehicle).name,
        partner: (hostFirst ? pair.vehicle : pair.host).name,
        hostFirst
    };
}

export function labelCamera(button, action, name) {
    const label = name ? action+' '+name : action;
    if (button.textContent !== label) {
        button.textContent = label;
        button.title = label;
    }
}

// In a docked pair the client points along +Z and the servicer extends
// towards -Z. An isolated spacecraft uses its local rear face.
export function rearDirection(subjects, partner = false) {
    return subjects.partner && subjects.hostFirst !== partner ? 1 : -1;
}
