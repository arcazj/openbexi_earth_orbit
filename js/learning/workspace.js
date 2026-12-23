import {scenes} from './scenes.js';
import {workspacePanels} from './gallery.js';
import {readScene,actionsFor,labels,ready,applyPreset} from './sceneState.js';
import {levels,lessonFor,relevantLesson,offlineAnswer,comparisonReading} from './lessons.js';
import {bodyViews,requestedView,demonstration,guidedSteps} from './activities.js';

const overview={id:'globe',title:'Earth orbit',kind:'globe',path:'index.html'};
const initial=new URL(location.href);
const native=!initial.searchParams.has('scene');
const root=native?document.createElement('div'):document.body;
const current=new URL(initial);
current.searchParams.delete('scene');
const destinations=[overview,...bodyViews,...scenes];
const directory=new Map([...destinations,{id:'current',title:'Current view',kind:'current',path:current.pathname+current.search+current.hash}].map(s=>[s.id,s]));
const start=directory.get(initial.searchParams.get('scene'))||overview;
const checkingAI=start.id==='chandra'&&initial.searchParams.get('checkAI')==='1'&&['127.0.0.1','localhost'].includes(location.hostname);
const pathFor=shot=>shot.id==='current'?initial.href:new URL('index.html?scene='+shot.id,location.href).href;
document.documentElement.classList.remove('model-embed');
if(native){
    document.body.classList.add('native-study');
    document.body.prepend(root);
}
root.className='study';
root.innerHTML=`
${native?'':'<iframe id="simulation" title="Interactive Earth Orbit simulation" allow="fullscreen"></iframe>'}
<button id="locator" hidden title="Locate Earth in this scene"></button>
<div id="notice" role="status" hidden></div>
<details class="study" id="sceneTools">
 <summary>Scene controls <span id="subject" aria-live="polite"></span></summary>
 <div class="actions">
  <button id="home">Home</button><button id="reset">Reset</button><button id="share">Share</button>
  <button id="full">Fullscreen</button>
  <button id="back">Previous</button><button id="next">Next</button>
  <button id="save">Bookmark</button><button id="saved" hidden>Open bookmark</button>
 </div>
 <div class="actions" id="commands"></div>
 <button id="undo" disabled>Undo view</button>
 <section id="compareStudy" hidden>
  <h3>Compare spacecraft</h3><p id="compareSummary"></p>
  <div class="actions"><button id="pinObject">Pin this object</button><button id="compareObjects" class="primary">Compare in 3D</button>
  <button id="unpinObject">Clear pin</button><button id="endPair">End comparison</button></div>
 </section>
 <a id="source" target="_blank" rel="noopener" href="markdown_viewer.html?source=docs/THIRD_PARTY_NOTICES.md">Model and data sources ↗</a>
</details>
<div class="study" id="rightPanels" role="group" aria-label="AI support, demonstrations and catalog">
 <button id="learn" data-pane="guide">AI Support <span id="connectionStatus" role="status" data-status="offline">Disconnected</span></button>
 <section id="guide" class="drawer" aria-label="AI Support" hidden>
   <div class="topic"></div>
   <div id="state" data-status="offline"></div>
   <details id="provider"><summary id="providerTitle">Connect an AI model</summary><div id="connection"></div></details>
   <label for="level">Expertise level</label><select id="level"></select>
   <form id="askForm">
    <label for="question">Ask about this scene</label>
    <textarea maxlength="1200" id="question" placeholder="Ask a question or type “show me the Moon”" rows="2"></textarea>
    <small id="viewHint" hidden>Press Enter to open this view locally. No AI request.</small>
    <div class="row"><button class="primary" id="ask">Ask guide</button><button type="button" id="show3d">Show in 3D</button></div>
   </form>
   <div class="row session"><button id="past">History</button><button id="clear">Clear conversation</button></div>
   <section id="suggestions"><div class="eyebrow">Suggested questions</div><div id="questions" class="suggestions"></div></section>
   <section id="answers" aria-label="Answer" tabindex="0" hidden>
    <div class="answer-title"><div class="eyebrow" id="byline"></div><button id="closeAnswer" aria-label="Close answer">×</button></div>
    <h3 id="lessonTitle" hidden></h3>
    <progress id="lessonProgress" max="4" value="1" aria-label="Guided lesson progress" hidden></progress>
    <div aria-live="polite"><h3 id="asked"></h3>
    <p id="explanation" class="answer"></p><small id="usage" hidden></small>
    <div class="actions" id="demonstrate"></div></div>
    <div id="courseControls" hidden><div id="choices" class="suggestions"></div><p id="feedback" role="status"></p>
    <div class="row"><button id="stepBack">Previous</button><button id="stepNext">Continue</button></div></div>
    <div id="transcript" hidden></div>
   </section>
 </section>
 <div id="galleries"></div>
 <div id="activities" class="actions"><button id="guided">Guided lesson</button><button id="quiz">Quiz me</button><button id="tour">Guided tour</button></div>
 <button id="catalogToggle" data-pane="catalog">Catalog and object information</button>
 <div id="facts"></div>
</div>
`;

