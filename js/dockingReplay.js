import {archiveView, autoRate, clamp, duration, phases, phaseAt, profile, ids, reference, sliderAt, timeAt, tick,version} from './dockingMission.js';
import {createDockingRenderer} from './dockingRenderer.js';
import {resolveApiBaseUrl} from './serverConnection.js';

const names=['Full orbit','From IS-1002','From MEV-2','External view'];
const views=['Enlarged markers','MEV-2 · capture face','Intelsat 10-02 · engine bell','External camera'];
const modes={sim:'Historic replay',history:'Orbit archive',live:'Live orbit'};
const lessons=[
    'MEV-2 finds Intelsat 10-02 against the star field. Narrow-angle cameras track the target.',
    'The solar wings become distinct as the servicer approaches. A second sensor measures range.',
    'The servicing vehicle inspects the client and locates its aft end.',
    'MEV-2 moves around the client. Look for Earth appearing behind Intelsat as the line of sight turns.',
    'The central engine bell faces away from Earth. The ring surrounding it will support three contact pads.',
    'The wide-angle cameras take over at about 15 m. MEV-2 lines up with the liquid apogee engine.',
    'The probe remains stowed while MEV-2 closes along the engine axis.',
    'The docking cameras monitor the nozzle opening and the adapter ring.',
    'The servicer holds position for ground clearance before extending its capture mechanism.',
    'A probe enters the engine bell and grips inside. Internal latch geometry is illustrative.',
    'The probe draws the two vehicles together until the three pads bear on the launch adapter ring.',
    'MEV-2 takes over pointing and station keeping. Intelsat keeps its communications payload in service.'
];
const colors=['#67e6db','#f5bf74','#9eafff'];
const plots=['Range to seat','Closing speed','Axis error'];
const metrics=['Offset X / Y / Z','Rotation X / Y / Z','Client altitude','Longitude','Orbit source'];
const html = `
<header class="dock-head">
 <div class="dock-title"><svg width="34" height="34" viewBox="0 0 36 36" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="18" cy="18" r="11"/><ellipse cx="18" cy="18" rx="18" ry="5" transform="rotate(-33 18 18)"/><path d="M18 2v8m0 16v8M2 18h8m16 0h8"/><circle cx="18" cy="18" r="2" fill="currentColor"/></svg>
 <div><small>HISTORIC DOCKING REPLAY</small><h2 id="dockName">IS-1002 <span>/</span> MEV-2</h2></div></div>
 <div class="dock-modes" role="group" aria-label="Replay mode">${Object.entries(modes).map(([id,title])=>`<button data-mode="${id}">${title}</button>`).join('')}</div>
 <button data-learn hidden>AI Support</button>
 <button data-home>Back to model</button>
 <button data-exit>Exit replay <span aria-hidden="true">×</span></button>
</header>
<div class="dock-body">
 <div class="dock-grid"><canvas aria-label="Four synchronized orbital and spacecraft cameras"></canvas>
 ${names.map((title,i)=>`<section class="dock-tile" aria-label="${title}" tabindex="0">
 <div class="dock-cap"><b>0${i+1}</b> ${title}<div>
 <button data-reset aria-label="Reset ${title}" title="Reset camera">↺</button>
 <button data-max aria-label="Maximize ${title}" title="Maximize or restore">⛶</button></div></div>
 ${i===0?'<span class="dock-key">● IS-1002 <em>● MEV-2</em></span>':''}
 <div class="dock-data"><span class="dock-badge"></span>
 <strong class="dock-range"></strong><output></output></div>
 <span class="dock-gap">Position unavailable for this interval</span>
 </section>`).join('')}
 </div>
 <aside aria-label="Mission telemetry">
 <div class="dock-state"><b data-phase></b><span data-quality></span></div>
 <p data-source></p><p data-explain></p>
 <div class="dock-readings">${plots.map((label,i)=>`<div><label>${label}</label><strong>—</strong><svg viewBox="0 0 170 32" preserveAspectRatio="none" aria-hidden="true"><path stroke="${colors[i]}" fill="none" stroke-width="1.5"/></svg></div>`).join('')}</div>
 <dl>${metrics.map(x=>`<div><dt>${x}</dt><dd>—</dd></div>`).join('')}</dl>
 <details><summary>Flight imagery &amp; sources</summary><div data-evidence></div>
 <a target="_blank" rel="noopener" href="https://media.northropgrumman.com/8d693698-865e-45f2-8d44-b385002ff011/MEV2-dock2_Original%20file.jpg">Northrop Grumman · approach photo ↗</a>
 <a target="_blank" rel="noopener" href="https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf#page=6">Flight cameras · figures 5–9, 13 ↗</a>
 <a target="_blank" rel="noopener" href="https://investor.northropgrumman.com/node/37941/pdf">Northrop Grumman · docking report ↗</a>
 <a target="_blank" rel="noopener" href="https://spaceflightnow.com/2021/04/13/northrop-grumman-servicer-docks-with-active-satellite-in-geosynchronous-orbit/">Event time · 17:34 UTC ↗</a></details>
 <label class="dock-exposure">Exposure <input type="range" min=".45" max="2" step=".05" value="1.1" aria-label="Exposure"></label>
 <p class="dock-tips">Drag to rotate · Scroll to zoom · Shift-drag to pan · Home resets a camera</p>
 </aside>
</div>
<footer class="dock-footer">
 <div class="dock-marks"></div><div class="dock-slider"></div>
 <div class="dock-actions">
 <div><button data-start title="Restart" aria-label="Restart">|◀</button><button data-prev title="Previous frame" aria-label="Previous frame">−1</button>
 <button data-reverse title="Play backward" aria-label="Reverse playback">◀</button>
 <button data-play>Play</button><button data-next title="Next frame" aria-label="Next frame">+1</button>
 <select aria-label="Playback speed">${[0,.25,.5,1,5,10,20,100,1000,10000].map(n=>`<option value="${n}">${n?n+'×':'Auto'}</option>`).join('')}</select>
 <span data-rate></span></div>
 <div class="dock-clock"><time></time><span data-elapsed></span></div>
 <div><button data-mark>Bookmark</button><select aria-label="Go to bookmark" hidden></select><button data-share>Copy link</button><button data-live>Live</button></div>
 </div>
</footer>
<div class="dock-load" role="status">Loading Intelsat 10-02 and MEV-2…</div>`;

