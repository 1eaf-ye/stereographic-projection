import { initial,clone,type State,type Pole,type Construction } from './store';
import { toAngles,type Vec3 } from '../math/geometry';
export const CONVENTION='stereo-XY-down-upper-S-lower-N-v1';
export type PaperLayer={id:string,name:string,color:string,visible:boolean,state:State};
const fail=():never=>{throw new Error('描圖紙資料格式、數值或依賴不合法');};
const obj=(x:unknown):Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:fail();
const str=(x:unknown)=>typeof x==='string'&&x.length<=100&&!/[<>&"\x00-\x1f]/.test(x)?x:fail();
const num=(x:unknown,min=-1e6,max=1e6)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?x:fail();
const arr=(x:unknown)=>Array.isArray(x)&&x.length<=1000?x:fail();
const bool=(x:unknown)=>typeof x==='boolean'?x:fail();
const vec=(x:unknown):Vec3=>{const a=arr(x).map(v=>num(v,-1,1));if(a.length!==3||Math.abs(Math.hypot(...a)-1)>1e-7)fail();return a as Vec3;};
const color=(x:unknown)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:fail();
export function exportPaper(s:State,name:string){return JSON.stringify({format:'crystal-tracing-paper',version:1,convention:CONVENTION,name,state:{probe:s.layers.probe,second:s.second,plotTarget:s.plotTarget,netTilt:s.net.tilt,answer:s.answer,submitted:s.submitted,measured:s.measured,precision:s.precision,task:s.task,poles:s.poles,results:s.results,marks:s.marks,solutions:s.solutions,constructions:s.constructions,drawing:s.drawing,draft:s.draft,lesson:s.lesson,selected:s.selected,paper:s.paper,hemisphere:s.hemisphere,alpha:s.alpha,beta:s.beta,nextId:s.nextId,tool:s.tool}},null,2);}
export function importPaper(text:string):{name:string,state:State}{
 if(text.length>2_000_000)throw new Error('檔案超過 2 MB');
 const f=obj(JSON.parse(text));if(f.format!=='crystal-tracing-paper'||f.version!==1||f.convention!==CONVENTION)throw new Error('不支援的格式版本或投影慣例');
 const name=str(f.name),v=obj(f.state),s=initial();
 if(!['explore','great','constraints','read','zone','antipole'].includes(String(v.task)))fail();s.task=v.task as State['task'];
 const pole=(x:unknown):Pole=>{const p=obj(x),direction=vec(p.v);return {id:str(p.id),name:str(p.name),symbol:str(p.symbol),color:color(p.color),v:direction,phi:num(p.phi,-180,180),...(p.zoneId===undefined?{}:{zoneId:num(p.zoneId,0)})};};
 s.poles=arr(v.poles).map(pole);if(s.poles.length!==2||s.poles[0].id!=='A'||s.poles[1].id!=='B')fail();s.results=arr(v.results).map(pole);
 const ids=[...s.poles,...s.results].map(p=>p.id);if(new Set(ids).size!==ids.length)fail();
 s.constructions=arr(v.constructions).map(x=>{const c=obj(x);if(c.kind!=='great'&&c.kind!=='small')fail();const baseId=c.baseId===undefined?undefined:str(c.baseId);if(baseId&&!ids.includes(baseId))fail();const alpha=num(c.alpha,0,180);if(c.kind==='great'&&alpha!==90)fail();return {id:num(c.id,0),name:str(c.name),kind:c.kind as Construction['kind'],axis:vec(c.axis),alpha,visible:bool(c.visible),color:color(c.color),...(baseId?{baseId}:{})};});
 if(s.constructions.some(c=>!Number.isInteger(c.id)))fail();
 if(new Set(s.constructions.map(c=>c.id)).size!==s.constructions.length)fail();
 for(const p of s.results)if(p.zoneId!==undefined&&!s.constructions.some(c=>c.id===p.zoneId&&c.kind==='great'))fail();
 s.marks=arr(v.marks).map(x=>{const m=obj(x);return {id:str(m.id),v:vec(m.v)};});s.solutions=arr(v.solutions).map(vec);
 const d=obj(v.drawing);if(!['manual','numeric'].includes(String(d.input))||!['phi','align','rho','idle'].includes(String(d.stage)))fail();
 const nullable=(x:unknown,min:number,max:number)=>x===null?null:num(x,min,max);
 s.drawing={input:d.input as 'manual'|'numeric',stage:d.stage as State['drawing']['stage'],phi:nullable(d.phi,-180,180),candidatePhi:nullable(d.candidatePhi,-180,180),candidateRho:nullable(d.candidateRho,0,180),snapped:false,tapPreview:bool(d.tapPreview)};
 const draft=obj(v.draft);s.draft={phi:num(draft.phi,-180,180),rho:num(draft.rho,0,180)};
 const l=obj(v.lesson);s.lesson={targetId:str(l.targetId),zoneId:l.zoneId===null?null:num(l.zoneId,0),phi:num(l.phi,-180,180),rho:num(l.rho,0,180),submitted:bool(l.submitted),reveal:bool(l.reveal),answer:l.answer===null?null:vec(l.answer),annotations:arr(l.annotations).map(x=>{const a=obj(x),pointId=str(a.pointId);if(!ids.includes(pointId))fail();return {pointId,phi:num(a.phi,-180,180),rho:num(a.rho,0,180)};})};
 if(!ids.includes(s.lesson.targetId)||s.lesson.zoneId!==null&&!s.constructions.some(c=>c.id===s.lesson.zoneId&&c.kind==='great'))fail();s.selected=str(v.selected);if(!ids.includes(s.selected))s.selected=s.poles[0].id;
 if(!['upper','lower','both'].includes(String(v.hemisphere)))fail();s.hemisphere=v.hemisphere as State['hemisphere'];
 s.alpha=num(v.alpha,0,180);s.beta=num(v.beta,0,180);s.nextId=Math.max(num(v.nextId,1),...s.constructions.map(c=>c.id+1));
 if(!['select','plot','great','small','measure','solution','intersection','answer','zoneAxis'].includes(String(v.tool)))fail();s.tool=v.tool as State['tool'];
 num(obj(v.paper).rotation);s.paper={rotation:0,snapped:false};s.net.rotation=0;s.layers.probe=bool(v.probe);s.second=bool(v.second);s.answer=num(v.answer,0,180);s.submitted=bool(v.submitted);s.measured=bool(v.measured);if(!['manual','numeric'].includes(String(v.precision))||!['A','B'].includes(String(v.plotTarget)))fail();s.precision=v.precision as State['precision'];s.plotTarget=v.plotTarget as 'A'|'B';s.net.tilt=num(v.netTilt,-90,90);if(s.drawing.input==='manual'&&s.drawing.stage==='rho'&&s.drawing.phi!==null&&Math.abs(s.drawing.phi+(s.tool==='small'?90:0))>1e-8){s.drawing.stage='align';s.drawing.candidateRho=null;}
 return {name,state:s};
}