const menu=root.querySelector('#rightPanels'),nav=root.querySelector('#sceneTools');
const $=id=>menu.querySelector('#'+id)||nav.querySelector('#'+id)||root.querySelector('#'+id);
const panels=workspacePanels(menu,nav,visit);
const frame=$('simulation');
const doc=()=>native?document:frame.contentDocument;
const conversation=[];
let pinned,course,step=0,followups=[],navigation=0;
let active,scene,commands={},notes=[],key='',controlsKey='',generation=0,serial=0,undo,noticeTimer;
let stage=0,quizAnswer=null;
const tour=['iss-ground-track','iss-orbit','station-orbits','closest-pass','docking-replay','hubble-eclipse','webb-l2','andromeda'];
// Offline lessons and the renderer do not depend on AI setup or model discovery.
let connection={connected:false,cancelAsk(){}};
$('state').textContent='Disconnected · Offline guide ready';
async function startConnection(){
    if($('connection').childNodes.length)return;
    $('connection').textContent='Loading AI options…';
    try{
        const {mountConnection}=await import('./connection.js');
        connection=mountConnection($,resetChat);
    }catch{
        $('connection').replaceChildren();
        message('AI options unavailable. Use the offline guide or open settings again.');
    }
}
$('provider').addEventListener('toggle',()=>{if($('provider').open)startConnection();});
try{if(localStorage.getItem('openbexi.learning.saved'))startConnection();}catch{}

function button(host,text,run) {
    const node=document.createElement('button');
    node.type='button';node.textContent=text;node.onclick=run;
    host.append(node);return node;
}
function message(text,delay=3400){
    clearTimeout(noticeTimer);
    $('notice').hidden=!text;$('notice').textContent=text;
    if(delay) noticeTimer=setTimeout(()=>{$('notice').hidden=true;},delay);
}
function layout(){
    if(doc()?.body)panels.layout(doc());
}
function panel(id,open){
    if(id==='guide'){
        panels.open(open?'guide':'catalog');
        return;
    }
    $('answers').hidden=!open;
    if(open){
        panels.open('guide');
        $('answers').scrollTop=0;
        requestAnimationFrame(()=>$('answers').scrollIntoView({block:'nearest'}));
    }
}
$('closeAnswer').onclick=()=>{panel('answers',false);$('question').focus();};
function escape(event){
    if(event.key!=='Escape'||event.defaultPrevented||event.target.closest?.('dialog'))return;
    if(menu.dataset.active!=='catalog')panels.open('catalog');
    else nav.open=false;
}
document.addEventListener('keydown',escape);
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{message('Fullscreen is unavailable in this browser.');}};
$('share').onclick=async()=>{
    const url=selectionUrl()||pathFor(active);
    try{await navigator.clipboard.writeText(url);message('Starting view copied.');}catch{window.prompt('Copy this scene link',url);}
};
$('save').onclick=()=>{
    try{localStorage.setItem('obe-scene',selectionUrl()||active.id);$('saved').hidden=false;message('Scene bookmarked on this device.');}catch{message('Browser storage unavailable.');}
};
function savedView(open=false){
    try{
        const value=localStorage.getItem('obe-scene');
        if(!value||value==='current')return false;
        if(directory.has(value)){if(open)visit(value);return true;}
        const url=new URL(value);
        if(url.origin!==location.origin||!['index.html','display_satellite.html'].some(p=>new URL(p,location.href).pathname===url.pathname))return false;
        if(open)location.assign(url.href);
        return true;
    }catch{return false;}
}
$('saved').hidden=!savedView();
$('saved').onclick=()=>savedView(true);


