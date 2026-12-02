import {nextCircleName} from './state/names';
import {exportPaper,importPaper} from './state/paper-file';
import './style.css';
import { angle, add, basis, clamp, dot, fromAngles, greatCircle, intersections, netNormal, netSettings, planeDeviation, project, RAD, scale, toAngles, visible, wrongCircleSamples, type Vec3 } from './math/geometry';
import { Store, assistance, clone, geometryLocked, initial, movePole, type State } from './state/store';
import { displayPoles } from './state/selectors';
import { tasks, type Task } from './curriculum/tasks';
import { assess } from './curriculum/feedback';
import { Desk } from './views/desk';
import { Sphere } from './views/sphere';
import { button, controls, shell } from './ui';
import { drawingControls } from './ui-drawing';
import { addDrawing, confirmPhi, confirmRho, restartDrawing, rotatePaperState } from './state/drawing';
import { ensureZone,deletePole,reading,hideAnswer,lessonAssessment,selectedZone } from './state/relations';
import { halfDegree } from './math/interaction';
import { teachingVector } from './math/interaction';

const app=document.querySelector<HTMLDivElement>('#app')!;app.innerHTML=shell();
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const store=new Store();
const desk=new Desk($('desk-host'),store);let sphere:Sphere|undefined;
try{sphere=new Sphere($('sphere-host'),store);}catch(error){$('sphere-host').innerHTML='<div class="webgl-error">此瀏覽器無法建立 WebGL。2D 作圖仍可使用；請開啟硬體加速後重試 3D。</div>';console.error(error);}
let drawingHTML='',controlKey='',submissionKey='',projectionTimer:ReturnType<typeof setInterval>|undefined;
let replay:{state:State,label:string}[]|null=null,replayIndex=0;
const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const selected=(s:State)=>displayPoles(s).find(p=>p.id===s.selected)??s.poles[0];
function scalar(s:State,key:string):number {
  const a=toAngles(selected(s).v,selected(s).phi);
  const values:Record<string,number>={readPhi:s.lesson.phi,readRho:s.lesson.rho,paper:s.paper.rotation,phi:a.phi,rho:a.rho,alpha:s.tool==='small'&&s.drawing.input==='manual'&&s.drawing.candidateRho!==null?s.drawing.candidateRho:s.alpha,beta:s.beta,rotation:-s.paper.rotation,tilt:s.net.tilt,progress:s.progress,draftPhi:s.draft.phi,draftRho:s.draft.rho,wrongRadius:s.wrongRadius,measureStart:s.measure.start,measureEnd:s.measure.end};
  return values[key];
}
function setScalar(s:State,key:string,value:number){
  if(key==='readPhi'||key==='readRho'){s.lesson[key==='readPhi'?'phi':'rho']=value;s.lesson.submitted=false;s.lesson.reveal=false;}
  else if(key==='phi'||key==='rho'){
    if(geometryLocked(s)&&!s.results.some(p=>p.id===s.selected))return;const p=selected(s),a=toAngles(p.v,p.phi);movePole(s,p.id,fromAngles(key==='phi'?value:a.phi,key==='rho'?value:a.rho));
    // Azimuth at either pole is non-unique, but the student's chosen meridian
    // must survive until rho moves away from the pole.
    if(key==='phi'&&!s.lockPhi)p.phi=value;
  }else if(key==='rotation'||key==='tilt'){s.net[key]=value;if(key==='rotation')rotatePaperState(s,-value);s.measured=false;}
  else if(key==='alpha'||key==='beta'){if(!geometryLocked(s)){s[key]=value;if(s.tool==='small'){s.drawing.input='numeric';s.drawing.candidateRho=null;s.drawing.candidateVector=undefined;}s.drawing.stage='rho';}}
  else if(key==='progress')s.progress=value;
  else if(key==='draftPhi'){s.draft.phi=value;s.drawing.input='numeric';s.drawing.stage='rho';}
  else if(key==='draftRho'){s.draft.rho=value;s.drawing.input='numeric';s.drawing.stage='rho';}
  else if(key==='measureStart'){s.measure.start=value;s.measured=false;}
  else if(key==='measureEnd'){s.measure.end=value;s.measured=false;}
  if(key!=='progress'){s.submitted=false;s.passed=false;s.feedback='';}
}
function stopProjection(){if(projectionTimer){clearInterval(projectionTimer);projectionTimer=undefined;store.commit('投影示範');}}
function addLocus(s:State,id:string){const p=(s.tool==='small'?[...s.poles,...s.results].find(p=>p.id===s.selected):s.poles.find(p=>p.id===id))??s.poles[0];s.constructions.push({id:s.nextId++,name:`${p.symbol} ${p.name} 固定角 ${id==='A'?s.alpha:s.beta}°`,kind:'small',baseId:p.id,axis:clone(p.v),alpha:id==='A'?s.alpha:s.beta,visible:true,color:p.color});s.drawing.stage='idle';s.submitted=false;}
function addGreat(s:State){s.constructions.push({id:s.nextId++,name:nextCircleName(s),kind:'great',axis:netNormal(-s.paper.rotation,s.net.tilt),alpha:90,visible:true,color:'#557055'});s.submitted=false;}
function demo(s:State){
  const [a,b]=s.poles,gc=greatCircle(a.v,b.v);if(gc.kind!=='unique'){s.feedback='重合或反向方向無法指定唯一大圓。';return;}
  s.marks=[{id:'A',v:clone(a.v)},{id:'B',v:clone(b.v)}];s.net=netSettings(gc.normal);s.paper.rotation=-s.net.rotation;s.tool='measure';addGreat(s);
  const [u,w]=basis(netNormal(-s.paper.rotation,s.net.tilt));s.measure={start:Math.atan2(dot(a.v,w),dot(a.v,u))/RAD,end:Math.atan2(dot(b.v,w),dot(b.v,u))/RAD};
  s.measured=true;s.answer=Number(angle(a.v,b.v).toFixed(2));s.layers.plane=true;s.feedback='完整示範已套用。請回放觀察：方向固定，改變的是描圖紙相對位置與所選平面。可重設後獨立作圖。';
}
function act(action:string){
  if(replay&&!['exit-replay','about','close-about'].includes(action))return;
  if(action==='paper-export'){const url=URL.createObjectURL(new Blob([exportPaper(store.state,($('paper-name') as HTMLInputElement).value)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='tracing-paper.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  if(action==='undo'){stopProjection();store.undo();return;}
  if(action==='redo'){stopProjection();store.redo();return;}
  if(action==='reset'){stopProjection();store.reset();return;}
  if(action==='about'){($('about') as HTMLDialogElement).showModal();return;}
  if(action==='close-about'){($('about') as HTMLDialogElement).close();return;}
  if(action==='projection-play'){
    if(projectionTimer){stopProjection();return;}
    store.begin();if(store.state.progress>=100)store.state.progress=0;
    projectionTimer=setInterval(()=>{store.mutate(s=>s.progress=Math.min(100,s.progress+1));if(store.state.progress>=100)stopProjection();},60);return;
  }
  if(action==='replay'){
    stopProjection();replay=store.timeline();replayIndex=0;render();return;
  }
  if(action==='exit-replay'){replay=null;render();return;}
  if(action==='paper-zero'){store.act('圖紙歸零',s=>rotatePaperState(s,0,true));return;}
  if(action==='confirm-phi'){store.mutate(confirmPhi);return;}
  if(['drawing-next','drawing-back','drawing-cancel','input-manual','input-numeric'].includes(action)){store.mutate(s=>{if(action==='input-numeric'){s.drawing.input='numeric';s.drawing.stage='rho';}else {restartDrawing(s);s.drawing.input='manual';s.deskMode='draw';if(s.tool==='small'){if(s.selected==='A')s.layers.probe=true;s.drawing.phi=selected(s).phi;s.drawing.stage='align';}if(action==='drawing-cancel')s.drawing.stage='idle';}});return;}
  store.act(action,s=>{
    if(action.startsWith('paper-up-')||action.startsWith('paper-down-')){const up=action.startsWith('paper-up-'),id=action.slice(up?9:11),i=s.papers.findIndex(p=>p.id===id),j=i+(up?-1:1);if(i>=0&&j>=0&&j<s.papers.length)s.papers.splice(j,0,s.papers.splice(i,1)[0]);}
    if(action.startsWith('paper-toggle-')){const l=s.papers.find(p=>p.id===action.slice(13));if(l)l.visible=!l.visible;}

    if(action==='save-reading'){s.lesson.annotations=s.lesson.annotations.filter(a=>a.pointId!==s.lesson.targetId);s.lesson.annotations.push({pointId:s.lesson.targetId,phi:s.lesson.phi,rho:s.lesson.rho});}
    if(action==='lesson-submit'){if(reading(s)){s.lesson.annotations=s.lesson.annotations.filter(a=>a.pointId!==s.lesson.targetId);s.lesson.annotations.push({pointId:s.lesson.targetId,phi:s.lesson.phi,rho:s.lesson.rho});}s.lesson.submitted=true;const r=lessonAssessment(s);s.feedback=r.text;s.passed=r.passed;}
    if(action==='lesson-reveal')s.lesson.reveal=true;
    if(action==='lesson-retry'){s.lesson.submitted=false;s.lesson.reveal=false;s.feedback='';}
    if(action.startsWith('zone-select-')){s.lesson.zoneId=Number(action.slice(12));s.tool='zoneAxis';s.lesson.submitted=false;s.lesson.reveal=false;}
    if(action==='answer-position')s.tool='answer';
    if(action==='answer-angles'){s.tool='plot';restartDrawing(s);}
    if(action==='confirm-rho')confirmRho(s);
    if(action==='desk-rotate')s.deskMode=s.deskMode==='draw'?'rotate':'draw';
    if(action==='camera-top'){s.camera.elevation=90;s.camera.poleSign=undefined;}
    if(action==='camera-reset')s.camera=initial().camera;
    if(action.startsWith('result-select-')){s.selected=action.slice(14);if(s.task==='antipole')s.lesson.targetId=s.selected;s.tool='select';}
    if(action.startsWith('result-delete-'))deletePole(s,action.slice(14));
    if(action==='clear-workspace'){s.results=[];s.constructions=[];s.solutions=[];s.marks=[];s.layers.probe=false;s.selected='A';restartDrawing(s);}

    if(['plot','trace','locus-A','locus-B','mark-solution','clear-solutions','reset-pole'].includes(action)||action.startsWith('delete-line-')){s.submitted=false;s.passed=false;s.feedback='';}
    if(action==='select-A'||action==='select-B'){s.selected=action.slice(-1);if(s.task==='antipole')s.lesson.targetId=s.selected;if(s.tool==='small'){restartDrawing(s);s.drawing.phi=selected(s).phi;s.drawing.stage='align';}}
    if(action==='target-A'||action==='target-B')s.plotTarget=action.slice(-1) as 'A'|'B';
    if(action==='reset-pole'&&!geometryLocked(s)){const p=selected(s),original=initial().poles.find(q=>q.id===p.id);if(original){p.v=original.v;p.phi=original.phi;}}
    if(action==='net-zero')rotatePaperState(s,0,true);
    if(action==='plot')addDrawing(s,s.draft.phi,s.draft.rho);
    if(action==='trace')addGreat(s);
    if(action==='locus-A'||action==='locus-B')addLocus(s,action.slice(-1));
    if(action==='projection-zero')s.progress=0;
    if(action==='projection-back')s.progress=Math.max(0,s.progress-10);
    if(action==='clear-solutions')s.solutions=[];
    if(action==='mark-solution')addDrawing(s,s.draft.phi,s.draft.rho);
    if(action==='record-measure'){
      const [u,w]=basis(netNormal(-s.paper.rotation,s.net.tilt)),at=(t:number)=>add(scale(u,Math.cos(t*RAD)),scale(w,Math.sin(t*RAD)));
      const start=at(s.measure.start),end=at(s.measure.end),[a,b]=s.poles;
      const matched=s.task!=='great'||(angle(start,a.v)<=2&&angle(end,b.v)<=2)||(angle(start,b.v)<=2&&angle(end,a.v)<=2);
      if(matched){s.measured=true;s.answer=Number(angle(start,end).toFixed(2));s.feedback=`已記錄沿大圓的 ${s.answer.toFixed(2)}°。可微調讀值後提交。`;}
      else {s.measured=false;s.feedback='量角端點尚未對準 A、B。請沿同一條大圓移動兩端點；每個端點與目標的球面偏差需在 2° 內。';}
    }
    if(action==='submit'){const result=assess(s);s.passed=result.passed;s.feedback=result.text;s.submitted=true;}
    if(action==='hint'&&s.mode!=='exam')s.hint=Math.min(3,s.hint+1);
    if(action==='demo'&&s.mode!=='exam'&&s.hint===3)demo(s);
    if(action.startsWith('toggle-line-')){const c=s.constructions.find(c=>c.id===Number(action.split('-').at(-1)));if(c)c.visible=!c.visible;}
    if(action.startsWith('delete-line-')){s.lesson.submitted=false;s.lesson.reveal=false;const id=Number(action.split('-').at(-1));s.constructions=s.constructions.filter(c=>c.id!==id);for(const p of s.results.filter(p=>p.zoneId===id))deletePole(s,p.id);if(s.lesson.zoneId===id)s.lesson.zoneId=null;s.submitted=false;}
  });
}
app.addEventListener('click',e=>{
  const target=(e.target as Element).closest<HTMLButtonElement>('button');if(!target)return;
  if(target.dataset.action)act(target.dataset.action);
  if(replay)return;
  if(target.dataset.task){stopProjection();store.switchTask(target.dataset.task as Task);store.mutate(s=>{if(s.task==='zone')ensureZone(s);});}
  if(target.dataset.view){if(!assistance(store.state)&&target.dataset.view!=='2d')return;store.act('切換視圖',s=>s.view=target.dataset.view as State['view']);}
  if(target.dataset.tool)store.act('切換作圖工具',s=>{s.tool=target.dataset.tool as State['tool'];if(s.tool==='zoneAxis'){s.lesson.submitted=false;s.lesson.reveal=false;}if(s.tool==='solution'){s.lesson.targetId=s.selected;s.lesson.submitted=false;s.lesson.reveal=false;}if(['plot','solution','small'].includes(s.tool)){restartDrawing(s);if(s.tool==='small'){if(s.selected==='A')s.layers.probe=true;s.drawing.phi=selected(s).phi;s.drawing.stage='align';s.drawing.input='manual';}}});
});
app.addEventListener('input',e=>{
  const t=e.target as HTMLInputElement;if(t.id==='paper-name'){store.state.paperName=t.value;return;}if(t.id==='replay-slider'){if(replay){replayIndex=Number(t.value);render();}return;}
  if(replay)return;
  if(t.id==='answer'){store.begin();store.mutate(s=>{s.answer=Number.isFinite(t.valueAsNumber)?clamp(t.valueAsNumber,0,180):0;s.submitted=false;s.passed=false;s.feedback='';});return;}
  const key=t.dataset.range??t.dataset.number;
  if(key){if(t.value===''||!Number.isFinite(t.valueAsNumber))return;store.begin();const value=clamp(t.dataset.range&&t.dataset.angle==='true'?halfDegree(t.valueAsNumber):t.valueAsNumber,Number(t.min),Number(t.max));if(key==='paper')desk.paper.rotate(value);else store.mutate(s=>setScalar(s,key,value));}
});
app.addEventListener('keydown',e=>{
  const t=e.target as HTMLInputElement,key=t.dataset.range??t.dataset.number;
  if(!key||replay||t.disabled||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  e.preventDefault();const step=Number(t.dataset.step);
  const value=clamp(e.key==='Home'?Number(t.min):e.key==='End'?Number(t.max):scalar(store.state,key)+(['ArrowLeft','ArrowDown'].includes(e.key)?-step:step),Number(t.min),Number(t.max));
  t.value=String(t.dataset.range&&t.dataset.angle==='true'?halfDegree(value):Number(value.toFixed(8)));if(key==='paper'){store.begin();desk.paper.rotate(Number(t.value));store.commit('鍵盤轉紙');}else store.act('鍵盤微調 '+key,s=>setScalar(s,key,Number(t.value)));
});
// Number edits are one gesture through focus-out, even if an input method does
// not synthesize a native change event (e.g. automation or assistive input).
app.addEventListener('focusout',e=>{const t=e.target as HTMLInputElement;if(t.dataset.number||t.dataset.range||t.id==='answer')store.commit('調整 '+(t.dataset.number??t.dataset.range??'答案'));});
app.addEventListener('change',e=>{
  const t=e.target as HTMLInputElement;if(replay)return;
  if(t.dataset.range||t.dataset.number){store.commit('調整 '+(t.dataset.range??t.dataset.number));render();return;}
  store.act('調整顯示或條件',s=>{
    if(t.id==='lesson-target'){if(s.task==='zone'||s.tool==='zoneAxis')s.lesson.zoneId=Number(t.value);else{s.lesson.targetId=t.value;s.selected=t.value;}s.lesson.submitted=false;s.lesson.reveal=false;s.feedback='';}
    if(t.id==='hemisphere'){s.hemisphere=t.value as State['hemisphere'];s.drawing.candidateRho=null;}
    if(t.id==='drag-mode')s.dragMode=t.value as State['dragMode'];
    if(t.id==='answer'){s.answer=Number.isFinite(t.valueAsNumber)?clamp(t.valueAsNumber,0,180):0;s.submitted=false;}
    if(t.id==='precision')s.precision=t.value as State['precision'];
    const key=t.dataset.check;
    if(key==='zone'){s.layers.zone=t.checked;s.lesson.reveal=false;}
    else if(key==='tapPreview')s.drawing.tapPreview=t.checked;
    else if(key==='lockPhi'||key==='lockRho'||key==='second')s[key]=t.checked;
    else if(key&&key in s.layers)s.layers[key as keyof State['layers']]=t.checked;
  });
});

function render(){
  const s=replay?replay[replayIndex].state:store.state,t=tasks[s.task],assist=assistance(s);
  app.classList.toggle('replaying',!!replay);
  $('eyebrow').textContent=t.eyebrow;$('lesson-title').textContent=t.title;$('lesson-description').textContent=t.description;
  document.querySelectorAll<HTMLButtonElement>('[data-task]').forEach(b=>b.classList.toggle('active',b.dataset.task===s.task));
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===s.view);b.disabled=!assist&&b.dataset.view!=='2d';});
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===s.tool);b.hidden=s.task==='overlay'&&b.dataset.tool!=='select'||s.task==='antipole'&&b.dataset.tool==='solution'||s.task==='errors'&&b.dataset.tool!=='select'||s.task==='great'&&['small','intersection'].includes(b.dataset.tool!)||s.task==='constraints'&&['plot','great','measure'].includes(b.dataset.tool!)||s.task!=='constraints'&&b.dataset.tool==='intersection';});
  const key=[s.task,s.mode,s.tool,s.selected,s.lockPhi,s.lockRho,s.second,s.errorKind,s.plotTarget,s.layers.zone,s.results.length,s.constructions.map(c=>c.id).join(','),s.lesson.targetId,s.lesson.zoneId,s.lesson.submitted,s.lesson.reveal,assist].join(':');
  if(key!==controlKey){$('controls').innerHTML=controls(s);controlKey=key;}
  document.querySelectorAll<HTMLInputElement>('[data-range],[data-number]').forEach(el=>{const key=el.dataset.range??el.dataset.number!;const val=scalar(s,key);if(document.activeElement!==el)el.value=String(Number(val.toFixed(8)));});
  document.querySelectorAll<HTMLInputElement>('[data-check]').forEach(el=>{const key=el.dataset.check!;el.checked=key==='tapPreview'?s.drawing.tapPreview:key in s.layers?s.layers[key as keyof State['layers']]:(s as unknown as Record<string,boolean>)[key];});
  ($('hemisphere') as HTMLSelectElement).value=s.hemisphere;
  $('views').className=`views ${!assist?'2d':s.view}`;
  $('sphere-card').hidden=!assist||s.view==='2d';$('desk-card').hidden=assist&&s.view==='3d';
  ($('drag-mode') as HTMLSelectElement).value=s.dragMode;
  const inputActive=document.activeElement as HTMLInputElement|null;
  const nextDrawingHTML=drawingControls(s);if(inputActive?.dataset.number!=='paper'&&nextDrawingHTML!==drawingHTML){$('drawing-controls').innerHTML=nextDrawingHTML;drawingHTML=nextDrawingHTML;}
  $('readout').hidden=s.task==='overlay';$('paper-name').hidden=s.task==='overlay';(document.querySelector('[data-action="paper-export"]') as HTMLElement).hidden=s.task==='overlay';
  $('result-list').hidden=s.results.length===0&&s.task!=='explore';
  $('result-list').innerHTML=`<div class="panel-title">探索成果 · ${s.results.length} ${button('clear-workspace','清空工作區')}</div>`+s.results.map(p=>`<div class="construction-row"><span>${p.name}${hideAnswer(s)?'':` · φ ${toAngles(p.v,p.phi).phi.toFixed(2)}° / ρ ${toAngles(p.v).rho.toFixed(2)}°`}</span>${button('result-select-'+p.id,'選取',s.selected===p.id?'active':'')}${button('result-delete-'+p.id,'刪除')}</div>`).join('');
  desk.render(s);sphere?.render(s);
  $('camera-status').textContent=`Arcball · 方位 ${s.camera.azimuth.toFixed(1)}° ／ 俯視偏角 ${(90-s.camera.elevation).toFixed(1)}°（0–89.5°） · 距離 ${s.camera.distance.toFixed(2)} · 不改變方向`;
  const p=selected(s),a=toAngles(p.v,p.phi);
  $('readout').innerHTML=`<span><i style="background:${p.color}"></i> ${p.symbol} ${p.name} <strong>φ ${a.phi.toFixed(2)}°</strong><strong>ρ ${a.rho.toFixed(2)}°</strong></span><span>${p.v[2]<-1e-10?'○ 下半球':Math.abs(p.v[2])<1e-10?'◐ 赤道邊界':'● 上半球'} <span class="readout-detail">教學座標 (a,b,c)=(${teachingVector(p.v).map(n=>n.toFixed(3)).join(', ')})</span></span>`;
  if(hideAnswer(s))$('readout').textContent=`${p.name} · 讀取原始 φ、ρ 後提交`;
  if(document.activeElement!==$('paper-name'))($('paper-name') as HTMLInputElement).value=s.paperName;
  $('paper-layers').innerHTML=s.task==='overlay'?s.papers.map(l=>`<div draggable="true" data-paper-id="${l.id}"><label><input type="checkbox" data-layer="${l.id}" ${l.visible?'checked':''}><span style="color:${l.color}">${escape(l.name)}</span> · 48%</label>${button('paper-up-'+l.id,'上移')}${button('paper-down-'+l.id,'下移')}</div>`).join(''):'';
  $('construction-count').textContent=String(s.constructions.length);
  $('construction-items').innerHTML=s.constructions.length?s.constructions.map(c=>`<div class="construction-row"><span>${escape(c.name)}</span>${c.kind==='great'?button('zone-select-'+c.id,'選取 Zone'):''}${button('toggle-line-'+c.id,c.visible?'隱藏':'顯示')}${button('delete-line-'+c.id,'刪除')}</div>`).join(''):'<p class="micro">尚無描線。先選工具，再描下候選曲線。</p>';
  (document.querySelector('[data-action="undo"]') as HTMLButtonElement).disabled=store.past.length===0;
  (document.querySelector('[data-action="redo"]') as HTMLButtonElement).disabled=store.future.length===0;
  const replaySlider=$('replay-slider') as HTMLInputElement;replaySlider.disabled=!replay;replaySlider.max=String(replay?replay.length-1:store.past.length);replaySlider.value=String(replay?replayIndex:store.past.length);
  $('replay-label').textContent=replay?`${replayIndex+1}/${replay.length} · ${replay[replayIndex].label}`:`${store.past.length} 個操作`;
  (document.querySelector('[data-action="exit-replay"]') as HTMLButtonElement).hidden=!replay;
  $('progress-status').textContent=s.passed&&s.submitted?'幾何條件成立':s.submitted?'請查看回饋':'進行中';
  $('task-checklist').innerHTML=s.task==='great'?`<div class="checklist"><span>${s.marks.some(m=>m.id==='A')?'●':'○'} 標 A</span><span>${s.marks.some(m=>m.id==='B')?'●':'○'} 標 B</span><span>${s.constructions.some(c=>c.kind==='great')?'●':'○'} 描大圓</span><span>${s.measured?'●':'○'} 量角</span></div>`:s.task==='constraints'?`<p class="micro">${s.mode!=='explore'?'已知條件：A(24°,44°)、B(-32°,74°)，α=40°、β=30°。':''}已標 ${s.solutions.length} 個解。 ${button('clear-solutions','清除標解','quiet')}</p>`:'';
  $('submission').hidden=['read','zone','antipole'].includes(s.task)||reading(s);
  const subKey=s.task;
  if(submissionKey!==subKey){$('submission').innerHTML=s.task==='great'?`<div class="answer-row"><label for="answer">∠AOB<input type="number" id="answer" aria-label="角度答案" min="0" max="180" step="0.01" value="${s.answer}"></label><select id="precision" aria-label="驗收精度"><option value="manual">人工讀圖 ±1°</option><option value="numeric">數值答案 ±0.02°</option></select>${button('submit','提交檢查','primary')}</div>`:button('submit',s.task==='constraints'?'檢查幾何條件':'完成探索紀錄','primary');submissionKey=subKey;}
  if($('answer')&&document.activeElement!==$('answer'))($('answer') as HTMLInputElement).value=String(s.answer);
  if($('precision'))($('precision') as HTMLSelectElement).value=s.precision;
  $('feedback').textContent=s.feedback;$('feedback').className=s.feedback?(s.passed?'feedback success':'feedback'):'';
  $('hint-area').innerHTML=s.mode==='exam'?`<p class="micro">${s.submitted?'已提交，可切換 3D 回看。':'無提示模式：提交前不顯示提示或 3D。'}</p>`:`<div class="hint-top">${button('hint',s.hint>=3?'已顯示全部提示':`提示 ${s.hint+1} / 3`,'quiet')}<span class="micro">概念 → 局部協助 → 示範</span></div>${t.hints.slice(0,s.hint).map((h,i)=>`<p class="hint"><strong>${i+1}.</strong> ${escape(h)}</p>`).join('')}${s.task==='great'&&s.hint===3?button('demo','套用完整示範','wide'):''}`;
  if($('intersection-status')){const r=intersections(s.poles[0].v,s.alpha,s.poles[1].v,s.beta),labels={none:'無交點',tangent:'相切／單點',two:'兩交點',coincident:'條件相依'};$('intersection-status').textContent=s.second?`${labels[r.kind]} · 完整球面 ${r.points.length} 解，本視圖 ${r.points.filter(p=>visible(p,s.hemisphere)).length} 解`:'';}
  if($('reading-notes'))$('reading-notes').textContent=s.lesson.annotations.map(a=>`${a.pointId}：作答 φ ${a.phi}° / ρ ${a.rho}°`).join('；');
  if($('lesson-result'))$('lesson-result').textContent=s.lesson.submitted?lessonAssessment(s).text:s.lesson.reveal?'答案已顯示，可返回重讀。':'';
}
store.subscribe(render);render();

