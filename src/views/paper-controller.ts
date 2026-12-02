import {zonePosition,zoneAlignment,zoneMeasure,commitZone} from '../state/zone-tool';
import { angle, unproject, rotateZ, clamp, RAD } from '../math/geometry';
import { halfDegree, paperPhi, rhoForRadius, wrap } from '../math/interaction';
import { confirmPhi, confirmRho, manualDrawing, rotatePaperState, smallRulerHemisphere } from '../state/drawing';
import { Store } from '../state/store';
import { C,R } from './projection';
/** Pointer bookkeeping lives outside durable geometry; raw rotation remains continuous through snapping. */
export class PaperController {
  private drag:{id:number,buttonMask:number,last:number|null,raw:number}|null=null;
  constructor(private svg:SVGSVGElement,private store:Store){
    svg.addEventListener('contextmenu',e=>e.preventDefault());
    svg.addEventListener('pointerleave',e=>{if(!this.drag&&e.pointerType!=='touch'&&!store.state.drawing.tapPreview)this.clearCandidate();});
    window.addEventListener('blur',()=>this.up());
    svg.addEventListener('lostpointercapture',()=>this.up());
  }
  private point(e:PointerEvent){return new DOMPoint(e.clientX,e.clientY).matrixTransform(this.svg.getScreenCTM()!.inverse());}
  private pixels(n:number){return n/(this.svg.getScreenCTM()?.a??1);}
  rotate(raw:number){
    this.store.mutate(s=>rotatePaperState(s,raw));
  }
  get rotating(){return this.drag!==null;}
  down(e:PointerEvent):boolean {
    if(this.drag)return true;
    const s=this.store.state,p=this.point(e);
    if(e.button===2||(!s.sheet&&e.button===0&&s.deskMode==='rotate')){
      e.preventDefault();this.store.begin();this.drag={id:e.pointerId,buttonMask:e.button===2?2:1,last:Math.hypot(p.x-C,p.y-C)<this.pixels(28)?null:Math.atan2(p.y-C,p.x-C)/RAD,raw:s.paper.rotation};
      this.svg.setPointerCapture(e.pointerId);return true;
    }
    if(e.button!==0)return true;
    if(s.sheet&&s.tool==='zoneAxis')return true;
    if(s.tool==='zoneAxis'){if(zoneAlignment(s,s.paper.rotation).snapped){const v=zonePosition(s,clamp((p.x-C)/R,-1,1));if(Math.abs(p.y-C)<this.pixels(20))this.store.act('標記 Zone Axis',s=>commitZone(s,v));}return true;}
    if(!manualDrawing(s))return false;
    if(s.sheet&&e.pointerType!=='touch'&&s.drawing.tapPreview)this.store.mutate(s=>s.drawing.tapPreview=false);
    this.hover(e);
    // Touch has no hover: first tap previews; the explicit confirm button commits.
    if(e.pointerType==='touch')this.store.mutate(s=>s.drawing.tapPreview=true);
    if(e.pointerType!=='touch'&&!s.drawing.tapPreview){
      if(s.drawing.stage==='phi')this.store.mutate(confirmPhi);
      else if(s.drawing.stage==='rho'&&s.drawing.candidateRho!==null)this.store.act('確認手動標點',confirmRho);
    }
    return true;
  }
  move(e:PointerEvent):boolean {
    if(this.drag){
      if(e.pointerId!==this.drag.id)return true;
      const d=this.drag;
      if(e.pointerType==='mouse'&&!(e.buttons&d.buttonMask)){this.up();return true;}
      const p=this.point(e);
      if(Math.hypot(p.x-C,p.y-C)<this.pixels(28)){d.last=null;return true;}
      const now=Math.atan2(p.y-C,p.x-C)/RAD;
      if(d.last!==null){d.raw+=wrap(now-d.last);this.rotate(d.raw);}d.last=now;return true;
    }
    if(!this.store.state.sheet&&this.store.state.tool==='zoneAxis'){const p=this.point(e),s=this.store.state;if(zoneAlignment(s,s.paper.rotation).snapped&&Math.abs(p.y-C)<this.pixels(20)){const v=zonePosition(s,clamp((p.x-C)/R,-1,1)),m=zoneMeasure(s,v);this.store.mutate(s=>{s.drawing.candidateVector=v;s.drawing.candidateRho=m?.angle??null;s.feedback=m?`量測 ${m.angle.toFixed(1)}°`:'';});}return true;}
    if(manualDrawing(this.store.state)){if(e.pointerType!=='touch'&&(!this.store.state.drawing.tapPreview||e.buttons))this.hover(e);return true;}return false;
  }
  up(){if(!this.drag)return;const id=this.drag.id;this.drag=null;if(this.svg.hasPointerCapture(id))this.svg.releasePointerCapture(id);this.store.commit('旋轉整張圖紙');}
  private clearCandidate(){if(this.store.state.drawing.candidatePhi===null&&this.store.state.drawing.candidateRho===null)return;this.store.mutate(s=>{s.drawing.candidatePhi=null;s.drawing.candidateRho=null;});}
  private hover(e:PointerEvent){
    const s=this.store.state,d=s.drawing,p=this.point(e),x=p.x-C,y=p.y-C;
    if(d.stage==='phi'){
      const candidate=Math.abs(Math.hypot(x,y)-R)<=this.pixels(18)?wrap(halfDegree(paperPhi(Math.atan2(y,x)/RAD,s.paper.rotation))):null;
      if(candidate!==d.candidatePhi)this.store.mutate(s=>s.drawing.candidatePhi=candidate);
    }else if(d.stage==='rho'){
      let candidate:number|null=null;
      let vector:ReturnType<typeof unproject>|undefined;
      if(s.tool==='small'){
        const base=([...s.poles,...s.results].find(p=>p.id===s.selected)??s.poles[0]).v;
        if(Math.abs(x)<=this.pixels(20)&&Math.abs(y)<=R+this.pixels(12)){
          vector=rotateZ(unproject([0,clamp(y/R,-1,1)],smallRulerHemisphere(s)),-s.paper.rotation);
          candidate=halfDegree(angle(base,vector));
        }
      }else if(Math.abs(y)<=this.pixels(20)&&x>=-this.pixels(12)&&x<=R+this.pixels(12)){
        candidate=halfDegree(rhoForRadius(clamp(x/R,0,1),s.hemisphere==='lower'));
      }
      const tick=(e.target as Element).getAttribute('data-rho-tick');
      // Browsers round pointer coordinates differently at SVG tick centers.
      if(tick!==null&&candidate!==null&&Math.abs(Number(tick)-candidate)<=0.5)candidate=Number(tick);
      if(candidate!==d.candidateRho)this.store.mutate(s=>{s.drawing.candidateRho=candidate;if(s.tool==='small')s.drawing.candidateVector=vector;});
    }
  }
}
