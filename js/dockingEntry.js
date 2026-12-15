import {serviceAttachments, missionActiveAt, missionEnd} from './lifeExtensionCatalog.js';

export function replayTarget(text) {
    const id=String(text??'').toUpperCase().replace(/^\s*NORAD\s*/,'').replace(/[\s‐‑–-]/g,'');
    if (['ASTRA3B','36581'].includes(id)) return '36581';
    if (['MEV1','44625'].includes(id)) return '44625';
    return '';
}

export function confirmedPairs(time,history,records=serviceAttachments) {
    return records.filter(m=>missionActiveAt(m,time) ||
        (history && missionEnd(m) && Date.parse(missionEnd(m))<=time));
}

// Both menus share a dated relationship filter. Scope it separately from
// the SATCAT object type, which is still PAYLOAD for the two participants.
export function mountDockedFilter(types,orbit,viewer,seconds,results) {
    const id=key=>document.getElementById(key);
    const history=id(viewer?'viewerHistoryFilter':'includeHistoricalTrackedObjects');
    const button=document.createElement('button');
    button.type='button';button.className='segmented-option dock-filter';
    button.setAttribute('aria-pressed','false');button.setAttribute('aria-controls','dockDirectory');
    button.textContent='Docked satellites';
    const list=document.createElement('section');
    list.id='dockDirectory';list.hidden=true;list.setAttribute('aria-label','Docked spacecraft pairs');
    const simulation=document.createElement('section');
    simulation.id='dockSimulation';
    simulation.innerHTML='<div><strong>ASTRA 3B / MEV-1</strong><small>Estimated pass · Simulation</small></div>';
    types.append(button);types.after(simulation,list);
    const notifyDirectory=()=>document.dispatchEvent(new Event('dock-directory-change'));
    let active=[],stamp='';
    function close(){
        if(list.hidden)return;
        list.hidden=true;button.setAttribute('aria-pressed','false');
        for(const entry of active) {
            entry.node.setAttribute('aria-pressed','true');
            entry.node.classList.toggle('is-active',entry.marked);
        }
        active=[];stamp='';
        notifyDirectory();
    }
    function update(){
        if(list.hidden)return;
        const time=seconds()*1000, date=new Date(time).toISOString();
        const records=confirmedPairs(time,history?.checked);
        const identity=date.slice(0,10)+records.map(r=>r.docked+missionActiveAt(r,time)).join();
        if(stamp===identity)return;
        stamp=identity;
        list.replaceChildren();
        const title=document.createElement('strong');
        title.textContent='Confirmed pairs · '+date.slice(0,10);
        list.append(title);
        for(const row of records) {
            const current=missionActiveAt(row,time);
            const group=document.createElement('div');
            const interval=document.createElement('small');
            interval.textContent=(current?'Docked':'Historical')+' · '+row.docked.slice(0,10)+
                (current?'':' – '+missionEnd(row).slice(0,10)+(row.releaseReport?' (report)':''));
            group.append(interval);
            for(const member of [row.host,row.vehicle]){
                const link=document.createElement('a');
                const at=current?date:new Date(Date.parse(row.docked)+3600000).toISOString();
                const peer=member===row.host?row.vehicle:row.host;
                const query=new URLSearchParams({norad:member.key,compare:peer.key,at,compareView:'models'});
                link.href='display_satellite.html?'+query;
                link.textContent=member.name+' · '+member.key;
                link.title='Inspect both spacecraft with '+member.name+' selected';
                group.append(link);
            }
            const source=document.createElement('a');
            source.href=row.source;source.target='_blank';source.rel='noopener';source.textContent='Mission record ↗';
            group.append(source);list.append(group);
        }
        if(!records.length)list.append('No confirmed pair at this time.');
        const note=document.createElement('small');
        note.textContent=history?.checked?'Historical positions may be unavailable.':'Enable history for earlier pairings.';
        list.append(note);
    }
    button.addEventListener('click',()=>{
        if(!list.hidden){close();return;}
        results.setOpen(false);
        active=[...orbit.querySelectorAll('[aria-pressed="true"]'),...types.querySelectorAll('[aria-pressed="true"]')]
            .map(node=>({node,marked:node.classList.contains('is-active')}));
        active.forEach(({node})=>{node.setAttribute('aria-pressed','false');node.classList.remove('is-active');});
        button.setAttribute('aria-pressed','true');
        list.hidden=false;update();notifyDirectory();
        if (simulation.offsetHeight) simulation.scrollIntoView({block:'nearest'});
    });
    for(const group of [types,orbit])group.addEventListener('click',e=>{
        if(e.target!==button && e.target.closest('button'))close();
    },true);
    history?.addEventListener('change',()=>{stamp='';update();});
    for (const key of viewer ? ['viewerStarlink','viewerIss'] : ['resetFiltersEmptyButton','selectIssButton','selectFirstStarlinkButton']) {
        id(key)?.addEventListener('click',close,true);
    }
    return update;
}