// Read-only diagnostic snapshot supports browser QA without adding mutation backdoors.
if(import.meta.env.DEV)Object.defineProperty(window,'__labState',{get:()=>clone(store.state)});

let draggedPaper='';
app.addEventListener('dragstart',e=>{draggedPaper=(e.target as HTMLElement).closest<HTMLElement>('[data-paper-id]')?.dataset.paperId??'';});
app.addEventListener('dragover',e=>{if((e.target as Element).closest('[data-paper-id]'))e.preventDefault();});
app.addEventListener('drop',e=>{const id=(e.target as HTMLElement).closest<HTMLElement>('[data-paper-id]')?.dataset.paperId;if(!id||!draggedPaper)return;e.preventDefault();store.mutate(s=>{const a=s.papers.findIndex(p=>p.id===draggedPaper),b=s.papers.findIndex(p=>p.id===id);if(a>=0&&b>=0)s.papers.splice(b,0,s.papers.splice(a,1)[0]);});});
app.addEventListener('change',async e=>{
 const input=e.target as HTMLInputElement;
 if(input.id==='paper-name')store.state.paperName=input.value;
 if(input.dataset.layer)store.mutate(s=>{const l=s.papers.find(p=>p.id===input.dataset.layer);if(l)l.visible=input.checked;});
 if(input.id!=='paper-import'||!input.files)return;
 try{const papers=await Promise.all([...input.files].map(async file=>importPaper(await file.text())));
 store.act('匯入描圖紙',s=>{if(s.task==='overlay'){for(const p of papers)s.papers.push({id:crypto.randomUUID(),name:p.name,state:p.state,visible:true,color:['#246dba','#b45835','#267b83','#7562a5'][s.papers.length%4]});}else if(papers.length===1){store.state=papers[0].state;store.state.paperName=papers[0].name;}else throw new Error('多張紙請在疊加單元匯入');});
 }catch(error){store.mutate(s=>s.feedback=error instanceof Error?error.message:'匯入失敗');}input.value='';
});
