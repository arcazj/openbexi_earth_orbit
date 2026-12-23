// Local teaching notes are independent of the model service. Each prompt has a usable offline answer.
const orbit = [
    'Why does an orbit curve?',
    'Gravity continually bends the path of a moving spacecraft. Enough sideways speed lets it fall around Earth without reaching the ground.',
    'For a circular orbit, speed is approximately √(μ/r) and period is 2π√(r³/μ). Here r is the distance from Earth’s center, not altitude. These equations neglect drag and other perturbations.',
    'orbit'
];
const power = [
    'How do the solar wings work?',
    'Solar cells convert sunlight into electrical power. Batteries can supply power when Earth blocks sunlight.',
    'For a flat panel the direct light intercepted scales with the cosine of the angle between sunlight and the panel normal. A model’s pointing is illustrative unless attitude telemetry is provided.',
    'sun'
];
const ground = [
    'Why does the ground track shift?',
    'The ground track joins points directly beneath a spacecraft. Earth rotates while the spacecraft travels around it, so successive passes cross different longitudes.',
    'The path uses Earth-fixed coordinates. Longitude wraps at 180°. A break at the map edge does not mean the spacecraft reversed direction.',
    'iss-ground-track'
];
const eclipse = [
    'What happens at the edge of Earth’s shadow?',
    'In the umbra, Earth hides the entire Sun. At the edge of Earth’s shadow, the spacecraft is in the penumbra. Earth covers only part of the Sun, so the spacecraft still receives some direct sunlight.',
    'The lighting model compares the apparent angular radii of Earth and the Sun with their separation as seen from the spacecraft. The fraction of the solar disk exposed controls direct illumination. Studio lighting can make a shadowed surface look bright.',
    'hubble-eclipse'
];
const l2 = [
    'Why orbit near L2?',
    'Near Sun–Earth L2 a spacecraft can travel around the Sun with Earth while keeping the Sun and Earth in roughly the same direction. This helps a sunshield protect cold instruments.',
    'The small loop appears in a frame rotating with Earth. Switch scales to compare that loop with the much larger heliocentric path. The neighborhood is unstable and missions require station keeping.',
    'context'
];
const station = [
    'Why do astronauts float?',
    'Crew and station are falling around Earth together. Gravity is still acting, but the floor does not have to support the crew as it would on the ground.',
    'Drag, vibration and small differences in gravity across the spacecraft produce residual acceleration. That is why the environment is called microgravity.',
    'station-orbits'
];
const pair = [
    'How is separation measured?',
    'The viewer compares both positions at one instant. The range is the straight line between them, which can pass through Earth.',
    'Range rate is the dot product of relative position and relative velocity divided by range. A decreasing range alone does not establish collision risk. Check the element epochs and quality label.',
    'orbit'
];
const docking = [
    'How do the four cameras relate?',
    'One clock drives the orbit, two onboard views and an external camera.',
    'Photographs guide the model. Motion, angles and rates are estimates.',
    'step'
];
const galaxy = [
    'How can we see individual stars?',
    'A wider image shows the disk of Andromeda. The resolved view uses a much smaller field photographed by Hubble to separate individual points of light.',
    'Compare the angular scale bars. Gaia identifiers mark catalogue sources along the line of sight. A projected source can be in the foreground and need not belong to Andromeda.',
    'resolve'
];
const parallax = [
    'How does Gaia measure distance?',
    'Nearby stars appear to shift against the distant sky as the observer moves around the Sun. This apparent shift is parallax.',
    'For well measured positive parallax, distance in parsecs is approximately 1,000 divided by parallax in milliarcseconds. With large uncertainties, directly inverting the measurement can be misleading.',
    'markers'
];
const solar = [
    'Why do outer planets take longer?',
    'Farther planets travel larger paths and generally move more slowly. Select the wider view to compare orbital sizes.',
    'For objects orbiting the same dominant mass, the square of orbital period scales with the cube of the semimajor axis. Educational mode enlarges the bodies for visibility.',
    'outer'
];
const coverage = [
    'What limits communication coverage?',
    'Earth blocks signals beyond the horizon. Greater altitude increases the visible surface area, while a shorter path can reduce signal travel time.',
    'A geometric horizon is an upper bound. Antenna beams, minimum elevation, link budget and capacity can shrink service coverage. A spacecraft illustration does not establish operational coverage.',
    'earth'
];
const facts = [
    'How should I read these data?',
    'Catalog entries identify objects and missions. Orbital elements estimate where an object is at a chosen time. A record may exist without a reliable position.',
    'Compare the orbital epoch with the displayed UTC. Propagation uncertainty generally grows away from the epoch. Treat the model as an illustration unless dimensions and attitude are documented.',
    'satellite-facts'
];
const detail = [
    'What can a 3D model tell me?',
    'Rotate the camera to compare the body, instruments and deployed structures. Changing the viewpoint does not change the orbit.',
    'Check model references before inferring exact dimensions. An illustrated family model may represent several spacecraft. Selecting a camera preset changes the view, not the flight attitude.',
    'side'
];
const time = [
    'What does the simulation clock control?',
    'UTC is the shared time reference. Pause to compare views of the same instant. Reverse playback revisits earlier modeled positions.',
    'The clock can extend beyond data coverage. Check the date, source epoch and any held or estimated position labels before comparing results.',
    'play'
];

