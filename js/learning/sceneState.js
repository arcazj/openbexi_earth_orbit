// Read only the visible scientific context. Never send a document, URL, form or screenshot to a provider.
const clean=value=>String(value||'').replace(/\s+/g,' ').trim().slice(0,600);
export function readScene(doc) {
    const q=s=>doc.querySelector(s);
    const text=s=>clean(q(s)?.textContent);
    const rows=s=>clean(Array.from(doc.querySelectorAll(s+' dt'),label=>
        label.textContent+' '+(label.nextElementSibling?.textContent||'')).join(' · '));
    const body=doc.body;
    const sample=doc.defaultView.orbitLesson?.()||{};
    const replay=q('#dockReplay[open]');
    const pair=q('.spacecraft-comparison:not([hidden]) [data-content]:not([hidden])');
    const camera=text('.model-toolbar:not([hidden]) .pair-main-presets button[aria-pressed=true]:not([data-follow-object])');
    const layers=Array.from(doc.querySelectorAll('.model-toolbar:not([hidden]) input:checked'),n=>n.getAttribute('aria-label')||n.id);
    const when=sample.time||text('#modelOrbitPosition');
    const motion=q('#timeWarpBox')?.dataset.motion;
    const rate=text('#timeWarpVal');
    const scene={camera,layers,when,motion,rate};
    if (replay) return {kind:'replay',name:text('#dockName'),mode:replay.dataset.mode,
        phase:text('#dockReplay [data-phase]'),quality:text('#dockReplay [data-quality]'),
        stage:text('#dockReplay [data-explain]'),when:text('#dockReplay time'),
        facts:[text('#dockReplay [data-source]'),...Array.from(doc.querySelectorAll('.dock-range'),el=>el.textContent)].join(' · ')};
    if (body.matches('.gaia-active')) return {kind:'sky',name:text('#gaiaObject strong')||text('#gaiaFieldTitle'),
        field:text('#gaiaFieldTitle'),facts:text('#gaiaObject')||text('#gaiaDestinationInfo'),
        source:text('#gaiaSurveyStatus')||text('#gaiaArchiveNote'),coordinates:text('#gaiaPointing')};
    if (body.matches('.solar-system-active')) return {kind:'solar',name:text('#solarSystemPlanetHud strong')||'Solar System',
        facts:text('#solarSystemSelectionSummary')||text('#solarSystemPlanetHud'),educational:q('#solarEducational')?.checked,when};
    if (body.matches('.observatory-active')) return {...scene,kind:'observatory',name:text('#observatoryName'),
        frame:text('#observatoryFrame'),facts:rows('.observatory-facts'),source:text('#observatoryStatus'),
        lighting:q('#observatoryLighting[hidden]')?'':text('#observatorySunlight'),
        pointing:q('#observatoryLighting[hidden]')?'':text('#observatoryAxis')+' '+text('#observatoryDegrees'),
        bearing:sample.bearing};
    if (pair) return {...scene,kind:'pair',name:clean(pair.querySelector('[data-names]').textContent),
        distance:text('.pair-measure [data-distance]'),trend:text('.pair-measure [data-trend]'),heights:sample.heights,heightLabels:sample.heightLabels,
        facts:clean(Array.from(pair.querySelectorAll('[data-positions] p,.pair-measure > *'),n=>n.textContent).join(' · ')),
        when:text('.pair-time time'),quality:text('.pair-quality [role=status]'),bearing:sample.bearing};
    if (q('#mercatorContainer.fullscreen')||q('#viewMercatorToggle:checked')) return {kind:'map',name:sample.name||'Mercator map',norad:sample.norad,when};
    const timeline=q('#launchTimelineToggle:checked,#reentryTimelineToggle:checked');
    if (timeline) return {kind:'timeline',name:timeline.id.startsWith('launch')?'Launch history':'Re-entry history',when};
    if (q('#modelViewBar')) return {...scene,kind:'model',target:sample.target,rotation:text('#playbackKind')==='Rotation',name:sample.name||text('#satelliteFactsGrid dd')||'Spacecraft models',
        model:sample.model,norad:sample.norad,bearing:sample.bearing,
        facts:rows('#satelliteFactsGrid'),source:text('#modelEarthStatus'),
        lighting:q('#leoLighting[hidden]')?'':text('#leoSunlight')};
    if (sample.body) return {...scene,kind:'body',name:sample.body};
    if (sample.name) return {...scene,kind:'tracking',target:sample.target,name:sample.name,norad:sample.norad,bearing:sample.bearing,
        facts:clean(q('.selected-satellite-data-section tbody')?.textContent)};
    return {kind:'catalog',name:q('#trackedResultsSearch')?.value==='Galileo'?'Galileo navigation satellites':'Earth orbit',
        facts:q('#satelliteCountDisplay')?.getAttribute('aria-label'),when};
}

