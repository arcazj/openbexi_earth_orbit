import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {disposeObject, loadGlb, telescopeReflection} from './spacecraftMesh.js';
import {mountAttachment} from './spacecraftAttachmentMesh.js';
import {clamp, orbitalState} from './dockingMission.js';

const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const rad = Math.PI/180;
const colors = [0x63dfef,0xffb760];
const origin = vec();
const orbitalNorth = vec(0,0,1);
const earthTilt = new T.Quaternion().setFromAxisAngle(vec(1,0,0), Math.PI/2);

// Both local views share one gear train. Compute the bearing surfaces from
// the GLBs before separating the roots for the six-degree-of-freedom pose.
export function contactFrame(client, craft) {
    const record = {host:{key:'36581'},hostInterface:'Launch_adapter_ring',
        vehicleInterface:'MEV_docking_plane',roll:-Math.PI/2};
    if (!mountAttachment(client,craft,record,'36581')) throw Error('Attachment frame missing');
    craft.removeFromParent();
    const distance=-craft.position.z, base=craft.quaternion.clone();
    const plane=craft.getObjectByName('MEV_docking_plane').position.z;
    const nozzle=client.getObjectByName('Nozzle_exit');
    const limit=distance+nozzle.position.z-nozzle.scale.z/2;
    const probe=['head','shaft','ferrule'].map(name=>craft.getObjectByName('Capture_probe_'+name));
    const extended=probe.map(part=>part.position.z);
    const travel=extended[0]+probe[0].scale.z/2-limit;
    return {distance,plane, set(state) {
        craft.position.copy(state.offset).addScaledVector(orbitalNorth,-(state.simulation?distance:0));
        craft.quaternion.copy(base);
        if(state.rotation) craft.quaternion.premultiply(state.rotation);
        // The released model has a closed nozzle. Stow the visible probe in
        // its sleeve instead of claiming knowledge of the internal mechanism.
        const retract=state.simulation?Math.max(0,travel-state.gap):0;
        probe.forEach((part,i)=>{part.position.z=extended[i]-retract;});
    }};
}

