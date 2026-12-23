import {earthBearing} from './learning/earth.js';
import {labelCamera,setupModelToolbar} from './modelToolbar.js';
import {assetFor, catalog, cometSource, covers, day, findComet, frameAt, loadOrbit, timeUrl} from './observatoryData.js';
import {mountObservatoryMenu} from './observatoryMenu.js';
import {syncSelectedModelPreview} from './SatelliteMenuLoader.js';

const el=id=>document.getElementById(id);
const utc=seconds=>new Date(seconds*1000).toISOString();
const frameNames={earth:'Earth-centred orbit',l2:'Solar System · Sun–Earth L2',sun:'Solar System · Sun-centred orbit'};
const number=new Intl.NumberFormat('en',{maximumFractionDigits:1});

export function mountObservatoryMain(clock, results, holdCamera, globeVisuals) {
    let item=null, track, pending, failed='', context=false, saved, scene, tickAt=0, lastSecond, poseSecond;
    const viewport=document.createElement('section');
    viewport.id='observatoryViewport';viewport.hidden=true;viewport.setAttribute('aria-label','Selected object orbit');
    viewport.innerHTML=`<div id="observatoryOrbitBar" class="pair-camera-toolbar model-toolbar" role="group" aria-label="Orbit camera views">
        <button type="button" class="model-home" title="Centre the selected object with Earth behind it">Back to model</button>
        <div class="pair-main-presets">
        <button type="button" data-camera="side">Side view</button>
        <button type="button" data-camera="behind"></button>
        <button type="button" data-camera="home"></button>
        <button type="button" data-camera="orbit" id="observatoryFollow">View full orbit</button>
        <button type="button" data-camera="reference"></button>
        <button type="button" data-camera="nadir"></button>
        <button type="button" data-camera="object" hidden>Mirror view</button>
        <button type="button" data-camera="sunward" hidden>Sun-facing view</button>
        <button id="observatoryInspect" type="button">Inspect model</button>
        <button id="observatoryContext" type="button" hidden>Show Sun and Earth</button></div>
        <div class="pair-main-actions">
        <label><input id="observatoryShowEarth" type="checkbox" checked> Show Earth</label>
        <label><input id="observatoryShowOrbit" type="checkbox" checked> Show Orbit</label>
        <button id="observatoryLocate" type="button" hidden></button></div></div><div id="observatorySky"></div>`;
    document.body.append(viewport);
    setupModelToolbar(el('observatoryOrbitBar'));
    const panel=document.createElement('section');
    panel.className='observatory-tools';
    panel.id='observatorySelection';
    panel.setAttribute('aria-label','Selected telescope or comet');
    panel.innerHTML=`
        <div class="observatory-heading"><h2 id="observatoryName"></h2><button id="observatoryBack" type="button">Back</button></div>
        <p id="observatoryFrame"></p>
        <p id="observatoryModelStatus" role="status" hidden></p>
        <div id="observatoryLighting" hidden>
            <label for="observatoryLightMode">Lighting</label>
            <select id="observatoryLightMode">
                <option value="photo">Photorealistic</option>
                <option value="scientific">Scientific</option>
                <option value="inspection">Inspection</option>
            </select>
            <span id="observatorySunlight"></span>
            <label id="observatoryAxis" for="observatoryAngle">Optical axis to Sun</label>
            <output id="observatoryDegrees" for="observatoryAngle"></output>
            <input type="range" id="observatoryAngle" min="60" max="150" value="110" step="1">
        </div>
        <label for="observatoryAt">Simulation date (UTC)</label><input id="observatoryAt" type="datetime-local" step="1">
        <button id="observatoryGo" type="button">Go</button>
        <button id="observatoryHistory" type="button" hidden></button>
        <p id="observatoryStatus" role="status"></p>
        <details open><summary>Catalog data</summary><dl class="observatory-facts">
        <dt id="observatoryIdentityLabel"></dt><dd id="observatoryIdentity"></dd>
        <dt id="observatoryRangeLabel"></dt><dd id="observatoryRange"></dd>
        <dt id="observatorySpeedLabel"></dt><dd id="observatorySpeed"></dd></dl></details>
        <details><summary>Orbit data</summary>
        <ul id="observatoryCoverage"></ul><a id="observatorySource" target="_blank" rel="noopener noreferrer">Source record</a></details>
        `;
    el('selectedModelViewer').before(panel);
    const presets=[...viewport.querySelectorAll('[data-camera]')];
    const preset=mode=>presets.find(b=>b.dataset.camera===mode);
    const home=viewport.querySelector('.model-home');
    const showEarth=el('observatoryShowEarth');
    const lightMode=el('observatoryLightMode'),angle=el('observatoryAngle');
    function onLight({fraction}) {
        const text=lightMode.value==='inspection'?'Fixed studio lighting':
            fraction===1?'Full sunlight':fraction===0?'Earth’s shadow · Umbra':
            'Penumbra · '+Math.round(fraction*100)+'% sunlight';
        const status=el('observatorySunlight');
        if (status.textContent!==text) status.textContent=text;
    }
    lightMode.onchange=angle.oninput=()=>{
        el('observatoryDegrees').value=angle.value+'°';
        scene.setLighting(lightMode.value,Number(angle.value));
        onLight(scene.closeup.lightState);
    };
    const download=document.createElement('a');
    download.id='observatoryDownload';download.textContent='Download OBJ with materials';download.download='';
    el('selectedModelViewerLink').after(download);
    const menu=mountObservatoryMenu({choose:open,leave:close,results,seconds:()=>clock.state().timeMs/1000,
        clockGeneration:()=>clock.state().generation});
    function capture() {
        const state=clock.state(),link=el('selectedModelViewerLink'),panel=el('selectedModelViewer');
        return {time:state.timeMs,rate:state.rate,live:state.live,scale:clock.timeScale(),bounds:clock.bounds(),
            previewOpen:panel.open,link:link.href,linkText:link.textContent,notice:el('selectedModelNotice').hidden,
            catalogHidden:el('catalogPanel').hidden,catalogScroll:el('catalogPanel').scrollTop,resumeCamera:holdCamera()};
    }
    function endJob() {pending?.control.abort();pending=null;failed='';}
    function close() {
        if (!item) {viewport.hidden=true;return;}
        endJob(); item=null;track=null;lastSecond=undefined;
        scene?.dispose();scene=null;viewport.hidden=true;
        document.body.classList.remove('observatory-active','observatory-inspecting','observatory-comet');
        const link=el('selectedModelViewerLink');
        link.href=saved.link;link.textContent=saved.linkText;
        el('selectedModelNotice').hidden=saved.notice;el('selectedModelViewer').open=saved.previewOpen;
        el('catalogPanel').hidden=saved.catalogHidden;syncSelectedModelPreview();
        el('catalogPanel').scrollTop=saved.catalogScroll;
        clock.setBounds(saved.bounds);clock.setTimeScale(saved.scale);
        if (saved.live) clock.goLive(); else clock.reset(saved.time,saved.rate);
        saved.resumeCamera();
        saved=null;
        if (new URLSearchParams(location.search).has('observatory')) {
            const url=new URL(location.href);url.searchParams.delete('observatory');url.searchParams.delete('at');url.searchParams.delete('observatoryView');
            history.replaceState(null,'',url);
        }
    }
    function setDate(sec) {
        if (!Number.isFinite(sec)) return;
        endJob();clock.clearBounds();clock.reset(sec*1000,0);tick(sec,true);
    }
    function onLocate(message) {
        const button=el('observatoryLocate');
        button.hidden=!message;
        if (button.textContent!==message) button.textContent=message;
    }
    function onView(mode) {
        el('observatoryOrbitBar').hidden=false;
        presets.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===mode)));
        showEarth.disabled=scene.local && !scene.isClose;
        showEarth.checked=!showEarth.disabled && scene.showEarth;
        el('observatoryLighting').hidden=!scene.isClose || !scene.closeup.solarModel;
        el('observatoryModelStatus').hidden=!scene.isClose || !el('observatoryModelStatus').textContent;
    }
    function onModel(message) {
        const status=el('observatoryModelStatus');
        status.textContent=message;
        status.hidden=!message || !scene?.isClose;
    }
    function onPose(sec,range,speed) {
        if (Math.floor(sec)===poseSecond) return;
        poseSecond=Math.floor(sec);
        el('observatoryRange').textContent=number.format(range)+' km';
        el('observatorySpeed').textContent=speed.toFixed(2)+' km/s';
    }
    function availability(available) {
        for (const button of presets) button.disabled=!available;
        showEarth.disabled=el('observatoryShowOrbit').disabled=!available;
        if (!available) onLocate('');
        if (!available) {
            el('observatoryRange').textContent='Unavailable';
            el('observatorySpeed').textContent='Unavailable';
            el('observatoryModelStatus').hidden=true;
            el('observatoryLighting').hidden=true;
            poseSecond=undefined;
        }
    }
    function previewAddress() {
        if (!item || item.kind!=='telescope') return;
        const link=el('selectedModelViewerLink');
        link.href=timeUrl('display_satellite.html',{model:assetFor(item),at:utc(clock.state().timeMs/1000)});
        link.textContent='Open full viewer';
        download.href='obj/exports/telescope-'+item.id+'.zip';
        el('selectedModelNotice').hidden=true;
    }
    async function open(next, date, view='orbit') {
        const prior=item;
        if (!prior) saved=capture();
        endJob();item=next;context=false;track=null;lastSecond=undefined;tickAt=0;
        clock.clearBounds();
        if (Number.isFinite(date)) clock.reset(date*1000,0);
        const seconds=clock.state().timeMs/1000;
        el('observatoryAt').value=utc(seconds).slice(0,19);
        el('observatoryFrame').textContent=frameNames[frameAt(next,seconds)];
        el('observatoryStatus').textContent='Loading orbit for this date…';
        viewport.hidden=false;document.body.classList.add('observatory-active');
        document.body.classList.toggle('observatory-comet',item.kind==='comet');
        document.body.classList.remove('observatory-inspecting');
        el('catalogPanel').hidden=false;
        el('catalogPanel').scrollTop=0;
        el('selectedModelViewer').open=false;
        el('selectedModelPreview').replaceChildren();
        previewAddress();
        el('observatoryName').textContent=item.name;el('observatoryInspect').hidden=item.kind!=='telescope';
        preset('object').hidden=item.kind!=='telescope' || item.id==='hubble';
        preset('object').textContent=item.id==='webb'?'Mirror view':'Instrument view';
        preset('sunward').hidden=item.kind!=='telescope';
        el('observatoryInspect').setAttribute('aria-expanded','false');
        labelCamera(preset('behind'),'Behind',item.name);
        labelCamera(preset('home'),'Earth behind',item.name);
        showEarth.checked=true;
        el('observatoryIdentityLabel').textContent=item.kind==='comet'?'Comet designation':'Mission';
        el('observatoryIdentity').textContent=item.kind==='comet'?item.id:(item.scienceEnd?'Retired':'Operating')+(item.norad?' · NORAD '+item.norad:'');
        el('observatoryShowOrbit').checked=true;
        onModel('');
        availability(false);
        el('observatorySource').href=item.source || cometSource(item.id);
        el('observatoryHistory').hidden=true;el('observatoryContext').hidden=true;
        scene?.select(next,view);
        try {
            const {ObservatoryOrbitScene}=await import('./observatoryOrbitScene.js');
            if (item!==next) return;
            if (!scene) {
                scene=new ObservatoryOrbitScene(el('observatorySky'),{onView,onModel,onPose,onLocate,onLight,globeVisuals});
                scene.select(next,view);
            }
            lightMode.value=scene.closeup.lightMode;
            el('observatoryAxis').textContent=scene.closeup.spinAxis?'Spin axis to Sun':'Optical axis to Sun';
            angle.min=scene.closeup.minAngle;
            angle.max=scene.closeup.maxAngle;
            angle.value=scene.closeup.sunAngle;
            el('observatoryDegrees').value=angle.value+'°';
            const {index}=await catalog();
            if (item!==next) return;
            const entries=index[item.id] || [];
            const historic=next.missionDate && entries.find(e=>Math.abs(e.at-Date.parse(next.missionDate)/1000)<5*86400);
            if (historic) {
                const button=el('observatoryHistory');button.hidden=false;
                button.textContent='View at mission date · '+day(historic.at)+' UTC';
                button.onclick=()=>setDate(historic.at);
            }
            el('observatoryCoverage').replaceChildren(...entries.map(e=>{
                const li=document.createElement('li');li.textContent=utc(e.start).replace('T',' ').slice(0,16)+' – '+
                    utc(e.end).replace('T',' ').slice(0,16)+' UTC · '+frameNames[e.frame];return li;
            }));
            tick(clock.state().timeMs/1000,true);
        } catch(error) {
            if (item===next) el('observatoryStatus').textContent='Could not open the orbit. '+error.message;
        }
    }
    function show(seconds) {
        const local=track.frame==='l2' && !context;
        preset('reference').textContent=track.frame==='earth'?'Fit Earth':local?'Fit L2':'Fit Sun';
        preset('nadir').textContent=(track.frame==='earth' || local?'Earth':'Sun')+'-facing side';
        el('observatoryRangeLabel').textContent='Distance from '+(local?'Sun–Earth L2':track.frame==='earth'?'Earth’s centre':'the Sun');
        el('observatorySpeedLabel').textContent=track.frame==='earth'?'Earth-relative speed':'Sun-relative speed';
        poseSecond=undefined;
        availability(true);
        scene.show(item,track,seconds,context);
        el('observatoryFrame').textContent=frameNames[track.frame]+(track.frame==='l2'?(context?' · Sun and Earth':' · rotating frame'):'');
        const c=el('observatoryContext');c.hidden=track.frame!=='l2';
        c.textContent=context?'Return to local orbit':'Show Sun and Earth';
        const stop=track.start+(track.object.length-1)*track.step;
        const minute=sec=>utc(sec).slice(0,16).replace('T',' ');
        el('observatoryStatus').textContent=track.source+' · '+minute(track.start)+' – '+minute(stop)+' UTC';
    }
    function tick(seconds,force=false) {
        if (!item || !scene) return;
        const perf=performance.now();
        if (!force && perf-tickAt<100) return;
        tickAt=perf;
        const visualsChanged=scene.syncVisuals();
        if (!force && lastSecond===seconds) {if (visualsChanged) scene.render();return;}
        lastSecond=seconds;
        if (document.activeElement!==el('observatoryAt')) el('observatoryAt').value=utc(seconds).slice(0,19);
        const frame=frameAt(item,seconds);
        if (track && track.frame===frame && covers(track,seconds)) {scene.update(seconds);return;}
        const key=item.id+'/'+frame+'/'+Math.floor(seconds/(frame==='earth'?3600:86400));
        if (pending?.key===key || failed===key) return;
        endJob();track=null;scene.clear();
        el('observatoryFrame').textContent=frameNames[frame];el('observatoryContext').hidden=true;
        el('observatoryRangeLabel').textContent='Distance from '+(frame==='earth'?'Earth’s centre':frame==='l2'?'Sun–Earth L2':'the Sun');
        el('observatorySpeedLabel').textContent=frame==='earth'?'Earth-relative speed':'Sun-relative speed';
        availability(false);
        el('observatoryStatus').textContent='Loading orbit for this date…';
        const job=pending={key,control:new AbortController()},target=item;
        loadOrbit(item,seconds,job.control.signal).then(result=>{
            if (job.control.signal.aborted || target!==item) return;
            const now=clock.state().timeMs/1000;
            if (!covers(result,now) || result.frame!==frameAt(item,now)) {
                if (Math.abs(seconds-now)<1) throw Error('Outside the returned orbit coverage.');
                pending=null;tick(now,true);return;
            }
            track=result;show(now);
        }).catch(error=>{
            if (!job.control.signal.aborted) {
                failed=key;el('observatoryStatus').textContent='Position unavailable for this date. '+error.message;
            }
        }).finally(()=>{if (pending===job) pending=null;});
    }
    el('observatoryBack').onclick=()=>{close();results.restore();};
    function chooseCamera(mode) {
        if (!scene?.track) return;
        if (mode==='home' || mode==='reference') scene.setEarth(true);
        if (mode==='orbit') {
            el('observatoryShowOrbit').checked=true;
            scene.setPath(true);
        }
        scene.setView(mode);
    }
    presets.forEach(b=>b.onclick=()=>chooseCamera(b.dataset.camera));
    home.onclick=()=>{
        if (scene?.track) chooseCamera('home');
        else if (item?.kind==='telescope') {
            // A retired telescope can still be inspected without inventing an orbit.
            location.href=timeUrl('display_satellite.html',{model:assetFor(item),earth:1,camera:'home',at:utc(clock.state().timeMs/1000)});
        } else if (!el('observatoryHistory').hidden) el('observatoryHistory').click();
        else el('observatoryAt').focus();
    };
    el('observatoryLocate').onclick=()=>chooseCamera('home');
    showEarth.onchange=()=>scene?.setEarth(showEarth.checked);
    el('observatoryShowOrbit').onchange=e=>scene?.setPath(e.target.checked);
    el('observatoryContext').onclick=()=>{
        if(track){context=!context;scene.mode='orbit';show(clock.state().timeMs/1000);}
    };
    el('observatoryGo').onclick=()=>setDate(Date.parse(el('observatoryAt').value+'Z')/1000);
    el('observatoryInspect').onclick=()=>{
        if (!item) return;
        el('selectedModelViewer').open=!el('selectedModelViewer').open;
        if (el('selectedModelViewer').open) el('selectedModelViewer').scrollIntoView({block:'nearest'});
    };
    el('selectedModelViewer').addEventListener('toggle',()=>{
        if (item?.kind!=='telescope') return;
        const inspect=el('selectedModelViewer').open;
        document.body.classList.toggle('observatory-inspecting',inspect);
        el('observatoryInspect').setAttribute('aria-expanded',String(inspect));
        if (inspect) previewAddress();
        syncSelectedModelPreview();
    });
    document.addEventListener('keydown',event=>{
        if (item && event.key==='Escape' && !event.defaultPrevented) {event.preventDefault();event.stopImmediatePropagation();results.restore();}
    },true);
    el('viewContent')?.addEventListener('change',e=>{
        if (item && ['gaiaExplorerToggle','solarSystemOverviewToggle','view3DToggle','viewMercatorToggle'].includes(e.target.id)) menu.close();
    },true);
    const query=new URLSearchParams(location.search);
    if (query.has('observatory')) {
        const id=query.get('observatory');
        (async()=>{
            const data=await catalog();
            const target=data.telescopes.find(m=>m.id===id) || await findComet(id);
            await menu.open(target.kind==='telescope'?'telescopes':'comets',false);
            const preset=query.get('observatoryView');
            const view=['object','home'].includes(preset)?preset:'orbit';
            await menu.select(target,Date.parse(query.get('at'))/1000,view);
        })().catch(async error=>{
            await menu.open('comets',false);
            el('trackedResultsEmpty').textContent=error.message;
        });
    }
    return {get active(){return Boolean(item);},
        get bearing(){return scene?.track && earthBearing(scene.isClose?scene.closeup.backdrop:scene.camera,scene.earth,scene.scale,6378.137/scene.scale);},tick,close,leaveCatalog:menu.close,checkTime:menu.checkTime};
}