const controls={
    body:{play:'#timeWarpPause'},
    model:{play:'#timeWarpPause',earth:'#modelBehindEarth',orbit:'#modelFullOrbit',side:'[data-detail=side]',sun:'#leoSunward',aft:'[data-detail=aft]',front:'[data-detail=front]',top:'[data-detail=top]'},
    pair:{earth:'[data-view=earth]',orbit:'[data-view=overview]',side:'[data-view=side]',models:'[data-view=models]',play:'#timeWarpPause'},
    tracking:{earth:'[data-orbit-view=home]',orbit:'#orbitViewButton',side:'[data-orbit-view=side]',fit:'[data-orbit-view=earth]',play:'#timeWarpPause'},
    observatory:{earth:'[data-camera=home]',orbit:'#observatoryFollow',side:'[data-camera=side]',sun:'[data-camera=sunward]',optics:'[data-camera=object]',context:'#observatoryContext',play:'#timeWarpPause'},
    solar:{inner:'#solarFitInner',outer:'#solarFitAll',play:'#timeWarpPause'},
    replay:{play:'[data-play]',step:'[data-next]',previous:'[data-prev]',closest:'#dockReplay [data-time="10760"]',dock:'#dockReplay [data-time="10800"]',align:'#dockReplay [data-time="10290"]',start:'[data-start]'},
    sky:{resolve:'#gaiaResolvedStars',galaxy:'#gaiaFitM31',markers:'#gaiaSurveyMarkers'},
    map:{play:'#timeWarpPause'},timeline:{play:'#timeWarpPause'},catalog:{play:'#timeWarpPause'}
};
export const labels={live:'Live',compare:'Compare spacecraft',earth:'Earth behind object',orbit:'Full orbit',side:'Side view',sun:'Sun-facing view',
    models:'Compare models',inner:'Inner planets',outer:'Fit Solar System',resolve:'Resolved stars',galaxy:'Fit M31',
    markers:'Toggle star labels',context:'Switch L2 scale',play:'Play / pause',step:'Next frame',previous:'Previous frame',
    start:'Restart replay',closest:'Watch the grapple',dock:'Docked pair',align:'Align at 15 m',fit:'Fit Earth',aft:'Aft detail',optics:'Instrument view',front:'Front view',top:'Top view'};

export function actionsFor(doc,scene) {
    const result={};
    const live=Array.from(doc.querySelectorAll('[data-play-live]')).find(b=>b.getClientRects().length&&!b.disabled);
    if(live&&!['sky','replay'].includes(scene.kind))result.live=live;
    for(const [key,selector] of Object.entries(controls[scene.kind]||{})){
        const node=doc.querySelector(selector);
        if (node && !node.disabled && !node.closest('[hidden]') && node.getClientRects().length) result[key]=node;
    }
    return result;
}

export function ready(doc,shot) {
    const q=s=>doc.querySelector(s);
    const text=s=>q(s)?.textContent||'';
    const params=new URL(shot.path,doc.baseURI).searchParams;
    switch(shot.kind) {
        case 'body': return doc.defaultView.orbitLesson?.().body===shot.title;
        case 'model': return text('#statusPill')==='Ready' &&
            (!params.has('earth')||text('#modelOrbitPosition').includes('UTC')||
                text('#modelEarthStatus').includes('Reference altitude')||!!q('#modelEarthStatus[data-orbit=unavailable]')) &&
            (shot.id!=='satellite-facts'||text('#satelliteFactsGrid').includes('Communications'));
        case 'observatory': return !!q('#observatorySky canvas') && /km/.test(text('#observatoryRange')) &&
            (!params.has('observatoryView')||!!q('#observatorySky .model-caption:not([hidden])'));
        case 'catalog': return q('#trackedResultsSearch')?.value==='Galileo' && !!q('#trackedResultsRows [role=option]');
        case 'timeline': return q('#'+shot.id.split('-')[0]+'TimelineToggle')?.checked;
        case 'replay': return !!q('#dockReplay[data-ready=true]');
        case 'pair': return /km/.test(text('[data-distance]')) && !!q('.pair-stage canvas');
        case 'tracking': return !!q('#selectedSatelliteDetailPanel:not([hidden])') && text('#selectedSatelliteDetailPanel').includes(params.get('sat'));
        case 'map': return q('#mercatorCanvas')?.dataset.selectedMarkerNoradId===params.get('sat');
        case 'solar': return q('#solarSystemOverviewToggle')?.checked && !!q('#solarFitAll');
        case 'sky': return /Andromeda|Pleiades/.test(text('#gaiaFieldTitle')) && !!q('#gaiaViewport canvas');
        default: return !!doc.defaultView.orbitLesson;
    }
}

export function applyPreset(doc,preset){
    const selectors={maia:'#gaiaOverview summary',outer:'#solarFitAll',orbit:'#orbitViewButton',context:'#observatoryContext',phat:'#gaiaResolvedStars'};
    if (preset) doc.querySelector(selectors[preset])?.click();
}
