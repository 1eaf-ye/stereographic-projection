import { angle, greatCircle, netNormal, planeDeviation, toAngles } from './math/geometry';
import { wrap } from './math/interaction';
import { addDrawing, confirmPhi, confirmRho, restartDrawing, rotatePaperState } from './state/drawing';
import { deletePole, findPole } from './state/relations';
import { zoneAlignment } from './state/zone-tool';
import { paperColor } from './state/paper-colors';
import { addAntipole, addCirclePole, faceAlignment, addGreatCircle, drawingSheet, resolvePaperArc } from './state/sheet';
import { clone, Store, type State } from './state/store';
import { Desk } from './views/desk';
import { Sphere } from './views/sphere';
import { objectName, setLanguage, t } from './locale';
import './sheet.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
const tools = {
  plot:['標點','Plot point'], great:['大圓','Great circle'], small:['小圓','Small circle'],
  line:['連線','Connect'], measure:['量角','Measure angle'], zoneAxis:['晶帶軸','Zone axis'],
  face:['Face','Face'], antipole:['Antipole','Antipole'], select:['選取','Select']
} as const;
type Tool = keyof typeof tools;
app.innerHTML = `
  <header class="top"><div class="title-group"><h1><span data-en="Stereographic Projection">赤平投影作圖</span></h1>
    <select id="language" aria-label="語言" data-en-aria-label="Language">
      <option value="zh-Hant">繁體中文</option><option value="en" lang="en">English</option>
    </select></div><div class="actions">
    <button class="history-icon" data-action="undo" aria-label="復原" data-en-aria-label="Undo" title="上一步（復原）" data-en-title="Previous step (Undo)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 18C21 11 17 6 12 6C7 6 4 9 3 14M2 9L3 14L8 13"/></svg>
    </button>
    <button class="history-icon" data-action="redo" aria-label="重做" data-en-aria-label="Redo" title="下一步（重做）" data-en-title="Next step (Redo)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18C3 11 7 6 12 6C17 6 20 9 21 14M22 9L21 14L16 13"/></svg>
    </button>
    <button data-action="clear"><span data-en="Clear">清空</span></button>
  </div></header>
  <main>
    <section class="toolbar" aria-label="作圖工具" data-en-aria-label="Drawing Tools">
      ${Object.entries(tools).map(([id,[zh,en]])=>`<button data-tool="${id}" data-en="${en}">${zh}</button>`).join('')}
      <span class="spacer"></span>
      <label><span data-en="View ">視圖 </span><select aria-label="視圖" data-en-aria-label="View" id="view"><option value="split">2D ＋ 3D</option><option value="2d" data-en="2D Drawing">2D 作圖</option><option value="3d" data-en="3D Sphere">3D 球面</option></select></label>
    </section>
    <div class="workspace">
      <div id="views">
        <section class="card" id="desk-card">
          <div class="card-header"><h2><span data-en="Tracing Paper">描圖紙</span></h2><button data-action="paper-home"><span data-en="Reset Paper">描圖紙歸位</span></button></div>
          <div id="desk-host"></div>
          <div class="card-footer"><label class="paper-turn"><span data-en="Paper rotation">描圖紙旋轉</span><input id="paper-turn" type="range" min="-180" max="180" step="0.5" value="0"><output id="paper-turn-value" for="paper-turn">0°</output></label><span class="mouse-hint" data-en="Right-drag to rotate the paper">右鍵拖曳描圖紙</span><div class="actions" id="plot-actions"><button data-action="confirm-phi"><span data-en="Confirm φ">確認 φ</span></button><button data-action="confirm-rho"><span data-en="Confirm ρ">確認 ρ</span></button><button data-action="restart"><span data-en="Reselect φ">重選 φ</span></button></div><button data-action="confirm-alpha">確認 α</button></div>
        </section>
        <section class="card" id="sphere-card">
          <div class="card-header"><h2><span data-en="3D Sphere">3D 球面</span></h2><button data-action="top"><span data-en="Top View">俯視</span></button></div>
          <div id="sphere-host"></div>
          <div class="card-footer"><span data-en="Drag to orbit">拖曳旋轉視角</span><label><input type="checkbox" id="projection"> <span data-en="Projection Lines">投影線</span></label><label class="camera-distance"><span data-en="Viewing distance">觀察距離</span><input id="camera-distance" type="range" min="3" max="8" step="0.1"></label></div>
        </section>
      </div>
      <aside class="card sidebar">
        <section><h2 id="tool-title"></h2><p id="instruction" aria-live="polite"></p>
          <div id="point-controls">
            <details><summary><span data-en="Exact Coordinates">精確座標</span></summary><form id="point-form">
              <label><span data-en="Name ">名稱 </span><input id="point-name" maxlength="30" placeholder="自動" data-en-placeholder="Automatic"></label>
              <label>φ <input id="phi" aria-label="方位 φ" data-en-aria-label="Azimuth φ" type="number" min="-180" max="180" step="any" value="0" required></label>
              <label>ρ <input id="rho" aria-label="極距 ρ" data-en-aria-label="Polar Distance ρ" type="number" min="0" max="90" step="any" value="30" required></label>
              <button><span data-en="Add Point">加入點</span></button>
            </form></details>
          </div>
          <div id="great-controls">
            <details><summary><span data-en="Trace a Great Circle Manually">手動描大圓</span></summary>
              <label><span data-en="Central Polar Distance ">中線極距 </span><input type="range" id="tilt" min="-90" max="90" step="0.5" value="30"><output id="tilt-value">30°</output></label>
              <button data-action="trace"><span data-en="Save Candidate Circle">保存候選大圓</span></button>
            </details>
          </div>
          <div id="small-controls">
            <form id="small-form"><label><span data-en="Fixed Angle α ">固定角 α </span><input id="alpha" type="number" min="0" max="180" step="any" value="40" required></label><button><span data-en="Add Small Circle">加入小圓</span></button></form>
          </div>
          <div id="selection-controls">
            <form id="rename-form"><label><span data-en="Name ">名稱 </span><input id="rename" maxlength="30" required></label><button><span data-en="Rename">改名</span></button></form>
          </div>
          <button data-action="face" hidden><span data-en="Mark Face">標出晶帶面</span></button>
          <button data-action="circle-pole" hidden><span data-en="Mark Zone Axis">標出晶帶軸</span></button>
          <output id="message" aria-live="polite"></output>
        </section>
        <section><h2><span data-en="Drawing Objects">圖上物件</span></h2><div id="objects"></div></section>
      </aside>
    </div>
    <details class="settings"><summary><span data-en="Settings">設定</span></summary><label><input id="enable-line" type="checkbox"> <span data-en="Show Connect Tool">顯示連線工具</span></label></details>
  </main>`;