let stack=[start.id],index=0,initialSubject='';
const selections=[];
let cursor=-1;
function rememberObject(){
    if(!native)return;
    const {kind,norad,model}=scene;
    const info={kind,norad,model};
    const same=selections[cursor];
    if(['tracking','map','model'].includes(kind)&&(norad||model)&&
        (!same||same.norad!==norad||same.model!==model)){
        selections.splice(++cursor);
        selections.push(info);
        if(selections.length>40){selections.shift();cursor--;}
    }
    $('back').disabled=cursor<=0;
    $('next').disabled=cursor+1>=selections.length;
}
function move(step){
    if(!native){index+=step;visit(stack[index],false);return;}
    const object=selections[cursor+step];
    if(!object)return;
    cursor+=step;
    if(!window.orbitOpen?.(object)){
        cursor-=step;
        message('That object is unavailable in this catalog.');
    }
}
function selectionUrl(){
    if(!scene||(!native&&active.id!=='current'&&initialSubject===key))return null;
    // Build an object link from the selected identity. Never copy arbitrary URL parameters.
    const url=new URL(scene.kind==='model'?'display_satellite.html':'index.html',location.href);
    if(scene.kind==='pair')return doc()?.defaultView.orbitPairLink?.()||null;
    if(scene.kind==='body')return pathFor(directory.get(scene.name.toLowerCase()));
    if(['tracking','map'].includes(scene.kind)&&scene.norad){
        url.search=new URLSearchParams({share:1,sat:scene.norad,onlySelected:1,
            view3D:scene.kind==='map'?'0':'1',mercator:scene.kind==='map'?'1':'0'});
    }else if(scene.kind==='model'&&(scene.norad||scene.model)){
        url.searchParams.set(scene.norad?'norad':'model',scene.norad||scene.model);
        if(doc()?.getElementById('modelEarth')?.checked)url.searchParams.set('earth','1');
    }else if(native&&scene.kind==='catalog')return pathFor(overview);
    else return null;
    return url.href;
}
function visit(id,add=true,guided=false,fromAI=false) {
    if(!directory.has(id))return;
    if(native){
        if(id==='current')location.reload();
        else location.assign(pathFor(directory.get(id))+(guided?'&tour=1':fromAI?'&learn=1':''));
        return;
    }
    if(!guided)stage=0;
    if(add&&active?.id!==id){stack=stack.slice(0,index+1);stack.push(id);index++;}
    $('back').disabled=index===0;$('next').disabled=index===stack.length-1;
    connection.cancelAsk();endLesson();followups=[];navigation++;
    active=directory.get(id);key='';initialSubject='';scene=null;commands={};undo=null;serial++;generation++;
    $('question').value='';$('ask').disabled=true;$('undo').disabled=true;
    notes=[];for(const id of ['commands','questions','facts'])$(id).replaceChildren();
    menu.querySelectorAll('.topic').forEach(el=>el.textContent=active.title);
    $('quiz').disabled=true;
    $('share').disabled=$('save').disabled=id==='current';
    $('subject').textContent=active.title;
    document.title=active.title+' · OpenBEXI Earth Orbit';
    document.body.dataset.ready='false';
    history.replaceState(null,'',pathFor(active)+(checkingAI&&active===start?'&checkAI=1':''));
    panels.detach(root);
    nav.open=false;
    panels.open(fromAI||guided||active.lesson||(!add&&initial.searchParams.get('learn')==='1')?'guide':'catalog');
    $('answers').hidden=$('locator').hidden=true;
    message('Opening '+active.title+'…',0);
    const destination=new URL(active.path,document.baseURI);
    const instant=initial.searchParams.get('frame');
    if(!add&&id==='docking-replay'&&instant&&Number.isFinite(Number(instant)))destination.searchParams.set('frame',instant);
    frame.contentWindow.location.replace(destination.href);
}
$('home').onclick=()=>visit('globe');
$('back').onclick=()=>move(-1);
$('next').onclick=()=>move(1);
$('reset').onclick=()=>{
    if(native||initialSubject!==key){
        const view=doc();
        const reset=commands.earth||({sky:view?.getElementById('gaiaReset'),solar:view?.getElementById('solarFitAll'),model:view?.getElementById('resetViewBtn')})[scene?.kind];
        if(reset){reset.click();return;}
    }
    visit(active.id,false);
};
$('tour').onclick=()=>{stage=1;visit(tour[0],true,true);};

