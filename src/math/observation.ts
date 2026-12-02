import { add, clamp, cross, dot, norm, RAD, scale, unit, type Vec3 } from './geometry';
import { wrap } from './interaction';
export type CameraPose={azimuth:number,elevation:number,distance:number,poleSign?:number};
export function constrainCamera(p:CameraPose):CameraPose {
  return {...(p.poleSign?{poleSign:p.poleSign}:{}),azimuth:Number.isFinite(p.azimuth)?p.azimuth:-60,elevation:clamp(Number.isFinite(p.elevation)?p.elevation:27,.5,90),distance:clamp(Number.isFinite(p.distance)?p.distance:4.5,3,8)};
}
export function trackball(x:number,y:number):Vec3 {
  const r2=x*x+y*y;return unit([x,y,r2<=.5?Math.sqrt(1-r2):.5/Math.sqrt(r2)]);
}
/** Rotate in the local virtual sphere, then reconstruct a no-roll, +Z-up camera. */
export function arcball(p:CameraPose,start:[number,number],end:[number,number]):CameraPose {
  p=constrainCamera(p);
  // At the pole azimuth is geometrically undefined. Keep the last heading and
  // leave the pole by a small tilt instead of reconstructing atan2(0,0).
  if(p.elevation>89.999999||p.poleSign&&p.elevation>80){
    const dx=end[0]-start[0],dy=end[1]-start[1],sign=p.poleSign??(dy>0?-1:1);
    return constrainCamera({...p,poleSign:sign,azimuth:p.azimuth-dx*60,elevation:p.elevation+(Math.abs(dy)>1e-10?dy*sign:-Math.abs(dx))*60});
  }
  p={...p,poleSign:undefined};
  const a=trackball(...start),b=trackball(...end),axis=cross(a,b),s=norm(axis);
  if(s<1e-12)return p;
  const az=p.azimuth*RAD,el=p.elevation*RAD;
  const out:Vec3=[Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)];
  const right:Vec3=[-Math.sin(az),Math.cos(az),0],up=cross(out,right);
  const k=unit(add(add(scale(right,axis[0]),scale(up,axis[1])),scale(out,axis[2])));
  const theta=Math.atan2(s,clamp(dot(a,b),-1,1));
  const rotated=(t:number)=>add(add(scale(out,Math.cos(t)),scale(cross(k,out),-Math.sin(t))),scale(k,dot(k,out)*(1-Math.cos(t))));
  // Stop at the first elevation boundary, before a fast motion can cross a pole
  // and reappear with a discontinuous 180° azimuth on the opposite side.
  const limit=1,steps=Math.ceil(theta/(2*RAD));let accepted=0;
  for(let i=1;i<=steps;i++){
    const next=theta*i/steps;
    if((rotated(next)[2]<Math.sin(.5*RAD)||rotated(next)[2]>limit)){let lo=accepted,hi=next;for(let j=0;j<30;j++){const mid=(lo+hi)/2;if((rotated(mid)[2]<Math.sin(.5*RAD)||rotated(mid)[2]>limit))hi=mid;else lo=mid;}accepted=lo;break;}
    accepted=next;
  }
  const v=rotated(accepted),delta=wrap(Math.atan2(v[1],v[0])/RAD-p.azimuth);
  // Pole crossing makes longitude jump by ~180 degrees. Stop that branch and
  // tilt away while retaining heading; do not spin the screen around its pole.
  if(p.elevation>80&&Math.abs(delta)>30){return constrainCamera({...p,elevation:p.elevation-Math.hypot(end[0]-start[0],end[1]-start[1])*60});}
  const azimuth=p.azimuth+delta;
  return constrainCamera({azimuth,elevation:Math.asin(clamp(v[2],-1,1))/RAD,distance:p.distance});
}
