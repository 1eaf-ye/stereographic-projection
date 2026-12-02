import { antipode, arc, circleFromNormal, fromAngles, greatCircle, intersections, netNormal, scale, smallCircle, wrongCircleSamples, type Vec3 } from '../math/geometry';
import { assistance, type State, type Pole } from './store';
import { constructionAxis,selectedZone,isCrystalZone,hideAnswer,reading,findPole } from './relations';
import { activeGeometry, measurementNormal, manualDrawing, measurementActive } from './drawing';
import { objectName } from '../locale';
import { paperColor } from './paper-colors';
import { resolvePaperArc } from './sheet';
export type DisplayCurve={name?:string,opacity?:number,id:string,points:Vec3[],color:string,dashed?:boolean,width?:number};
/** Both renderers consume the same axis/angle pair; selection must not change only one view. */
export function previewLoci(s:State){
  if(!assistance(s))return [];
  if(s.tool==='small'){
    if(!(s.drawing.input==='numeric'&&s.drawing.stage!=='idle'||s.drawing.candidateRho!==null))return [];
    const p=findPole(s,s.selected)??s.poles[0];
    return [{id:'locus-preview',axis:p.v,alpha:s.drawing.candidateRho??s.alpha,color:p.color,dashed:true}];
  }
  if(s.task!=='constraints'||s.mode!=='explore')return [];
  return [{id:'locus-A',axis:s.poles[0].v,alpha:s.alpha,color:s.poles[0].color,dashed:false},
    ...(s.second?[{id:'locus-B',axis:s.poles[1].v,alpha:s.beta,color:s.poles[1].color,dashed:false}]:[])];
}
export function displayPoles(s:State):Pole[] {
  if(s.task==='overlay')return s.papers.filter(l=>l.visible).flatMap(l=>displayPoles(l.state).map(p=>({...p,id:l.id+':'+p.id,name:l.name+' · '+p.name+(l.state.lesson.annotations.find(a=>a.pointId===p.id)?'（作答 '+l.state.lesson.annotations.filter(a=>a.pointId===p.id).map(a=>`φ ${a.phi}° / ρ ${a.rho}°`).join('')+'）':''),color:l.color,opacity:.48})));

  let poles=s.task==='explore'?(s.layers.probe?[s.poles[0]]:[]):s.poles;
  if(s.task==='great') poles=poles.flatMap(p=>{const m=s.marks.find(m=>m.id===p.id);return m?[{...p,v:m.v}]:[];});
  poles=[...poles,...s.results];const result=[...poles];
  if(s.task==='antipole') for(const p of poles.filter(p=>p.id===s.lesson.targetId))result.push({...p,id:p.id+'′',name:p.name+'′',v:antipode(p.v)});
  if(s.task==='constraints'&&s.second&&assistance(s)&&s.mode==='explore') {
    intersections(s.poles[0].v,s.alpha,s.poles[1].v,s.beta).points.forEach((v,i)=>result.push({id:`I${i+1}`,name:`I${i+1}`,symbol:'✚',color:'#7562a5',v,phi:0}));
  }
  if(s.lesson.answer)result.push({id:'answer',name:'作答',symbol:'✚',color:'#7562a5',v:s.lesson.answer,phi:0});
  const z=selectedZone(s);if(z&&(s.layers.zone||s.task==='zone')&&(s.lesson.submitted||s.lesson.reveal)){result.push({id:'zone-axis',name:isCrystalZone(s)?'Zone Axis':'大圓的極',symbol:'✚',color:'#246dba',v:z.axis,phi:0},{id:'zone-axis-prime',name:isCrystalZone(s)?'Zone Axis′':'大圓的極′',symbol:'✚',color:'#246dba',v:antipode(z.axis),phi:0});}
  s.solutions.forEach((v,i)=>result.push({id:`C${i+1}`,name:`C${i+1}`,symbol:'✚',color:'#7562a5',v,phi:0}));
  if(s.tool==='zoneAxis'&&s.drawing.candidateVector)result.push({id:'zone-measure-position',name:'量測',symbol:'●',color:'#246dba',v:s.drawing.candidateVector,phi:0});
  return result;
}
export function displayCurves(s:State):DisplayCurve[] {
  if(s.task==='overlay')return s.papers.filter(l=>l.visible).flatMap(l=>displayCurves(l.state).filter(c=>c.id.startsWith('construction-')).map(c=>({...c,id:l.id+':'+c.id,name:l.name+' · '+(c.name??''),color:l.color,opacity:.48})));

  const curves:DisplayCurve[]=s.constructions.filter(c=>c.visible&&constructionAxis(s,c)).map(c=>({id:`construction-${c.id}`,name:s.sheet?objectName(c):c.name,points:smallCircle(constructionAxis(s,c)!,c.alpha),color:c.color,width:1.1}));
  for(const mark of s.sheet?.arcs??[]){
    const resolved=resolvePaperArc(s,mark);
    if(resolved)curves.push({id:`arc-${mark.id}`,points:arc(resolved.a.v,resolved.b.v),color:paperColor(mark.id),width:2});
  }
  const active=activeGeometry(s);if(active?.v&&measurementActive(s)){const n=measurementNormal(s,active.v);if(n)curves.push({id:'measurement-great',points:circleFromNormal(n),color:'#246dba',width:1.6});}const z=selectedZone(s);if(z&&(s.layers.zone||s.task==='zone'))curves.push({id:'zone',points:circleFromNormal(z.axis),color:'#246dba',width:1.4});
  if(s.tool==='great'||!s.sheet&&s.tool==='measure')curves.push({id:'candidate',points:circleFromNormal(netNormal(-s.paper.rotation,s.net.tilt)),color:'#557055',dashed:true});
  for(const c of previewLoci(s))curves.push({...c,points:smallCircle(c.axis,c.alpha)});
  if(s.task==='great'&&s.marks.length===2&&assistance(s)) {
    const a=s.marks.find(m=>m.id==='A')!.v,b=s.marks.find(m=>m.id==='B')!.v;
    if(s.layers.plane){const gc=greatCircle(a,b);if(gc.kind==='unique')curves.push({id:'shared-plane',points:circleFromNormal(gc.normal),color:'#7562a5',dashed:true});}
    if(s.tool==='measure'||s.submitted)curves.push({id:'angle-arc',points:arc(a,b),color:'#7562a5',width:1.6});
  }
  if(!s.sheet&&s.task==='explore'&&s.tool==='plot'&&!hideAnswer(s)&&s.drawing.stage!=='idle'&&(s.layers.probe||s.results.some(p=>p.id===s.selected))&&assistance(s)) {
    const p=s.results.find(p=>p.id===s.selected)??s.poles[0],rho=Math.atan2(Math.hypot(p.v[0],p.v[1]),p.v[2])*180/Math.PI;
    curves.push({id:'rho-reference',points:Array.from({length:61},(_,i)=>fromAngles(p.phi,rho*i/60)),color:p.color,width:1.2});
    curves.push({id:'phi-reference',points:Array.from({length:61},(_,i)=>scale(fromAngles(p.phi*i/60,90),.3)),color:'#267b83'});
  }
  if(s.task==='errors'&&s.errorKind==='circle')curves.push({id:'wrong-sphere',points:[...wrongCircleSamples(s.poles[0].v,s.wrongRadius).map(x=>x.v),wrongCircleSamples(s.poles[0].v,s.wrongRadius)[0].v],color:'#7562a5',dashed:true});
  return curves;
}
export const markerVectors=(s:State)=>s.task==='explore'&&s.layers.markers&&assistance(s)?Array.from({length:10},(_,i)=>({rho:i*10,v:fromAngles((s.results.find(p=>p.id===s.selected)??s.poles[0]).phi,i*10)})):[];
