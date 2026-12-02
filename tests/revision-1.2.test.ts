import { describe,it,expect } from 'vitest';
import { guidance,snapPaper,halfDegree,wrap } from '../src/math/interaction';
import { angle,fromAngles,smallCircle,antipode } from '../src/math/geometry';
import { initial,Store,movePole } from '../src/state/store';
import { constructionAxis,deletePole,ensureZone,lessonAssessment,isCrystalZone } from '../src/state/relations';
import { addDrawing,rotatePaperState } from '../src/state/drawing';
import { displayCurves,displayPoles } from '../src/state/selectors';
import { slider } from '../src/ui';
describe('1.2 strict snapping and consistent shortest guide',()=>{
  it('home and tool alignment use the same state and reset is exact without modifying geometry',()=>{
    const s=initial(),p=structuredClone(s.poles);rotatePaperState(s,359.8);expect(s.paper.rotation).toBe(0);expect(s.paper.snapped).toBe(true);
    s.tool='small';s.drawing.phi=0;s.drawing.stage='align';rotatePaperState(s,0,true);expect(s.drawing.stage).toBe('align');rotatePaperState(s,-89.6);expect(s.paper.rotation).toBe(-90);expect(s.drawing.stage).toBe('rho');rotatePaperState(s,-88.99);expect(s.drawing.stage).toBe('align');expect(s.poles).toEqual(p);
  });
  it('never captures outside one degree, even after latching or a fast crossing',()=>{
    for(const target of [-90,0,90,180])for(const offset of [-1.0001,-1,-.5,0,.5,1,1.0001,2,5]){
      const r=snapPaper(target+offset,-target,true,target-offset);expect(r.snapped).toBe(Math.abs(offset)<=1);
    }
    expect(snapPaper(359.8,0,false).rotation).toBe(360);expect(snapPaper(361.01,0,true).snapped).toBe(false);
  });
  it('uses one signed short arc for all quadrants, boundary sides and 180 ties',()=>{
    for(const start of [-180.1,-180,-179.9,-135.1,-134.9,-90,-.1,0,.1,45,89.9,90,134.9,135.1,179.9,180,359.9,360.1])for(const target of [-90,0]){
      const g=guidance(start,target);expect(Math.abs(g.delta)).toBeLessThanOrEqual(180);expect(wrap(g.end-target)).toBeCloseTo(0,10);expect(g.end-g.start).toBe(g.delta);expect(g.tangent).toBe(g.clockwise?90:-90);
    }
    expect(guidance(135,-90)).toMatchObject({delta:135,end:270,clockwise:true,tangent:90});
    expect(guidance(90,-90).delta).toBe(180);expect(guidance(180,0).delta).toBe(180);
  });
  it('angle sliders use actual half-degree range steps, other quantities retain theirs',()=>{
    expect(slider('x','angle',42,0,180,.1)).toContain('type="range" min="0" max="180" step="0.5"');
    expect(slider('r','radius',.2,0,1,.01,false,'R')).toContain('step="0.01" data-angle="false"');
    expect(halfDegree(.499999999)).toBe(.5);expect(halfDegree(42.24)).toBe(42);
  });
});
describe('live geometric dependencies and independent teaching answers',()=>{
  it('saved fixed-angle loci follow source changes and history; alpha remains fixed',()=>{
    const st=new Store();st.act('create',s=>{addDrawing(s,0,60);s.constructions.push({id:2,name:'circle',kind:'small',baseId:'P1',axis:fromAngles(0,60),alpha:35,visible:true,color:'blue'});});
    const first=displayCurves(st.state).find(c=>c.id==='construction-2')!.points;
    st.act('move',s=>movePole(s,'P1',fromAngles(80,125)));const c=st.state.constructions[0];expect(c.alpha).toBe(35);
    for(const v of displayCurves(st.state).find(c=>c.id==='construction-2')!.points)expect(angle(st.state.results[0].v,v)).toBeCloseTo(35,10);
    st.undo();expect(displayCurves(st.state).find(c=>c.id==='construction-2')!.points).toEqual(first);st.redo();expect(constructionAxis(st.state,c)).toEqual(fromAngles(80,125));
    st.act('delete',s=>deletePole(s,'P1'));expect(st.state.constructions).toHaveLength(0);st.undo();expect(st.state.constructions[0].baseId).toBe('P1');
  });
  it('reading records an answer against a stable existing point, never adds a pole',()=>{
    const s=initial('read');addDrawing(s,24.5,44.5);expect(s.results).toHaveLength(0);expect(s.solutions).toHaveLength(0);expect(s.lesson.annotations).toEqual([{pointId:'A',phi:24.5,rho:44.5}]);expect(lessonAssessment(s).passed).toBe(true);
    s.paper.rotation=135;expect(lessonAssessment(s).passed).toBe(true);s.lesson.phi=156;expect(lessonAssessment(s).passed).toBe(false);
  });
  it('center phi is nonunique; upper/lower rho still distinguish the poles',()=>{
    const s=initial('read');s.poles[0].v=[0,0,-1];s.lesson.phi=123;s.lesson.rho=180;expect(lessonAssessment(s).passed).toBe(true);expect(lessonAssessment(s).text).toContain('不唯一');s.lesson.rho=0;expect(lessonAssessment(s).passed).toBe(false);
  });
  it('zone axis accepts either normal but rejects an in-plane direction',()=>{
    const s=initial('zone');ensureZone(s);expect(isCrystalZone(s)).toBe(true);const z=s.constructions[0];s.lesson.answer=z.axis;expect(lessonAssessment(s).passed).toBe(true);s.lesson.answer=antipode(z.axis);expect(lessonAssessment(s).passed).toBe(true);s.lesson.answer=s.poles[0].v;expect(lessonAssessment(s).passed).toBe(false);
    s.constructions[0].axis=[0,0,1];expect(isCrystalZone(s)).toBe(false);
  });
  it('antipole keeps hemisphere, moves with its original and requires actual negation',()=>{
    const s=initial('antipole');s.lesson.reveal=true;const p=displayPoles(s).find(p=>p.id==='A′')!;expect(p.v).toEqual(antipode(s.poles[0].v));s.lesson.answer=fromAngles(-156,44);expect(lessonAssessment(s).passed).toBe(false);s.lesson.answer=fromAngles(-156,136);expect(lessonAssessment(s).passed).toBe(true);
    movePole(s,'A',fromAngles(30,70));s.lesson.reveal=true;expect(displayPoles(s).find(p=>p.id==='A′')!.v).toEqual(antipode(s.poles[0].v));
  });
});