export function comparisonReading(scene) {
    const {distance,trend,heights,quality}=scene;
    if(!distance||distance==='…')return 'Loading the comparison at the displayed time.';
    if(/unavailable|holding/i.test(distance+' '+quality))return 'A reliable separation is unavailable at this UTC. Compare the models and check the orbit sources before interpreting distance.';
    if(/docked|shared orbit/i.test(distance+' '+trend))return 'The viewer treats these vehicles as one assembly. Their shared orbit does not measure the distance between docking ports.';
    const utc=scene.when?.match(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC/)?.[0];
    const range=(utc?utc+' · ':'')+'Estimated separation '+distance+(trend?' · '+trend.toLowerCase():'')+'.';
    if(heights?.length!==2)return range;
    const [a,b]=heights;
    const difference=Math.abs(a-b).toFixed(1);
    const [one,two]=scene.heightLabels||['The first object','The second object'];
    return range+' '+one+' is at '+a+' km. '+two+' is at '+b+' km. '+
        (a===b?'Their displayed altitudes match.':(a>b?one:two)+' is higher. Their altitudes differ by '+difference+' km.')+
        ' Altitude alone cannot tell you how far apart they are.';
}

function serviceLessons(name,level){
    const n=levels.indexOf(level);
    const prompts=[
        ['What does '+name+' do?', 'How does '+name+' hold on?', 'Why does '+name+' have solar wings?', 'Where does '+name+' fly?'],
        ['How does '+name+' extend a satellite’s life?', 'How does '+name+' capture a client?', 'How does '+name+' stay powered in shadow?', 'Why does '+name+' operate near GEO?'],
        ['How does '+name+' provide station keeping?', 'What constrains '+name+' during final approach?', 'How does array orientation affect '+name+'?', 'How can I interpret the orbit of '+name+'?'],
        ['How does combined mass affect '+name+' maneuvers?', 'Which interfaces constrain '+name+' alignment?', 'How can I estimate incidence losses for '+name+'?', 'What limits propagation accuracy for '+name+'?']
    ][n]||[];
    return [
        [prompts[0],name+' is a Mission Extension Vehicle. While docked, it fires its own thrusters to correct drift for both spacecraft. It also controls pointing so the client keeps operating without a fuel transfer.',
            'Station keeping limits changes in longitude and orbital inclination. For a given thrust, greater combined mass means less acceleration. This view does not show actual thruster firings.','side'],
        [prompts[1],'A probe grips the inside of the client’s engine nozzle. The vehicle draws the spacecraft together until its pads contact the adapter ring.',
            'The approach must align the probe with the nozzle while keeping the pads clear until capture. The model illustrates the interface geometry.',
            name==='MEV-2'?'docking-replay':'side'],
        [prompts[2],...power.slice(1)],
        [prompts[3],'The vehicle services satellites near geostationary orbit, where a nearly circular equatorial orbit can keep a satellite above the same longitude.',
            'Use the epoch and source in the catalog. Propagated elements cannot predict unreported maneuvers or establish whether two objects are physically attached.','orbit']
    ];
}