const $ = <T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const staticTranslations=[...app.querySelectorAll<HTMLElement>('[data-en],[data-en-aria-label],[data-en-title],[data-en-placeholder]')]
  .flatMap(el=>['data-en','data-en-aria-label','data-en-title','data-en-placeholder'].flatMap(key=>{
    const en=el.getAttribute(key);
    if(en===null)return [];
    const attr=key==='data-en'?null:key.slice(8);
    const zh=(attr?el.getAttribute(attr):el.textContent)??'';
    return [()=>{if(attr)el.setAttribute(attr,t(zh,en));else el.textContent=t(zh,en);}];
  }));
$<HTMLSelectElement>('language').addEventListener('change',e=>{
  setLanguage((e.target as HTMLSelectElement).value==='en'?'en':'zh-Hant');
  staticTranslations.forEach(update=>update());
  render();
});
const input = (id:string)=>$<HTMLInputElement>(id);
const action = (id:string)=>app.querySelector<HTMLButtonElement>(`[data-action="${id}"]`)!;
const store = new Store(drawingSheet());
let tool:Tool = 'plot';
const lineSetting=input('enable-line');
try {lineSetting.checked=localStorage.getItem('stereographic-line')==='on';}
catch { /* Some browsers restrict storage for local files. */ }
let circle:number|undefined;
let first:string|undefined;
let object:{kind:'point'|'circle'|'arc';id:string}|undefined;
let message:(()=>string)|undefined;
const desk = new Desk($('desk-host'),store,pick);
let sphere:Sphere|undefined;
try { sphere = new Sphere($('sphere-host'),store); }
catch { /* The drawing desk still works when WebGL is unavailable. */ }