frame?.addEventListener('load',async()=>{
    const view=doc(),stamp=generation;
    if(!view||view.URL==='about:blank')return;
    const shot=active;
    view.addEventListener('keydown',escape);
    panels.mount(view);
    view.defaultView.addEventListener('orbit-selection',()=>requestAnimationFrame(()=>refresh()));
    const deadline=Date.now()+120000;
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const changed=()=>stamp!==generation||doc()!==view;
    layout();
    while(!changed()&&!ready(view,shot)){
        if(Date.now()>deadline||view.querySelector('#startupFailure:not([hidden]),.status-bar.error')){
            message('Scene unavailable. Try Reset or open another scene.',0);return;
        }
        await pause(300);
    }
    if(changed())return;
    await pause(600);
    if(changed())return;
    applyPreset(view,shot.preset);
    if(shot.preset)await pause(1400);
    if(changed())return;
    document.body.dataset.ready='true';$('ask').disabled=$('quiz').disabled=false;message('');refresh(true);
    layout();
    if((shot.answer&&shot.lesson)||stage)teach();
    if(shot.activity==='follow'){
        const follow=view.querySelector('#modelViewBar [data-follow-object]');
        if(follow?.getAttribute('aria-pressed')!=='true')follow?.click();
        view.querySelector('#modelViewBar [data-play-live]')?.click();
    }else if(shot.activity==='quiz'){
        course=guidedSteps(scene,Object.keys(commands));
        step=course.findIndex(item=>item.choices);
        renderStep();
    }else if(shot.activity==='ai'){
        // A gallery link never submits a question or changes the visitor's provider.
        show({question:'How do the solar wings work?',
            text:'Solar cells convert sunlight into electrical power. Batteries can supply power when Earth blocks sunlight.',
            action:demonstration(scene,Object.keys(commands),'sun')},'Recorded AI answer · Qwen2.5 0.5B');
    }
});

