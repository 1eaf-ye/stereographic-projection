import { afterEach,describe,it,expect,vi } from 'vitest';
import { PaperController } from '../src/views/paper-controller';
import { Store } from '../src/state/store';
import { C,R } from '../src/views/projection';
function fixture(){
  const handlers:Record<string,(e:any)=>void>={},windowHandlers:Record<string,()=>void>={};let captured=false;
  vi.stubGlobal('window',{addEventListener:(name:string,fn:()=>void)=>windowHandlers[name]=fn});
  vi.stubGlobal('DOMPoint',class{constructor(public x:number,public y:number){}matrixTransform(){return this;}});
  const svg={addEventListener:(name:string,fn:(e:any)=>void)=>handlers[name]=fn,getScreenCTM:()=>({a:1,inverse:()=>({})}),setPointerCapture:()=>captured=true,hasPointerCapture:()=>captured,releasePointerCapture:()=>captured=false};
  const store=new Store(),controller=new PaperController(svg as unknown as SVGSVGElement,store);
  const event=(degrees:number,button=2,radius=R)=>({button,buttons:button===2?2:1,pointerId:1,pointerType:'mouse',clientX:C+radius*Math.cos(degrees*Math.PI/180),clientY:C+radius*Math.sin(degrees*Math.PI/180),preventDefault:vi.fn()}) as unknown as PointerEvent;
  return {controller,store,event,handlers,windowHandlers,captured:()=>captured};
}
afterEach(()=>vi.unstubAllGlobals());
describe('paper pointer controller (event-unit harness, not real mouse hardware)',()=>{
  it('binds right context suppression on the desk only and ignores the old middle button',()=>{
    const {controller:c,event:e,handlers,captured,store:s}=fixture();const middle=e(40,1);c.down(middle);c.move(e(70,1));expect(captured()).toBe(false);expect(s.state.paper.rotation).toBe(0);expect(middle.preventDefault).not.toHaveBeenCalled();
    const event={preventDefault:vi.fn()};handlers.contextmenu(event);expect(event.preventDefault).toHaveBeenCalledOnce();expect(handlers.auxclick).toBeUndefined();
  });
  it('right drag captures, crosses wrap continuously, releases as one undo step',()=>{
    const {controller:c,store:s,event:e,captured}=fixture(),geometry=structuredClone(s.state.poles);
    const down=e(179);expect(c.down(down)).toBe(true);expect(down.preventDefault).toHaveBeenCalled();expect(captured()).toBe(true);
    c.move(e(-179));expect(s.state.paper.rotation).toBeCloseTo(2,9);c.move(e(-170));expect(s.state.paper.rotation).toBeCloseTo(11,9);
    c.up();expect(captured()).toBe(false);expect(s.past.length).toBe(1);expect(s.state.poles).toEqual(geometry);s.undo();expect(s.state.paper.rotation).toBe(0);
  });
  it('center dead zone reseeds the angle; blur safely completes capture',()=>{
    const {controller:c,store:s,event:e,windowHandlers,captured}=fixture();c.down(e(0));c.move(e(90,2,1));c.move(e(170));expect(s.state.paper.rotation).toBe(0);
    c.move(e(180));expect(s.state.paper.rotation).toBeCloseTo(10);windowHandlers.blur();expect(captured()).toBe(false);c.move(e(-90));expect(s.state.paper.rotation).toBeCloseTo(10);
  });
  it('snapping affects paper alone and can be dragged away',()=>{
    const {controller:c,store:s,event:e}=fixture();s.state.drawing.phi=30;s.state.drawing.stage='align';const poles=structuredClone(s.state.poles);
    c.down(e(0));c.move(e(-29.6));expect(s.state.paper.rotation).toBe(-30);expect(s.state.drawing.stage).toBe('rho');
    s.state.drawing.candidateRho=60;c.move(e(-24));expect(s.state.drawing.stage).toBe('align');expect(s.state.drawing.candidateRho).toBeNull();expect(s.state.drawing.phi).toBe(30);expect(s.state.poles).toEqual(poles);
    c.up();
  });
  it('desktop phi half-degree hover is transient and click does not rotate',()=>{
    const {controller:c,store:s,event:e,handlers}=fixture();s.state.paper.rotation=73;c.move(e(103.3,0));expect(s.state.drawing.candidatePhi).toBe(30.5);
    handlers.pointerleave({pointerType:'mouse'});expect(s.state.drawing.candidatePhi).toBeNull();c.down(e(103.3,0));expect(s.state.drawing.phi).toBe(30.5);expect(s.state.paper.rotation).toBe(73);expect(s.past.length).toBe(0);
  });
  it('touch previews without confirming and survives pointer leave',()=>{
    const {controller:c,store:s,event:e,handlers}=fixture();const touch={...e(30,0),pointerType:'touch'} as PointerEvent;c.down(touch);
    expect(s.state.drawing.tapPreview).toBe(true);expect(s.state.drawing.phi).toBeNull();expect(s.state.drawing.candidatePhi).toBe(30);
    handlers.pointerleave({pointerType:'touch'});expect(s.state.drawing.candidatePhi).toBe(30);
  });
});