function configureTool(s:State) {
  s.tool = tool==='line'||tool==='antipole'||tool==='face'?'select':tool;
  s.lesson.zoneId=tool==='zoneAxis'?(circle??null):null;
  s.sheet!.faceId=undefined;
  restartDrawing(s);
  if (tool==='small') {
    const p = findPole(s,s.selected);
    if (!p) {s.drawing.stage='idle';return;}
    s.drawing.phi=p.phi;
    s.drawing.snapped=Math.abs(wrap(s.paper.rotation+p.phi+90))<1e-8;
    s.drawing.stage=s.drawing.snapped?'rho':'align';
  }
}

function switchTool(next:Tool) {
  tool=next;
  first=undefined;
  circle=undefined;
  object=undefined;
  message=undefined;
  store.mutate(s=>{
    s.selected='';
    configureTool(s);
  });
}

function pick(kind:'point'|'circle', id:string):boolean {
  const s = store.state;
  if (tool==='plot'&&s.drawing.stage!=='idle') return false;
  message = undefined;
  object = {kind,id};
  if (kind==='circle') {
    const chosen = s.constructions.find(c=>c.id===Number(id));
    if ((tool==='measure'||tool==='zoneAxis')&&chosen?.kind==='great') {
      circle = chosen.id;
      first = undefined;
      if(tool==='zoneAxis')s.lesson.zoneId=chosen.id;
    }
    render();
    return true;
  }
  const p = findPole(s,id);
  if (!p) return false;
  s.selected=id;
  if(tool==='face'){s.sheet!.faceId=id;render();return true;}
  if(tool==='antipole'){store.act('Antipole',state=>addAntipole(state,id));return true;}
  if (tool==='small') configureTool(s);
  if (tool==='measure') {
    const chosen = s.constructions.find(c=>c.id===circle);
    if (!chosen) {message=()=>t('請先選大圓。','Select a great circle first.');render();return true;}
    if (planeDeviation(chosen.axis,p.v)>1e-7) {
      message=()=>t(`${objectName(p)} 不在所選大圓上。`,`${objectName(p)} is not on the selected great circle.`);
      render();
      return true;
    }
  }
  if (tool==='great'||tool==='line'||tool==='measure') {
    const a=first?findPole(s,first):undefined;
    if (!a) first=id;
    else {
      const gc=greatCircle(a.v,p.v);
      if (gc.kind!=='unique') {
        message=()=>gc.kind==='coincident'?t('兩方向重合，請改選另一點。','The directions coincide. Select another point.'):t('兩方向互為對極，無法指定唯一大圓。','Antipodal directions do not determine a unique great circle.');
      } else {
        const selectedCircle=circle;
        store.act(t(tools[tool][0],tools[tool][1]),state=>{
          if (tool==='great') addGreatCircle(state,gc.normal,{through:[a.id,p.id]});
          else state.sheet!.arcs.push({id:state.nextId++,a:a.id,b:id,circle:tool==='measure'?selectedCircle:undefined});
        });
        if(tool==='measure')message=()=>t(`${objectName(a)} 和 ${objectName(p)} 夾角為 ${angle(a.v,p.v).toFixed(1)}°`,`Angle between ${objectName(a)} and ${objectName(p)}: ${angle(a.v,p.v).toFixed(1)}°`);
        first=undefined;
      }
    }
  }
  render();
  return true;
}

function removeObject() {
  if (!object) return;
  const {kind,id}=object;
  store.act('刪除物件',s=>{
    if(kind==='point'){
      deletePole(s,id);
      if(s.sheet!.faceId===id)s.sheet!.faceId=undefined;
      s.sheet!.arcs=s.sheet!.arcs.filter(a=>a.a!==id&&a.b!==id);
    }else if(kind==='circle'){
      s.constructions=s.constructions.filter(c=>c.id!==Number(id));
      s.sheet!.arcs=s.sheet!.arcs.filter(a=>a.circle!==Number(id));
    }else s.sheet!.arcs=s.sheet!.arcs.filter(a=>a.id!==Number(id));
    object=undefined;
    first=undefined;
    if(!s.constructions.some(c=>c.id===circle))circle=undefined;
    if (tool==='small'||tool==='zoneAxis') configureTool(s);
  });
}