function refresh(force=false) {
    if(document.body.dataset.ready!=='true'||!doc()?.body)return;
    scene=readScene(doc());
    commands=actionsFor(doc(),scene);
    if(scene.target&&pinned&&scene.target.key!==pinned.key){
        scene.pinned=pinned.name;
        scene.designPair=[scene.target,pinned].some(entry=>entry.key.startsWith('model:'));
        commands.compare=$('compareObjects');
    }
    const signature=JSON.stringify([scene.kind,scene.name,scene.mode,scene.norad,scene.field,scene.model,scene.pinned]);
    const options=JSON.stringify([Object.keys(commands),$('level').value,scene.motion,scene.phase,scene.camera,scene.rotation,scene.target?.key,
        scene.lighting?.match(/penumbra|umbra|shadow|sunlight/i)?.[0]]);
    const bearing=scene.bearing;
    $('locator').hidden=!bearing||bearing.visible||!commands.earth;
    if(!$('locator').hidden)$('locator').textContent=bearing.direction+' · '+(bearing.reference?'Reference Earth':'Earth')+' · '+bearing.cameraDistanceKm.toLocaleString()+' km';
    const facts=[scene.norad?'NORAD '+scene.norad:'',scene.frame,scene.when,scene.lighting,scene.pointing,scene.phase,scene.quality,scene.coordinates,scene.facts,scene.source].filter(Boolean).join('\n');
    if($('facts').textContent!==facts)$('facts').textContent=facts;
    if(scene.kind==='pair'){
        const reading=comparisonReading(scene);
        if($('compareSummary').textContent!==reading)$('compareSummary').textContent=reading;
    }
    layout();
    if(!force&&key===signature&&controlsKey===options)return;
    if(key&&key!==signature) {
        followups=[];
        serial++;connection.cancelAsk();endLesson();message('');$('ask').disabled=false;
        panel('answers',false);$('question').value='';undo=null;$('undo').disabled=true;
    }
    const changedSubject=key!==signature;
    key=signature;controlsKey=options;
    if(!initialSubject)initialSubject=key;
    const canLink=!!selectionUrl()||(!native&&active.id!=='current'&&initialSubject===key);
    $('save').disabled=$('share').disabled=!canLink;
    $('subject').textContent=scene.name||active.title;
    menu.querySelectorAll('.topic').forEach(el=>el.textContent=scene.name);
    if(changedSubject)rememberObject();
    notes=lessonFor(scene,available(),$('level').value);
    updateComparison();
    updateViewButton();
    renderQuestions();$('commands').replaceChildren();
    for(const action of Object.keys(commands))if(action!=='compare')button($('commands'),labels[action],()=>act(action));
}
function renderQuestions(){
    const section=$('questions');
    section.previousElementSibling.textContent=followups.length?'Suggested questions · AI':'Suggested questions';
    section.replaceChildren();
    const items=new Map();
    for(const note of [...followups,...notes])items.set(note.question,note);
    for(const note of items.values()){
        if(section.childElementCount===4)break;
        button(section,note.question,()=>suggest(note));
    }
}
function available(){return [...Object.keys(commands),...scenes.filter(s=>s.id!==active.id).map(s=>s.id)];}
setInterval(()=>refresh(),650);
window.addEventListener('orbit-selection',()=>requestAnimationFrame(()=>refresh()));
function act(action){
    if(!available().includes(action))return;
    if(!commands[action]){visit(action,true,false,true);return;}
    const before=Object.keys(commands).find(k=>commands[k].getAttribute('aria-pressed')==='true');
    undo=({live:'play',play:'play',step:'previous',previous:'step',markers:'markers',context:'context',outer:'inner',inner:'outer',resolve:'galaxy',galaxy:'resolve'})[action]||before||'reset';
    $('undo').disabled=false;
    commands[action].click();
}
$('locator').onclick=()=>act('earth');
$('undo').onclick=()=>{
    if(undo&&commands[undo])commands[undo].click();else if(native)$('reset').click();else visit(active.id,false);
    $('undo').disabled=true;undo=null;
};
$('level').replaceChildren(...levels.map(n=>new Option(n,n)));
try{
    const level=sessionStorage.getItem('obe-level');
    if(levels.includes(level))$('level').value=level;
}catch{}
$('level').onchange=()=>{
    serial++;connection.cancelAsk();followups=[];endLesson();message('');
    panel('answers',false);$('ask').disabled=!scene;
    try{sessionStorage.setItem('obe-level',$('level').value);}catch{}
    refresh(true);
};
function demoForScene(){
    const actions=Object.keys(commands).filter(id=>commands[id].getAttribute('aria-pressed')!=='true');
    const local=demonstration(scene,actions);
    if(local)return local;
    const example={map:'iss-orbit',timeline:'iss-orbit',catalog:'hubble'}[scene.kind];
    return example&&available().includes(example)?example:null;
}
function viewRequest(){return requestedView($('question').value,destinations,doc()?.defaultView.orbitCatalog);}
function updateViewButton(){
    const target=viewRequest(),demo=demoForScene();
    $('viewHint').hidden=!target;
    $('show3d').hidden=!target&&!demo;
    $('show3d').textContent=target?.command?target.title:target?'Show '+target.title+' in 3D':
        demo&&!commands[demo]?'3D example · '+directory.get(demo).title:'Show me in 3D';
    $('show3d').title=target?'Open locally':demo?'Show '+(labels[demo]||directory.get(demo)?.title):'';
}
function openRequestedView(){
    const target=viewRequest();
    if(!target)return false;
    if($('ask').disabled)return true;
    const question=$('question').value;
    $('question').value='';updateViewButton();panel('answers',false);
    const token=++navigation;
    const view=doc(),app=view.defaultView;
    const current=()=>navigation===token&&doc()===view;
    const explain=(text,action)=>{if(current())show({question,text,action},'Local guide · No AI request');};
    const {command}=target;
    if(command==='approach'){
        if(scene.kind==='replay')act('align');
        else if(['46113','28358'].includes(String(scene.norad)))visit('docking-replay',true,false,true);
        else explain('There is no approach replay for '+scene.name+'. The available reconstruction shows MEV-2 approaching Intelsat 10-02 on April 12, 2021.','docking-replay');
    }else if(command==='speed'){
        const speed=commands.live?.closest('.model-toolbar')?.querySelector('[data-speed="60"]');
        if(speed){speed.click();refresh();message('Playing at 60× · '+scene.name);}
        else explain('This view has no 60× playback control. Open a tracked object with an orbit first.');
    }else if(command==='earth'||command==='orbit'){
        if(commands[command]){act(command);message(labels[command]+' · '+scene.name);}
        else explain(target.title+' is unavailable for '+scene.name+'. Check the object’s position data or wait for the model to load.');
    }else if(command==='pair'||target.norad||target.lookup||target.ambiguous){
        openObject().catch(()=>explain('The catalog could not open this object. Check the name or try a NORAD number.'));
    }else{
        const body=target.id==='globe'?'Earth':target.kind==='body'?target.title:null;
        if(body&&app.orbitFocusBody?.(body)){
            refresh(true);
            message('Showing '+body+' in 3D · No AI request');
        }else visit(target.id,true,false,true);
    }
    return true;

    async function openObject(){
        const compare=command==='pair';
        const second=String(scene.norad)==='46113';
        const query=compare?'Show MEV-'+(second?'2':'1'):question;
        const lookup=()=>requestedView(query,destinations,app.orbitCatalog);
        let item=lookup();
        if(item?.lookup&&app.orbitLoadCatalog){
            const previous=key;
            message('Checking the tracked catalog…',0);
            await app.orbitLoadCatalog();
            if(!current()||key!==previous)return;
            item=lookup();
        }
        message('');
        if(item?.ambiguous)return explain('Several objects match '+item.title+'. Please specify the NORAD number.');
        if(!item?.norad)return explain('No exact catalog match for '+target.title+'. Try a full object name or a NORAD number.');
        if(!compare||String(scene.norad)!==item.norad){
            if(!app.orbitOpen?.(item))return explain('Cannot open '+item.title+' in this viewer.');
            message('Opening '+item.title+'…');
            refresh(true);
        }
        const deadline=Date.now()+20000;
        while(current()&&String(scene?.norad)!==item.norad&&Date.now()<deadline){
            await new Promise(resolve=>setTimeout(resolve,150));
            if(current())refresh();
        }
        if(!current())return;
        if(String(scene?.norad)!==item.norad)return explain('Could not confirm the selection of '+item.title+'. Check the catalog or retry.');
        if(compare){
            const peer=second?{key:'44625',name:'MEV-1'}:{key:'46113',name:'MEV-2'};
            if(!app.orbitCompare?.(peer))return explain('The comparison is unavailable while the first object is loading. Try again when its details appear.');
            refresh(true);
            message('Comparing MEV-1 and MEV-2 at the same UTC.');
        }else message('Selected '+item.title+' · NORAD '+item.norad+' · No AI request');
    }
}
$('question').oninput=updateViewButton;
$('question').onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&openRequestedView())e.preventDefault();
};
$('show3d').onclick=()=>{
    if(openRequestedView())return;
    refresh();
    const action=demoForScene();
    if(!action)return;
    if(!commands[action]){visit(action,true,false,true);return;}
    act(action);
    const note=notes.find(note=>note.action===action);
    if(note)show(note,'3D demonstration · '+labels[action]);
    else message('Showing '+labels[action]+' · '+scene.name);
};
function updateComparison(){
    const pair=scene.kind==='pair',target=scene.target;
    const other=pinned&&target&&target.key!==pinned.key;
    $('compareStudy').hidden=!target&&!pair&&!pinned;
    $('pinObject').hidden=pair||!target||!!pinned;
    $('unpinObject').hidden=!pinned||pair;
    $('compareObjects').hidden=!other||pair;
    $('endPair').hidden=!pair;
    if(pair)return;
    $('compareSummary').textContent=!pinned?'Pin '+scene.name+' and choose another spacecraft from the catalog.':
        other?pinned.name+' and '+scene.name+(pinned.key.startsWith('model:')||target.key.startsWith('model:')?
            ' · Inspect both designs at the same scale.':' · Compare positions at one UTC.'):
        pinned.name+' is pinned. Select another spacecraft in the catalog.';
}
$('pinObject').onclick=()=>{
    refresh();if(!scene.target)return;
    pinned={...scene.target};panels.open('catalog');refresh(true);
    message('Pinned '+scene.name+'. Choose another spacecraft.');
};
$('unpinObject').onclick=()=>{pinned=null;refresh(true);};
$('compareObjects').onclick=()=>{
    refresh();
    if(!pinned||!doc().defaultView.orbitCompare?.(pinned)){message('Select two different spacecraft in this viewer.');return;}
    panel('answers',false);
    refresh(true);
};
$('endPair').onclick=()=>{doc()?.querySelector('.spacecraft-comparison:not([hidden]) [data-end]')?.click();refresh(true);};