const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
const iso=t=>new Date(t).toISOString().replace('T',' ').replace('Z',' UTC');
const distance=m=>m>=1000?fmt(m/1000)+' km':m>=1?fmt(m,2)+' m':fmt(m*100,0)+' cm';

async function readArchive(signal,revision) {
    const base=resolveApiBaseUrl();
    const urls=[...(base?[base+'/api/docking-history']:[]),'json/servicing/history.json'];
    for (const url of urls) {
        try {
            const response=await fetch(url,{signal,cache:'no-cache'});
            if(!response.ok)continue;
            const data=await response.json();
            if(data.schema===1 && (!revision || data.revision===revision) && ids.every(id=>data.records.some(r=>r.id===id))){
                const book=archiveView(data);
                if(book.dates.length)return book;
            }
        }catch(error){if(signal.aborted)throw error;}
    }
    if(revision)throw Error('This archived revision is unavailable. Open a new replay.');
    return archiveView({records:[],revision:''});
}

function leaseSlider(container,signal) {
    const original=document.getElementById('timeWarpSlider');
    const slider=original||document.createElement('input');
    const attrs=Array.from(slider.attributes,a=>[a.name,a.value]);
    const value=slider.value,marker=document.createComment('time slider');
    original?.before(marker);
    container.append(slider);
    slider.type='range';slider.min='0';slider.max='100000';slider.step='1';
    slider.setAttribute('aria-label','Replay time');
    signal.addEventListener('abort',()=>{
        if(!original)return;
        for(const attr of [...slider.attributes])slider.removeAttribute(attr.name);
        for(const [name,val] of attrs)slider.setAttribute(name,val);
        slider.value=value;marker.replaceWith(slider);
    },{once:true});
    return slider;
}

