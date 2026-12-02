import { objectName, t as translate } from '../locale';
import {zoneAlignment,zoneMeasure} from '../state/zone-tool';
import { rotateZ, angle, arc, basis, clamp, fromAngles, circleFromNormal, hemisphere, netNormal, project, scale, add, RAD, unproject, visible, wrongCircleSamples, type Point2, type Vec3 } from '../math/geometry';
import { wulffNet } from '../math/wulff';
import { Store, assistance, geometryLocked, moveDisplayedPole, type State } from '../state/store';
import { displayCurves, displayPoles, markerVectors } from '../state/selectors';
import { C,R,xy,projectedPaths } from './projection';
import { PaperController } from './paper-controller';
import { radiusForRho, wrap, guidance } from '../math/interaction';
import { activeGeometry, manualDrawing, measurementActive, smallRulerHemisphere } from '../state/drawing';
import { paperColor } from '../state/paper-colors';
import { faceAlignment, resolvePaperArc, upperCirclePole } from '../state/sheet';
const escape=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const NS='http://www.w3.org/2000/svg';
export class Desk {
  private visualRotation=0;
  private zoneTarget:SVGRectElement;
  paper:PaperController;private work:SVGGElement;private overlay:SVGGElement;
  svg:SVGSVGElement; private grid:SVGGElement;private drawing:SVGGElement;private drag:string|null=null;
  constructor(private host:HTMLElement,private store:Store,private pick?:(kind:'point'|'circle',id:string)=>boolean) {
    host.innerHTML=`<svg viewBox="${store.state.sheet?'-16 -16 552 578':'0 0 520 520'}" role="img" aria-label="二維赤平投影作圖桌" id="desk"><defs><clipPath id="primitive"><circle cx="260" cy="260" r="215"/></clipPath></defs><circle cx="260" cy="260" r="215" class="paper"/><g id="grid" clip-path="url(#primitive)"></g><g id="drawing"></g><circle cx="260" cy="260" r="215" class="primitive"/><g class="compass"><text x="260" y="24" text-anchor="middle">φ −90° · 上</text><text x="485" y="263">0°</text><text x="260" y="508" text-anchor="middle">φ 90° · 下</text><text x="7" y="263">180°</text></g></svg>`;
    this.svg=host.querySelector('svg')!;this.grid=host.querySelector('#grid')!;this.drawing=host.querySelector('#drawing')!;
    this.work=document.createElementNS(NS,'g');this.work.id='work-paper';
    for(const el of [...this.svg.children])if(el.tagName!=='defs')this.work.append(el);
    this.svg.append(this.work);this.overlay=document.createElementNS(NS,'g');this.overlay.id='fixed-reference';this.svg.append(this.overlay);
    this.zoneTarget=document.createElementNS(NS,'rect');
    for(const [key,value] of Object.entries({x:C-R,y:C-14,width:2*R,height:28,fill:'transparent','data-zone-measure':'','pointer-events':'all'}))this.zoneTarget.setAttribute(key,String(value));
    this.svg.append(this.zoneTarget);
    const ticks=document.createElementNS(NS,'g');ticks.id='phi-ticks';
    ticks.innerHTML=Array.from({length:180},(_,i)=>{const t=i*2*RAD,major=i%5===0;return `<circle data-phi-tick="${wrap(i*2)}" cx="${C+(R+6)*Math.cos(t)}" cy="${C+(R+6)*Math.sin(t)}" r="4" pointer-events="all" fill="transparent"/><path pointer-events="none" d="M${C+(R+2)*Math.cos(t)},${C+(R+2)*Math.sin(t)}L${C+(R+(major?12:6))*Math.cos(t)},${C+(R+(major?12:6))*Math.sin(t)}" stroke="#63766c"/>`;}).join('');this.work.append(ticks);this.svg.insertBefore(this.grid,this.work);this.svg.insertBefore(this.work.querySelector('.paper')!,this.grid);
    this.work.querySelector('.compass')?.remove();this.paper=new PaperController(this.svg,store);
    this.grid.innerHTML=wulffNet().map(c=>projectedPaths(c.points).map(p=>`<path d="${p.d}" class="net ${c.major?'major':''}"/>`).join('')).join('');
    this.svg.addEventListener('pointerdown',e=>this.down(e));this.svg.addEventListener('pointermove',e=>this.move(e));
    const finish=(e:PointerEvent)=>{if(e.isPrimary){this.paper.up();this.up();}};
    this.svg.addEventListener('pointerup',finish);this.svg.addEventListener('pointercancel',finish);
    window.addEventListener('blur',()=>this.up());
  }
  private position(e:PointerEvent):Point2 {
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(this.svg.getScreenCTM()!.inverse());
    const t=-this.store.state.paper.rotation*RAD,dx=(p.x-C)/R,dy=(p.y-C)/R;
    let x=dx*Math.cos(t)-dy*Math.sin(t),y=dx*Math.sin(t)+dy*Math.cos(t);const r=Math.hypot(x,y);if(r>1){x/=r;y/=r;}return [x,y];
  }
  private down(e:PointerEvent) {
    if(!e.isPrimary||this.paper.rotating)return;
    if(this.pick&&e.button===0){
      const el=e.target as Element,point=el.closest('[data-pole]')?.getAttribute('data-pole');
      const curve=el.closest('[data-sheet-circle]')?.getAttribute('data-sheet-circle');
      if(point&&this.pick('point',point)||curve&&this.pick('circle',curve))return;
    }
    const circle=(e.target as Element).closest('[data-zone-curve]')?.getAttribute('data-zone-curve');
    if(e.button===0&&circle&&this.store.state.tool==='zoneAxis'){this.store.mutate(s=>{s.lesson.zoneId=Number(circle);s.lesson.submitted=false;s.lesson.reveal=false;s.drawing.candidateVector=undefined;});return;}

    const chosen=(e.target as Element).closest('[data-pole]')?.getAttribute('data-pole');if(e.button===0&&chosen&&this.store.state.tool==='solution'){this.store.mutate(s=>{s.selected=chosen;s.lesson.targetId=chosen;s.lesson.submitted=false;s.lesson.reveal=false;});return;}
    if(this.paper.down(e))return;
    const s=this.store.state,hit=(e.target as Element).closest('[data-pole]')?.getAttribute('data-pole');
    if(hit){this.store.mutate(s=>s.selected=hit);if(!s.sheet&&s.tool==='select'&&(!geometryLocked(s)||s.task==='great'||s.results.some(p=>p.id===hit))&&[...s.poles,...s.results].some(p=>p.id===hit)){this.drag=hit;this.store.begin();this.svg.setPointerCapture(e.pointerId);}return;}
    const p=this.position(e),h=s.hemisphere==='lower'?'lower':'upper',v=unproject(p,h);
    if(s.tool==='plot'&&!s.sheet)this.store.act('手動標點 '+s.plotTarget,s=>{s.marks=s.marks.filter(m=>m.id!==s.plotTarget);s.marks.push({id:s.plotTarget,v});s.plotTarget=s.plotTarget==='A'?'B':'A';s.submitted=false;});
    if(s.tool==='intersection')this.store.act('標交點',s=>{s.solutions.push(v);s.submitted=false;});
    if(s.tool==='answer')this.store.act('標出答案',s=>{s.lesson.answer=v;s.lesson.submitted=false;});
  }
  private move(e:PointerEvent){if(!e.isPrimary)return;if(!this.drag&&this.paper.move(e))return;if(!this.drag)return;const id=this.drag,p=this.position(e),s=this.store.state,pole=displayPoles(s).find(p=>p.id===id)!;this.store.mutate(s=>moveDisplayedPole(s,id,unproject(p,hemisphere(pole.v))));}
  private up(){if(this.drag){this.drag=null;this.store.commit('拖曳 2D 極點');}}
  render(s:State){
    if(s.sheet)this.svg.setAttribute('aria-label',translate('二維赤平投影作圖桌','2D stereographic drawing desk'));
    this.work.style.transformOrigin=`${C}px ${C}px`;this.visualRotation+=wrap(s.paper.rotation-this.visualRotation);this.work.style.transform=`rotate(${this.visualRotation}deg)`;
    this.grid.style.display=s.layers.net?'':'none';this.grid.setAttribute('transform',`rotate(0 ${C} ${C})`);
    let html=`<path d="M${C-8},${C}h16 M${C},${C-8}v16" class="origin"/>${s.sheet?'':`<text x="${C}" y="${C-R-8}" class="tiny">100</text><text x="${C+R-26}" y="${C-8}" class="tiny">010</text><text x="${C-30}" y="${C-8}" class="tiny">001</text><text x="${C+9}" y="${C+18}" class="tiny">${s.hemisphere==='upper'?'N':s.hemisphere==='lower'?'S':'N / S（重疊）'}</text>`}`;
    const netEnd=[C+R*Math.sin(-s.paper.rotation*RAD),C-R*Math.cos(-s.paper.rotation*RAD)];
    if(!s.sheet)html+=`<circle cx="${netEnd[0]}" cy="${netEnd[1]}" r="5" fill="#557055"/><text x="25" y="43" class="tiny">固定底網軸端</text>`;
    const view=s.sheet?'upper':s.hemisphere;
    const measurements=(s.sheet?.arcs??[]).filter(mark=>mark.circle!==undefined);
    const measurementCurves=new Set(measurements.map(mark=>`arc-${mark.id}`));
    for(const c of displayCurves(s)){
      if(measurementCurves.has(c.id))continue;
      if(c.name){const v=c.points.find((v,i)=>i>c.points.length/4&&visible(v,s.hemisphere))??c.points.find(v=>visible(v,view));if(v){const p=xy(v);html+=`<text data-curve-label="${c.id}" x="${p[0]+6}" y="${p[1]-6}" class="tiny" fill="${c.color}">${escape(c.name)}</text>`;}}
      // phi reference is a planar direction arc, rendered separately below.
      if(c.id==='phi-reference')continue;
      if(c.points.length===1&&visible(c.points[0],view)){const p=xy(c.points[0]);html+=`<circle data-curve="${c.id}" cx="${p[0]}" cy="${p[1]}" r="4" stroke="${c.color}" fill="none"/>`;}
      const paths=projectedPaths(c.points,view);
      if(s.tool==='zoneAxis'&&c.id.startsWith('construction-')&&s.constructions.some(x=>`construction-${x.id}`===c.id&&x.kind==='great'))for(const p of paths)html+=`<path data-zone-curve="${c.id.slice(13)}" d="${p.d}" fill="none" stroke="transparent" stroke-width="16"/>`;
      const circleId=c.id.startsWith('construction-')?Number(c.id.slice(13)):null;
      if(s.sheet&&s.constructions.some(x=>x.id===circleId))for(const p of paths)html+=`<path data-sheet-circle="${circleId}" d="${p.d}" fill="none" stroke="transparent" stroke-width="11"/>`;
      for(const p of paths)html+=`<path opacity="${c.opacity??1}" data-curve="${c.id}" d="${p.d}" fill="none" stroke="${c.color}" stroke-width="${c.width??1.1}" ${c.dashed||p.hemisphere==='lower'?'stroke-dasharray="6 4"':''}/>`;
    }
    if(!s.sheet&&s.task==='explore'&&s.tool==='plot'&&s.drawing.stage!=='idle'&&(s.layers.probe||s.results.some(p=>p.id===s.selected))){
      const chosen=s.results.find(p=>p.id===s.selected)??s.poles[0],p=xy(chosen.v);html+=`<path d="M${C},${C}L${C+R},${C} M${C},${C}L${p[0]},${p[1]}" class="reference"/>`;
      const arc=Array.from({length:61},(_,i)=>{const t=chosen.phi*RAD*i/60;return `${i?'L':'M'}${C+45*Math.cos(t)},${C+45*Math.sin(t)}`;}).join(' ');
      html+=`<path d="${arc}" fill="none" stroke="#267b83" stroke-width="2"/><text x="${C+52}" y="${C+20}" class="tiny">φ</text>`;
    }
    for(const m of markerVectors(s)){const p=xy(m.v);html+=`<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#b45835"/>`;}
    for(const mark of measurements){
      const result=resolvePaperArc(s,mark);
      if(!result)continue;
      const paths=projectedPaths(arc(result.a.v,result.b.v),view);
      if(!paths.length)continue;
      const label=`${escape(objectName(result.a))} ∧ ${escape(objectName(result.b))} = ${result.degrees.toFixed(1)}°`;
      const curves=paths.map(p=>`<path class="angle-arc" data-curve="arc-${mark.id}" d="${p.d}" fill="none" stroke="${paperColor(mark.id)}" ${p.hemisphere==='lower'?'stroke-dasharray="6 4"':''}/><path class="angle-hit" d="${p.d}" fill="none" stroke="transparent"/>`).join('');
      html+=`<g class="angle-mark" style="color:${paperColor(mark.id)}" data-sheet-circle="${mark.circle}" tabindex="0" role="img" aria-label="${label}">${curves}`;
      html+=`<g class="angle-callout" data-angle="${mark.id}" transform="rotate(${-this.visualRotation} ${C} ${C})"><text x="${C}" y="549" text-anchor="middle" dominant-baseline="central">${label}</text></g></g>`;
    }
    // Draw antipoles as open markers using the lower-hemisphere projection.
    for(const p of displayPoles(s))if(s.sheet||visible(p.v,view)){
      const [x,y]=xy(p.v),lower=hemisphere(p.v)==='lower';
      const shape=p.symbol==='◆'?`<path d="M${x},${y-6}l6,6 -6,6 -6,-6Z"/>`:p.symbol==='✚'?`<path d="M${x-6},${y}h12 M${x},${y-6}v12"/>`:`<circle cx="${x}" cy="${y}" r="6"/>`;
      html+=`<g opacity="${p.opacity??1}" data-pole="${p.id}" role="button" aria-label="${s.sheet?translate('極點','Point'):'極點'} ${escape(s.sheet?objectName(p):p.name)}" tabindex="0" class="pole" stroke="${p.color}" stroke-width="1.2" fill="${lower?'#fff':p.color}"><circle cx="${x}" cy="${y}" r="17" fill="transparent" stroke="${s.selected===p.id?p.color:'transparent'}" stroke-opacity=".35"/>${shape}<g class="point-label-target"><text x="${x+13}" y="${y-11}" stroke="none" fill="${p.color}" class="point-label">${escape(s.sheet?objectName(p):p.name)}${lower&&!s.sheet?' ○':''}</text></g></g>`;
    }
    if(s.tool==='measure'&&!s.sheet){
      const [u,w]=basis(netNormal(-s.paper.rotation,s.net.tilt));
      for(const [label,t] of [['起',s.measure.start],['終',s.measure.end]] as const){const v=add(scale(u,Math.cos(t*RAD)),scale(w,Math.sin(t*RAD)));if(visible(v,s.hemisphere)){const p=xy(v);html+=`<circle cx="${p[0]}" cy="${p[1]}" r="8" fill="none" stroke="#7562a5" stroke-width="2"/><text x="${p[0]-22}" y="${p[1]+20}" class="tiny">${label}</text>`;}}
    }
    if(s.task==='errors'){
      const a=xy(s.poles[0].v),b=xy(s.poles[1].v);
      if(s.errorKind==='distance')html+=`<path d="M${a[0]},${a[1]}L${b[0]},${b[1]}" stroke="#7562a5" stroke-width="3" stroke-dasharray="5 4"/>`;
      else {const points=wrongCircleSamples(s.poles[0].v,s.wrongRadius,24);html+=`<circle cx="${a[0]}" cy="${a[1]}" r="${R*s.wrongRadius}" fill="none" stroke="#7562a5" stroke-dasharray="4 4"/><g clip-path="url(#primitive)">${points.map(p=>`<circle cx="${C+R*p.xy[0]}" cy="${C+R*p.xy[1]}" r="3" fill="#7562a5"/>`).join('')}</g>`;}
    }
    this.drawing.innerHTML=html;
    if(s.sheet){
      const labels=[...this.drawing.querySelectorAll<SVGTextElement>('.point-label')];
      const bounds=labels.map(label=>label.getBBox());
      labels.forEach((label,i)=>{
        const {x,y,width,height}=bounds[i];
        const hit=document.createElementNS(NS,'rect');
        hit.setAttribute('x',String(x-2));
        hit.setAttribute('y',String(y-2));
        hit.setAttribute('width',String(width+4));
        hit.setAttribute('height',String(height+4));
        hit.setAttribute('fill','transparent');
        hit.setAttribute('stroke','none');
        label.before(hit);
      });
    }
    if(s.task==='overlay')for(const layer of [...s.papers].reverse().filter(l=>l.visible)){
      const group=document.createElementNS(NS,'g');group.dataset.paperLayer=layer.id;group.setAttribute('opacity','0.48');
      for(const el of [...this.drawing.children]){const id=el.getAttribute('data-pole')??el.getAttribute('data-curve')??el.getAttribute('data-curve-label');if(id?.startsWith(layer.id+':')){el.removeAttribute('opacity');group.append(el);}}
      this.drawing.append(group);
    }
    this.renderOverlay(s);
    this.svg.dataset.tool=s.tool;
  }
  private renderOverlay(s:State){
    const d=s.drawing,manual=manualDrawing(s),polar=(phi:number,r:number)=>`${C+r*Math.cos(phi*RAD)},${C+r*Math.sin(phi*RAD)}`;
    const paperLabel=(phi:number,r:number,value:string,css:string)=>{
      const t=(phi+s.paper.rotation)*RAD;
      return `<text class="${css}" x="${C+r*Math.cos(t)}" y="${C+r*Math.sin(t)}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
    };
    const rim=Array.from({length:12},(_,i)=>{
      const phi=i*30;
      return paperLabel(phi,R+24,`${wrap(phi)}°`,`phi-label ${phi%90?'secondary':''} tiny`);
    }).join('');
    const axes=s.sheet
      ?paperLabel(0,R+43,'010','axis-label')+paperLabel(90,R+43,'100','axis-label')
        +`<text class="axis-label" x="${C-20}" y="${C-12}" text-anchor="end">001</text>`
      :'';
    const phiLabel=(phi:number)=>`<text data-angle-label="phi" x="${C-100}" y="19" text-anchor="middle" dominant-baseline="central">φ ${phi.toFixed(1)}°</text>`;
    let out=`${rim}${axes}${s.sheet?'':`<text x="18" y="20" class="tiny">圖紙 ${s.paper.rotation.toFixed(1)}° · 底網相對 ${s.net.rotation.toFixed(1)}°</text>`}<g data-fixed-right><path d="M${C+R+15},${C-6}l-8,6 8,6" fill="none" stroke="#246dba" stroke-width="3"/>${s.sheet?'':`<text x="515" y="${C+25}" text-anchor="end" class="tiny">固定 φ 0°</text>`}</g>`;
    if(manual&&d.stage==='phi'&&d.candidatePhi!==null){const t=d.candidatePhi+s.paper.rotation;out+=`<path data-phi-radius d="M${C},${C}L${polar(t,R)}" stroke="#b45835" stroke-width="1" opacity=".55"/><path data-preview="phi" d="M${polar(t,R-5)}L${polar(t,R+23)}" stroke="#b45835" stroke-width="3"/>${s.sheet?phiLabel(d.candidatePhi):`<text x="260" y="40" text-anchor="middle">φ ${d.candidatePhi.toFixed(1)}°</text>`}`;}
    if(manual&&d.phi!==null){
      const t=wrap(d.phi+s.paper.rotation),target=s.tool==='small'?-90:0;out+=`<path data-confirmed="phi" d="M${polar(t,R-10)}L${polar(t,R+15)}" stroke="${s.sheet?'#b45835':'#bb3c37'}" stroke-width="4"/>${s.sheet&&s.tool==='plot'?phiLabel(d.phi):''}`;
      if(d.stage==='align'&&s.layers.hints){const g=guidance(t,target),mid=g.start+g.delta/2;out+=`<path d="M${polar(t,R+22)} A${R+22},${R+22} 0 0 ${g.clockwise?1:0} ${polar(g.end,R+22)}" fill="none" stroke="#bb3c37" opacity=".35" stroke-dasharray="5 5"/><g transform="rotate(${mid} ${C} ${C})"><text class="rotation-guide" x="${C+R+22}" y="${C}" transform="rotate(${g.tangent} ${C+R+22} ${C})" opacity=".55">❯</text>${s.layers.animation&&!matchMedia('(prefers-reduced-motion: reduce)').matches?`<animateTransform attributeName="transform" type="rotate" values="${g.start} ${C} ${C};${g.end} ${C} ${C}" dur="1.8s" repeatCount="indefinite"/>`:''}</g>${s.sheet&&s.tool==='plot'?'':`<text x="260" y="490" text-anchor="middle" class="tiny">${g.clockwise?translate('順時針','Clockwise'):translate('逆時針','Counterclockwise')} ${Math.abs(g.delta).toFixed(1)}°</text>`}`;}
      if(d.stage==='rho'&&s.tool!=='small'){
        out+=`<path d="M${C},${C}H${C+R}" stroke="#246dba" stroke-width="2"/>`;
        for(let rho=0;rho<=90;rho+=2){const value=s.hemisphere==='lower'?180-rho:rho,x=C+R*radiusForRho(value),major=rho%10===0;out+=`<circle pointer-events="all" data-rho-tick="${value}" cx="${x}" cy="${C}" r="3" fill="transparent"/><path d="M${x},${C-(major?8:4)}v${major?16:8}" stroke="#246dba"/>${major?`<text x="${rho===90?x-2:x}" y="${C-14}" text-anchor="${rho===90?'end':'middle'}" class="rho-tick-label ${(rho%20!==0&&rho!==90)||rho===80?'secondary':''} tiny">${value}°</text>`:''}`;}
        if(!s.sheet&&s.layers.hints)out+=`<text x="260" y="490" text-anchor="middle" class="tiny">✓ 已對準 · 沿藍色刻度選 ρ（0.5°）</text>`;
      }
    }
    if(s.tool==='small'){
      out=out.replace(/<g data-fixed-right>.*?<\/g>/,'');
      if(d.candidateRho!==null&&d.candidateVector){const y=C+R*project(rotateZ(d.candidateVector,s.paper.rotation))[1];out+=`<path d="M${C-14},${y}h28" stroke="#b45835" stroke-width="3"/><text x="${C}" y="${s.sheet?523:500}" text-anchor="middle" data-angle-label="alpha">α ${d.candidateRho.toFixed(1)}°</text>`;}
      out+=`<path d="M${C-6},${C-R-15}l6,8 6,-8" fill="none" stroke="#246dba" stroke-width="3"/><text x="${C}" y="30" text-anchor="middle" class="tiny">${s.sheet?translate('上方 · φ −90°','Top · φ −90°'):'上方 (100) · φ −90°'}</text>`;
      if(d.stage==='rho'){out+=`<path d="M${C},${C-R}V${C+R}" stroke="#246dba"/>`;for(let alpha=0;alpha<=180;alpha+=10){const base=([...s.poles,...s.results].find(p=>p.id===s.selected)??s.poles[0]).v,q=rotateZ(base,s.paper.rotation),t=Math.atan2(-q[1],q[2])-alpha*RAD,v:Vec3=[0,-Math.sin(t),Math.cos(t)];if(!visible(v,smallRulerHemisphere(s)))continue;const y=C+R*project(v)[1];out+=`<circle data-alpha-tick="${alpha}" pointer-events="all" cx="${C}" cy="${y}" r="3" fill="transparent"/><path d="M${C-5},${y}h10" stroke="#246dba"/>${alpha%20===0?`<text x="515" y="${y+4}" text-anchor="end" class="tiny">${alpha}°</text>`:''}`;}out+=`<text x="260" y="490" text-anchor="middle" class="tiny">${translate('α · 與基準方向的夾角','α · Angle from the center point')}</text>`;}
    }
    const active=activeGeometry(s);
    if(active?.v&&measurementActive(s)){const p=project(active.v),t=s.paper.rotation*RAD,x=C+R*(p[0]*Math.cos(t)-p[1]*Math.sin(t)),y=C+R*(p[0]*Math.sin(t)+p[1]*Math.cos(t));out+=`<path d="M${x},${y-14}v28" stroke="#246dba" stroke-width="2"/><circle data-preview="rho" cx="${x}" cy="${y}" r="8" fill="white" stroke="#246dba" stroke-width="2" stroke-dasharray="3 2"/><text data-angle-label="rho" x="${s.sheet?C+100:C}" y="28" text-anchor="middle">ρ ${(d.input==='numeric'?s.draft.rho:d.candidateRho)!.toFixed(2)}°</text>`;}
    const face=faceAlignment(s,s.paper.rotation);
    if(face){
      out+=`<g data-fixed-left><path d="M${C-R-15},${C-6}l8,6 -8,6" fill="none" stroke="#246dba" stroke-width="3"/><text x="5" y="${C-R-12}" class="tiny">${translate('固定 φ 180°','Fixed φ 180°')}</text></g>`;
      const t=wrap(face.point.phi+s.paper.rotation);
      const n=rotateZ(face.point.v,s.paper.rotation);
      if(Math.hypot(n[0],n[1])>=1e-10)out+=`<path data-face-azimuth d="M${polar(t,R-8)}L${polar(t,R+17)}" stroke="#b45835" stroke-width="4"/>${phiLabel(face.point.phi)}`;
      if(face.aligned){
        const paths=projectedPaths(circleFromNormal(n),'upper');
        const start=xy(upperCirclePole(n)),end=xy(upperCirclePole([-n[2],0,n[0]]));
        out+=`<g class="face-guide">${paths.map(p=>`<path d="${p.d}"/>`).join('')}<path class="face-radius" d="M${start}L${end}"/><text x="${C}" y="523" text-anchor="middle">Face ${escape(objectName(face.point))} · 90°</text></g>`;
      }
    }
    const zone=s.sheet&&s.tool==='zoneAxis'?s.constructions.find(c=>c.id===s.lesson.zoneId):undefined;
    if(zone&&zoneAlignment(s,s.paper.rotation).snapped){
      const pole=upperCirclePole(zone.axis),measurement=zoneMeasure(s,pole);
      if(measurement){
        const a=xy(rotateZ(measurement.start,s.paper.rotation)),b=xy(rotateZ(pole,s.paper.rotation));
        out+=`<g class="zone-guide"><path d="M${a}L${b}"/><circle cx="${a[0]}" cy="${a[1]}" r="3"/><circle cx="${b[0]}" cy="${b[1]}" r="7"/><text x="${C}" y="523" text-anchor="middle">90°</text></g>`;
      }
    }
    if(!s.sheet&&s.tool==='zoneAxis')out+=`<text x="260" y="485" text-anchor="middle" class="tiny">${zoneAlignment(s,s.paper.rotation).snapped?(s.drawing.candidateRho===null?'已對齊 · 沿水平線讀角':s.drawing.candidateRho.toFixed(1)+'°'):'旋轉描圖紙對齊大圓'}</text>${zoneAlignment(s,s.paper.rotation).snapped?`<path pointer-events="all" d="M${C-R},${C}H${C+R}" stroke="#246dba" stroke-width="1"/>`:''}`;
    this.zoneTarget.style.display=!s.sheet&&s.tool==='zoneAxis'&&zoneAlignment(s,s.paper.rotation).snapped?'':'none';
    this.overlay.innerHTML=out;this.overlay.style.pointerEvents='none';
  }
}