export function mountReplayButton(options,workspace) {
    const button=document.createElement('button');
    button.id='dockingReplay';button.type='button';button.hidden=true;
    button.textContent='Docking replay';
    button.setAttribute('aria-label','Docking replay');
    button.title='Simulate the ASTRA 3B and MEV-1 approach in four synchronized views';
    button.setAttribute('aria-haspopup','dialog');
    document.body.append(button);
    if (options.getClock) {
        button.classList.add('dock-map-button');
        const time=document.getElementById('timeWarpBox');
        const place=()=>button.style.setProperty('--dock-action-y',Math.max(8,time.getBoundingClientRect().bottom+7)+'px');
        if(time){new ResizeObserver(place).observe(time);window.addEventListener('resize',place);place();}
    }
    const orbitBar=document.getElementById(options.getClock?'selectedOrbitBar':'modelViewBar');
    let selected='',other='',query='',running=false;
    const refresh=()=>{
        const bar=workspace.isConnected ? workspace.querySelector('.model-toolbar') :
            orbitBar && !orbitBar.hidden ? orbitBar : null;
        const directory=document.getElementById('dockDirectory');
        const simulation=directory && !directory.hidden ? document.getElementById('dockSimulation') : null;
        // Pin replay beside Back to model, outside the horizontally clipped camera rail.
        const parent=bar && (selected||other) ? bar : simulation || bar || document.body;
        if (button.parentElement!==parent) {
            if (parent===bar) bar.insertBefore(button,bar.querySelector('.model-rail'));
            else parent.append(button);
        }
        button.hidden=running||!(query||selected||other||simulation);
    };
    // The orbit bar can open and close without changing the selected satellite.
    if(orbitBar)orbitBar.addEventListener('orbit-toolbar-change',refresh);
    document.addEventListener('dock-directory-change',refresh);
    document.addEventListener('input',event=>{
        if(event.target.matches('#modelSearchInput,#trackedResultsSearch,[data-search]')){
            query=replayTarget(event.target.value);refresh();
        }
    });
    document.addEventListener('click',event=>{
        if(event.target.closest('#clearTrackedResultsSearch,#resetFiltersEmptyButton,#closeTrackedResults')){query='';refresh();}
    });
    async function open(params) {
        if(running)return;
        running=true;refresh();
        try{
            const {showReplay}=await import('./dockingReplay.js');
            const action=await showReplay(params);
            if(action==='model'){
                const bar=workspace.isConnected ? workspace : orbitBar;
                if((selected || other) && bar && !bar.hidden) bar.querySelector('.model-home').click();
                else {
                    const url=new URL('display_satellite.html',document.baseURI);
                    url.searchParams.set('norad',query || selected || other || '36581');
                    url.searchParams.set('earth','1');
                    url.searchParams.set('camera','home');
                    location.href=url.href;
                }
            }
        }catch(error){
            console.error(error);
            button.title=error.message;
            button.textContent='Retry docking replay';
        }finally{
            running=false;refresh();
            if(!button.hidden)button.focus({preventScroll:true});
        }
    }
    button.addEventListener('click',()=>open(new URLSearchParams()));
    refresh();
    const params=options.initialUrl?.searchParams;
    if(params?.get('replay')==='docking') queueMicrotask(()=>open(params));
    return (first,second)=>{
        const match=item=>replayTarget(item?.key)||replayTarget(item?.name);
        const next=match(first);
        if(next!==selected)query='';
        selected=next;other=match(second);refresh();
    };
}
