import { greatCircle, angle, antipode, toAngles, type Vec3 } from '../math/geometry';
import { wrap } from '../math/interaction';
import type { State,Construction } from './store';
export const findPole=(s:State,id:string)=>[...s.poles,...s.results].find(p=>p.id===id);
export const constructionAxis=(s:State,c:Construction):Vec3|null=>c.baseId?(findPole(s,c.baseId)?.v??null):c.axis;
export function deletePole(s:State,id:string){s.results=s.results.filter(p=>p.id!==id);s.constructions=s.constructions.filter(c=>c.baseId!==id);s.lesson.annotations=s.lesson.annotations.filter(a=>a.pointId!==id);if(s.selected===id)s.selected=s.poles[0]?.id??'';if(s.lesson.targetId===id)s.lesson.targetId=s.poles[0]?.id??'';s.lesson.submitted=false;s.lesson.reveal=false;}
export function ensureZone(s:State){
  if(s.constructions.some(c=>c.kind==='great'))return;
  const gc=greatCircle(s.poles[0].v,s.poles[1].v);if(gc.kind==='unique'){const id=s.nextId++;s.constructions.push({id,name:'M',kind:'great',axis:gc.normal,alpha:90,visible:true,color:'#246dba'});s.lesson.zoneId=id;}
}
export const selectedZone=(s:State)=>s.constructions.find(c=>c.kind==='great'&&c.id===s.lesson.zoneId)??(s.sheet?undefined:s.constructions.find(c=>c.kind==='great'));
export function isCrystalZone(s:State){const z=selectedZone(s);if(!z)return false;const points=[...s.poles,...s.results].filter(p=>Math.abs(p.v[0]*z.axis[0]+p.v[1]*z.axis[1]+p.v[2]*z.axis[2])<1e-8);return points.some((a,i)=>points.slice(i+1).some(b=>greatCircle(a.v,b.v).kind==='unique'));}
export const reading=(s:State)=>s.task==='read'||s.tool==='solution';
export const hideAnswer=(s:State)=>reading(s)&&!s.lesson.submitted&&!s.lesson.reveal;
export function lessonAssessment(s:State):{passed:boolean,text:string}{
  const p=findPole(s,s.lesson.targetId)??s.poles[0],a=toAngles(p.v,p.phi);
  if(reading(s)){
    const pole=Math.hypot(p.v[0],p.v[1])<1e-9,dp=Math.abs(wrap(s.lesson.phi-a.phi)),dr=Math.abs(s.lesson.rho-a.rho),passed=(pole||dp<=1)&&dr<=1;
    return {passed,text:`${passed?'通過':'請重讀'}：${p.name}，${pole?'φ不唯一，任意方位均接受':`φ=${a.phi.toFixed(2)}°（方位偏差${dp.toFixed(2)}°）`}；ρ=${a.rho.toFixed(2)}°（偏差${dr.toFixed(2)}°）。讀圖容差±1°，對應2°網格半格。`};
  }
  if(!s.lesson.answer)return {passed:false,text:'請先在描圖紙標出你的答案；可用標點流程或直接點位置。'};
  if(s.task==='zone'){
    const z=selectedZone(s);if(!z)return {passed:false,text:'請先選取或描下一條大圓。'};
    const error=Math.min(angle(s.lesson.answer,z.axis),angle(s.lesson.answer,antipode(z.axis)));
    return {passed:error<=1,text:`${error<=1?'通過':'請重讀'}：法線偏差${error.toFixed(2)}°。正反兩個法線均接受；法線與Zone上的每個方向相隔90°。若尚未確認有晶面極點共圈，這只是一般大圓的極。`};
  }
  const error=angle(s.lesson.answer,antipode(p.v));return {passed:error<=1,text:`${error<=1?'通過':'請重讀'}：${p.name}′與正確對極的球面偏差${error.toFixed(2)}°。對極由三維向量取反，保留上下半球。`};
}
