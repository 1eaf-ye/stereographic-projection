import {it,expect} from 'vitest';
import {initial,Store,movePole} from '../src/state/store';
import {exportPaper,importPaper} from '../src/state/paper-file';
import {displayPoles,displayCurves} from '../src/state/selectors';
import {zoneAlignment,zoneMeasure,commitZone} from '../src/state/zone-tool';
import {fromAngles,angle} from '../src/math/geometry';
import {arcball} from '../src/math/observation';
it('round trips unfinished construction and dependencies, rejecting conventions and malformed vectors',()=>{
 const s=initial();s.paper.rotation=56;s.constructions.push({id:1,name:'M',kind:'small',baseId:'A',axis:s.poles[0].v,alpha:40,visible:true,color:'#123456'});s.drawing.stage='align';s.drawing.phi=21;
 const text=exportPaper(s,'第一張'),r=importPaper(text);expect(r.state.constructions).toEqual(s.constructions);expect(r.state.drawing.stage).toBe('align');expect(r.state.paper.rotation).toBe(0);expect(r.state.poles).toEqual(s.poles);
 expect(()=>importPaper(text.replace('stereo-XY-down-upper-S-lower-N-v1','equal-area'))).toThrow();
 const bad=JSON.parse(text);bad.state.poles[0].v=[2,0,0];expect(()=>importPaper(JSON.stringify(bad))).toThrow();
 bad.state.poles[0].v=[1,0,0];bad.state.constructions[0].baseId='missing';expect(()=>importPaper(JSON.stringify(bad))).toThrow();
});
it('antipole follows source automatically and never consumes a saved point',()=>{
 const s=initial('antipole');movePole(s,'A',fromAngles(37,68));const p=displayPoles(s).find(p=>p.id==='A′')!;expect(angle(p.v,s.poles[0].v)).toBeCloseTo(180);expect(s.results).toHaveLength(0);
});
it('independent overlapping IDs resolve within their layer at 48 percent',()=>{
 const s=initial('overlay'),a=initial(),b=initial();a.layers.probe=b.layers.probe=true;movePole(b,'A',fromAngles(90,60));
 s.papers=[{id:'one',name:'一',color:'#123456',visible:true,state:a},{id:'two',name:'二',color:'#654321',visible:true,state:b}];
 const p=displayPoles(s);expect(p.map(p=>p.id)).toEqual(['one:A','two:A']);expect(p.every(p=>p.opacity===.48)).toBe(true);s.papers[0].visible=false;expect(displayPoles(s)).toHaveLength(1);
});
it('history excludes camera and observation but includes geometry and paper rotation',()=>{
 const s=new Store();s.act('camera',x=>x.camera.azimuth+=10);s.act('zoom',x=>x.camera.distance=6);s.act('view',x=>x.view='2d');expect(s.past).toHaveLength(0);s.act('paper',x=>x.paper.rotation=30);expect(s.past).toHaveLength(1);
});
it('Zone compares whole plane and reaches its normal at 90 along perpendicular meridian',()=>{
 const s=initial();s.constructions=[{id:1,name:'M',kind:'great',axis:fromAngles(0,60),alpha:90,visible:true,color:'#123456'}];s.lesson.zoneId=1;
 expect(zoneAlignment(s,1).snapped).toBe(true);expect(zoneAlignment(s,1.01).snapped).toBe(false);
 expect(zoneMeasure(s,fromAngles(0,60))!.angle).toBeCloseTo(90);commitZone(s,fromAngles(0,60));expect(s.results[0].zoneId).toBe(1);expect(s.feedback).toContain('通過');
});
it('top view can be left without NaN and respects polar interval',()=>{
 const p=arcball({azimuth:-60,elevation:90,distance:4.5},[0,0],[.1,.2]);expect(p.elevation).toBeLessThan(90);expect(p.elevation).toBeGreaterThanOrEqual(.5);expect(Number.isFinite(p.azimuth)).toBe(true);
});

it('many tiny drag events leaving the pole cannot accumulate longitude flips',()=>{
 let p={azimuth:-60,elevation:90,distance:4.5};
 for(let i=0;i<40;i++){const next=arcball(p,[i*.003,-i*.006],[(i+1)*.003,-(i+1)*.006]);expect(Math.abs(next.azimuth-p.azimuth)).toBeLessThan(31);p=next;}
 expect(p.elevation).toBeLessThan(89);expect(Math.abs(p.azimuth+60)).toBeLessThan(180);
});
