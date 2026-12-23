import {Euler, Quaternion, Vector3} from 'three';

// Pyrak & Anderson, AMOS 2021, figs. 2–9 and 13. These are photographic
// range landmarks. The schedule, look angles and final ready gap are model
// parameters. No range measurement is assigned a purported flight timestamp.
// Columns: chapter, elapsed seconds, range to docked pose (m), bearing from
// the aft axis (deg), elevation (deg), roll correction (deg), probe deployment.
export const phases = [
    ['Acquire',      0,33000, 89,  2, 21, 0],
    ['Rendezvous',7200, 1000, 88,  1, 14, 0],
    ['Inspect',   8400,  300, 85, -1, 10, 0],
    ['Flyaround', 9300,  100, 73, -2,  7, 0],
    ['Aft view',  9840,   60, 12, -1,  4, 0],
    ['Align',    10290,   15, .4, .2, .6, 0],
    ['Final',    10500,    6, .1, .1, .2, 0],
    ['2 m',      10680,    2,  0,  0,  0, 0],
    ['Hold',     10740,  .48,  0,  0,  0, 0],
    ['Grapple',  10760,  .48,  0,  0,  0, 0],
    ['Pull in',  10775,  .48,  0,  0,  0, 1],
    ['Docked',   10800,    0,  0,  0,  0, 1]
];
export const duration=phases.at(-1)[1];
export const tick=.05;
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const phaseAt=t=>Math.max(0,phases.findLastIndex(p=>p[1]<=t));
const rad=Math.PI/180;

// Polar interpolation keeps the servicer outside the client throughout the
// flyaround. Differentiate the same curve for the displayed relative velocity.
export function profile(time){
    const t=clamp(Math.round(time/tick)*tick,0,duration);
    const index=phaseAt(t),a=phases[index],b=phases[index+1]||a;
    const span=b[1]-a[1]||1, u=(t-a[1])/span;
    const k=u*u*u*(10+u*(6*u-15)), dk=30*u*u*(1-u)*(1-u)/span;
    const at=i=>a[i]+(b[i]-a[i])*k, rate=i=>(b[i]-a[i])*dk;
    const gap=at(2),bearing=at(3)*rad,elevation=at(4)*rad;
    const c=Math.cos(bearing),s=Math.sin(bearing),h=Math.cos(elevation),v=Math.sin(elevation);
    const axis=new Vector3(v,-s*h,-c*h);
    const offset=axis.clone().multiplyScalar(gap);
    const velocity=axis.multiplyScalar(rate(2))
        .addScaledVector(new Vector3(0,-c*h,s*h),gap*rad*rate(3))
        .addScaledVector(new Vector3(h,s*v,c*v),gap*rad*rate(4));
    const rotation=new Quaternion().setFromEuler(new Euler(-bearing,-elevation,at(5)*rad,'XYZ'));
    return {index,phase:a[0],offset,velocity,rotation,angles:[-at(3),-at(4),at(5)],
        error:Math.acos(clamp(c*h,-1,1))/rad,gap,closing:-rate(2),deployment:at(6)};
}

// A phase occupies one slider interval, even for a short mechanical event.
export function sliderAt(t){
    const i=phaseAt(t),a=phases[i][1],b=phases[i+1]?.[1]??a+1;
    return (i+clamp((t-a)/(b-a),0,1))/(phases.length-1);
}
export function timeAt(fraction){
    const x=clamp(fraction,0,1)*(phases.length-1),i=Math.floor(x),a=phases[i][1];
    return a+(x-i)*((phases[i+1]?.[1]??duration)-a);
}
export function autoRate(gap){
    return gap>1000?1000:gap>100?200:gap>15?60:gap>2?20:gap>.48?5:1;
}
