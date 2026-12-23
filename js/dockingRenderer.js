import * as T from 'three';
import {disposeObject, loadGlb, telescopeReflection} from './spacecraftMesh.js';
import {contactFrame,solarDrive,addBlankets} from './dockingHardware.js';
export {contactFrame} from './dockingHardware.js';
import {clamp, orbitalState} from './dockingMission.js';

const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const rad = Math.PI/180;
const colors = [0x63dfef,0xffb760];
const origin = vec();
const orbitalNorth = vec(0,0,1);
const earthTilt = new T.Quaternion().setFromAxisAngle(vec(1,0,0), Math.PI/2);

function starDome() {
    const points=[];
    let seed=9839;
    const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
    for(let i=0;i<2400;i++){
        const z=random()*2-1, r=Math.sqrt(1-z*z), a=2*Math.PI*random();
        points.push(r*Math.cos(a)*180000,r*Math.sin(a)*180000,z*180000);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    return new T.Points(geometry,new T.PointsMaterial({size:1.2,sizeAttenuation:false,color:0x627e9d}));
}

function makeGlobe(map) {
    const globe=new T.Mesh(new T.SphereGeometry(6378.137,96,64),new T.MeshStandardMaterial({map,roughness:1}));
    const limb=new T.Mesh(globe.geometry,new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.BackSide,
        vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}',
        fragmentShader:'varying vec3 n; varying vec3 v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),7.);gl_FragColor=vec4(.22,.62,1.,.65*f);}'
    }));
    limb.scale.setScalar(1.017);
    globe.add(limb);
    return globe;
}

function orbit(color) {
    const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color,transparent:true,opacity:.78}));
    const marker=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshBasicMaterial({color}));
    const halo=new T.Mesh(new T.RingGeometry(1.7,1.93,40),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    marker.add(halo);
    let signature;
    function update(state,utc,position,camera,size) {
        marker.visible=Boolean(position);
        if(position){
            marker.position.copy(position);
            marker.scale.setScalar(size);
            marker.quaternion.copy(camera.quaternion);
        }
        line.visible=!!state && state.row.kind!=='OEM';
        if(!line.visible || signature===state.row.sha256) return;
        const points=[];
        for(let i=0;i<=180;i++) {
            const sample=orbitalState(state.row,utc+(i-90)*86164090/180);
            if(sample) points.push(sample.p);
        }
        line.geometry.dispose();
        line.geometry=new T.BufferGeometry().setFromPoints(points);
        signature=state.row.sha256;
    }
    return {marker,line,update};
}

function cameraControl(tile,invalidate,signal) {
    const defaults={yaw:0,pitch:0,zoom:1,x:0,y:0};
    const view={...defaults}, pointers=new Map();
    const listen=(type,fn)=>tile.addEventListener(type,fn,{signal,passive:false});
    const zoom=factor=>{view.zoom=clamp(view.zoom*factor,.18,16);invalidate();};
    listen('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012));});
    listen('pointerdown',e=>{
        if(e.target.closest('button'))return;
        tile.focus({preventScroll:true});
        tile.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId,e);
    });
    listen('pointermove',e=>{
        const old=pointers.get(e.pointerId);
        if(!old)return;
        const dx=e.clientX-old.clientX, dy=e.clientY-old.clientY;
        const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId);
        if(other){
            const distance=p=>Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY);
            zoom(distance(e)/Math.max(distance(old),1));
        }
        if(other || e.shiftKey || old.button===2){
            view.x=clamp(view.x+dx/tile.clientWidth,-1,1);
            view.y=clamp(view.y+dy/tile.clientHeight,-1,1);
        }else{
            view.yaw-=dx*.006;view.pitch=clamp(view.pitch-dy*.006,-1.45,1.45);
        }
        pointers.set(e.pointerId,e);invalidate();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']) listen(type,e=>pointers.delete(e.pointerId));
    listen('contextmenu',e=>e.preventDefault());
    const reset=()=>{Object.assign(view,defaults);invalidate();};
    tile.querySelector('[data-reset]').addEventListener('click',reset,{signal});
    listen('keydown',e=>{
        if(e.target!==tile)return;
        const delta={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,.09],ArrowDown:[0,-.09]}[e.key];
        if(delta){view.yaw+=delta[0];view.pitch+=delta[1];}
        else if(e.key==='+'||e.key==='=')zoom(1.15);
        else if(e.key==='-')zoom(1/1.15);
        else if(e.key==='Home')reset();
        else return;
        e.preventDefault();e.stopPropagation();invalidate();
    });
    return view;
}

