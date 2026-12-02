import { angle, antipode, greatCircle, planeDeviation, toAngles, type Vec3 } from '../math/geometry';
import { snapPaper, wrap } from '../math/interaction';
import { nextZoneLetter } from './names';
import { findPole } from './relations';
import { initial, type State } from './store';

import { paperColor } from './paper-colors';

export type PaperArc = {id:number; a:string; b:string; circle?:number};

export function drawingSheet():State {
  const s = initial();
  s.sheet = {arcs:[]};
  s.poles = [];
  s.selected = '';
  s.dragMode = 'camera';
  s.layers.animation = false;
  return s;
}

export function addGreatCircle(s:State, normal:Vec3, kind:'manual'|{through:[string,string]}|{face:string;englishName?:string} = 'manual') {
  const id = s.nextId++;
  const through=typeof kind==='object'&&'through' in kind?kind.through:undefined;
  const face=typeof kind==='object'&&'face' in kind?kind:undefined;
  const zoneLetter=through?nextZoneLetter(s):undefined;
  const name=zoneLetter?`Zone ${zoneLetter}`:face?`Face ${face.face}`:`大圓 ${id}`;
  const englishName=kind==='manual'?`Great Circle ${id}`:face?.englishName?`Face ${face.englishName}`:undefined;
  s.constructions.push({id, name, englishName, zoneLetter, through, kind:'great', axis:normal, alpha:90, visible:true, color:paperColor(id)});
  return id;
}

export function addCirclePole(s:State, circle:number) {
  const c = s.constructions.find(c => c.id === circle && c.kind === 'great');
  if (!c) return;
  const existing=s.results.find(p=>p.zoneId===circle);
  if(existing){s.selected=existing.id;return;}
  const v = upperCirclePole(c.axis);
  const {phi} = toAngles(v);
  const order=s.nextId++,id = `P${order}`;
  s.results.push({id, name:c.zoneLetter?`Zone Axis ${c.zoneLetter}`:`大圓極 ${c.id}`, englishName:c.zoneLetter?undefined:`Pole of Circle ${c.id}`, zoneId:circle, symbol:'●', color:paperColor(order), phi, v});
  s.selected = id;
}

export const upperCirclePole = (axis:Vec3):Vec3 => axis[2] < 0 ? antipode(axis) : axis;

export function addAntipole(s:State, source:string) {
  const p = findPole(s,source);
  if (!p) return;
  const v = antipode(p.v);
  const name = `${p.name}′`;
  const existing = s.results.find(q=>q.name===name&&angle(q.v,v)<1e-8);
  if (existing) {s.selected=existing.id;return;}
  const order=s.nextId++,id = `P${order}`;
  s.results.push({id,name,englishName:p.englishName?`${p.englishName}′`:undefined,symbol:'●',color:paperColor(order),v,phi:toAngles(v).phi});
  s.selected=id;
}

export function faceAlignment(s:State,raw:number){
  const p=findPole(s,s.sheet?.faceId??'');
  if(!p)return null;
  const polar=Math.hypot(p.v[0],p.v[1])<1e-10;
  const error=wrap(raw+p.phi);
  const target=Math.abs(error)<=90?p.phi:p.phi+180;
  const result=polar?{rotation:raw,snapped:true}:snapPaper(raw,target,false);
  return {...result,point:p,aligned:Math.abs(wrap(raw-result.rotation))<1e-8&&result.snapped};
}

export function resolvePaperArc(s:State, mark:PaperArc) {
  const a = findPole(s, mark.a), b = findPole(s, mark.b);
  if (!a || !b || greatCircle(a.v, b.v).kind !== 'unique') return null;
  if (mark.circle !== undefined) {
    const c = s.constructions.find(c => c.id === mark.circle && c.kind === 'great');
    if (!c || [a,b].some(p => planeDeviation(c.axis,p.v) > 1e-7)) return null;
  }
  return {a, b, degrees:angle(a.v,b.v)};
}