function endLesson(){
    $('lessonTitle').hidden=true;
    course=null;step=0;$('guided').textContent='Guided lesson';
    $('courseControls').hidden=$('lessonProgress').hidden=true;
}
function renderStep(){
    const entry=course[step];
    show(entry,'Guided lesson · '+(step+1)+' of '+course.length,true);
    $('lessonTitle').hidden=false;
    $('lessonTitle').textContent=entry.title;
    $('lessonProgress').value=step+1;
    $('courseControls').hidden=$('lessonProgress').hidden=false;
    $('choices').replaceChildren();$('feedback').textContent='';
    $('stepBack').disabled=step===0;
    $('stepNext').textContent=step===course.length-1?'Finish lesson':'Continue';
    $('stepNext').disabled=!!entry.choices&&!entry.solved;
    entry.choices?.forEach((choice,i)=>button($('choices'),choice,()=>{
        const correct=i===entry.correct;
        $('feedback').textContent=(correct?'Correct. ':'Try again. ')+entry.why;
        if(correct){entry.solved=true;$('stepNext').disabled=false;}
    }));
    $('guided').textContent='Resume lesson';
}
$('guided').onclick=()=>{
    refresh();if(!scene)return;
    if(!course)course=guidedSteps(scene,Object.keys(commands));
    renderStep();
};
$('stepBack').onclick=()=>{if(step>0){step--;renderStep();}};
$('stepNext').onclick=()=>{
    if(step+1<course.length){step++;renderStep();return;}
    endLesson();panel('answers',false);panel('guide',true);message('Lesson complete · '+scene.name);
};
function suggest(note){
    if(connection.connected){$('question').value=note.question;updateViewButton();$('question').focus();}
    else {
        const live=lessonFor(scene,available(),$('level').value).find(n=>n.question===note.question);
        show(live||note,'Offline guide');
    }
}
function show(result,origin,guided=false){
    if(!guided)endLesson();
    $('transcript').hidden=true;
    $('byline').textContent=origin;
    $('lessonTitle').hidden=!stage;
    if(stage)$('lessonTitle').textContent='Guided tour '+stage+' of '+tour.length;
    $('asked').textContent=result.question;
    $('explanation').textContent=result.text;
    const usage=result.usage;
    $('usage').hidden=!usage;
    $('usage').dataset.tokens=usage?.tokens??'';
    $('usage').textContent=usage?usage.tokens.toLocaleString()+' tokens'+
        (Number.isFinite(usage.usd)?' · Estimated $'+usage.usd.toFixed(6):''):'';
    $('demonstrate').replaceChildren();
    if(result.action&&available().includes(result.action)){
        const label=labels[result.action]||directory.get(result.action)?.title;
        const caption=commands[result.action]&&!['play','live','step','previous'].includes(result.action)?
            'Show me in 3D · '+label:label;
        button($('demonstrate'),caption,()=>act(result.action)).className='primary';
    }
    if(stage&&!guided)button($('demonstrate'),stage===tour.length?'Finish tour':'Next lesson →',()=>{
        if(stage<tour.length)visit(tour[stage++],true,true);else{stage=0;panel('answers',false);}
    });
    panel('answers',true);
}
function teach(){if(notes[0])show(notes[0],'Offline guide · '+$('level').value);}
$('quiz').onclick=()=>{
    quizAnswer=notes[Math.floor(Math.random()*notes.length)];
    show({question:quizAnswer.question,text:'Try explaining this in your own words. Use the scene controls to test your idea.'},'Knowledge check');
    button($('demonstrate'),'Reveal explanation',()=>show(quizAnswer,'Offline guide'));
};
function resetChat(keepDraft=false){
    endLesson();serial++;connection.cancelAsk();message('');conversation.length=0;
    followups=[];renderQuestions();
    for(const id of ['transcript','asked','explanation','demonstrate'])$(id).replaceChildren();
    if(!keepDraft)$('question').value='';
    $('ask').disabled=!scene;panel('answers',false);
    if(scene)updateViewButton();
}
$('clear').onclick=()=>{resetChat();message('Conversation cleared.');};
$('past').onclick=()=>{
    show({question:'This session',text:conversation.length?'':'No submitted questions yet.'},'History');
    $('transcript').replaceChildren();$('transcript').hidden=false;
    for(const turn of conversation){
        const p=document.createElement('p');p.textContent=turn.subject+' · '+turn.question+' — '+turn.text;$('transcript').append(p);
    }
};
$('askForm').onsubmit=async e=>{
    e.preventDefault();
    refresh();
    const question=$('question').value.trim();
    if(!question){$('question').focus();message('Type a question or select a suggestion.');return;}
    if(!scene||$('ask').disabled||openRequestedView())return;
    const stamp=++serial,subject=scene.name,online=connection.connected;
    $('ask').disabled=true;
    if(online){panel('answers',false);message('Waiting for the model…',0);}
    try{
        const lesson=relevantLesson(question,scene,available(),$('level').value);
        const demo=/show (?:me )?(?:this |it )?in 3d/i.test(question)?demoForScene():null;
        const suggestion=demo||lesson?.action;
        const actions=Object.keys(commands);
        if(suggestion&&!actions.includes(suggestion))actions.push(suggestion);
        const {target,...context}=scene;
        context.lesson=scene.kind==='pair'?[comparisonReading(scene),lesson?.text].filter(Boolean).filter((s,i,a)=>a.indexOf(s)===i).join(' '):lesson?.text;
        context.suggestedView=labels[suggestion]||directory.get(suggestion)?.title;
        const result=online?await connection.ask({question,scene:context,actions,level:$('level').value,history:conversation.filter(turn=>turn.subject===subject&&turn.level===$('level').value&&turn.online).slice(-3)})
            :offlineAnswer(question,scene,available(),$('level').value);
        refresh();
        if(stamp!==serial)return;
        if(online){
            followups=(Array.isArray(result.questions)?result.questions:[]).filter(q=>typeof q==='string'&&q.trim()&&q.length<=160&&q!==question).map(question=>({question}));
            renderQuestions();
        }
        conversation.push({subject,question,text:result.text,online,level:$('level').value});
        if(conversation.length>16)conversation.shift();
        $('question').value='';updateViewButton();message('');
        const text=demo&&!online&&!lesson?'Try the suggested view, then compare it with the starting camera.':result.text;
        show({...result,text,action:demo||result.action||suggestion,question},online?'AI response · verify with the source data':'Offline guide');
    }catch(error){
        if(stamp!==serial)return;
        message('');
        if(!connection.connected){followups=[];conversation.length=0;renderQuestions();}
        const fallback=offlineAnswer(question,scene,available(),$('level').value);
        show({...fallback,question,usage:error.usage,text:error.message+'\n\n'+fallback.text},'Offline guide · AI unavailable');
        if(connection.connected)button($('demonstrate'),'Retry with AI',()=>$('ask').click());
    }
    finally{if(stamp===serial)$('ask').disabled=false;}
};
if(native){
    active=directory.get('current');
    panels.mount(document);
    if(initial.searchParams.get('learn')==='1')panels.open('guide');
    $('back').disabled=$('next').disabled=true;
    document.body.dataset.ready='true';
    refresh(true);
    window.dispatchEvent(new Event('resize'));
}else{
    if(initial.searchParams.get('tour')==='1'&&start.id===tour[0])stage=1;
    visit(start.id,false,!!stage);
    if(checkingAI){
        import('./checks.js').then(({installChecks})=>installChecks($,()=>scene));
    }
}
