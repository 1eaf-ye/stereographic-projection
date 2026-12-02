import { unproject,RAD,angle,scale,rotateZ,unit,dot,fromAngles,toAngles,type Vec3 } from '../math/geometry';
import { halfDegree,wrap } from '../math/interaction';
import { selectedZone } from './relations';
import type { State } from './store';
import { nextPointName } from './names';
export function zoneAlignment(s:State,raw:number){
 const z=selectedZone(s);if(!z)return {rotation:raw,snapped:false};
 const n=z.axis,r=Math.hypot(n[0],n[1]);if(r<1e-10)return {rotation:raw,snapped:true}; // equator coincides with the primitive circle
 const phi=Math.atan2(n[1],n[0])*180/Math.PI;
 const error=wrap(raw+phi),delta=Math.abs(error)<=90?-error:wrap(180-error);
 const rotated=rotateZ(n,raw+delta),q=rotated[0]<0?scale(rotated,-1):rotated,tilt=Math.atan2(-q[2],q[0])*180/Math.PI;
 const nearest=fromAngles(0,90+Math.round(tilt/2)*2),deviation=Math.min(angle(q,nearest),angle(q,scale(nearest,-1)));
 const snapped=Math.abs(delta)<=1+1e-10&&deviation<=1+1e-10;
 return {rotation:snapped?raw+delta:raw,snapped};
}
export function zoneMeasure(s:State,v:Vec3){
 const z=selectedZone(s);if(!z)return null;
 let n=rotateZ(z.axis,s.paper.rotation);if(n[2]<0)n=scale(n,-1);
 let start:Vec3=unit([n[2],0,-n[0]]);if(start[2]<0)start=scale(start,-1);
 const original=rotateZ(start,-s.paper.rotation);
 return {start:original,angle:angle(original,v)};
}
export function commitZone(s:State,v:Vec3){
 const z=selectedZone(s);if(!z)return;
 const error=Math.min(angle(v,z.axis),angle(v,scale(z.axis,-1))),id=`point-${s.nextId++}`;
 s.results.push({id,name:nextPointName(s),symbol:'●',color:'#246dba',v,phi:toAngles(v).phi,zoneId:z.id});
 s.selected=id;s.lesson.answer=v;s.lesson.submitted=true;s.feedback=`${error<=1?'通過':'請重讀'}：與大圓法線偏差 ${error.toFixed(2)}°`;s.tool='select';
}

export function zonePosition(s:State,x:number):Vec3 {
 const v=unproject([x,0],s.hemisphere==='lower'?'lower':'upper'),m=zoneMeasure(s,rotateZ(v,-s.paper.rotation));if(!m)return rotateZ(v,-s.paper.rotation);
 const start=rotateZ(m.start,s.paper.rotation),a=Math.atan2(start[0],start[2])/RAD,t=Math.atan2(v[0],v[2])/RAD,q=(a+halfDegree(wrap(t-a)))*RAD;
 return rotateZ([Math.sin(q),0,Math.cos(q)],-s.paper.rotation);
}
