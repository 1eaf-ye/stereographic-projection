import { clamp, fromAngles, toAngles, type Vec3, type HemisphereView } from '../math/geometry';
import type { Task } from '../curriculum/tasks';
import { wrap } from '../math/interaction';
import { ensureZone } from './relations';
import { constrainCamera, type CameraPose } from '../math/observation';
import type { PaperLayer } from './paper-file';
export type Pole={englishName?:string,zoneId?:number,opacity?:number,id:string,name:string,symbol:string,color:string,v:Vec3,phi:number};
export type Construction={englishName?:string,zoneLetter?:string,through?:[string,string],id:number,name:string,kind:'great'|'small',baseId?:string,axis:Vec3,alpha:number,visible:boolean,color:string};
export type State={
  sheet?: {arcs:import('./sheet').PaperArc[]; faceId?:string},
  papers:PaperLayer[],paperName:string,
  task:Task,mode:'explore'|'practice'|'exam',view:'split'|'2d'|'3d',hemisphere:HemisphereView,
  poles:Pole[],selected:string,net:{rotation:number,tilt:number},tool:'select'|'plot'|'great'|'small'|'measure'|'solution'|'intersection'|'answer'|'zoneAxis',
  camera:CameraPose,dragMode:'camera'|'point',lockPhi:boolean,lockRho:boolean,
  paper:{rotation:number,snapped:boolean},deskMode:'draw'|'rotate',results:Pole[],
  drawing:{candidateVector?:Vec3,input:'manual'|'numeric',stage:'phi'|'align'|'rho'|'idle',phi:number|null,candidatePhi:number|null,candidateRho:number|null,snapped:boolean,tapPreview:boolean},
  alpha:number,beta:number,second:boolean,progress:number,layers:{net:boolean,markers:boolean,plane:boolean,cone:boolean,antipode:boolean,rhoPlane:boolean,zone:boolean,facePlane:boolean,faceCircle:boolean,coneRays:boolean,hints:boolean,animation:boolean,probe:boolean},
  lesson:{targetId:string,zoneId:number|null,phi:number,rho:number,submitted:boolean,reveal:boolean,answer:Vec3|null,annotations:{pointId:string,phi:number,rho:number}[]},
  constructions:Construction[],marks:{id:string,v:Vec3}[],solutions:Vec3[],draft:{phi:number,rho:number},plotTarget:'A'|'B',
  hint:number,answer:number,precision:'manual'|'numeric',submitted:boolean,feedback:string,passed:boolean,
  errorKind:'distance'|'circle',wrongRadius:number,measure:{start:number,end:number},measured:boolean,nextId:number
};
export const clone=<T>(v:T):T=>structuredClone(v);
export function initial(task:Task='explore',mode:State['mode']='explore'):State {
  const state:State={papers:[],paperName:'我的描圖紙',task,mode,view:mode==='exam'?'2d':'split',hemisphere:'upper',poles:[
    {id:'A',name:'A',symbol:'●',color:'#b45835',v:fromAngles(24,44),phi:24},
    {id:'B',name:'B',symbol:'◆',color:'#267b83',v:fromAngles(-32,74),phi:-32}
  ],selected:'A',net:{rotation:0,tilt:30},tool:task==='explore'?'plot':task==='read'?'solution':'select',camera:{azimuth:-60,elevation:27,distance:4.5},dragMode:'camera',lockPhi:false,lockRho:false,
  paper:{rotation:0,snapped:false},deskMode:'draw',results:[],drawing:{input:'manual',stage:'phi',phi:null,candidatePhi:null,candidateRho:null,snapped:false,tapPreview:false},
  alpha:40,beta:30,second:false,progress:0,layers:{net:true,markers:false,plane:false,cone:true,antipode:false,rhoPlane:true,zone:false,facePlane:false,faceCircle:false,coneRays:false,hints:true,animation:true,probe:false},
  lesson:{targetId:'A',zoneId:null,phi:0,rho:0,submitted:false,reveal:false,answer:null,annotations:[]},
  constructions:[],marks:[],solutions:[],draft:{phi:0,rho:30},plotTarget:'A',hint:0,answer:0,precision:'manual',submitted:false,feedback:'',passed:false,
  errorKind:'distance',wrongRadius:.35,measure:{start:0,end:40},measured:false,nextId:1};
  if(task==='zone'){ensureZone(state);state.tool='zoneAxis';}if(task==='antipole'||task==='overlay')state.hemisphere='both';return state;
}
export const geometryLocked=(s:State)=>s.mode!=='explore';
export const assistance=(s:State)=>s.mode!=='exam'||s.submitted;
export function movePole(s:State,id:string,v:Vec3,force=false) {
  if(geometryLocked(s)&&!s.results.some(p=>p.id===id)&&!force)return;
  const p=[...s.poles,...s.results].find(p=>p.id===id);if(!p)return;
  if(p.id==='A')s.layers.probe=true;
  const old=toAngles(p.v,p.phi),next=toAngles(v,p.phi);
  const phi=s.lockPhi?old.phi:next.phi,rho=s.lockRho?old.rho:next.rho;
  p.phi=phi;p.v=fromAngles(phi,clamp(rho,0,180));
  if(s.tool==='small'&&s.selected===id&&s.drawing.stage!=='idle'){s.drawing.phi=phi;s.drawing.snapped=Math.abs(wrap(s.paper.rotation+phi+90))<1e-8;s.drawing.stage=s.drawing.snapped?'rho':'align';s.drawing.candidateRho=null;}s.submitted=false;s.passed=false;s.lesson.submitted=false;s.lesson.reveal=false;s.feedback='';
}
/** A/B marks are student constructions, not the immutable problem directions. */
export function moveDisplayedPole(s:State,id:string,v:Vec3){
  if(s.task==='great'){
    const mark=s.marks.find(m=>m.id===id);if(!mark)return;
    mark.v=fromAngles(toAngles(v).phi,toAngles(v).rho);s.submitted=false;s.passed=false;s.lesson.submitted=false;s.lesson.reveal=false;s.feedback='';s.measured=false;s.feedback='';
  }else movePole(s,id,v);
}
export class Store {
  state:State; past:{state:State,label:string}[]=[];future:{state:State,label:string}[]=[];
  listeners=new Set<()=>void>();private start:State|null=null;
  private workspaces=new Map<string,State>();
  constructor(state=initial()){this.state=state;this.state.camera=constrainCamera(this.state.camera);}
  subscribe(fn:()=>void){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
  emit(){this.state.camera=constrainCamera(this.state.camera);this.listeners.forEach(fn=>fn());}
  begin(){if(!this.start)this.start=clone(this.state);}
  mutate(fn:(s:State)=>void){fn(this.state);this.state.camera=constrainCamera(this.state.camera);this.emit();}
  commit(label:string){if(this.start&&constructionSignature(this.start)!==constructionSignature(this.state)){this.past.push({state:this.start,label});this.future=[];}this.start=null;this.emit();}
  act(label:string,fn:(s:State)=>void){this.begin();this.mutate(fn);this.commit(label);}
  undo(){this.commit('調整');const prev=this.past.pop();if(prev){this.future.push({state:clone(this.state),label:prev.label});this.state={...prev.state,camera:this.state.camera,view:this.state.view,progress:this.state.progress};this.emit();}}
  redo(){this.commit('調整');const next=this.future.pop();if(next){this.past.push({state:clone(this.state),label:next.label});this.state={...next.state,camera:this.state.camera,view:this.state.view,progress:this.state.progress};this.emit();}}
  reset(){this.act('重設本題',s=>{this.state=initial(s.task,s.mode);});}
  private switchWorkspace(task:Task,mode:State['mode']){
    if(task===this.state.task&&mode===this.state.mode)return;
    this.commit('調整');this.workspaces.set(`${this.state.task}:${this.state.mode}`,clone(this.state));
    this.act('切換保留工作區',()=>{this.state=clone(this.workspaces.get(`${task}:${mode}`)??initial(task,mode));});
  }
  switchTask(task:Task){this.switchWorkspace(task,this.state.mode);}
  switchMode(mode:State['mode']){this.switchWorkspace(this.state.task,mode);}
  timeline(){return [...this.past.filter(e=>e.label!=='切換保留工作區').map(e=>({state:{...clone(e.state),camera:clone(this.state.camera)},label:e.label})),{state:clone(this.state),label:'目前狀態'}];}
}

/** Observation changes never create construction history entries. */
function constructionSignature(s:State):string{return JSON.stringify({sheet:s.sheet,task:s.task,answer:s.answer,net:s.net,papers:s.papers.map(l=>({id:l.id,geometry:constructionSignature(l.state)})).sort((a,b)=>a.id.localeCompare(b.id)),poles:s.poles,results:s.results,constructions:s.constructions.map(({visible,...c})=>c),marks:s.marks,solutions:s.solutions,paper:s.paper.rotation,lesson:s.lesson,draft:s.draft,alpha:s.alpha,beta:s.beta,measure:s.measure});}

