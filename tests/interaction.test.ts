import { describe,it,expect } from 'vitest';
import { fromAngles, dot, smallCircle, angle } from '../src/math/geometry';
import { halfDegree, paperPhi, radiusForRho, rhoForRadius, snapPaper, teachingVector, meridianNormal } from '../src/math/interaction';
import { arcball, constrainCamera, trackball } from '../src/math/observation';
import { Store, initial } from '../src/state/store';
import { activeGeometry, addDrawing, confirmPhi, confirmRho, restartDrawing, measurementNormal } from '../src/state/drawing';
describe('manual angular construction: independent analytical cases',()=>{
  it('uses the fixed Wulff great-circle family containing the candidate, not its normal plane',()=>{
    const s=initial();s.paper.rotation=-30;const v=fromAngles(30,60),n=measurementNormal(s,v)!;
    expect(dot(n,v)).toBeCloseTo(0,12);expect(Math.abs(dot(n,[0,0,1]))).toBeCloseTo(Math.sqrt(3)/2,12);
    // Fixed net Y-axis transformed back to paper coordinates: (-1/2,sqrt(3)/2,0).
    expect(dot(n,[-.5,Math.sqrt(3)/2,0])).toBeCloseTo(0,12);
    expect(measurementNormal(initial(),[0,1,0])).toBeNull();
  });
  it('manual fixed-angle confirmation uses the original selected pole as cone axis',()=>{
    const s=initial();s.tool='small';s.selected='A';s.paper.rotation=-111;s.drawing.stage='rho';s.drawing.candidateRho=40.5;
    const before=structuredClone(s.poles);confirmRho(s);expect(s.constructions.length).toBe(1);
    for(const p of smallCircle(s.constructions[0].axis,s.constructions[0].alpha))expect(angle(before[0].v,p)).toBeCloseTo(40.5,10);
    expect(s.poles).toEqual(before);
  });
  it('teaching b reference is (0,1,0) and preserves orientation',()=>{const v=teachingVector(fromAngles(0,90));expect(v[0]).toBeCloseTo(0,12);expect(v[1]).toBeCloseTo(1,12);expect(v[2]).toBeCloseTo(0,12);});
  it('inverts arbitrary paper rotation before half-degree quantization',()=>{
    expect(paperPhi(103,73)).toBe(30);expect(paperPhi(-179,179)).toBe(2);
    expect(halfDegree(paperPhi(103.26,73))).toBe(30.5);expect(paperPhi(40,720)).toBe(40);
  });
  it('rho ticks follow tan(rho/2), not uniform interpolation',()=>{
    expect(radiusForRho(30)).toBeCloseTo(2-Math.sqrt(3),12);expect(radiusForRho(60)).toBeCloseTo(1/Math.sqrt(3),12);
    expect(radiusForRho(90)).toBeCloseTo(1,12);expect(rhoForRadius(1/Math.sqrt(3))).toBeCloseTo(60,12);
    expect(rhoForRadius(1/Math.sqrt(3),true)).toBeCloseTo(120,12);expect(rhoForRadius(0,true)).toBe(180);
  });
  it('captures only within 1 degree, including latched and crossing motion',()=>{
    expect(snapPaper(-29.5,30,false)).toEqual({rotation:-30,snapped:true});
    expect(snapPaper(-28.99,30,true).snapped).toBe(false);expect(snapPaper(-24,30,true).snapped).toBe(false);
    expect(snapPaper(-33,30,false,-27).snapped).toBe(false);expect(snapPaper(-27,30,false,-33).snapped).toBe(false);
    expect(snapPaper(148,30,false,-148).snapped).toBe(false);
  });
  it('previews do not create results/history; confirmation is one undo step',()=>{
    const store=new Store();store.mutate(s=>{s.drawing.candidatePhi=0;confirmPhi(s);s.drawing.candidateRho=60;});
    expect(store.past.length).toBe(0);expect(store.state.results.length).toBe(0);
    store.act('confirm',confirmRho);expect(store.past.length).toBe(1);expect(store.state.results[0].v).toEqual(fromAngles(0,60));
    store.undo();expect(store.state.results.length).toBe(0);store.redo();expect(store.state.results.length).toBe(1);
  });
  it('manual and numeric commit share identical vectors, numeric retains precision',()=>{
    const a=initial(),b=initial();a.drawing.candidatePhi=0;confirmPhi(a);a.drawing.candidateRho=42.5;confirmRho(a);addDrawing(b,0,42.5);
    expect(a.results[0].v).toEqual(b.results[0].v);addDrawing(b,21.123456,42.123456);expect(b.results[1].v).toEqual(fromAngles(21.123456,42.123456));
  });
  it('reference plane is fixed in rho while the crystal plane changes correctly',()=>{
    const s=initial();s.drawing.phi=30;s.drawing.stage='rho';s.drawing.candidateRho=20;
    const first=activeGeometry(s)!;s.drawing.candidateRho=75;const second=activeGeometry(s)!;
    expect(second.reference).toEqual(first.reference);expect(dot(second.reference,second.v!)).toBeCloseTo(0,12);
    expect(second.reference).toEqual(meridianNormal(30));expect(second.v).not.toEqual(first.v);
    for(const p of smallCircle(second.v!,90))expect(dot(p,second.v!)).toBeCloseTo(0,12);
  });
  it('cone rings satisfy the half-angle for obtuse and degenerate cases',()=>{
    for(const alpha of [0,30,90,120,180])for(const p of smallCircle([0,0,1],alpha))expect(angle([0,0,1],p)).toBeCloseTo(alpha,9);
  });
  it('task and mode workspace switches preserve results, candidates, and selections',()=>{
    const store=new Store();store.act('point',s=>addDrawing(s,35,60));store.mutate(s=>{restartDrawing(s);s.drawing.candidatePhi=42.5;s.paper.rotation=75;});
    const original=structuredClone(store.state);store.switchTask('great');store.switchTask('explore');expect(store.state).toEqual(original);
    store.switchMode('practice');store.switchMode('explore');expect(store.state).toEqual(original);
  });
});
describe('bounded no-roll arcball',()=>{
  it('centralizes finite elevation and zoom limits',()=>{
    expect(constrainCamera({azimuth:NaN,elevation:1000,distance:0})).toEqual({azimuth:-60,elevation:90,distance:3});
    expect(constrainCamera({azimuth:0,elevation:-1000,distance:100})).toEqual({azimuth:0,elevation:.5,distance:8});
  });
  it('maps center to local north and responds to location, not only delta',()=>{
    expect(trackball(0,0)).toEqual([0,0,1]);const pose=initial().camera;
    expect(arcball(pose,[0,0],[.2,.1])).not.toEqual(arcball(pose,[.7,.7],[.9,.8]));
    expect(arcball(pose,[.5,.5],[.5,.5])).toEqual(pose);
  });
  it('large repeated drags never alter geometry or bypass limits',()=>{
    const store=new Store(),before=structuredClone(store.state.poles);
    for(let i=0;i<50;i++)store.mutate(s=>s.camera=arcball(s.camera,[0,0],[Math.sin(i)*4,Math.cos(i)*4]));
    expect(store.state.poles).toEqual(before);expect(Math.abs(store.state.camera.elevation)).toBeLessThanOrEqual(90);
    store.mutate(s=>{s.camera.elevation=200;s.camera.distance=1;});expect(store.state.camera.elevation).toBe(90);expect(store.state.camera.distance).toBe(3);
  });
});
