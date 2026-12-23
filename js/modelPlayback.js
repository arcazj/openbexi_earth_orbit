import {createSimulationClock,simulationRateDescription} from './simulationClock.js';
import {mountLiveButtons} from './livePlayback.js';

// Model previews belong to the parent clock. A full viewer owns one clock for single and paired views.
export function createModelPlayback(url){
    const at=Date.parse(url.searchParams.get('at'));
    const clock=createSimulationClock({initialTimeMs:Number.isFinite(at)?at:Date.now(),
        initialLive:!Number.isFinite(at)&&!url.searchParams.has('model')&&
            (url.searchParams.get('earth')==='1'||url.searchParams.has('compare')||url.searchParams.has('orbits'))});
    const box=document.createElement('div');
    box.id='timeWarpBox';
    box.className='model-playback';
    box.setAttribute('role','group');
    box.setAttribute('aria-label','Model playback');
    box.innerHTML=`
        <span id="playbackKind"></span>
        <input type="range" id="timeWarpSlider" min="-60" max="60" step="1" value="0"
            title="Drag right to speed up, left to reverse, or center to pause." aria-label="Playback speed">
        <span id="timeWarpVal"></span>
        <button type="button" id="timeWarpPause"></button>`;
    document.body.append(box);
    const slider=box.querySelector('input'),pause=box.querySelector('button');
    const label=box.querySelector('#timeWarpVal'),kind=box.querySelector('#playbackKind');
    let last=performance.now(),lastRate=1,phase='',priorModel,priorMode='';
    const sync=mountLiveButtons(clock,setRate);
    const modelBar=document.getElementById('modelViewBar');
    function reflect(){
        const {rate}=clock.state();
        if(rate)lastRate=rate;
        slider.value=String(rate);
        slider.setAttribute('aria-valuetext',simulationRateDescription(clock));
        slider.style.setProperty('--rate-from',Math.min(50,50+rate/1.2)+'%');
        slider.style.setProperty('--rate-to',Math.max(50,50+rate/1.2)+'%');
        pause.textContent=rate?'Ⅱ':'▶';
        pause.title=rate?'Pause playback':'Resume playback';
        pause.setAttribute('aria-label',pause.title);
        label.textContent=rate?rate+'×':'Paused';
        sync();
    }
    function setRate(rate){
        clock.setRate(rate);
        last=performance.now();
        reflect();
    }
    function transport(stop){
        if(stop)setRate(0);
        else if(phase==='Comparison'&&!clock.state().rate){
            clock.goLive();
            last=performance.now();
            reflect();
        }else setRate(1);
    }
    function seek(ms){
        clock.reset(ms,0);
        reflect();
    }
    slider.oninput=()=>{if(box.contains(slider))setRate(slider.valueAsNumber);};
    document.addEventListener('visibilitychange',()=>{last=performance.now();});
    pause.onclick=()=>setRate(clock.state().rate?0:lastRate);
    reflect();
    box.hidden=true;
    return {clock,transport,seek,
        get timeLabel(){return phase==='Rotation'?'Illustrative model rotation':new Date(clock.state().timeMs).toISOString();},
        tick({comparison,earthView,controls,model}){
            const now=performance.now(),delta=Math.max(0,(now-last)/1000);
            last=now;
            const pair=!!comparison?.active;
            phase=pair?'Comparison':earthView?.propagated?'Orbit':'Rotation';
            if(phase!==priorMode||priorModel!==model){
                if(phase==='Rotation'&&model&&clock.state().rate&&!document.getElementById('modelEarth').checked&&!document.getElementById('modelOrbit').checked)setRate(0);
                priorMode=phase;priorModel=model;
                modelBar.toggleAttribute('data-orbital',phase==='Orbit');
                kind.textContent=phase;
                kind.title=phase==='Rotation'?'Illustrative turntable. No measured trajectory is used.':'Positions at simulation UTC';
                reflect();
            }
            const hidden=!pair&&(!model||modelBar.hidden);
            if(box.hidden!==hidden)box.hidden=hidden;
            const time=clock.tick(delta);
            if(pair){comparison.tick();return;}
            if(!model||box.hidden)return;
            if(phase==='Rotation'){
                // Rotate the camera about the model. Never assign an orbit to an unidentified design.
                if(time.rate&&delta&&(!document.getElementById('modelEarth').checked||earthView?.active)){
                    controls.autoRotate=true;
                    controls.autoRotateSpeed=time.rate*.8;
                    controls.update(Math.min(delta,.2));
                    controls.autoRotate=false;
                }
            }else{
                const reason=earthView.advance(time.timeMs);
                if(reason){
                    setRate(0);kind.textContent='Held';kind.title=reason;
                }
            }
        }
    };
}
