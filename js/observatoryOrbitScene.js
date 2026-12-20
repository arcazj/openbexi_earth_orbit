import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {fullOrbitCameraFrame} from './orbit/selectedOrbitCurve.js';
import {gmstFromJulianDay, selectedSatelliteOrbitalFrame} from './sceneFrame.js';
import {createEarthDayNightMaterial, sunECI} from './drawDayNight.js';
import {isScenePointOccludedByEarth} from './satelliteTLELoader.js';
import {position, rotatingPosition} from './observatoryData.js';
import {ObservatoryCloseView} from './observatoryCloseView.js';
import {spacecraftLight} from './spacecraftLighting.js';

const AU=149597870.7, EARTH=6378.137, SUN=695700;
const origin=[0,0,0];
const vector=(p,scale=1)=>new THREE.Vector3(p[0]/scale,p[2]/scale,-p[1]/scale);

export class ObservatoryOrbitScene {
    constructor(host, {onView,onModel,onPose,onLocate,onLight,globeVisuals}) {
        this.host=host;
        this.onView=onView;
        this.onPose=onPose;
        this.onLight=onLight;
        this.onLocate=onLocate;
        this.globeVisuals=globeVisuals;
        this.mode='orbit';
        this.showPath=true;
        this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
        this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
        this.renderer.autoClear=false;
        this.renderer.shadowMap.type=THREE.PCFShadowMap;
        host.prepend(this.renderer.domElement);
        this.renderer.domElement.setAttribute('aria-label','3D orbit. Drag to rotate, right-drag to pan, scroll or pinch to zoom.');
        this.world=new THREE.Scene();
        this.sky=new THREE.Scene();
        this.skyGroup=new THREE.Group();
        this.sky.add(this.skyGroup);
        this.skyCamera=new THREE.PerspectiveCamera();
        this.camera=new THREE.PerspectiveCamera(42,1,.0001,10000);
        this.controls=new OrbitControls(this.camera,this.renderer.domElement);
        this.controls.addEventListener('change',()=>this.render());
        this.controls.addEventListener('start',()=>{this.manual=true;});
        this.layer=new THREE.Group();
        this.world.add(this.layer);
        this.labels=new Map();
        this.spheres=new THREE.SphereGeometry(1,64,48);
        this.earthMap=new THREE.TextureLoader().load('textures/earthmap1k.jpg',()=>{if(!this.disposed)this.render();});
        this.earthMap.colorSpace=THREE.SRGBColorSpace;
        this.closeup=new ObservatoryCloseView((message,ready)=>{
            onModel(message);
            if (ready && this.isClose && this.track) {
                if (!this.manual) this.setView(this.mode);
                else this.render();
            }
        });
        const resize=()=>{
            const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
            this.renderer.setSize(w,h,false);
            this.camera.aspect=w/h;
            this.camera.updateProjectionMatrix();
            if (this.track && !this.manual) this.setView(this.mode);
            else this.render();
        };
        resize();
        this.resize=new ResizeObserver(resize);
        this.resize.observe(host);
    }

    get isClose() {return ['object','side','nadir','home','behind','sunward'].includes(this.mode);}

    syncVisuals() {
        const {earth,stars,sky,radius,showSky,dayNight}=this.globeVisuals();
        let changed=false;
        if (this.earth && earth && earth!==this.earth.material.map) {
            this.earth.material.map=earth;this.earth.material.needsUpdate=true;changed=true;
            this.closeup.applyLight();
        }
        if (this.earth) {
            const enabled=this.earth.material.userData.dayNightUniforms.earthDayNightEnabled;
            if (enabled.value!==Number(dayNight)) {enabled.value=Number(dayNight);changed=true;}
        }
        if (sky && !this.skyGroup.children.length) {
            // Both renderers can use the same decoded globe textures and star catalog.
            this.skyGroup.add(sky.clone(false));
            if (stars) this.skyGroup.add(stars.clone(false));
            this.skyGroup.children.forEach(node=>{node.visible=true;});
            this.skyCamera.near=radius*.01;this.skyCamera.far=radius*2;
            changed=true;
        }
        if (this.skyGroup.visible!==showSky || this.skyTexture!==sky?.material.map) {
            this.skyGroup.visible=showSky;this.skyTexture=sky?.material.map;changed=true;
        }
        return changed;
    }

