import {scenes,sections} from './scenes.js';
import {APP_VERSION} from '../releaseVersion.js';

const headings=['Interactive Demos',...sections.slice(-3)];
const viewerFilters='#satelliteSelectionContent .satellite-filter-panel,#viewerMatchFilters,#trackedResultsRows';

function fill(host,index){
    if(host.querySelector('.demo-tiles'))return;
    const groups=index?[headings[index]]:sections.slice(0,-3);
    for(const group of groups){
        if(!index){
            const title=document.createElement('h4');
            title.textContent=group;
            host.append(title);
        }
        const grid=document.createElement('div');
        grid.className='demo-tiles';
        for(const shot of scenes.filter(s=>sections[s.group]===group)){
            const link=document.createElement('a');
            link.href='index.html?scene='+shot.id;
            link.target='_top';
            link.dataset.demo=shot.id;
            link.title=shot.alt;
            const image=new Image();
            image.alt='';
            image.loading='lazy';
            image.decoding='async';
            image.src='images/v'+APP_VERSION+'/thumbs/'+shot.id+'.jpg';
            link.append(image,shot.title);
            grid.append(link);
        }
        host.append(grid);
    }
}

// Keep the same controls and session when a scene replaces its same-origin viewer.
export function workspacePanels(menu,nav,visit){
    const gallery=menu.querySelector('#galleries');
    const ids=['interactiveDemos','lessons','explore','playback'];
    headings.forEach((label,i)=>{
        const heading=document.createElement('button');
        heading.type='button';
        heading.textContent=label;
        heading.dataset.pane=ids[i];
        const box=document.createElement('section');
        box.id=ids[i];
        box.hidden=true;
        box.className='demo-gallery';
        if(i===1)box.append(menu.querySelector('#activities'));
        gallery.append(heading,box);
    });
    const buttons=menu.querySelectorAll('[data-pane]');
    const positions=new Map();
    let selected,host;
    for(const button of buttons){
        const name=button.dataset.pane;
        if(name!=='catalog')button.setAttribute('aria-controls',name);
        button.onclick=()=>open(selected===name?null:name);
    }
    menu.addEventListener('click',event=>{
        const link=event.target.closest('a[data-demo]');
        if(!link||event.button||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
        event.preventDefault();
        visit(link.dataset.demo);
    });
    function open(name){
        if(selected===name)return;
        if(host&&selected&&selected!=='catalog')positions.set(selected,host.scrollTop);
        selected=name;
        menu.dataset.active=name||'';
        const index=ids.indexOf(name);
        if(index>=0)fill(menu.querySelector('#'+name),index);
        for(const button of buttons){
            const id=button.dataset.pane,active=id===name;
            button.setAttribute('aria-expanded',String(active));
            if(id!=='catalog')menu.querySelector('#'+id).hidden=!active;
        }
        reveal();
    }
    function reveal(){
        if(!host)return;
        const current=menu.querySelector('[aria-expanded="true"][data-pane]');
        // Keep the AI status above the active heading in short, scrollable panels.
        const top=current&&current!==buttons[0]&&host.clientHeight<460
            ? current.getBoundingClientRect().top-host.getBoundingClientRect().top+host.scrollTop-buttons[0].offsetHeight-10
            : 0;
        host.scrollTop=positions.get(selected)??Math.max(0,top);
    }
    function layout(view){
        const left=view.querySelector('#controlsContainer .menu-accordion,#viewerSelectionPanel');
        if(left&&nav.parentElement!==left)left.prepend(nav);
        const replay=view.querySelector('#dockReplay[open] .dock-body>aside');
        const special=view.body.matches('.gaia-active,.solar-system-active');
        const next=replay||(special?view.body:view.querySelector('#catalogPanel,.shell>.diagnostics'));
        if(!next||menu.parentElement===next)return;
        menu.classList.toggle('floating',special&&!replay);
        next.prepend(menu);
        const hud=view.getElementById('solarSystemPlanetHud');
        if(hud&&special)menu.append(hud);
        else if(hud?.parentNode===menu)view.body.append(hud);
        host=next===view.body?menu:next;
        reveal();
    }
    function mount(view){
        layout(view);
        const showResults=e=>{
            if(e.target.closest(viewerFilters)||e.target.closest('#satelliteAccordionHeader[aria-expanded=false],#viewerMatches:not([open]) summary')){
                if(selected==='catalog')reveal();
                else open('catalog');
            }
        };
        view.defaultView.addEventListener('orbit-picked',()=>open('catalog'));
        view.addEventListener('click',showResults,true);
        view.addEventListener('change',showResults,true);
    }
    function detach(root){
        host=null;
        const hud=menu.querySelector('#solarSystemPlanetHud');
        if(hud)hud.ownerDocument.body.append(hud);
        root.append(menu,nav);
        positions.clear();
    }
    open('catalog');
    return {open,mount,layout,detach};
}
