import {lessonFor,levels} from './lessons.js';

// Only an explicit user command can navigate directly. Model suggestions
// and questions about objects still require a separate action.
export const bodyViews=['Moon','Mars'].map(title=>({
    id:title.toLowerCase(),title,kind:'body',path:'index.html?demo='+title.toLowerCase()
}));
const aliases=new Map(Object.entries({
    earth:'globe',luna:'moon',iss:'iss-orbit','international space station':'iss-orbit',
    webb:'webb',jwst:'webb',starlink:'starlink-v3','solar system':'solar-system',
    'docking replay':'docking-replay',pleiades:'pleiades-maia'
}));
const compact=name=>name.toLowerCase().replace(/[\s._\u2010-\u2015-]/g,'');
const names=new WeakMap();
function findObject(name,records){
    const id=name.replace(/^norad(?: (?:id|number))?[ #:]*/,'');
    const key=compact(id).replace(/^missionextensionvehicle/,'mev');
    const catalog=records();
    let found;
    for(const row of catalog){
        const title=row.satellite_name||row.name||'';
        if(String(row.norad_id)===id)return {title:title||'NORAD '+id,norad:id};
        if(!names.has(row))names.set(row,compact(title));
        if(names.get(row)!==key)continue;
        if(found&&found.norad!==String(row.norad_id))return {title:name,ambiguous:true};
        found={title,norad:String(row.norad_id)};
    }
    return found;
}
export function requestedView(text,views,records){
    const phrase=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'')
        .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'');
    if(/^compare (?:the )?(?:iss (?:and|with) tiangong|tiangong (?:and|with) (?:the )?iss) in 3d$/.test(phrase)){
        return views.find(view=>view.id==='station-comparison');
    }
    if(/^(?:accelerate|speed up|set) (?:the )?(?:simulation )?time (?:by |to )?60 ?(?:times|x|×)$/.test(phrase))
        return {command:'speed',title:'Play at 60×'};
    const pair=compact(phrase).match(/^comparemev([12])(?:and|with|vs)mev([12])(?:in3d)?$/);
    if(pair&&pair[1]!==pair[2])return {command:'pair',title:'Compare MEV-1 and MEV-2'};
    const command=phrase.match(/^(?:show(?: me)?|open|track|go to|take me to|focus on|zoom (?:in )?on) (?:the )?(.+?)(?: in 3d)?$/);
    if(!command)return;
    const name=command[1];
    if(/^(?:its |their )?(?:full )?(?:orbit|orbital path)$/.test(name))return {command:'orbit',title:'Full orbit'};
    if(/^earth behind (?:the )?(?:spacecraft|satellite|object|it)$/.test(name))return {command:'earth',title:'Earth behind object'};
    if(/^(?:its )?(?:docking |final )?approach(?: sequence)?$/.test(name))return {command:'approach',title:'Show approach'};
    const alias=aliases.get(name)||({chandra:'chandra',chandraxrayobservatory:'chandra',hubblespacetelescope:'hubble',starlinkv3:'starlink-v3'})[compact(name)];
    const shot=views.find(view=>view.id===alias||view.title.toLowerCase()===name);
    if(shot||!records||/^(?:how|why|what|where|when|this|it|me|in 3d)\b|\b(?:and|explain)\b|:\/\//.test(name))return shot;
    return findObject(name,records)||{title:name,lookup:true};
}

// Prefer a camera belonging to this object. Opening an example is a separate, explicit choice.
export function demonstration(scene,actions,preferred) {
    const choices={
        pair:['models','orbit','side'],replay:['align','closest','dock','step'],sky:['resolve','galaxy','markers'],
        solar:['outer','inner'],observatory:['optics','earth','orbit','side'],
        model:['top','side','earth','front'],tracking:['orbit','earth','side']
    };
    const priority=[preferred,...(choices[scene.kind]||[])];
    return priority.find(id=>id && actions.includes(id) && !['play','live','endPair'].includes(id));
}

function challenge(scene) {
    const name=scene.name||'';
    if(scene.kind==='body'&&name==='Moon')return ['Which distance changes when you zoom in on the Moon?',
        'The camera’s distance to the Moon.','The distance from Earth to the Moon.',
        'Zoom changes the view. The circular model keeps the Moon 384,400 km from Earth’s center.'];
    if(scene.kind==='pair')return ['Could two satellites at the same altitude be far apart?',
        'Yes, they can be over different parts of Earth.','No, equal altitude places them together.',
        'Altitude measures height above Earth. Separation uses the difference between two position vectors at the same time.'];
    if(scene.kind==='replay')return ['Where does the MEV-2 probe enter Intelsat 10-02?',
        'The apogee engine nozzle.','A communications reflector.',
        'The probe grips inside the engine. Three pads then seat on the launch adapter ring.'];
    if(scene.kind==='solar'||/Encke|Halley|^\d+P\//i.test(name))return ['Which path generally takes longer around the Sun?',
        'One with a larger semimajor axis.','One with a smaller semimajor axis.',
        'For the same central mass, orbital period grows with the semimajor axis raised to the power 3/2.'];
    if(scene.kind==='sky')return ['Two stars look close together. Are they neighbors in space?',
        'Their distances are needed too.','Yes, the image proves it.',
        'The sky view measures angular separation. Stars along the same line of sight can lie at very different distances.'];
    if(scene.kind==='timeline')return ['Does an orbital element epoch give the launch date?',
        'No, it dates the orbit estimate.','Yes, it dates the launch.',
        'A satellite can have many successive orbit estimates after a single launch.'];
    if(scene.kind==='map')return ['Why can successive ground tracks cross different longitudes?',
        'Earth rotates beneath the orbit.','The satellite must reverse course.',
        'The map uses coordinates fixed to the rotating Earth. Compare two passes in the same direction.'];
    if(/Starlink/i.test(name))return ['What happens to direct solar power in full shadow?',
        'It falls to zero. Batteries may supply power.','It rises as the panels cool.',
        'With the solar disk entirely blocked, there is no direct solar input. The model alone cannot give a battery state of charge.'];
    if(/Hubble/i.test(name))return ['What would you see in the penumbra?',
        'Part of the Sun is blocked.','The whole Sun is blocked.',
        'As seen from the spacecraft, the apparent disks of Earth and the Sun overlap only partly.'];
    if(/Webb|Euclid/i.test(name))return ['Why can a sunshield help near Sun–Earth L2?',
        'Earth and the Sun stay in similar directions.','Earth permanently eclipses the Sun.',
        'An orbit near L2 allows a stable thermal orientation while the spacecraft moves around the Sun.'];
    if(/ISS\b|Tianhe|Tiangong|Shenzhou/i.test(name))return ['Why can a crew member float while the station orbits?',
        'Both are in nearly the same free fall.','Gravity vanishes at orbital altitude.',
        'Gravity supplies the acceleration that bends the path. Drag and local disturbances produce small residual accelerations.'];
    return ['Does changing the camera change the spacecraft’s orbit?',
        'No, only the viewpoint changes.','Yes, a closer view means a lower orbit.',
        'Compare the same UTC before and after a camera change. Camera distance and orbital altitude describe different quantities.'];
}

// Keep the prompts stable while the clock is running.
export function guidedSteps(scene,actions) {
    const [question,right,wrong,why]=challenge(scene);
    const sample={...scene,pinned:null,motion:'paused',camera:''};
    const firstTopic=lessonFor(sample,actions,levels[0])[0];
    const second=lessonFor(sample,actions,levels[1])[1];
    const first=demonstration(scene,actions,firstTopic.action);
    const next=demonstration(scene,actions.filter(id=>id!==first),second.action);
    const correct=(scene.name||'').length%2;
    return [
        {...firstTopic,action:first,title:'Beginner · Observe'},
        {...second,action:next,title:'Intermediate · Explain'},
        {title:'Advanced · Predict',question,text:'Choose an answer, then check your reasoning.',
            choices:correct?[wrong,right]:[right,wrong],correct,why},
        {title:'Expert · Apply',question:'How would you test this explanation?',text:why+' '+(scene.kind==='pair'?
            'Compare the model view and the orbit view at one UTC. Which measurements are meaningful in each view?':
            scene.kind==='sky'?'Compare the angular scale at two zoom levels. Which properties of the stars stayed the same?':
            scene.rotation?'Identify a feature from two sides. Which conclusion would need spacecraft telemetry?':
            'Change one viewing control and repeat your observation. Which quantity stayed the same, and which one changed?'),
            action:next||first}
    ];
}
