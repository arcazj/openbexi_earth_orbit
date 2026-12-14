import {assetFor,catalog,timeUrl} from './observatoryData.js';
import {mountObservatoryMenu} from './observatoryMenu.js';

export function mountObservatoryViewer({loadModel,results,clearModel}) {
    const link=document.createElement('a');
    link.id='observatoryViewOrbit';link.hidden=true;
    const follow=document.createElement('a');
    follow.id='observatoryFollowLink';follow.hidden=true;
    const bar=document.getElementById('modelViewBar');
    const orbit=document.getElementById('modelFullOrbit');
    const home=bar.querySelector('.model-home');
    orbit.after(link,follow);
    let current,serial=0;
    function address() {
        if (!current) return;
        const iso=new URL(location.href).searchParams.get('at');
        link.href=timeUrl('index.html',{observatory:current.id,at:iso && Number.isFinite(Date.parse(iso)) ? iso : new Date().toISOString()});
        const close=new URL(link.href);
        close.searchParams.set('observatoryView','object');follow.href=close;
    }
    function action(item) {
        current=item;link.hidden=follow.hidden=!item;
        orbit.hidden=!!item;
        const comet=item?.kind==='comet';
        bar.classList.toggle('comet-links',comet);
        if (comet) {
            bar.hidden=false;
            bar.dispatchEvent(new Event('orbit-toolbar-change'));
        }
        if (item) {
            link.textContent=comet?'Open in Solar System':'View full orbit';
            follow.textContent=item.kind==='comet'?'Follow comet':'View spacecraft in orbit';
            address();
        }
    }
    home.addEventListener('click',event=>{
        if (current?.kind!=='comet') return;
        event.stopImmediatePropagation();
        address();
        const url=new URL(follow.href);
        url.searchParams.set('observatoryView','home');
        location.href=url.href;
    },true);
    link.addEventListener('click',address);
    follow.addEventListener('click',address);
    const selectedTime = Date.parse(new URL(location.href).searchParams.get('at'));
    mountObservatoryMenu({viewer:true,results,seconds:()=>(Number.isFinite(selectedTime)?selectedTime:Date.now())/1000,choose:async item=>{
        if (item.kind==='comet') {++serial;clearModel(item.name);action(item);link.focus();return;}
        action(item);
        await loadModel(assetFor(item));
    }});
    return {
        async modelChanged(asset) {
            const ticket=++serial;
            if (!asset.startsWith('telescopes/') && !['leo/hubble.glb','meo/ref-hipparcos-20169.glb','leo/ref-spherex-63182.glb'].includes(asset)) {
                action(null);return;
            }
            const data=await catalog().catch(()=>null);
            if (ticket===serial) action(data?.telescopes.find(item=>assetFor(item)===asset));
        }
    };
}