function topics(scene,level) {
    const name=scene.name||'';
    if(scene.kind==='body'&&name==='Moon')return [
        ['How far away is the Moon?', 'This view places the Moon 384,400 km from Earth’s center. Zoom in to inspect the surface.',
            'The model uses a circular orbit. The real distance varies as the Moon follows an ellipse.'],
        ['How long does the Moon take to orbit Earth?', 'The Moon completes one orbit relative to the stars in about 27.3 days.',
            'The model uses a 27.321661-day period in Earth’s equatorial plane. It cannot predict the exact phase or an eclipse.','play'],
        ['Why does the Moon have phases?', 'Sunlight illuminates half the Moon. From Earth we see different fractions of that half as the Moon moves.',
            'The camera here is near the Moon. Its view of the lit surface differs from an observer’s on Earth.'],time];
    if(scene.kind==='body'&&name==='Mars')return [
        ['What am I seeing on Mars?', 'Drag to turn the camera around the textured globe. Zoom in to compare bright and dark regions.',
            'The surface map illustrates terrain and does not show live weather.'],solar,time];
    if(scene.kind==='replay') return [
        ['When did MEV-2 dock with Intelsat 10-02?',
            'They docked on April 12, 2021 at 17:34 UTC in geostationary orbit. MEV-2 took over pointing and station keeping.',
            'The client continues operating without a fuel transfer.','dock'],
        ...(scene.stage?[['What happens in “'+scene.phase+'”?',scene.stage,docking[2],'step']]:[]),
        ['How does MEV-2 capture the satellite?',
            'A probe grips inside the apogee engine nozzle and draws three pads onto the launch adapter ring.',
            'Alignment keeps the probe clear of the nozzle lip.','closest'],
        ['Which parts are based on flight photographs?',
            'Northrop Grumman published views at 15 m, 6 m and 2 m. Intermediate times and speeds are estimates.',
            'At 15 m the cameras switch to wide angle. Compare with Flight imagery & sources.','align'],docking];
    if(scene.kind==='pair') return [['What can I compare for '+name+'?',comparisonReading(scene),pair[2],
        /unavailable|holding/i.test(scene.quality+' '+scene.distance)?'models':'orbit'],pair,
        ['Why inspect both models?', 'The split view compares hardware at the same scale. It does not represent the distance between spacecraft.',detail[2],'models'], time];
    const vehicle=({'44625':'MEV-1','46113':'MEV-2'})[scene.norad]||name.match(/\bMEV-[12]\b/i)?.[0]?.toUpperCase();
    if(vehicle)return serviceLessons(vehicle,level);
    if(scene.kind==='sky') return [/Andromeda|M31|PHAT/i.test(name+scene.field)?galaxy:parallax,
        ['How do I read the star labels?', 'The labels identify catalogue entries. Select a marker to inspect its coordinates and any available measurements.',parallax[2],'markers'],
        ['What changes with zoom?', 'Zoom narrows the angular field. Once the finest stored image is reached, zoom magnifies the same pixels.',galaxy[2],'galaxy']];
    if(scene.kind==='solar') return [solar,['Why are planets so large?', 'Educational mode makes small bodies easier to find. Clear it to compare physical radii at the orbital scale.',solar[2],'inner'],time];
    if(scene.kind==='timeline') return [[/Launch/.test(name)?'When was a satellite launched?':'What does a re-entry date mean?',
        /Launch/.test(name)?'The horizontal axis shows launch dates. Several objects can share one launch. Select a marker and compare its catalog identity.':'The timeline separates confirmed decay records from predictions. A decay date alone does not identify an impact site.',
        'A catalog date is not necessarily a precise event time. The epoch of the latest orbital elements can be different from either launch or decay.', 'play'],time,facts];
    if(scene.kind==='map') return [ground,orbit,/ISS\b|Tiangong|Tianhe/i.test(name)?station:facts,time];
    if(/Starlink/i.test(name)) return [['What limits '+name+' coverage?', ...coverage.slice(1)],['How do the solar arrays power '+name+'?', ...power.slice(1,3),'top'],['Why use low Earth orbit?', 'A lower orbit shortens the radio path. Satellites move quickly relative to users, so continuous service requires handoffs.',orbit[2],'orbit'],detail];
    if(/Hubble/i.test(name)) return [eclipse,power,orbit,time];
    if(/Webb|Euclid/i.test(name)) return [l2,['What does the mirror collect?', 'A telescope collects light and focuses it on its instruments. Turning the camera lets you inspect its optics without changing where it points.',detail[2],'webb'],detail];
    if(/Chandra/i.test(name)) return [['How does an X-ray telescope focus?', 'X-rays can reflect at a shallow grazing angle. Nested mirror shells guide the incoming rays toward the detector.',detail[2],'sun'],eclipse,orbit];
    if(/Hipparcos|Gaia/i.test(name)) return [parallax,orbit,time];
    if(/Encke|Halley|^\d+P\//i.test(name)) return [['Why does a comet change speed?', 'The comet speeds up near the Sun and slows down farther away. Compare its position to Earth’s orbit as time advances.',solar[2],'orbit'],solar,time];
    if(/Shenzhou/i.test(name)) return [['Which parts return with the crew?', 'The descent module protects the crew during atmospheric entry. The orbital and service modules separate before landing.', 'Use the front and side views to distinguish the pressurized modules from the propulsion and power section. The design illustrates the vehicle family.', 'side'], station, power, orbit];
    if(/ISS\b|Tiangong|Tianhe/i.test(name)) return [station,ground,orbit,eclipse];
    if(/Galileo/i.test(name)) return [['How does satellite navigation work?', 'A receiver compares timing signals from multiple satellites to estimate its position and clock offset.', 'In a basic solution, four independent ranges constrain three spatial coordinates and one receiver clock offset. Geometry affects uncertainty.', 'galileo-catalog'], orbit, facts];
    if(/Gaofen/i.test(name)) return [['Why use two cameras?', 'Images from different viewing angles provide overlapping perspectives on terrain. Matching the same features can reveal relief.',detail[2],'side'],power,eclipse,orbit];
    if(/Intelsat|Horizons|Qianfan/i.test(name)) return [coverage,detail,power,facts];
    if(scene.kind==='observatory') return [detail,orbit,time];
    return [facts,orbit,detail,power];
}
export const levels=['Beginner','Intermediate','Advanced','Expert'];
export function lessonFor(scene,available,level) {
    const options=topics(scene,level);
    if(scene.rotation)options.splice(2,0,['Is this rotation an orbit?', 'This is an inspection turn around '+scene.name+'. It shows the model from different sides. A position in space requires a specific object and orbital data.',detail[2],'side']);
    if(scene.motion && scene.motion!=='paused')options.splice(1,0,[
        scene.motion==='reverse'?'What changes when I rewind?':'What does the speed setting change?',
        'The slider reads '+scene.rate+'. '+(scene.rotation?'It changes how quickly the camera turns around the model.':
            (scene.motion==='reverse'?'The clock is moving backward through simulated positions. ':'The simulation clock sets how quickly the view advances. ')+
            'A higher setting does not accelerate the actual spacecraft.'),scene.rotation?detail[2]:time[2],'play']);
    if(scene.camera && /full orbit|side view|top view|earth behind|sun-facing|inspect both/i.test(scene.camera)){
        const wide=/full orbit/i.test(scene.camera);
        options.splice(2,0,['What can I see with “'+scene.camera+'”?',
            wide?'The wide view shows the shape of the trajectory. A marker can replace a spacecraft that would be too small to see.':
            'You changed the camera angle. Compare which surfaces are visible from here and from another angle at the same instant.',
            wide?orbit[2]:detail[2],wide?'earth':available.includes('orbit')?'orbit':'side']);
    }
    if(scene.pinned)options.unshift(['How can I compare '+scene.name+' with '+scene.pinned+'?',
        scene.designPair?'Inspect both models at the same scale. Look for differences in solar arrays, body shape and instruments. A design alone has no orbital position.':
        'Compare the two spacecraft at one UTC. Look at the altitude of each and the straight-line distance between them. If position data are missing, inspect the models instead.',
        scene.designPair?detail[2]:pair[2],'compare']);
    if (scene.lighting?.trim() && !/studio/i.test(scene.lighting)) {
        const partial=/penumbra/i.test(scene.lighting);
        const shadow=/umbra|shadow/i.test(scene.lighting);
        const observation=partial?'Only part of the solar disk is visible.':shadow?'Earth blocks the direct sunlight.':'The model reports direct sunlight.';
        options.push(['How much sunlight reaches '+scene.name+' now?',scene.lighting.trim()+'. '+observation,eclipse[2],'sun']);
    }
    if(scene.name&&(!scene.norad||!['44625','46113'].includes(String(scene.norad)))&&
        (options.length<4||['tracking','model','observatory'].includes(scene.kind))){
        const question=[
            'What am I looking at in the '+scene.name+' view?',
            'Which details in the '+scene.name+' view come from data?',
            'How can I check the assumptions in the '+scene.name+' view?',
            'What limits the accuracy of the '+scene.name+' simulation?'
        ][levels.indexOf(level)];
        const details=[scene.norad?'NORAD '+scene.norad:'',scene.frame,scene.source,scene.facts].filter(Boolean);
        options.splice(3,0,[question||facts[0],details.length?details.join(' · ').slice(0,440):options[0][1],
            scene.norad?facts[2]:options[0][2]]);
    }
    const explain=([question,simple,technical,action])=>{
        const text=level==='Beginner'?simple:level==='Expert'?technical+' '+simple:
            level==='Advanced'?simple+' '+technical:simple+' '+technical.split('. ')[0].replace(/\.$/,'')+'.';
        return {question,text,action:available.includes(action)?action:null};
    };
    return options.map(explain);
}

// Give the model only the local material relevant to this question. A name by itself
// is a weak match when several lessons cover the same spacecraft.
export function relevantLesson(question,scene,available,level) {
    const notes=lessonFor(scene,available,level);
    const direct=notes.find(note=>note.question===question);
    if(direct)return direct;
    if(/mev[- ]?2/i.test(question)&&/dock|grappl|captur/i.test(question)&&!/when|date|time/i.test(question)){
        const lesson=lessonFor({kind:'replay'},['closest'],level).find(note=>note.action==='closest');
        return {...lesson,action:scene.kind==='replay'?'closest':'docking-replay'};
    }
    if(/starlink v3/i.test(question)&&/electric|power|solar/i.test(question)){
        const onTarget=/starlink v3/i.test(scene.name);
        return {text:power[1]+' '+power[2],action:onTarget&&available.includes('top')?'top':'starlink-v3'};
    }
    const subject=(scene.name||'').toLowerCase();
    const words=(question.toLowerCase().match(/[a-z]{4,}/g)||[])
        .filter(w=>!subject.includes(w)&&!['what','this','does','with','show','about','that','from','which','these','view'].includes(w));
    const score=note=>words.reduce((n,w)=>n+(note.question.toLowerCase().includes(w)?3:note.text.toLowerCase().includes(w)?1:0),0);
    notes.sort((a,b)=>score(b)-score(a));
    return score(notes[0])?notes[0]:null;
}

export function offlineAnswer(question,scene,available,level) {
    const notes=lessonFor(scene,available,level);
    if(/(?:what (?:am i|i am) (?:currently )?(?:seeing|looking at)|explain (?:this|the) (?:scene|view))/i.test(question)){
        const view=[scene.name,scene.norad?'NORAD '+scene.norad:'',scene.camera,scene.when,scene.lighting,scene.quality].filter(Boolean).join(' · ');
        return {text:view+'\n'+(scene.kind==='pair'?comparisonReading(scene):notes[0].text),action:notes[0].action};
    }
    if(scene.pinned&&/compar|difference|side.by.side/i.test(question))return notes[0];
    if(scene.kind==='pair'&&/higher|lower|altitude|separation|how far/i.test(question))return notes[0];
    const direct=notes.find(n=>n.question===question);
    if(direct)return direct;
    const requested=[[/shadow|eclipse/i,'hubble-eclipse'],[/full orbit|orbital path/i,'orbit'],[/show earth|earth behind/i,'earth'],
        [/ground track/i,'iss-ground-track'],[/solar panels?|solar wings?/i,'sun'],[/compar.*station|compar.*iss/i,'station-orbits'],
        [/docking/i,'docking-replay'],[/webb/i,'webb'],[/starlink v3/i,'starlink-v3'],[/andromeda/i,'andromeda']];
    const action=requested.find(([pattern,id])=>pattern.test(question)&&available.includes(id))?.[1];
    const match=relevantLesson(question,scene,available,level);
    if(action||match)return {text:match?.text||'Open the suggested demonstration to explore this question. The example uses its own object and simulation time.',action:match?.action||action};
    return {text:'The offline guide has no matching answer. Try a suggested question or connect a model to ask about another topic.'};
}
