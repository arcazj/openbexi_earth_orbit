// Public gallery routes use the same navigation controllers as the menu.
const demo=new URLSearchParams(location.search).get('demo');
export async function openGalleryScene(openSky,openGalileo) {
    if (demo === 'andromeda' || demo === 'maia') {
        const gaiaExplorer=await openSky();
        if (!gaiaExplorer) return;
        const {M31, DESTINATIONS, referenceSources}=await import('./gaiaCatalog.js');
        if (!gaiaExplorer.sky) return;
        if (demo === 'andromeda') gaiaExplorer.goTo(M31);
        else {
            gaiaExplorer.goTo(DESTINATIONS.find(item=>item.id==='pleiades'));
            gaiaExplorer.select(referenceSources(true).find(item=>item.key==='hip:17573'));
        }
    } else if (demo === 'inner-planets') {
        document.getElementById('solarSystemOverviewToggle').click();
        document.getElementById('solarFitInner')?.click();
    } else if (demo === 'galileo') {
        await openGalileo();
    }
}

export function openGalleryTimeline(key,expand) {
    if (demo !== key+'-timeline') return;
    expand('timelineContent',false);
    const toggle=document.getElementById(key+'TimelineToggle');
    if (!toggle.checked) toggle.click();
}