// A single frame callback owns the clock, including during rapid seek, and
// renders all tiles and readouts from the same state.
export async function showReplay(params) {
    const dialog=document.createElement('dialog');
    dialog.id='dockReplay';dialog.setAttribute('aria-labelledby','dockName');
    dialog.innerHTML=html;
    const one=s=>dialog.querySelector(s), all=s=>[...dialog.querySelectorAll(s)];
    const element=name=>one('[data-'+name+']');
    document.body.append(dialog);
    const stop=new AbortController(), {signal}=stop;
    const slider=leaseSlider(one('.dock-slider'),signal);
    document.body.classList.add('docking-active');dialog.showModal();
    element('exit').focus({preventScroll:true});
    const done=new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
    const tiles=all('.dock-tile'), grid=one('.dock-grid');
    const speed=one('select'), saved=one('[aria-label="Go to bookmark"]');
    const exposure=one('.dock-exposure input');
    const loader=one('.dock-load');
    const originUrl=new URL(location.href);
    let display,book,mode='sim',t=0,direction=0,maximum=-1,last=0,raf=0,previous=-1;
    let frameDue=true, active=false, lastText=-1;
    const invalidate=()=>{frameDue=true;if(active&&!raf)raf=requestAnimationFrame(draw);};
    const isSim=()=>mode==='sim', live=()=>mode==='live';
    const limit=()=>isSim()?duration:book.dates.length-1;
    const instant=()=>isSim()?t:live()?Date.now():book.dates[Math.round(t)];
    const speedFor=()=>isSim()?Number(speed.value)||autoRate(profile(t).gap):1;
    function expand(index){
        maximum=maximum===index?-1:index;
        grid.classList.toggle('is-expanded',maximum>=0);
        tiles.forEach((tile,i)=>{
            tile.hidden=maximum>=0&&maximum!==i;
            tile.querySelector('[data-max]').setAttribute('aria-label',(maximum===i?'Restore ':'Maximize ')+names[i]);
        });
        invalidate();
    }
    element('home').onclick=()=>dialog.close('model');
    element('exit').onclick=()=>dialog.close();
    dialog.addEventListener('cancel',e=>{if(maximum>=0){e.preventDefault();expand(maximum);}});
    dialog.addEventListener('keydown',e=>{
        e.stopPropagation();
        if(e.code==='Space' && e.target.matches('.dock-tile')){e.preventDefault();element('play').click();}
    });
    function setPlaying(value) {
        direction=value;last=0;previous=0;
        element('play').textContent=value?'Pause':'Play';
        element('reverse').setAttribute('aria-pressed',String(value<0));
        invalidate();
    }
    function seek(value,pause=true){
        if(pause)setPlaying(0);
        t=clamp(value,0,limit());lastText=-1;
        invalidate();
    }
    function selectMode(next,value) {
        mode=next;
        dialog.dataset.mode=mode;
        all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
        for(const name of ['play','prev','next','start','reverse','mark'])element(name).disabled=live();
        speed.disabled=!isSim();slider.disabled=live();
        const marks=one('.dock-marks');marks.replaceChildren();
        const labels=isSim()?phases.map(([name,time])=>({name,time})):
            live()?[]:book.dates.map((ms,i)=>({name:iso(ms).slice(5,16),time:i}));
        for(const {name,time} of labels){
            const b=document.createElement('button');b.textContent=name;b.onclick=()=>seek(time);
            b.title=isSim()?name+' · '+iso(reference+(time-duration)*1000).slice(11,16)+' UTC (model)':iso(book.dates[time]);
            b.dataset.time=time;marks.append(b);
        }
        marks.hidden=live();
        element('quality').textContent=isSim()?'RECONSTRUCTION':'PROPAGATED';
        element('source').textContent=isSim()?
            'Docking confirmed · 12 Apr 2021, 17:34 UTC. Intermediate times, motion and readings are modeled.':
            'Catalog orbit of the client. Assembly pose follows the dated mission record. No relative telemetry.';
        one('.dock-readings').hidden=!isSim();
        seek(value??(isSim()?10290:limit()));
    }

    function telemetry(state,rate) {
        const sim=isSim(), index=sim?state.index:Math.round(t);
        const shown=sim?state.phase:live()?'Current UTC':'Archived orbit';
        element('phase').textContent=shown;
        element('explain').textContent=sim?lessons[index]:state.attached?lessons.at(-1):'No client position for this interval.';
        element('rate').textContent=live()?'':mode==='history'?'1 snapshot / 2 s':fmt(rate,rate%1?2:0)+'×';
        one('time').textContent=sim?iso(state.utc).slice(0,t===duration?16:19)+' UTC':iso(state.utc);
        const remaining=Math.max(0,duration-t);
        const interval=remaining>=3600?fmt(remaining/3600,1)+' h':remaining>=120?fmt(remaining/60,1)+' min':fmt(remaining,1)+' s';
        element('elapsed').textContent=sim?(remaining?'Model clock · T−'+interval:'Confirmed docking minute'):
            live()?'Propagated to now':'Snapshot '+(index+1)+' / '+book.dates.length;
        slider.value=100000*(sim?sliderAt(t):t/(limit()||1));
        slider.setAttribute('aria-valuetext',shown+' '+one('time').textContent);
        all('.dock-marks [data-time]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
        const read=all('.dock-readings strong');
        read[0].textContent=sim?distance(state.gap):'—';
        read[1].textContent=sim?fmt(state.closing,3)+' m/s':'—';
        read[2].textContent=sim?fmt(state.error,2)+'°':'—';
        const labels=all('dd');
        const long=state.gap>=1000;
        labels[0].textContent=sim?state.offset.toArray().map(n=>fmt(n/(long?1000:1),long?1:2)).join(' / ')+(long?' km':' m'):'—';
        labels[1].textContent=sim?state.angles.map(n=>fmt(n)).join(' / ')+'°':'—';
        labels[2].textContent=state.a?fmt(state.altitude,0)+' km':'—';
        labels[3].textContent=state.a?fmt(Math.abs(state.longitude),2)+'° '+(state.longitude<0?'W':'E'):'—';
        const rows=[state.a?.row,state.b?.row].filter(Boolean);
        labels[4].textContent=sim?'Nominal GEO':state.a?(state.a.row.kind==='OEM'?'Operator OEM':state.a.row.kind+' · SGP4'):'Unavailable';
        const overlays=[
            state.a?'GEO · '+labels[2].textContent+' · '+labels[3].textContent:'Position unavailable',
            sim?'Range to seat · '+read[0].textContent:'Launch adapter ring',
            sim?'Closing · '+read[1].textContent:'Capture mechanism',
            sim?'Axis error · '+read[2].textContent:'Shared orbit'
        ];
        tiles.forEach((tile,i)=>{
            tile.querySelector('.dock-range').textContent=overlays[i];
            tile.querySelector('output').textContent=i===3&&sim?
                (remaining?'T−'+interval:'Three pads seated'):views[i];
            tile.querySelector('.dock-badge').textContent=sim?'MODEL · '+shown:live()?'LIVE · Estimate':'ARCHIVE · Estimate';
        });
        const evidence=element('evidence');
        evidence.textContent=sim?
            'IS-1002 · 28358 / MEV-2 · 46113\nNominal 1° W orbit. Model cameras, attitudes and surface finishes approximate the mission photographs. Photographed ranges guide the sequence. The three-hour timeline is illustrative.':
            ['IS-1002','MEV-2'].map((name,i)=>{
                const r=[state.a?.row,state.b?.row][i];
                return name+' · '+(r?r.source+'\nEpoch '+iso(r.at)+'\nFirst archived '+iso(r.published):'Unavailable');
            }).join('\n\n')+'\nArchive '+book.revision.slice(0,10);
        if(state.a){
            const elevation=Math.asin(clamp(state.sun.dot(state.a.p.clone().normalize()),-1,1))*180/Math.PI;
            evidence.textContent+='\nSun above local horizontal · '+fmt(elevation,1)+'°';
        }
        if(!sim){
            const stale=rows.some(r=>state.utc-r.at>72*3600000);
            element('quality').textContent=!state.a?'DATA GAP':stale?'OLDER ELEMENTS':state.a.row.kind==='OEM'?'EPHEMERIS':'PROPAGATED';
            return;
        }
        const lines=all('.dock-readings path');
        const curve=Array.from({length:52},(_,i)=>{
            const step=profile(timeAt(clamp(sliderAt(t)-(51-i)/300,0,1)));
            return [step.gap,step.closing,step.error];
        });
        lines.forEach((path,i)=>{
            const values=curve.map(row=>row[i]);
            const lo=Math.min(0,...values.filter(Number.isFinite)),hi=Math.max(lo+1e-6,...values.filter(Number.isFinite));
            let pen=false;
            path.setAttribute('d',values.map((n,j)=>{
                if(!Number.isFinite(n)){pen=false;return '';}
                const cmd=pen?'L':'M';pen=true;
                return cmd+fmt(j*169/Math.max(1,values.length-1))+','+fmt(29-(n-lo)*25/(hi-lo));
            }).join(' '));
        });
    }
    function draw(now) {
        raf=0;
        if(!active || signal.aborted)return;
        const dt=last?clamp((now-last)/1000,0,.25):0;
        last=now;
        const rate=speedFor();
        if(direction && !document.hidden){
            if(isSim()){
                const before=phaseAt(t);
                t=clamp(t+dt*direction*rate,0,duration);
                if(!Number(speed.value) && direction>0 && phaseAt(t)>before)t=phases[before+1][1];
                if(!Number(speed.value) && direction<0 && t<phases[before][1] && phaseAt(t)<before-1)t=phases[before][1];
            }else if((previous+=dt)>=2){previous=0;t=clamp(t+direction,0,limit());}
            if(t===0 && direction<0 || t===limit() && direction>0)setPlaying(0);
        }
        if(frameDue || direction || live()){
            const state=book.state(mode,instant());
            display.draw(state,Number(exposure.value),!!direction||live());
            if(lastText<0 || now-lastText>=100 || frameDue){
                telemetry(state,rate);lastText=now;
            }
            frameDue=false;
        }
        if((direction||live())&&!raf)raf=requestAnimationFrame(draw);
    }
    function bind(){
        if(window===window.top){
            element('learn').hidden=false;
            element('learn').onclick=()=>{
                const view=new URL('index.html',location.href);
                view.search=new URLSearchParams({scene:'docking-replay',learn:'1',frame:String(isSim()?t:duration)});
                location.assign(view.href);
            };
        }
        tiles.forEach((tile,i)=>tile.querySelector('[data-max]').onclick=()=>expand(i));
        all('[data-mode]').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));
        element('live').onclick=()=>selectMode('live');
        element('play').onclick=()=>{
            if(!direction && t>=limit())t=0;
            setPlaying(direction?0:1);
        };
        element('reverse').onclick=()=>{if(!t)t=limit();setPlaying(-1);};
        element('prev').onclick=()=>seek(t-(isSim()?tick:1));
        element('next').onclick=()=>seek(t+(isSim()?tick:1));
        element('start').onclick=()=>seek(0);
        slider.addEventListener('input',e=>{
            e.stopImmediatePropagation();
            const f=slider.valueAsNumber/100000;
            seek(isSim()?timeAt(f):Math.round(f*limit()));
        },{signal,capture:true});
        exposure.oninput=invalidate;speed.onchange=invalidate;
        const bookmarks=[];
        element('mark').onclick=()=>{
            bookmarks.push({mode,t});
            saved.hidden=false;
            if(bookmarks.length===1)saved.add(new Option('Bookmarks',''));
            saved.add(new Option(isSim()?profile(t).phase+' · '+fmt(t)+' s':iso(instant()).slice(0,16),bookmarks.length-1));
        };
        saved.onchange=()=>{
            const mark=bookmarks[saved.value];
            if(mark)selectMode(mark.mode,mark.t);
            saved.value='';
        };
        element('share').onclick=async()=>{
            const url=new URL('index.html',location.href);
            url.search=new URLSearchParams({replay:'docking',mode,v:version,frame:String(t)});
            if(!isSim())url.searchParams.set('rev',book.revision);
            try{await navigator.clipboard.writeText(url.href);element('share').textContent='Copied';}
            catch{window.prompt('Replay link',url.href);}
        };
    }
    async function start(){
        try {
            if(params.has('v') && params.get('v')!==version)throw Error('Scenario version unavailable.');
            const catalog=readArchive(signal,params.get('rev'));
            const model=createDockingRenderer(grid,invalidate,signal);
            const [data,view]=await Promise.allSettled([catalog,model]);
            if(view.status==='rejected')throw view.reason;
            display=view.value;
            if(signal.aborted){display?.dispose();return;}
            if(data.status==='rejected')throw data.reason;
            book=data.value;
            const available=book.dates.length>0;
            for(const control of all('[data-mode=history],[data-mode=live],[data-live]'))control.disabled=!available;
            bind();
            const next=available&&Object.hasOwn(modes,params.get('mode'))?params.get('mode'):'sim';
            const input=parseFloat(params.get('frame'));
            selectMode(next,Number.isFinite(input)?(next==='history'?Math.round(input):input):undefined);
            active=true;
            invalidate();loader.hidden=true;
            dialog.dataset.ready='true';
        }catch(error){
            if(!signal.aborted){loader.textContent=error.message;console.error(error);}
        }
    }
    start();
    await done;
    active=false;stop.abort();cancelAnimationFrame(raf);display?.dispose();
    document.body.classList.remove('docking-active');dialog.remove();
    if(originUrl.searchParams.get('replay')==='docking'){
        for(const key of ['replay','frame','mode','range','rev','v'])originUrl.searchParams.delete(key);
        history.replaceState(null,'',originUrl);
    }
    return dialog.returnValue;
}
