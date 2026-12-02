import { clamp, RAD, type Vec3 } from './geometry';
export const wrap=(a:number)=>((a+180)%360+360)%360-180;
export const halfDegree=(a:number)=>Math.round(a*2)/2;
export const paperPhi=(screen:number,rotation:number)=>wrap(screen-rotation);
export const radiusForRho=(rho:number)=>Math.tan(Math.min(rho,180-rho)*RAD/2);
export const rhoForRadius=(r:number,lower=false)=>lower?180-2*Math.atan(clamp(r,0,1))/RAD:2*Math.atan(clamp(r,0,1))/RAD;
/** Teaching basis b is internal +X. This is a proper rotation, not new geometry. */
export const teachingVector=([x,y,z]:Vec3):Vec3=>[-y,x,z];
export const meridianNormal=(phi:number):Vec3=>[-Math.sin(phi*RAD),Math.cos(phi*RAD),0];
export const SNAP_ENTER=1,SNAP_EXIT=1;
/** Screen y points down: positive rotation is clockwise; 180° ties go clockwise. */
export function guidance(start:number,target:number){const d=wrap(target-start),delta=d===-180?180:d;const end=start+delta;return {start,end,delta:end-start,clockwise:delta>=0,tangent:delta>=0?90:-90};}
export function snapPaper(raw:number,phi:number,latched:boolean,previous=raw){
  const error=wrap(raw+phi);
  const snapped=Math.abs(error)<=SNAP_ENTER+1e-10;
  return {rotation:snapped?Math.round((raw+phi)/360)*360-phi:raw,snapped};
}
