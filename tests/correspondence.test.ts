import * as THREE from 'three';
import { arcball } from '../src/math/observation';
import { describe,it,expect,vi } from 'vitest';
import { initial } from '../src/state/store';
import { previewLoci,displayCurves } from '../src/state/selectors';
import { fromAngles,angle,project,rotateZ,dot } from '../src/math/geometry';
import { measurementNormal,rotatePaperState } from '../src/state/drawing';

import { Sphere } from '../src/views/sphere';

describe('2D / 3D correspondence regressions',()=>{
  it('uses B, not A, for a B-based cone in the constraints unit',()=>{
    const s=initial();s.task='constraints';s.tool='small';s.selected='B';
    s.drawing.input='numeric';s.drawing.stage='rho';s.alpha=23.5;
    const loci=previewLoci(s);expect(loci).toHaveLength(1);
    expect(loci[0].axis).toEqual(s.poles[1].v);
    const curve=displayCurves(s).find(c=>c.id==='locus-preview')!;
    for(const v of curve.points)expect(angle(v,loci[0].axis)).toBeCloseTo(23.5,10);
    s.drawing.stage='idle';expect(previewLoci(s)).toEqual([]);
  });
  it('supplies both cone axes when both constraints are visible',()=>{
    const s=initial();s.task='constraints';s.tool='select';s.second=true;
    const loci=previewLoci(s);expect(loci.map(c=>c.axis)).toEqual(s.poles.map(p=>p.v));
    expect(loci.map(c=>c.alpha)).toEqual([40,30]);
  });
  it('the actual 3D render path uses the shared B axis and invalidates finished previews',()=>{
    const renderer={geometryKey:'',points:[],clear:vi.fn(),draw:vi.fn(),line:vi.fn(),
      point:vi.fn(()=>({userData:{}})),label:vi.fn(),disk:vi.fn(),coneSurface:vi.fn()};
    const render=(s:ReturnType<typeof initial>)=>Sphere.prototype.render.call(renderer as unknown as Sphere,s);
    const s=initial();s.task='constraints';s.tool='small';s.selected='B';
    s.drawing.input='numeric';s.drawing.stage='rho';s.alpha=23.5;
    render(s);expect(renderer.coneSurface).toHaveBeenCalledWith(s.poles[1].v,23.5,s.poles[1].color);
    renderer.clear.mockClear();renderer.coneSurface.mockClear();s.drawing.stage='idle';render(s);
    expect(renderer.clear).toHaveBeenCalledOnce();expect(renderer.coneSurface).not.toHaveBeenCalled();
  });
  it('agrees with independently known axes and tan(30 degrees) radius',()=>{
    expect(project([0,0,1])).toEqual([0,0]);
    expect(project([1,0,0])).toEqual([1,0]);
    expect(project([0,-1,0])).toEqual([0,-1]);
    const p=project([Math.sqrt(3)/2,0,.5]);
    expect(p[0]).toBeCloseTo(1/Math.sqrt(3),12);expect(p[1]).toBe(0);
    expect(project([Math.sqrt(3)/2,0,-.5])).toEqual(p);
  });
  it('keeps true directions while the measuring plane and rotated projection agree',()=>{
    for(const phi of [-135,-35,21,135])for(const rho of [0,42,90,138,180])for(const rotation of [-179,-90,0,90,179]){
      const s=initial(),v=fromAngles(phi,rho),original=[...v];rotatePaperState(s,rotation);
      const n=measurementNormal(s,v);if(n)expect(dot(n,v)).toBeCloseTo(0,12);
      const q=project(v),t=rotation*Math.PI/180,screen=project(rotateZ(v,rotation));
      expect(screen[0]).toBeCloseTo(q[0]*Math.cos(t)-q[1]*Math.sin(t),12);
      expect(screen[1]).toBeCloseTo(q[0]*Math.sin(t)+q[1]*Math.cos(t),12);
      expect(v).toEqual(original);
    }
  });
});

it('display Y mapping preserves screen motion for 100 and keeps 001 above O',()=>{
  const camera=new THREE.PerspectiveCamera(39,1,.01,100);camera.up.set(0,0,1);
  const el=27*Math.PI/180,az=-60*Math.PI/180;
  camera.position.set(4.5*Math.cos(el)*Math.cos(az),4.5*Math.cos(el)*Math.sin(az),4.5*Math.sin(el));
  camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const screen=(v:number[])=>new THREE.Vector3(v[0],-v[1],v[2]).project(camera);
  // SVG y grows down; NDC y grows up. Compare a pair across the horizontal reference.
  const above=fromAngles(-30,60),below=fromAngles(30,60);
  expect(project(below)[1]).toBeGreaterThan(project(above)[1]);
  expect(screen(below).y).toBeLessThan(screen(above).y);
  expect(screen([0,0,1]).y).toBeGreaterThan(screen([0,0,0]).y);
});
it('fast orbit drags never enter the lower viewing hemisphere',()=>{
  let p={azimuth:-60,elevation:27,distance:4.5};
  for(let i=0;i<100;i++){p=arcball(p,[-.4,.8],[.7,-.9]);expect(p.elevation).toBeGreaterThanOrEqual(0);expect(p.elevation).toBeLessThanOrEqual(80);}
});
