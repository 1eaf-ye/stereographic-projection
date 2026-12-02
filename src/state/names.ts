import type { State } from './store';
const letters=(i:number):string=>i<26?String.fromCharCode(65+i):letters(Math.floor(i/26)-1)+letters(i%26);
export function nextPointName(s:State){const used=new Set([...s.poles,...s.results].map(p=>p.name));let i=0;while(used.has(letters(i)))i++;return letters(i);}
export function nextZoneLetter(s:State){
  const used=new Set(s.constructions.map(c=>c.zoneLetter));
  let i=12;
  while(used.has(letters(i))||s.results.some(p=>p.name===`Zone Axis ${letters(i)}`))i++;
  return letters(i);
}
export function nextCircleName(s:State){const used=new Set(s.constructions.filter(c=>c.kind==='great').map(c=>c.name));let i=12;while(used.has(letters(i)))i++;return letters(i);}