    select(item,mode='orbit') {
        this.closeup.select(item);
        this.item=item;
        this.mode=mode;
        this.frameKey=null;
        this.showPath=this.showEarth=true;
        this.clear();
    }

    clear() {
        for (const child of [...this.layer.children]) {
            if (child.geometry!==this.spheres) child.geometry.dispose();
            child.material.dispose();
            this.layer.remove(child);
        }
        for (const label of this.labels.values()) label.node.remove();
        this.labels.clear();
        this.earth=null;this.sun=null;this.track=null;this.path=null;
        this.onLocate('');
        this.render();
    }

    label(id,text,point,kind) {
        const node=document.createElement('span');
        node.className='observatory-marker '+kind;
        node.textContent=text;
        this.host.append(node);
        this.labels.set(id,{node,point:vector(point,this.scale)});
    }

    body(id,name,point,radius,color) {
        const material=id==='earth'?createEarthDayNightMaterial():new THREE.MeshBasicMaterial({color});
        if (id==='earth') material.map=this.globeVisuals().earth || this.earthMap;
        const mesh=new THREE.Mesh(this.spheres,material);
        mesh.position.copy(vector(point,this.scale));
        mesh.scale.setScalar(radius/this.scale);
        this.layer.add(mesh);
        this.label(id,name,point,id);
        return mesh;
    }

