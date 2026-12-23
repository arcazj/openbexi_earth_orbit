// Each viewer already has a camera that follows the active spacecraft and an orbit overview.
// Drive those same controls so switching presets, dragging and replay stay in sync.
function addFollow(bar) {
    const views=bar.querySelector('.pair-main-presets');
    const close=views.querySelector('[data-orbit-view=radial],[data-earth-camera=inspect],[data-camera=home],[data-view=earth]');
    const wide=views.querySelector('[data-orbit-view=orbit],[data-earth-camera=orbit],[data-camera=orbit],[data-view=overview]');
    if(!close||!wide)return;
    const follow=document.createElement('button');
    follow.type='button';
    follow.dataset.followObject='';
    follow.setAttribute('aria-label','Follow object');
    follow.innerHTML='Follow<span> object</span>';
    const sync=()=>{
        const on=close.getAttribute('aria-pressed')==='true';
        const unavailable=wide.disabled||wide.hidden||close.disabled||close.hidden;
        if(follow.hidden!==unavailable)follow.hidden=unavailable;
        if(follow.getAttribute('aria-pressed')===String(on))return;
        follow.setAttribute('aria-pressed',String(on));
        follow.title=on?'Following the object. Select to see the full orbit.':'Center and follow the object with Earth behind it';
    };
    const observer=new MutationObserver(sync);
    for(const button of [close,wide])observer.observe(button,{attributes:true,attributeFilter:['disabled','hidden','aria-pressed']});
    follow.onclick=()=>{(close.getAttribute('aria-pressed')==='true'?wide:close).click();sync();};
    views.prepend(follow);
    sync();
}

// The toolbar starts motion at the displayed time. The UTC control can still follow the wall clock.
export function addLiveButton(bar) {
    if (!document.getElementById('timeWarpBox') && !document.getElementById('modelViewBar') &&
        !document.getElementById('selectedOrbitBar')) return;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.playLive='';
    button.textContent='Live';
    button.setAttribute('aria-pressed','false');
    button.title='Play from this instant at normal speed. Drag the slider right to accelerate.';
    const speeds=document.createElement('div');
    speeds.className='play-speeds';
    speeds.setAttribute('role','group');
    speeds.setAttribute('aria-label','Playback speed presets');
    const compact=document.createElement('select');
    compact.setAttribute('aria-label','Playback speed preset');
    compact.add(new Option('Speed',''));
    compact.options[0].disabled=true;
    for(const rate of [1,10,60]){
        const preset=document.createElement('button');
        preset.type='button';
        preset.dataset.speed=rate;
        preset.title='Play at '+rate+'× from this instant';
        preset.textContent=rate+'×';
        speeds.append(preset);
        compact.add(new Option(preset.textContent,String(rate)));
    }
    speeds.append(compact);
    // Keep the compact menu and the individual buttons mutually exclusive, including for keyboard users.
    new ResizeObserver(([entry])=>{
        const narrow=entry.contentRect.width<=780;
        for(const preset of speeds.querySelectorAll('button'))preset.hidden=narrow;
        compact.hidden=!narrow;
    }).observe(bar);
    bar.querySelector('.model-home')?.after(button,speeds);
    addFollow(bar);
}

export function mountLiveButtons(clock,start) {
    const box=document.getElementById('timeWarpBox');
    const slider=document.getElementById('timeWarpSlider');
    const utc=document.getElementById('timeWarpNow');
    if(utc)utc.title='Sync to the current UTC and follow real time';
    let previous;
    const sync=(force=false)=>{
        const speed=clock.state().rate*clock.timeScale()/1000;
        if(!force&&previous===speed)return;
        previous=speed;
        const {rate}=clock.state();
        const mode=!rate?'paused':rate<0?'reverse':speed>1?'fast':'playing';
        if(box.dataset.motion!==mode)box.dataset.motion=mode;
        let visible=false;
        for(const button of document.querySelectorAll('[data-play-live]')){
            const active=String(speed===1);
            if(button.getAttribute('aria-pressed')!==active)button.setAttribute('aria-pressed',active);
            visible ||= !!button.getClientRects().length;
            const group=button.nextElementSibling;
            const select=group.querySelector('select');
            select.value=[1,10,60].includes(speed)?String(speed):'';
            for(const preset of group.querySelectorAll('[data-speed]')){
                preset.setAttribute('aria-pressed',String(Number(preset.dataset.speed)===speed));
            }
        }
        if(utc){
            const label=visible?'UTC':'Live';
            if(utc.textContent!==label)utc.textContent=label;
        }
    };
    function play(rate){
        start(rate);
        sync();
        slider.focus({preventScroll:true});
    }
    document.addEventListener('click',e=>{
        const preset=e.target.closest('[data-play-live],.play-speeds [data-speed]');
        if(preset)play(Number(preset.dataset.speed||1));
    });
    document.addEventListener('change',e=>{
        if(e.target.matches('.play-speeds select'))play(Number(e.target.value));
    });
    // A new selection or comparison can show a toolbar without a clock change.
    const observer=new MutationObserver(()=>sync(true));
    for(const bar of document.querySelectorAll('.model-toolbar,#observatoryViewport'))observer.observe(bar,{attributes:true,attributeFilter:['hidden']});
    for(const host of document.querySelectorAll('#mapComparisonStageHost,#comparisonStageHost'))observer.observe(host,{childList:true});
    window.addEventListener('orbit-selection',sync);
    sync();
    return sync;
}
