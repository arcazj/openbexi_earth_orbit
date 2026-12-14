// Keep Home and the layer switches reachable even when a model supplies many
// inspection cameras. Preserve the actual buttons, their focus and event handlers.
export function setupModelToolbar(bar) {
    const presets = bar.querySelector('.pair-main-presets');
    const home = bar.querySelector('.model-home');
    const stack = document.createElement('div');
    stack.className = 'model-shortcuts';
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'model-more';
    more.hidden = true;
    home.before(stack);
    stack.append(home,more);
    function expand(open) {
        bar.classList.toggle('views-open',open);
        more.setAttribute('aria-expanded',String(open));
        more.textContent = open ? 'Fewer views' : 'More views';
        if (!open) presets.scrollTop = 0;
    }
    expand(false);
    function measure() {
        if (!presets.clientWidth) return;
        if (!bar.classList.contains('views-open')) {
            more.hidden = presets.scrollHeight <= presets.clientHeight+1;
        }
    }
    const size = new ResizeObserver(measure);
    size.observe(presets);
    const items = new MutationObserver(measure);
    items.observe(presets,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    more.onclick = () => expand(!bar.classList.contains('views-open'));
    bar.addEventListener('click', event => {
        if (event.target.closest('button,a') && event.target!==more && bar.classList.contains('views-open')) {
            expand(false);
        }
    },true);
    bar.addEventListener('keydown', event => {
        if (event.key==='Escape' && bar.classList.contains('views-open')) {
            event.stopPropagation();
            expand(false);
            more.focus();
        }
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
