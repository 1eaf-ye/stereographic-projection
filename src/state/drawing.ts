import {paperColor} from './paper-colors';
import {nextPointName} from './names';
import {faceAlignment} from './sheet';
import {zoneAlignment} from './zone-tool';
import { fromAngles, cross, unit, rotateZ, type Vec3 } from '../math/geometry';
import { meridianNormal, wrap, snapPaper } from '../math/interaction';
import type { State } from './store';
export const smallRulerHemisphere=(s:State)=>!s.sheet&&s.hemisphere==='lower'?'lower':'upper';
export const manualDrawing=(s:State)=>(s.tool==='plot'||s.tool==='solution'||s.tool==='small')&&s.drawing.input==='manual'&&s.drawing.stage!=='idle';
export function restartDrawing(s:State){s.drawing={...s.drawing,candidateVector:undefined,stage:'phi',phi:null,candidatePhi:null,candidateRho:null,snapped:false};}
export function confirmPhi(s:State){
  if(s.drawing.candidatePhi===null)return;
  s.drawing.phi=s.drawing.candidatePhi;s.drawing.candidateRho=null;
  s.drawing.snapped=Math.abs(wrap(s.paper.rotation+s.drawing.phi))<1e-7;
  s.drawing.stage=s.drawing.snapped?'rho':'align';
}
export function addDrawing(s:State,phi:number,rho:number){
  const v=fromAngles(phi,rho);
  if(s.tool==='solution'){s.lesson.phi=phi;s.lesson.rho=rho;s.lesson.annotations=s.lesson.annotations.filter(a=>a.pointId!==s.lesson.targetId);s.lesson.annotations.push({pointId:s.lesson.targetId,phi,rho});s.lesson.submitted=false;}
  else if(s.tool==='intersection')s.solutions.push(v);
  else if(s.task==='zone')s.lesson.answer=v;
  else if(s.task==='great'){
    s.marks=s.marks.filter(m=>m.id!==s.plotTarget);s.marks.push({id:s.plotTarget,v});s.plotTarget=s.plotTarget==='A'?'B':'A';
  }else{
    const order=s.nextId++,id=`P${order}`;s.results.push({id,name:nextPointName(s),symbol:'●',color:s.sheet?paperColor(order):['#246dba','#b45835','#267b83','#7562a5'][(s.nextId-2)%4],v,phi});s.selected=id;if(s.task==='antipole')s.lesson.targetId=id;
  }
  s.drawing.stage='idle';s.drawing.candidateRho=null;s.drawing.candidatePhi=null;s.submitted=false;s.passed=false;if(s.sheet)restartDrawing(s);
}
export function confirmRho(s:State){if(s.tool==='small'&&s.drawing.stage==='rho'&&s.drawing.candidateRho!==null){const p=[...s.poles,...s.results].find(p=>p.id===s.selected)??s.poles[0];const id=s.nextId++;s.constructions.push({id,name:`${p.name} 固定角 ${s.drawing.candidateRho}°`,englishName:s.sheet?`${p.englishName??p.name} · ${s.drawing.candidateRho}° locus`:undefined,kind:'small',baseId:p.id,axis:[...p.v],alpha:s.drawing.candidateRho,visible:true,color:s.sheet?paperColor(id):p.color});s.alpha=s.drawing.candidateRho;s.drawing.stage='idle';s.drawing.candidateRho=null;s.drawing.candidateVector=undefined;return;}if(s.drawing.stage==='rho'&&s.drawing.phi!==null&&s.drawing.candidateRho!==null)addDrawing(s,s.drawing.phi,s.drawing.candidateRho);}
export function measurementNormal(s:State,v:Vec3):Vec3|null {
  const onNet=rotateZ(v,s.paper.rotation),n=cross([0,1,0],onNet);
  return Math.hypot(...n)<1e-10?null:rotateZ(unit(n),-s.paper.rotation);
}
export function activeGeometry(s:State):{v:Vec3|null,phi:number,reference:Vec3}|null {
  if(s.tool==='small'){const p=[...s.poles,...s.results].find(p=>p.id===s.selected)??s.poles[0];if(!p)return null;return {v:p.v,phi:p.phi,reference:meridianNormal(p.phi)};}
  if(manualDrawing(s)&&s.drawing.phi!==null){const phi=s.drawing.phi;return {phi,reference:meridianNormal(phi),v:s.drawing.candidateRho===null?null:fromAngles(phi,s.drawing.candidateRho)};}
  if((s.tool==='plot'||s.tool==='solution')&&s.drawing.input==='numeric'&&s.drawing.stage!=='idle')return {phi:s.draft.phi,reference:meridianNormal(s.draft.phi),v:fromAngles(s.draft.phi,s.draft.rho)};
  const p=s.results.find(p=>p.id===s.selected)??(s.layers.probe?s.poles.find(p=>p.id===s.selected):undefined);
  return p?{v:p.v,phi:p.phi,reference:meridianNormal(p.phi)}:null;
}

/** All rotation inputs share this visual-only transition; a reset bypasses capture. */
export function rotatePaperState(s:State,raw:number,reset=false){
  const d=s.drawing,active=d.phi!==null&&d.stage!=='idle'&&manualDrawing(s),offset=s.tool==='small'?90:0;
  const aligned=faceAlignment(s,raw)??(s.tool==='zoneAxis'?zoneAlignment(s,raw):active?snapPaper(raw,d.phi!+offset,d.snapped):{rotation:raw,snapped:false}),home=snapPaper(raw,0,false);
  const result=reset?{rotation:0,snapped:true}:aligned.snapped?aligned:home.snapped?{rotation:0,snapped:true}:home;
  if(s.tool==='zoneAxis'){d.candidateVector=undefined;d.candidateRho=null;}
  s.paper.rotation=Math.abs(wrap(result.rotation))<1e-9?0:result.rotation;s.paper.snapped=result.snapped;s.net.rotation=-s.paper.rotation;
  d.snapped=active&&Math.abs(wrap(s.paper.rotation+d.phi!+offset))<1e-8;
  if(active){d.stage=d.snapped?'rho':'align';if(!d.snapped)d.candidateRho=null;}
}

export const measurementActive=(s:State)=>['plot','solution'].includes(s.tool)&&s.drawing.stage!=='idle'&&(s.drawing.input==='numeric'||s.drawing.stage==='rho'&&s.drawing.candidateRho!==null);
