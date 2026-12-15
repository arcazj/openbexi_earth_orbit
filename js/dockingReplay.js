import {approachWindow,minimumLabel,periods,rangeControls} from './dockingApproach.js';
import {archiveView, autoRate, clamp, duration, phases, phaseAt, profile, reference, sliderAt, timeAt, tick,version} from './dockingMission.js';
import {createDockingRenderer} from './dockingRenderer.js';
import {resolveApiBaseUrl} from './serverConnection.js';

const names=['Full orbit','From ASTRA 3B','From MEV-1','Side view'];
const views=['Position markers enlarged','MEV-1 · front','ASTRA 3B · aft','External camera'];
const modes={approach:'Closest pass',sim:'Simulated docking',history:'Historical replay',live:'Live tracking'};
const colors=['#67e6db','#f5bf74','#9eafff'];
const plots=['Interface gap','Closing speed','Alignment error'];
const metrics=['Relative X / Y / Z','Roll / pitch / yaw','Client altitude','Longitude','Orbit source'];
const html = `
<header class="dock-head">
 <div class="dock-title"><svg width="34" height="34" viewBox="0 0 36 36" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="18" cy="18" r="11"/><ellipse cx="18" cy="18" rx="18" ry="5" transform="rotate(-33 18 18)"/><path d="M18 2v8m0 16v8M2 18h8m16 0h8"/><circle cx="18" cy="18" r="2" fill="currentColor"/></svg>
 <div><small>DOCKING REPLAY</small><h2 id="dockName">ASTRA 3B <span>/</span> MEV-1</h2></div></div>
 <div class="dock-modes" role="group" aria-label="Replay mode">${Object.entries(modes).map(([id,title])=>`<button data-mode="${id}">${title}</button>`).join('')}</div>
 <button data-home>Back to model</button>
 <button data-exit>Exit replay <span aria-hidden="true">×</span></button>
</header>
<div class="dock-body">
 <div class="dock-grid"><canvas aria-label="Four synchronized orbital and spacecraft cameras"></canvas>
 ${names.map((title,i)=>`<section class="dock-tile" aria-label="${title}" tabindex="0">
 <div class="dock-cap"><b>0${i+1}</b> ${title}<div>
 <button data-reset aria-label="Reset ${title}" title="Reset camera">↺</button>
 <button data-max aria-label="Maximize ${title}" title="Maximize or restore">⛶</button></div></div>
 ${i===0?'<span class="dock-key">● ASTRA 3B <em>● MEV-1</em></span>':''}
 <div class="dock-data"><span class="dock-badge"></span><small class="dock-note">${views[i]}</small>
 <strong class="dock-range"></strong><output></output></div>
 <span class="dock-gap">Position unavailable for this interval</span>
 </section>`).join('')}
 </div>
 <aside aria-label="Mission telemetry">
 <div class="dock-state"><b data-phase></b><span data-quality></span></div>
 <p data-source></p>
 <div class="dock-readings">${plots.map((label,i)=>`<div><label>${label}</label><strong>—</strong><svg viewBox="0 0 170 32" preserveAspectRatio="none" aria-hidden="true"><path stroke="${colors[i]}" fill="none" stroke-width="1.5"/></svg></div>`).join('')}</div>
 <dl>${metrics.map(x=>`<div><dt>${x}</dt><dd>—</dd></div>`).join('')}</dl>
 <details><summary>Evidence &amp; orbit epochs</summary><div data-evidence></div>
 <a target="_blank" rel="noopener" href="https://docs.fcc.gov/public/attachments/DOC-425160A1.pdf#page=4">Rendezvous request ↗</a>
 <a target="_blank" rel="noopener" href="https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf#page=6">Earlier MEV imagery ↗</a></details>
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
<div class="dock-load" role="status">Loading flight models and orbit archive…</div>`;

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
            if(data.schema===1 && (!revision || data.revision===revision))return archiveView(data);
        }catch(error){if(signal.aborted)throw error;}
    }
    throw Error(revision?'This archived revision is unavailable. Open a new replay.':'The orbit archive could not be loaded.');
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
    let display,book,mode='approach',t=0,direction=0,maximum=-1,last=0,raf=0,previous=-1;
    let frameDue=true, active=false, lastText=-1;
    const invalidate=()=>{frameDue=true;if(active&&!raf)raf=requestAnimationFrame(draw);};
    const isSim=()=>mode==='sim', live=()=>mode==='live';
    let arc;
    const pass=()=>mode==='approach';
    const limit=()=>isSim()?duration:pass()?arc?.duration||0:book.dates.length-1;
    const instant=()=>isSim()?t:live()?Date.now():pass()?(arc?.start||reference)+1000*t:book.dates[Math.round(t)];
    function speedFor(){
        if(isSim())return Number(speed.value)||autoRate(profile(t).gap);
        if(!pass())return 1;
        if(Number(speed.value))return Number(speed.value);
        if(arc?.key!=='pass')return 3600;
        return Math.abs(t-arc.closest)<600?60:360;
    }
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
    function selectMode(next,value,period='pass') {
        mode=next;
        arc=pass()?approachWindow(book.rows,period):null;
        dialog.dataset.mode=mode;
        all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
        for (const name of ['play','prev','next','start','reverse','mark'])element(name).disabled=live();
        speed.disabled=!isSim()&&!pass();slider.disabled=live()||(pass()&&!arc);
        const marks=one('.dock-marks');marks.replaceChildren();
        const labels=isSim()?phases.map(([name,time])=>({name,time})) :
            live()||pass()?[]:book.dates.map((ms,i)=>({name:iso(ms).slice(5,16),time:i}));
        for(const {name,time} of labels){
            const b=document.createElement('button');b.textContent=name;b.onclick=()=>seek(time);
            b.title=isSim()?name+' · simulated':iso(book.dates[time]);b.dataset.time=time;
            marks.append(b);
        }
        if(pass()){
            rangeControls(marks,arc,key=>selectMode('approach',undefined,key),seek);
            if(!arc)for(const n of ['play','prev','next','start','reverse','mark'])element(n).disabled=true;
        }
        const track=one('.dock-slider');
        if(arc && !arc.minimum.edge)track.style.setProperty('--minimum',100*arc.closest/arc.duration+'%');
        else track.style.removeProperty('--minimum');
        marks.hidden=live();
        element('quality').textContent=isSim()?'SIMULATION':'PROPAGATED';
        element('source').textContent=isSim()?
            'Illustrative timing and motion. No confirmed capture or flight telemetry.':
            'Catalog estimates. Orientation is illustrative. Close-range alignment is unknown.';
        if(pass())element('source').textContent=!arc?'Insufficient orbital data for these dates.':
            'Retrospective SGP4. '+(arc.minimum.edge?'Minimum at range '+arc.minimum.edge+'. ':'')+
            arc.spread+'No contact telemetry. Through '+iso(arc.end).slice(0,16)+' UTC.';
        one('.dock-readings label').textContent=isSim()?'Interface gap':'Centre separation';
        one('.dock-readings>div:last-child').hidden=!isSim();
        seek(value??(isSim()?45894:pass()?arc?.initial||0:limit()));
    }

    function telemetry(state,rate) {
        const sim=isSim(), index=sim?state.index:Math.round(t);
        const shown=sim?state.phase:live()?'Current UTC':pass()?'Closest pass':'Archived snapshot';
        element('phase').textContent=shown;
        element('rate').textContent=live()?'':mode==='history'?'1 snapshot / 2 s':fmt(rate,rate%1?2:0)+'×';
        one('time').textContent=pass()&&!arc?'Data unavailable':iso(state.utc);
        element('elapsed').textContent=sim?'Reference UTC · '+(t>=46080?'Contact':'T−'+fmt(46080-t,1)+' s'):live()?'Elements propagated to now':pass()?'Orbital estimate':'Snapshot '+(index+1)+' / '+book.dates.length;
        if(arc?.key==='pass')element('elapsed').textContent=minimumLabel(t-arc.closest);
        slider.value=100000*(sim?sliderAt(t):t/(limit()||1));
        slider.setAttribute('aria-valuetext',shown+' '+one('time').textContent);
        all('.dock-marks [data-time]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
        const read=all('.dock-readings strong');
        read[0].textContent=sim?distance(state.gap):Number.isFinite(state.range)?'≈ '+fmt(state.range,1)+' km':'Unavailable';
        read[1].textContent=Number.isFinite(state.closing)?(sim?fmt(state.closing,3):'≈ '+fmt(state.closing,1))+' m/s':'—';
        read[2].textContent=sim?fmt(state.error,2)+'°':'—';
        const labels=all('dd');
        const long=!sim || state.gap>=1000;
        labels[0].textContent=state.offset?state.offset.toArray().map(n=>fmt(n/(long?1000:1),long?1:2)).join(' / ')+(long?' km':' m'):'—';
        labels[1].textContent=state.angles?state.angles.map(n=>fmt(n)).join(' / ')+'°':'Unknown';
        labels[2].textContent=state.a?fmt(state.altitude,0)+' km':'—';
        labels[3].textContent=state.a?fmt(Math.abs(state.longitude),2)+'° '+(state.longitude<0?'W':'E'):'—';
        // Keep one independent, meaningful measurement in each camera.
        const trend=!sim && Math.abs(state.closing)<.05?'Near zero':state.closing>0?'Closing':state.closing<0?'Separating':'Holding';
        const range=sim?'Gap '+read[0].textContent:state.a&&state.b?
            'Relative speed ≈ '+fmt(1000*state.a.u.distanceTo(state.b.u))+' m/s':'Speed unavailable';
        const centres=sim?distance(display.centreDistance()):read[0].textContent;
        const remaining=Math.max(0,phases[phases.length-2][1]-t);
        const interval=remaining>=3600?fmt(remaining/3600,1)+' h':remaining>=120?fmt(remaining/60,1)+' min':fmt(remaining,1)+' s';
        const overlays=[
            state.a?'GEO · '+labels[2].textContent+' · '+labels[3].textContent:'Client position unavailable',
            range,
            Number.isFinite(state.closing)?trend+' · '+read[1].textContent.replace('−','').replace('-',''):'Rate unavailable',
            sim?'Axis '+read[2].textContent+' · '+(state.gap===0?'In contact':'Offset '+distance(Math.hypot(state.offset.x,state.offset.y))):'Attitude unknown'
        ];
        tiles.forEach((tile,i)=>{
            tile.querySelector('.dock-range').textContent='Distance '+centres;
            tile.querySelector('output').textContent=overlays[i];
            if (i===3) tile.querySelector('.dock-note').textContent=sim?
                (remaining?'Simulated contact in '+interval:'Rigid pair · external view'):'External view · independent orbits';
            tile.querySelector('.dock-badge').textContent=sim?'SIM · '+shown:live()?'LIVE · Estimate':'HISTORY · Estimate';
        });
        const rows=[state.a?.row,state.b?.row].filter(Boolean);
        labels[4].textContent=[...new Set(rows.map(r=>r.kind==='OEM'?'Operator OEM':r.kind+' · SGP4'))].join(' / ')||'Unavailable';
        const evidence=element('evidence');
        evidence.textContent=['ASTRA 3B','MEV-1'].map((name,i)=>{
            const r=[state.a?.row,state.b?.row][i];
            if(!r)return name+' · '+(sim?'Simulated pose':'Unavailable');
            const age=(state.utc-r.at)/3600000;
            return name+' · '+r.source+'\nEpoch '+iso(r.at)+'\nFirst archived '+iso(r.published)+'\n'+fmt(Math.abs(age))+' h from epoch'+(age<0?' · Propagated backwards':age>72?' · Older elements':'');
        }).join('\n\n')+'\nArchive '+book.revision.slice(0,10)+' · Scenario '+version;
        if(!sim){
            const stale=rows.some(r=>state.utc-r.at>72*3600000);
            element('quality').textContent=rows.length<2?'DATA GAP':stale?'OLDER ELEMENTS':rows.some(r=>r.kind==='OEM')?'EPHEMERIS':'PROPAGATED';
        }
        const lines=all('.dock-readings path');
        const curve=sim?Array.from({length:52},(_,i)=>{
            const step=profile(timeAt(clamp(sliderAt(t)-(51-i)/300,0,1)));
            return [step.gap,step.closing,step.error];
        }):pass()?(arc?arc.curve??=Array.from({length:52},(_,i)=>{
            const step=book.state('approach',arc.start+arc.duration*1000*i/51,arc.pair);
            return [step.range,step.closing];
        }):[]):book.dates.slice(Math.max(0,index-51),index+1).map(date=>{
            const step=book.state('history',date);return [step.range,step.closing];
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
            }else if(pass())t=clamp(t+dt*direction*rate,0,limit());
            else if((previous+=dt)>=2){previous=0;t=clamp(t+direction,0,limit());}
            if(t===0 && direction<0 || t===limit() && direction>0)setPlaying(0);
        }
        if(frameDue || direction || live()){
            const state=book.state(mode,instant(),arc?.pair);
            display.draw(state,Number(exposure.value),!!direction||live());
            if(lastText<0 || now-lastText>=100 || frameDue){
                telemetry(state,rate);lastText=now;
            }
            frameDue=false;
        }
        if((direction||live())&&!raf)raf=requestAnimationFrame(draw);
    }
    function bind(){
        tiles.forEach((tile,i)=>tile.querySelector('[data-max]').onclick=()=>expand(i));
        all('[data-mode]').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));
        element('live').onclick=()=>selectMode('live');
        element('play').onclick=()=>{
            if(!direction && t>=limit())t=0;
            setPlaying(direction?0:1);
        };
        element('reverse').onclick=()=>{if(!t)t=limit();setPlaying(-1);};
        element('prev').onclick=()=>seek(t-(isSim()?tick:pass()?60:1));
        element('next').onclick=()=>seek(t+(isSim()?tick:pass()?60:1));
        element('start').onclick=()=>seek(0);
        slider.addEventListener('input',e=>{
            e.stopImmediatePropagation();
            const f=slider.valueAsNumber/100000;
            seek(isSim()?timeAt(f):Math.round(f*limit()));
        },{signal,capture:true});
        exposure.oninput=invalidate;speed.onchange=invalidate;
        const bookmarks=[];
        element('mark').onclick=()=>{
            bookmarks.push({mode,t,period:arc?.key});
            saved.hidden=false;
            if(bookmarks.length===1)saved.add(new Option('Bookmarks',''));
            saved.add(new Option(isSim()?profile(t).phase+' · '+fmt(t)+' s':iso(instant()).slice(0,16),bookmarks.length-1));
        };
        saved.onchange=()=>{
            const mark=bookmarks[saved.value];
            if(mark)selectMode(mark.mode,mark.t,mark.period);
            saved.value='';
        };
        element('share').onclick=async()=>{
            const url=new URL('index.html',location.href);
            url.search=new URLSearchParams({replay:'docking',mode,rev:book.revision,v:version,frame:String(t)});
            if(arc)url.searchParams.set('range',arc.key);
            try{await navigator.clipboard.writeText(url.href);element('share').textContent='Copied';}
            catch{window.prompt('Replay link',url.href);}
        };
    }
    async function start(){
        try {
            if(params.has('v') && params.get('v')!==version)throw Error('Scenario version unavailable.');
            book=await readArchive(signal,params.get('rev'));
            if(signal.aborted)return;
            display=await createDockingRenderer(grid,invalidate,signal);
            if(signal.aborted){display.dispose();return;}
            bind();
            const next=Object.hasOwn(modes,params.get('mode'))?params.get('mode'):'approach';
            const input=parseFloat(params.get('frame'));
            selectMode(next,Number.isFinite(input)?(next==='history'?Math.round(input):input):undefined,
                Object.hasOwn(periods,params.get('range'))?params.get('range'):'pass');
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