app.addEventListener('click',e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('button');
  if(!button)return;
  const next=button.dataset.tool as Tool|undefined;
  if(next)switchTool(next);
  if(button.dataset.pick){
    const [kind,id]=button.dataset.pick.split(':');
    if(kind==='arc'){object={kind,id};render();}
    else if(tool==='plot'){object={kind:kind as 'point'|'circle',id};render();}
    else pick(kind as 'point'|'circle',id);
  }
  if(button.dataset.delete){
    const [kind,id]=button.dataset.delete.split(':');
    object={kind:kind as 'point'|'circle'|'arc',id};
    message=undefined;
    removeObject();
  }
  if(!button.dataset.action)return;
  message=undefined;
  switch(button.dataset.action){
    case 'undo': case 'redo':
      first=undefined;circle=undefined;object=undefined;
      if(button.dataset.action==='undo')store.undo();else store.redo();
      store.mutate(configureTool);
      break;
    case 'clear':
      first=undefined;circle=undefined;object=undefined;tool='plot';
      store.act('清空圖紙',s=>{store.state={...drawingSheet(),view:s.view,camera:s.camera};});
      break;
    case 'paper-home': store.act('描圖紙歸位',s=>rotatePaperState(s,0,true));break;
    case 'restart': store.mutate(restartDrawing);break;
    case 'confirm-phi': store.mutate(confirmPhi);break;
    case 'confirm-rho': case 'confirm-alpha': store.act('保存圖形',confirmRho);break;
    case 'face': {
      const s=store.state,face=faceAlignment(s,s.paper.rotation);
      if(face?.aligned)store.act('標出晶帶面',s=>{
        addGreatCircle(s,face.point.v,{face:face.point.name,englishName:face.point.englishName});
        s.sheet!.faceId=undefined;
      });
      break;
    }
    case 'trace': store.act('手動描大圓',s=>addGreatCircle(s,netNormal(-s.paper.rotation,s.net.tilt)));break;
    case 'circle-pole':
      if(circle!==undefined&&zoneAlignment(store.state,store.state.paper.rotation).snapped){
        const id=circle;
        store.act('標出晶帶軸',s=>addCirclePole(s,id));
      }
      break;
    case 'top': store.mutate(s=>{s.camera={azimuth:-90,elevation:90,distance:s.camera.distance};});break;
  }
});

const paperTurn=input('paper-turn');
paperTurn.addEventListener('input',()=>{
  store.begin();
  store.mutate(s=>rotatePaperState(s,paperTurn.valueAsNumber));
});
for(const event of ['change','blur','pointercancel'])paperTurn.addEventListener(event,()=>store.commit('旋轉整張圖紙'));

$('view').addEventListener('change',()=>store.mutate(s=>s.view=$<HTMLSelectElement>('view').value as State['view']));
lineSetting.addEventListener('change',()=>{
  try {localStorage.setItem('stereographic-line',lineSetting.checked?'on':'off');}
  catch { /* The setting remains usable for the current session. */ }
  if(!lineSetting.checked&&tool==='line')switchTool('select');
  else render();
});
input('camera-distance').addEventListener('input',()=>store.mutate(s=>s.camera.distance=input('camera-distance').valueAsNumber));
input('projection').addEventListener('change',()=>store.mutate(s=>s.progress=input('projection').checked?100:0));
input('tilt').addEventListener('input',()=>store.mutate(s=>s.net.tilt=input('tilt').valueAsNumber));
$('great-controls').querySelector('details')!.addEventListener('toggle',render);
$('point-form').addEventListener('submit',e=>{
  e.preventDefault();
  store.act('標點',s=>{
    addDrawing(s,input('phi').valueAsNumber,input('rho').valueAsNumber);
    const name=input('point-name').value.trim();
    if(name)s.results.at(-1)!.name=name;
  });
  input('point-name').value='';
});
$('small-form').addEventListener('submit',e=>{
  e.preventDefault();
  if(!findPole(store.state,store.state.selected))return;
  store.act('固定角小圓',s=>{
    s.drawing.stage='rho';
    s.drawing.candidateRho=input('alpha').valueAsNumber;
    confirmRho(s);
  });
});
$('rename-form').addEventListener('submit',e=>{
  e.preventDefault();
  const name=input('rename').value.trim();
  const target=object;
  if(!target||!name)return;
  store.act('更名',s=>{
    const item=target.kind==='point'?findPole(s,target.id):s.constructions.find(c=>c.id===Number(target.id));
    if(item&&name!==objectName(item)){item.name=name;item.englishName=undefined;}
  });
});