// Bake rigid fittings into material groups once. Preserve dedicated port
// nodes, negative scales and the sliding probe as separate meshes.
function batchRigidParts(root) {
    root.updateMatrixWorld(true);
    const inverse=root.matrixWorld.clone().invert(), groups=new Map();
    root.traverse(part=>{
        if(!part.isMesh || part.children.length || part.isInstancedMesh ||
            part.matrixWorld.determinant()<0 || Array.isArray(part.material) ||
            /^(Capture_probe|Launch_adapter|Nozzle_exit|Docking_contact)/.test(part.name))return;
        const key=[part.material.uuid,!!part.geometry.index,...Object.keys(part.geometry.attributes).sort()].join();
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(part);
    });
    for(const group of groups.values()){
        if(group.length<2)continue;
        const geometry=mergeGeometries(group.map(part=>part.geometry.clone()
            .applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld))));
        if(!geometry)continue;
        for(const part of group)part.removeFromParent();
        root.add(new T.Mesh(geometry,group[0].material));
    }
}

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
        ...['astra-3b','mev'].map(asset=>loadGlb({files:{glb:'geo/'+asset+'.glb'}})),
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
        renderer=new T.WebGLRenderer({canvas:grid.querySelector('canvas'),antialias:true,alpha:false});
    } catch(e) {release();throw e;}
    texture.colorSpace=T.SRGBColorSpace;
    const world=new T.Scene(), background=new T.Scene(), close=new T.Scene();
    for (const object of [client,craft]) {
        object.getObjectByName('OpenBEXIPreview')?.removeFromParent();
        batchRigidParts(object);
        object.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
        close.add(object);
    }
    close.environment=telescopeReflection(true);
    close.environmentIntensity=.55;
    const globe=makeGlobe(texture), localEarth=globe.clone();
    const lights=[world,background,close].map((scene,i)=>{
        const sun=new T.DirectionalLight(0xfff8ec,i===2?3.4:3.1);
        scene.add(sun,sun.target,new T.AmbientLight(0xd4e6ff,i===2?.66:.46));
        return sun;
    });
    const bounce=new T.DirectionalLight(0xaccfff,.52);
    bounce.position.set(0,0,1);close.add(bounce);
    const sunlight=lights[2];
    sunlight.castShadow=true;
    sunlight.shadow.mapSize.set(1024,1024);
    Object.assign(sunlight.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.25,far:100});
    sunlight.shadow.camera.updateProjectionMatrix();
    sunlight.shadow.normalBias=.009;
    sunlight.shadow.bias=-.00015;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.autoClear=false;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.setClearColor(0x030912);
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
    locators.innerHTML='<span>ASTRA 3B</span><span>MEV-1</span>';
    tiles[3].append(locators);
    const size=new T.Vector2();
    let dirty=true, shadowStamp='',disposed=false;
    const moveCamera=(idx,pivot,eye,fov,aspect,near,far,width,height)=>{
        const c=controls[idx];
        const up=idx===0?orbitalNorth:vec(0,1,0);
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
        const {a,b,offset,sun,axes,gmst,simulation}=state;
        globe.quaternion.setFromAxisAngle(orbitalNorth,gmst).multiply(earthTilt);
        lights[0].position.copy(sun);
        const complete=!!(a && offset);
        if(complete) {
            frame.set(state);
            const inv=axes.clone().invert();
            localEarth.quaternion.copy(inv).multiply(globe.quaternion);
            stars.quaternion.copy(inv);
            const dir=sun.clone().applyQuaternion(inv);
            const limb=Math.asin(6378.137/a.p.length()), angle=dir.angleTo(orbitalNorth);
            const daylight=clamp(.5+(angle-limb)/.0093,0,1);
            const lightCenter=craft.position.clone().multiplyScalar(.5);
            if(lightCenter.length()>20)lightCenter.set(0,0,0);
            sunlight.target.position.copy(lightCenter);
            sunlight.position.copy(lightCenter).addScaledVector(dir,50);
            lights[1].position.copy(dir);
            sunlight.intensity=daylight*3.6;bounce.intensity=.58*daylight;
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
                const distance=117000/Math.min(1,aspect);
                const radial=a?.p.clone().normalize() || vec(1,0,0);
                const front=radial.clone().applyAxisAngle(orbitalNorth,-.82).multiplyScalar(.72).addScaledVector(orbitalNorth,.72);
                moveCamera(i,origin,front.normalize().multiplyScalar(distance),51,aspect,5,480000,width,height);
                const radius=distance*Math.tan(camera.fov*rad/2)*9/height;
                tracks[0].update(a,state.utc,a?.p,camera,radius);
                const other=simulation && a ? a.p.clone().addScaledVector(craft.position.clone().applyQuaternion(axes),.001) : b?.p;
                tracks[1].update(b,state.utc,other,camera,radius*.62);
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
                const reach=Math.max(5.6,sep*.61+2.9);
                // A slightly oblique broadside shows the separation along local Z.
                eye=vec(.48,.77,.27).normalize().multiplyScalar(reach*2.25/Math.min(1,aspect));
                fov=49;
            } else {
                const fromClient=i===1;
                const originCamera=fromClient ? vec(-.32,.78,-2.43) :
                    vec(.44,.7,1.9).applyQuaternion(craft.quaternion).add(craft.position);
                pivot=fromClient ? craft.position.clone() : vec();
                if (sep<12) {
                    const face=fromClient ? vec(0,0,frame.plane).applyQuaternion(craft.quaternion).add(craft.position) : vec(0,0,-2.405);
                    pivot.lerp(face,.76*(1-clamp((sep-5)/7,0,1)));
                }
                eye=originCamera.sub(pivot);
                const visible=clamp((sep-5)*.43+5,5,fromClient?34:47);
                fov=clamp(2*Math.atan(visible/(2*eye.length()*Math.min(1.25,aspect)))/rad,.001,76);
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
            client.visible=i!==1 || !fixed;
            craft.visible=i!==2 || !fixed;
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
