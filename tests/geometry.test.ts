import { describe,it,expect } from 'vitest';
import { angle, antipode, arc, circleFromNormal, dot, fromAngles, greatCircle, hemisphere, intersections, netNormal, netSettings, norm, planeDeviation, project, smallCircle, splitHemisphere, toAngles, unit, unproject, visible, wrongCircleSamples } from '../src/math/geometry';
import { wulffNet } from '../src/math/wulff';
import { projectedPaths } from '../src/views/projection';
const near=(a:number,b:number,digits=9)=>expect(a).toBeCloseTo(b,digits);
describe('projection: independently known values',()=>{
  it('north pole projects to center and equator to primitive',()=>{
    expect(project([0,0,1])).toEqual([0,0]);expect(project([1,0,0])).toEqual([1,0]);
    near(Math.hypot(...project(fromAngles(37,90))),1);
  });
  it('rho 60 gives radius 1/sqrt(3); screen phi is clockwise',()=>{
    near(project(fromAngles(0,60))[0],1/Math.sqrt(3));near(project(fromAngles(90,60))[1],1/Math.sqrt(3));
    near(project(fromAngles(-90,60))[1],-1/Math.sqrt(3));
  });
  it('analytic inverse at (1/2,0) is (4/5,0,3/5)',()=>{const v=unproject([.5,0]);near(v[0],.8);near(v[2],.6);});
  it('round-trips both hemispheres including boundary and poles',()=>{
    for(const rho of [0,.001,10,45,89.999,90,90.001,135,179.999,180])for(const phi of [-180,-90,0,27,90,180]){
      const v=fromAngles(phi,rho),back=unproject(project(v),hemisphere(v));near(angle(v,back),0,7);
    }
  });
  it('folded coincident projections retain different hemispheres',()=>{expect(project([0,0,1])).toEqual(project([0,0,-1]));expect(hemisphere([0,0,1])).not.toEqual(hemisphere([0,0,-1]));});
  it('antipode negates vector and changes full rho',()=>{const v=fromAngles(24,44),a=antipode(v),q=toAngles(a);near(q.phi,-156);near(q.rho,136);near(angle(v,a),180);});
  it('pole azimuth is explicitly carried as a convention',()=>{expect(toAngles([0,0,1],73).phi).toBe(73);});
  it('invalid vectors and input are rejected without silently creating NaN',()=>{expect(()=>unit([0,0,0])).toThrow();expect(()=>fromAngles(NaN,20)).toThrow();expect(()=>fromAngles(0,181)).toThrow();expect(()=>unproject([Infinity,0])).toThrow();});
});
describe('angular geometry and degeneracy',()=>{
  it('orthogonal and 45-degree known cases',()=>{near(angle([1,0,0],[0,1,0]),90);near(angle([1,0,0],[1,1,0]),45);});
  it('A/B expected from independent spherical cosine law in Python',()=>{near(angle(fromAngles(24,44),fromAngles(-32,74)),55.132739620646944);});
  it('cubic (221)/(111) corrects source typo via known dot-product ratio',()=>{near(angle([2,2,1],[1,1,1]),15.79316904826397);});
  it('identical and antipodal pairs do not fabricate a unique great circle',()=>{expect(greatCircle([1,0,0],[1,0,0]).kind).toBe('coincident');expect(greatCircle([1,0,0],[-1,0,0]).kind).toBe('antipodal');expect(arc([1,0,0],[-1,0,0])).toEqual([]);});
  it('great circle is the sphere/plane intersection',()=>{const pts=circleFromNormal([0,0,1]);for(const p of pts){near(norm(p),1);near(p[2],0);}});
  it('manual net settings recover the independent A/B common plane',()=>{const a=fromAngles(24,44),b=fromAngles(-32,74),gc=greatCircle(a,b);expect(gc.kind).toBe('unique');if(gc.kind==='unique'){const s=netSettings(gc.normal),n=netNormal(s.rotation,s.tilt);near(planeDeviation(n,a),0);near(planeDeviation(n,b),0);near(s.rotation,42.80363495173782);near(s.tilt,42.43195722680404);}});
  it('fixed alpha samples satisfy dot constraint including alpha 0 and 180',()=>{for(const alpha of [0,10,40,90,140,180])for(const p of smallCircle(fromAngles(51,67),alpha)){near(norm(p),1);near(angle(p,fromAngles(51,67)),alpha,7);}});
  it('independent latitude-circle baseline at alpha 60',()=>{for(const p of smallCircle([0,0,1],60)){near(p[2],.5);near(Math.hypot(p[0],p[1]),Math.sqrt(3)/2);}});
  it('invalid angle constraints fail explicitly, never generate NaN curves',()=>{expect(()=>smallCircle([0,0,1],NaN)).toThrow();expect(()=>smallCircle([0,0,1],40,0)).toThrow();expect(()=>intersections([1,0,0],181,[0,1,0],30)).toThrow();});
});
describe('intersection classifications',()=>{
  it('resolves two intersections even for nearly parallel or opposed axes',()=>{
    const a=fromAngles(0,90);
    for(const separation of [.0001,179.9999]){
      const b=fromAngles(separation,90), beta=separation<90?60:120;
      const result=intersections(a,60,b,beta);
      expect(result.kind).toBe('two');
      expect(result.points).toHaveLength(2);
      expect(angle(result.points[0],result.points[1])).toBeGreaterThan(119);
      for(const p of result.points){near(angle(a,p),60);near(angle(b,p),beta);}
    }
  });
  it('distinguishes tiny coincident circles from a single point and from disjoint circles',()=>{
    const a=fromAngles(0,0);
    expect(intersections(a,.0001,a,.0001).kind).toBe('coincident');
    expect(intersections(a,.0001,a,.0002).kind).toBe('none');
    const b=fromAngles(0,.0002);
    const result=intersections(a,.0001,b,.0001);
    expect(result.kind).toBe('tangent');
    near(angle(a,result.points[0]),.0001);
    near(angle(b,result.points[0]),.0001);
  });
  it('orthogonal great circles intersect at ±Z',()=>{const r=intersections([1,0,0],90,[0,1,0],90);expect(r.kind).toBe('two');for(const p of r.points){near(p[0],0);near(p[1],0);near(Math.abs(p[2]),1);}expect(r.points.filter(p=>visible(p,'upper'))).toHaveLength(1);});
  it('x=y=1/sqrt(2) is tangent at equator',()=>{const r=intersections([1,0,0],45,[0,1,0],45);expect(r.kind).toBe('tangent');near(r.points[0][2],0);near(r.points[0][0],Math.SQRT1_2);});
  it('x=y=cos30 cannot be on a unit sphere',()=>{expect(intersections([1,0,0],30,[0,1,0],30).kind).toBe('none');});
  it('parallel consistent constraints are a coincident curve',()=>{expect(intersections([0,0,1],40,[0,0,1],40).kind).toBe('coincident');expect(intersections([0,0,1],40,[0,0,-1],140).kind).toBe('coincident');});
  it('parallel inconsistent constraints are empty; a pole constraint is one point',()=>{expect(intersections([0,0,1],40,[0,0,1],60).kind).toBe('none');expect(intersections([0,0,1],0,[0,0,1],0)).toEqual({kind:'tangent',points:[[0,0,1]]});});
  it('A40/B30 returns two distinct solutions satisfying both conditions',()=>{const a=fromAngles(24,44),b=fromAngles(-32,74),r=intersections(a,40,b,30);expect(r.kind).toBe('two');expect(r.points).toHaveLength(2);for(const p of r.points){near(angle(a,p),40);near(angle(b,p),30);}expect(angle(r.points[0],r.points[1])).toBeGreaterThan(20);});
  it('A40/B30 matches independent Python plane/sphere solution coordinates',()=>{const r=intersections(fromAngles(24,44),40,fromAngles(-32,74),30);const solutions=r.points.map(p=>toAngles(p)).sort((a,b)=>a.phi-b.phi);near(solutions[0].phi,-34.93232258399908);near(solutions[0].rho,44.10052340984711);near(solutions[1].phi,-1.285821467167883);near(solutions[1].rho,77.7886196832723);});
});
describe('curve rendering and wrong hypotheses',()=>{
  it('equator crossings split at exact rim, no cross-hemisphere chord',()=>{const segments=splitHemisphere(smallCircle(fromAngles(0,70),50,121));expect(segments.length).toBeGreaterThan(1);for(const seg of segments){for(const p of seg.points){expect(visible(p,seg.hemisphere)).toBe(true);expect(p.every(Number.isFinite)).toBe(true);}}});
  it('boundary great circle is visible in either hemisphere',()=>{expect(projectedPaths(circleFromNormal([0,0,1]),'upper').length).toBeGreaterThan(0);expect(projectedPaths(circleFromNormal([0,0,1]),'lower').length).toBeGreaterThan(0);});
  it('all Wulff curves are finite projected sphere circles',()=>{const net=wulffNet();expect(net.length).toBeGreaterThan(100);for(const c of net){for(const p of c.points)near(norm(p),1,8);for(const path of projectedPaths(c.points))expect(path.d).not.toMatch(/NaN|Infinity/);}});
  it('wrong plane-centered circle matches independently computed angle range',()=>{const samples=wrongCircleSamples(fromAngles(24,44),.35);near(Math.min(...samples.map(p=>p.angle)),30.034924962069102);near(Math.max(...samples.map(p=>p.angle)),37.81422061874148);});
  it('centered pole is the documented special case',()=>{for(const p of wrongCircleSamples([0,0,1],.5))near(p.angle,53.13010235415598);});
  it('outside wrong-circle samples are not clamped to the equator',()=>{const pts=wrongCircleSamples(fromAngles(0,80),.8);expect(pts.some(p=>p.v[2]<0)).toBe(true);for(const p of pts)near(norm(p.v),1);});
});