const escape=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
let objectsHTML='';
function row(kind:string,id:string|number,name:string,detail:string,color:string,active=false){
  return `<div class="object"><button class="object-label" data-pick="${kind}:${id}" aria-pressed="${active}"><strong style="color:${escape(color)}">${escape(name)}</strong><small>${escape(detail)}</small></button><button class="delete" data-delete="${kind}:${id}" aria-label="${t('刪除','Delete')} ${escape(name)}">×</button></div>`;
}
function render(){
  const s=store.state,d=s.drawing,p=findPole(s,s.selected),start=first?findPole(s,first):undefined;
  const measuring=s.constructions.find(c=>c.id===circle);
  const chosen=object?.kind==='circle'?s.constructions.find(c=>c.id===Number(object!.id)):undefined;
  const aligned=tool==='zoneAxis'&&!!measuring&&zoneAlignment(s,s.paper.rotation).snapped;
  const face=faceAlignment(s,s.paper.rotation);
  $('paper-turn-value').textContent=`${s.paper.rotation.toFixed(1)}°`;
  if(document.activeElement!==paperTurn)paperTurn.value=String(wrap(s.paper.rotation));
  const nameOf=(item:Parameters<typeof objectName>[0]|undefined)=>item?objectName(item):'';
  const messages={
    plot:d.stage==='phi'?t('在描圖紙圓周選 φ。','Choose φ on the rim of the tracing paper.'):d.stage==='align'?t('右鍵轉紙或拖曳旋轉滑桿，將橘色標記對準右側固定 φ 0°。','Right-drag the paper or use the rotation slider to align the orange mark with φ 0° on the right.'):t('沿藍色非等距刻度選 ρ。','Choose ρ on the blue nonuniform scale.'),
    great:start?t(`已選 ${nameOf(start)}。再選一點求共同大圓。`,`${nameOf(start)} selected. Choose a second point to draw their great circle.`):t('選兩點求共同大圓。','Select two points to draw their great circle.'),
    line:start?t(`已選 ${nameOf(start)}。再選一點畫球面短弧。`,`${nameOf(start)} selected. Choose a second point to draw a short arc.`):t('選兩點畫球面短弧。','Select two points to draw a short spherical arc.'),
    small:!p?t('先選小圓的基準點。','Select a center point for the small circle.'):d.stage==='align'?t(`以 ${nameOf(p)} 為基準。右鍵轉紙或拖曳旋轉滑桿，把紅標對準上方，再沿刻度選 α。`,`Right-drag or use the rotation slider to align the mark for ${nameOf(p)} with the top, then choose α on the scale.`):d.stage==='rho'?t(`沿刻度選與 ${nameOf(p)} 的固定夾角 α。`,`Choose the fixed angle α from ${nameOf(p)} on the scale.`):t('選另一個基準點，或輸入 α 繼續畫小圓。','Select another center point or enter α to draw another small circle.'),
    measure:!measuring?t('先選一條大圓，再選圓上的兩點。','Select a great circle, then select two points on it.'):start?t(`${nameOf(measuring)} · 已選 ${nameOf(start)}，請選第二點。`,`${nameOf(measuring)} · ${nameOf(start)} selected. Choose a second point.`):t(`${nameOf(measuring)} · 選圓上的第一點。`,`${nameOf(measuring)} · Select the first point on the circle.`),
    zoneAxis:!measuring?t('先選一條大圓。','Select a great circle first.'):aligned?t('已對齊。藍線末端的空心點就是距大圓 90° 的上半球極。','Aligned. The open circle at the end of the blue line marks the upper-hemisphere pole, 90° from the great circle.'):t(`右鍵轉動描圖紙或拖曳旋轉滑桿，將 ${nameOf(measuring)} 的兩端對準底網上下端點。`,`Right-drag the paper or use the rotation slider to align ${nameOf(measuring)} with the top and bottom of the fixed net.`),
    face:!face?t('先選一點作為 Face 的極。','Select a point as the face pole.'):face.aligned?t('已對齊。藍色的 90° 大圓就是 Face。','Aligned. The blue great circle is the face, 90° from its pole.'):t(`右鍵轉動描圖紙或拖曳旋轉滑桿，將 ${nameOf(face.point)} 的橘色方位標記對準固定 φ 0° 或 180°。`,`Right-drag or use the rotation slider to align the orange mark for ${nameOf(face.point)} with φ 0° or 180°.`),
    antipole:t('選點產生對極。','Select a point to mark its antipole.'),
    select:t('選取圖上的點或圓以查看或改名。','Select a point or circle to inspect or rename it.')
  };
  $('tool-title').textContent=t(tools[tool][0],tools[tool][1]);
  $('instruction').textContent=messages[tool];
  $('message').textContent=message?.()??'';
  if(!sphere)$('sphere-host').textContent=t('此瀏覽器無法啟用 WebGL。','WebGL is unavailable in this browser.');
  $('point-controls').hidden=tool!=='plot';
  $('plot-actions').hidden=tool!=='plot';
  action('confirm-alpha').hidden=tool!=='small';
  $('great-controls').hidden=tool!=='great';
  $('small-controls').hidden=tool!=='small';
  $('selection-controls').hidden=tool!=='select';
  $('rename-form').hidden=!(chosen||object?.kind==='point');
  action('circle-pole').hidden=tool!=='zoneAxis';
  action('circle-pole').disabled=!aligned;
  const name=nameOf(chosen??(object?.kind==='point'?findPole(s,object.id):undefined));
  if(document.activeElement!==input('rename'))input('rename').value=name;
  action('face').hidden=tool!=='face';
  action('face').disabled=!face?.aligned;
  action('confirm-phi').disabled=d.stage!=='phi'||d.candidatePhi===null;
  action('confirm-rho').disabled=d.stage!=='rho'||d.candidateRho===null;
  action('confirm-alpha').disabled=d.stage!=='rho'||d.candidateRho===null;
  action('confirm-alpha').textContent=t('確認 α','Confirm α')+(d.candidateRho===null?'':` ${d.candidateRho}°`);
  $('small-form').querySelector('button')!.disabled=!p;
  action('undo').disabled=!store.past.length;
  action('redo').disabled=!store.future.length;
  $('tilt-value').textContent=`${s.net.tilt}°`;
  app.querySelectorAll<HTMLButtonElement>('button[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
  $('desk-card').hidden=s.view==='3d';
  $('sphere-card').hidden=s.view==='2d';
  $('views').dataset.view=s.view;
  $<HTMLSelectElement>('view').value=s.view;
  app.querySelector<HTMLButtonElement>('[data-tool="line"]')!.hidden=!lineSetting.checked;
  input('projection').checked=!!s.progress;
  input('camera-distance').value=String(s.camera.distance);
  input('camera-distance').disabled=!sphere;
  const circleDetail=(c:State['constructions'][number])=>{
    if(c.kind==='small')return t(`與 ${nameOf(findPole(s,c.baseId!))||'基準點'} 夾 ${c.alpha}°`,`${c.alpha}° from ${nameOf(findPole(s,c.baseId!))||'center point'}`);
    const names=c.through?.map(id=>nameOf(findPole(s,id)));
    const label=t('大圓','Great circle');
    return names?.every(Boolean)?`${label} · ${names.join('、')}`:label;
  };
  const rows=[
    ...s.results.map(p=>{
      const {phi,rho}=toAngles(p.v,p.phi);
      return row('point',p.id,objectName(p),`φ ${phi.toFixed(2)}° · ρ ${rho.toFixed(2)}°`,p.color,s.selected===p.id||first===p.id);
    }),
    ...s.constructions.map(c=>row('circle',c.id,objectName(c),circleDetail(c),c.color,circle===c.id||chosen?.id===c.id)),
    ...s.sheet!.arcs.map(a=>{
      const r=resolvePaperArc(s,a);
      return r?row('arc',a.id,`${objectName(r.a)} ∧ ${objectName(r.b)}`,a.circle===undefined?t('球面短弧','Spherical arc'):`${r.degrees.toFixed(1)}°`,paperColor(a.id),object?.kind==='arc'&&object.id===String(a.id)):'';
    })
  ].join('')||`<p class="empty">${t('尚未作圖','Nothing drawn yet')}</p>`;
  if(rows!==objectsHTML){$('objects').innerHTML=rows;objectsHTML=rows;}
  desk.svg.toggleAttribute('data-manual-great',tool==='great'&&$('great-controls').querySelector('details')!.open);
  desk.render(s);
  sphere?.render(s);
}
store.subscribe(render);
render();
if(import.meta.env.DEV)Object.defineProperty(window,'__labState',{get:()=>clone(store.state)});