    line(points,color) {
        const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color}));
        this.layer.add(line);
        return line;
    }

    show(item,track,seconds,context=false) {
        this.clear();
        this.track=track;
        this.local=track.frame==='l2' && !context;
        const frameKey=track.frame+(this.local?'/local':'');
        const keepCamera=this.manual && frameKey===this.frameKey;
        this.frameKey=frameKey;
        this.scale=track.frame==='earth'?EARTH:this.local?1e6:AU;
        this.arc=track.object.map((row,i)=>vector(this.local?rotatingPosition(row,track.earth[i],track.l2[i]):row,this.scale));
        this.path=this.line(this.arc,0x72d9ef);
        this.path.visible=this.showPath;
        this.earth=this.body('earth','Earth',origin,EARTH,0xffffff);
        if (track.frame!=='earth') {
            this.sun=this.body('sun','Sun',origin,SUN,0xffd079);
            if (this.local) this.label('l2','Sun–Earth L2',origin,'l2');
            else this.line(track.earth.map(row=>vector(row,AU)),0x416c96);
        }
        this.label('object',item.name,origin,'target');
        this.arcRadius=new THREE.Sphere().setFromPoints(this.arc).radius;
        this.update(seconds,false);
        if (keepCamera) {
            this.earth.visible=this.showEarth && (!this.local || this.isClose);
            if (this.sun) this.sun.visible=!this.local || this.isClose;
            this.onView(this.mode);
            if (this.isClose) this.closeup.follow(this.axes,this.camera,this.controls);
            this.render();
        } else this.setView(this.mode);
    }

    setEarth(visible) {
        this.showEarth=visible;
        if (this.earth) this.earth.visible=visible && (!this.local || this.isClose);
        this.render();
    }

    setPath(visible) {
        this.showPath=visible;
        if (this.path) this.path.visible=visible;
        this.render();
    }

    setView(mode) {
        if (!this.track) return;
        this.mode=mode;
        this.manual=false;
        this.earth.visible=this.showEarth && (!this.local || this.isClose);
        if (this.sun) this.sun.visible=!this.local || this.isClose;
        this.onView(mode);
        if (this.isClose) {
            const cometRange=Math.max(1,this.arcRadius*this.scale*1000*.15);
            this.closeup.frame(mode,this.axes,this.camera,this.controls,cometRange);
            this.closeup.follow(this.axes,this.camera,this.controls);
            if (this.item.kind==='telescope') this.closeup.load();
        } else {
            this.closeup.followRotation=null;
            this.fitOverview(mode);
        }
        this.render();
    }

    setLighting(mode,angle) {
        this.closeup.lightMode=mode;
        this.closeup.sunAngle=angle;
        this.closeup.applyLight();
        if (this.isClose) this.closeup.follow(this.axes,this.camera,this.controls);
        this.render();
    }

    fitOverview(mode) {
        const halfAngle=Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*Math.min(1,this.camera.aspect));
        let frame;
        if (mode==='reference') {
            const target=new THREE.Vector3();
            const radius=this.track.frame==='earth'?EARTH/this.scale:this.local?Math.max(.2,this.arcRadius*.6):SUN/this.scale;
            const range=1.2*radius/Math.sin(halfAngle);
            frame={target,range,position:new THREE.Vector3(.4,.6,1).normalize().multiplyScalar(range)};
        } else {
            const earthBound=this.track.frame==='earth';
            const points=earthBound?this.arc:[...this.arc,new THREE.Vector3()];
            if (!earthBound && !this.local) points.push(this.earth.position);
            const normal=this.local ? this.arcNormal() : this.axes.yAxis;
            frame=fullOrbitCameraFrame([points],normal,this.camera,{earthRadius:earthBound?1:0,halfAngle});
        }
        this.camera.near=Math.max(1e-8,frame.range/200000);
        this.camera.far=Math.max(20,frame.range*1200);
        this.camera.up.set(0,1,0);
        if (Math.abs(frame.position.clone().sub(frame.target).normalize().y)>.97) this.camera.up.set(0,0,-1);
        this.camera.position.copy(frame.position);
        this.controls.target.copy(frame.target);
        this.controls.minDistance=Math.max(1e-7,frame.range/1000);
        this.controls.maxDistance=Math.max(20,frame.range*250);
        this.camera.updateProjectionMatrix();
        this.controls.update();
    }

    arcNormal() {
        const normal=new THREE.Vector3();
        for (let i=1;i<this.arc.length;i++) normal.add(new THREE.Vector3().crossVectors(this.arc[i-1],this.arc[i]));
        return normal.lengthSq()>1e-20 ? normal.normalize() : this.axes.yAxis;
    }

    update(seconds,draw=true) {
        const track=this.track;
        if (!track) return;
        const object=position(track,'object',seconds);
        if (!object) return;
        const earth=position(track,'earth',seconds);
        const l2=this.local?position(track,'l2',seconds):null;
        this.skyGroup.rotation.set(track.frame==='earth'?0:-THREE.MathUtils.degToRad(23.4393),0,0);
        if (this.local) {
            const radial=vector(earth).normalize();
            const north=new THREE.Vector3().crossVectors(radial,vector(earth.slice(3))).normalize();
            const east=new THREE.Vector3().crossVectors(north,radial);
            const toLocal=new THREE.Matrix4().makeBasis(radial,north,east.negate()).invert();
            this.skyGroup.quaternion.premultiply(new THREE.Quaternion().setFromRotationMatrix(toLocal));
        }
        const inFrame=row=>vector(this.local?rotatingPosition(row,earth,l2):row,this.scale);
        const p=this.labels.get('object').point.copy(inFrame(object));
        if (earth) this.earth.position.copy(inFrame(earth));
        this.labels.get('earth').point.copy(this.earth.position);
        this.closeup.outward=p.clone().sub(this.earth.position).normalize();
        if (this.sun) {
            this.sun.position.copy(inFrame(origin));
            this.labels.get('sun').point.copy(this.sun.position);
        }
        const earthFacing=track.frame==='earth' || this.local;
        const reference=earthFacing?this.earth.position:this.sun.position;
        const bodyRadius=earthFacing?EARTH:SUN;
        const apparentRadius=Math.asin(Math.min(1,bodyRadius/(p.distanceTo(reference)*this.scale)));
        this.closeup.tilt=Math.max(.23,apparentRadius-.12);
        let velocity=object.slice(3);
        if (this.local) velocity=rotatingPosition(velocity.map((v,i)=>v-earth[i+3]),earth,origin);
        this.axes=selectedSatelliteOrbitalFrame(p,vector(velocity),{earthCenterScene:reference});
        if (!this.axes) this.axes={xAxis:new THREE.Vector3(0,1,0),yAxis:new THREE.Vector3(0,0,1),zAxis:new THREE.Vector3(-1,0,0)};
        // Transform the equatorial globe to the same frame as the surrounding sky.
        const jd=seconds/86400+2440587.5;
        const spin=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),gmstFromJulianDay(jd));
        this.earth.quaternion.copy(this.skyGroup.quaternion).multiply(spin);
        const sunlight=this.earth.material.userData.dayNightUniforms.earthSunDirection.value;
        if (this.sun) sunlight.copy(this.sun.position).sub(this.earth.position).normalize();
        else sunlight.copy(vector(sunECI(jd).toArray()));
        if (this.closeup.solarModel) {
            const earth=this.earth.position.clone().sub(p).multiplyScalar(this.scale);
            const sun=this.sun ? this.sun.position.clone().sub(p).multiplyScalar(this.scale)
                : sunlight.clone().multiplyScalar(AU).add(earth);
            this.closeup.lightState=spacecraftLight(sun,earth);
            this.closeup.globe=this.earth;
            this.closeup.north=new THREE.Vector3(0,1,0).applyQuaternion(this.skyGroup.quaternion);
            this.closeup.applyLight();
            this.onLight?.(this.closeup.lightState);
        }
        this.onPose(seconds,this.local?p.length()*this.scale:Math.hypot(...object.slice(0,3)),Math.hypot(...object.slice(3)));
        if (this.isClose && draw) this.closeup.follow(this.axes,this.camera,this.controls);
        if (draw) this.render();
    }

    render() {
        if (!this.layer || this.disposed) return;
        this.renderer.clear();
        if (!this.track || !this.axes || !this.labels.has('object')) return;
        const target=this.labels.get('object').point;
        const close=this.isClose;
        this.camera.updateMatrixWorld();
        const perspective=close ? this.closeup.orbitCamera(this.camera,target,this.scale,Math.max(1000,this.arcRadius*100)) : this.camera;
        if (this.skyGroup.visible && this.skyGroup.children.length) {
            this.skyCamera.aspect=perspective.aspect;
            this.skyCamera.fov=perspective.fov;
            this.skyCamera.quaternion.copy(perspective.quaternion);
            this.skyCamera.updateProjectionMatrix();
            this.renderer.render(this.sky,this.skyCamera);
            this.renderer.clearDepth();
        }
        this.renderer.render(this.world,perspective);
        const w=this.host.clientWidth,h=this.host.clientHeight;
        const distance=this.camera.position.length();
        const diameter=this.closeup.radius*h/Math.max(.001,distance*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2)));
        const visibleModel=close && this.closeup.radius>0 && diameter>=8;
        if (visibleModel) {
            this.renderer.clearDepth();
            if (this.closeup.lighting) this.closeup.lighting.render(this.renderer,this.camera,diameter);
            else this.renderer.render(this.closeup.scene,this.camera);
        }
        const earth=this.earth.position;
        const blocked=this.earth.visible && isScenePointOccludedByEarth(target.clone().sub(earth),perspective.position.clone().sub(earth),EARTH/this.scale,0);
        const positions=[];
        const occlusion=visibleModel && this.closeup.solarModel ? new THREE.Raycaster() : null;
        for (const [id,{point,node}] of this.labels) {
            const v=close && id==='object' ? new THREE.Vector3().project(this.camera) : point.clone().project(perspective);
            const outside=Math.abs(v.x)>1 || Math.abs(v.y)>1 || Math.abs(v.z)>1;
            node.hidden=outside || (id==='object' && blocked) ||
                (id==='earth' && (!this.earth.visible || (visibleModel && this.mode==='home'))) ||
                (id==='sun' && !this.sun.visible);
            // A background marker must not be painted onto the foreground optics.
            if (!node.hidden && id!=='object' && occlusion) {
                occlusion.setFromCamera(v,this.camera);
                node.hidden=occlusion.intersectObject(this.closeup.body).some(hit=>hit.object.visible);
            }
            if (id==='object') this.onLocate(blocked?'Behind Earth · Locate':outside?'Outside view · Locate':'');
            if (node.hidden) continue;
            const x=(v.x+1)*w/2, y=(1-v.y)*h/2;
            const caption=id==='object' && visibleModel;
            node.classList.toggle('model-caption',caption);
            node.style.left=x+'px';
            node.style.top=(caption?Math.min(h-20,y+h*.33):y)+'px';
            const overlap=positions.some(p=>Math.abs(p.x-x)<85 && Math.abs(p.y-y)<16);
            node.classList.toggle('offset',!caption && overlap);
            positions.push({x,y});
        }
    }

    dispose() {
        this.clear();
        this.disposed=true;
        this.closeup.select(null);
        this.resize.disconnect();
        this.controls.dispose();
        this.spheres.dispose();
        this.earthMap.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.renderer.domElement.remove();
    }
}
