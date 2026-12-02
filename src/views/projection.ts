import { project, splitHemisphere, type Vec3, type HemisphereView } from '../math/geometry';
export const R=215,C=260;
export const xy=(v:Vec3)=>{const p=project(v);return [C+R*p[0],C+R*p[1]];};
export function projectedPaths(points:Vec3[],view:HemisphereView='upper') {
  return splitHemisphere(points).filter(s=>view==='both'||s.hemisphere===view||s.points.every(p=>Math.abs(p[2])<1e-10)).map(s=>({
    hemisphere:s.hemisphere,d:s.points.map((p,i)=>`${i?'L':'M'}${xy(p).map(n=>n.toFixed(3)).join(',')}`).join(' ')
  }));
}