export async function createDockingRenderer(grid,invalidate,signal) {
    const assets=await Promise.allSettled([
        ...['intelsat-10-02','mev-2'].map(asset=>loadGlb({files:{glb:'geo/'+asset+'.glb'}})),
        new T.TextureLoader().loadAsync('textures/earthmap1k.jpg')
    ]);
    const [client,craft,texture]=assets.map(r=>r.value);
    const release=()=>{disposeObject(client);disposeObject(craft);texture?.dispose();};
    if (signal.aborted || !client || !craft || !texture) {
        release();throw Error('Spacecraft or Earth assets unavailable.');
    }
    let frame,renderer;
    try {
        frame=contactFrame(client,craft);
        addBlankets(client);
        renderer=new T.WebGLRenderer({canvas:grid.querySelector('canvas'),antialias:true,alpha:false});
    } catch(e) {release();throw e;}
    texture.colorSpace=T.SRGBColorSpace;
    const world=new T.Scene(), background=new T.Scene(), close=new T.Scene();
    const drives=[];
    for (const object of [client,craft]) {
        object.getObjectByName('OpenBEXIPreview')?.removeFromParent();
        drives.push(solarDrive(object));
        object.traverse(o=>{
            if(!o.isMesh)return;
            o.castShadow=o.receiveShadow=true;
            if(o.material.map)o.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
        });
        close.add(object);
    }
    close.environment=telescopeReflection(true);
    close.environmentIntensity=.46;
    const globe=makeGlobe(texture), localEarth=globe.clone();
    const lights=[world,background,close].map((scene,i)=>{
        const sun=new T.DirectionalLight(0xfff8ec,i===2?3.4:3.1);
        scene.add(sun,sun.target,new T.AmbientLight(0xd4e6ff,i===2?.36:.26));
        return sun;
    });
    const bounce=new T.DirectionalLight(0xaccfff,.52);
    bounce.position.set(0,0,1);close.add(bounce);
    const sunlight=lights[2];
    sunlight.castShadow=true;
    sunlight.shadow.mapSize.set(2048,2048);
    Object.assign(sunlight.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.25,far:100});
    sunlight.shadow.camera.updateProjectionMatrix();
    sunlight.shadow.normalBias=.005;
    sunlight.shadow.bias=-.00015;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.autoClear=false;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.setClearColor(0x010307);
    const tracks=colors.map(orbit);
    for (const t of tracks)world.add(t.marker,t.line);
    world.add(globe,starDome());
    const stars=starDome();background.add(localEarth,stars);
    const tiles=[...grid.querySelectorAll('.dock-tile')];
    const controls=tiles.map(tile=>cameraControl(tile,invalidate,signal));
    const camera=new T.PerspectiveCamera(), sky=new T.PerspectiveCamera();
    const observer=new ResizeObserver(invalidate);observer.observe(grid);
    const locators=document.createElement('div');
    locators.className='dock-locators';
    locators.innerHTML='<span>IS-1002</span><span>MEV-2</span>';
    tiles[3].append(locators);
    const size=new T.Vector2();
    let dirty=true, shadowStamp='',disposed=false;
    const moveCamera=(idx,pivot,eye,fov,aspect,near,far,width,height)=>{
        const c=controls[idx];
        const up=idx===0||idx===3?orbitalNorth:vec(1,0,0);
        const right=vec().crossVectors(eye,up).normalize();
        eye.applyAxisAngle(right,c.pitch).applyAxisAngle(up,c.yaw);
        camera.position.copy(pivot).add(eye);
        camera.up.copy(up);camera.lookAt(pivot);
        camera.clearViewOffset();
        camera.fov=clamp(fov/c.zoom,.001,118);
        Object.assign(camera,{aspect,near,far});
        camera.setViewOffset(width,height,-width*c.x,-height*c.y,width,height);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    };
    let slow=0, lastDraw=0, reduced=false;
    function draw(state,exposure,moving) {
        if(disposed)return;
        const bounds=grid.getBoundingClientRect();
        const w=grid.clientWidth,h=grid.clientHeight;
        if(!w||!h)return;
        const now=performance.now();
        if(moving && now-lastDraw>44)slow++;
        else if(!moving)slow=0;
        lastDraw=now;
        const scale=moving && (slow>=6 || reduced);
        if(scale!==reduced){reduced=scale;renderer.setSize(1,1,false);}
        renderer.getSize(size);
        if(size.x!==w||size.y!==h){
            renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2050000/(w*h)))*(reduced?.65:1));
            renderer.setSize(w,h,false);
        }
        renderer.info.reset();
        renderer.toneMappingExposure=exposure;
        renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
        const {a,b,offset,sun,axes,gmst}=state;
        globe.quaternion.setFromAxisAngle(orbitalNorth,gmst).multiply(earthTilt);
        lights[0].position.copy(sun);
        const complete=!!(a && offset);
        if(complete) {
            frame.set(state);
            const inv=axes.clone().invert();
            localEarth.quaternion.copy(inv).multiply(globe.quaternion);
            stars.quaternion.copy(inv);
            const dir=sun.clone().applyQuaternion(inv);
            drives.forEach(point=>point(dir));
            const limb=Math.asin(6378.137/a.p.length()), angle=dir.angleTo(orbitalNorth);
            const daylight=clamp(.5+(angle-limb)/.0093,0,1);
            const lightCenter=craft.position.clone().multiplyScalar(.5);
            if(lightCenter.length()>20)lightCenter.set(0,0,0);
            sunlight.target.position.copy(lightCenter);
            sunlight.position.copy(lightCenter).addScaledVector(dir,50);
            lights[1].position.copy(dir);
            sunlight.intensity=daylight*3.6;bounce.intensity=.12+.56*clamp((1-dir.z)/2,0,1);
            close.environmentRotation.set(0,Math.atan2(dir.x,dir.z),0);
            const stamp=(reduced?Math.floor(state.utc/500):state.utc)+'-'+tiles.map(tile=>+tile.hidden).join('');
            dirty=stamp!==shadowStamp;
            shadowStamp=stamp;
            client.visible=craft.visible=true;
            world.updateMatrixWorld();
        }
        // A separate kilometre-scale sky pass keeps the centimetre-scale
        // contact geometry away from the Earth depth buffer.
        for (const i of [0,3,1,2]) {
            const tile=tiles[i], rect=tile.getBoundingClientRect();
            const width=Math.round(rect.width),height=Math.round(rect.height);
            if(!width || !height)continue;
            const x=Math.round(rect.left-bounds.left),y=h-Math.round(rect.bottom-bounds.top);
            renderer.setViewport(x,y,width,height);renderer.setScissor(x,y,width,height);
            const aspect=width/height;
            tile.classList.toggle('dock-unavailable',i!==0&&!complete);
            if(i===0){
                const distance=102000/Math.min(1,aspect);
                const radial=a?.p.clone().normalize() || vec(1,0,0);
                const front=radial.clone().applyAxisAngle(orbitalNorth,-.94).multiplyScalar(.88).addScaledVector(orbitalNorth,.66);
                moveCamera(i,origin,front.normalize().multiplyScalar(distance),51,aspect,5,480000,width,height);
                const radius=distance*Math.tan(camera.fov*rad/2)*9/height;
                tracks[0].update(a,state.utc,a?.p,camera,radius);
                const other=complete ? a.p.clone().addScaledVector(craft.position.clone().applyQuaternion(axes),.001) : b?.p;
                tracks[1].update(complete?null:b,state.utc,other,camera,radius*.62);
                renderer.render(world,camera);
                continue;
            }
            if(i===3)locators.hidden=!complete;
            if(!complete)continue;
            const sep=craft.position.length();
            const center=craft.position.clone().multiplyScalar(.5);
            let eye,pivot,fov;
            if (i===3) {
                pivot=center;
                // Broadside, with an oblique angle to separate the two pairs of wings.
                const reach=Math.max(13.8,sep*.64+7.4);
                eye=vec(-.68,-.86,.28).normalize().multiplyScalar(reach*2.2/Math.min(1,aspect));
                fov=49;
            } else {
                const fromClient=i===1;
                const originCamera=fromClient?vec(.62,-.8,-3.19):
                    vec(.94,.22,1.99).applyQuaternion(craft.quaternion).add(craft.position);
                const target=fromClient?craft:client;
                const port=fromClient?vec(0,0,frame.plane).applyQuaternion(craft.quaternion).add(craft.position):vec(0,0,-3.12);
                pivot=target.position.clone().lerp(port,clamp((22-sep)/15,0,1));
                eye=originCamera.sub(pivot);
                // Optical zoom for inspection, then widen to show the interface.
                const extent=fromClient?9:11;
                const visible=clamp((sep-frame.distance)*.85+1.55,1.55,extent);
                fov=clamp(2*Math.atan(visible/(2*eye.length()*Math.min(1.45,aspect)))/rad,.001,88);
            }
            const near=sep>500?sep*.01:.018;
            moveCamera(i,pivot,eye,fov,aspect,near,Math.max(250,sep*12),width,height);
            if(i===3) {
                locators.hidden=sep<125*controls[i].zoom;
                [origin,craft.position].forEach((point,j)=>{
                    const screen=point.clone().project(camera);
                    const target=locators.children[j];
                    target.style.left=(50+screen.x*50)+'%';
                    target.style.top='calc('+(50-screen.y*50)+'% + 9px)';
                    target.hidden=Math.abs(screen.z)>1;
                });
            }
            sky.copy(camera);sky.position.set(0,0,0);sky.near=1;sky.far=290000;sky.updateProjectionMatrix();
            localEarth.position.set(0,0,a.p.length()).addScaledVector(camera.position,-.001);
            renderer.render(background,sky);
            renderer.clearDepth();
            const fixed=controls[i].yaw===0 && controls[i].pitch===0;
            // Keep both halves of the interface in view for grapple and pull-in.
            client.visible=i!==1 || !fixed || state.gap<=2;
            craft.visible=i!==2 || !fixed || state.gap<=2;
            renderer.shadowMap.needsUpdate=dirty;
            renderer.render(close,camera);
            dirty=false;
        }
        renderer.setScissorTest(false);
    }
    return {draw,centreDistance:()=>client.position.distanceTo(craft.position),stats:()=>({...renderer.info.memory}),dispose(){
        disposed=true;observer.disconnect();sunlight.shadow.dispose();
        close.environment.dispose();disposeObject(close);disposeObject(background);disposeObject(world);
        renderer.dispose();renderer.forceContextLoss();
    }};
}
