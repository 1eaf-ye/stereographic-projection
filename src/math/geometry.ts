/** Independent of rendering. World and hemisphere conventions: docs/conventions.md. */
export type Vec3 = [number, number, number];
export type Point2 = [number, number];
export type Hemisphere = 'upper' | 'lower';
export type HemisphereView = Hemisphere | 'both';
export const RAD = Math.PI / 180;
export const EPS = 1e-10;
export const clamp = (x: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x));
export const dot = (a: Vec3, b: Vec3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const add = (a: Vec3,b: Vec3): Vec3 => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const scale = (a: Vec3,k: number): Vec3 => [a[0]*k,a[1]*k,a[2]*k];
export const cross = (a: Vec3,b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm = (a: Vec3) => Math.hypot(...a);
export function unit(a: Vec3): Vec3 {
  const length = norm(a);
  if (!Number.isFinite(length) || length < EPS) throw new RangeError('方向必須是有限非零向量');
  return scale(a,1/length);
}
export function fromAngles(phi: number, rho: number): Vec3 {
  if (!Number.isFinite(phi) || !Number.isFinite(rho) || rho < 0 || rho > 180) throw new RangeError('角度超出範圍');
  return [Math.sin(rho*RAD)*Math.cos(phi*RAD),Math.sin(rho*RAD)*Math.sin(phi*RAD),Math.cos(rho*RAD)];
}
export function toAngles(v: Vec3, polePhi = 0) {
  const p = unit(v);
  return { phi: Math.hypot(p[0],p[1]) < EPS ? polePhi : Math.atan2(p[1],p[0])/RAD, rho: Math.atan2(Math.hypot(p[0],p[1]),p[2])/RAD };
}
export const hemisphere = (v: Vec3): Hemisphere => v[2] < -EPS ? 'lower' : 'upper';
export const visible = (v: Vec3,h: HemisphereView) => h==='both' || Math.abs(v[2]) < EPS || hemisphere(v)===h;
export function project(v: Vec3): Point2 {
  const p = unit(v);
  // Separate projection poles fold hemispheres without discarding their identity.
  return [p[0]/(1+Math.abs(p[2])),p[1]/(1+Math.abs(p[2]))];
}
export function unproject(p: Point2,h: Hemisphere='upper'): Vec3 {
  if (!p.every(Number.isFinite)) throw new RangeError('投影座標必須有限');
  const r2 = p[0]*p[0]+p[1]*p[1];
  return [2*p[0]/(1+r2),2*p[1]/(1+r2),(h==='upper'?1:-1)*(1-r2)/(1+r2)];
}
export const antipode = (v: Vec3) => scale(v,-1);
export const angle = (a: Vec3,b: Vec3) => Math.atan2(norm(cross(a,b)),dot(a,b))/RAD;
export function basis(n: Vec3): [Vec3,Vec3] {
  const a = unit(n), u = unit(cross(a,Math.abs(a[2]) < .85 ? [0,0,1] : [1,0,0]));
  return [u, cross(a,u)];
}
export function greatCircle(a: Vec3,b: Vec3): {kind:'unique',normal:Vec3} | {kind:'coincident'|'antipodal'} {
  const n = cross(unit(a),unit(b));
  return norm(n)<EPS ? {kind:dot(a,b)>0?'coincident':'antipodal'} : {kind:'unique',normal:unit(n)};
}
export function smallCircle(axis: Vec3,alpha: number,count=360): Vec3[] {
  if(!Number.isFinite(alpha)||alpha<0||alpha>180||!Number.isInteger(count)||count<3)throw new RangeError('固定角需在 0–180°，取樣數至少 3');
  const a=unit(axis), [u,w]=basis(a), c=Math.cos(alpha*RAD), s=Math.sin(alpha*RAD);
  if (Math.abs(s)<EPS) return [scale(a,c)];
  return Array.from({length:count+1},(_,i)=>add(scale(a,c),scale(add(scale(u,Math.cos(2*Math.PI*i/count)),scale(w,Math.sin(2*Math.PI*i/count))),s)));
}
export const circleFromNormal = (n: Vec3,count=360) => smallCircle(n,90,count);
export function arc(a: Vec3,b: Vec3,count=80): Vec3[] {
  const theta=angle(a,b)*RAD;
  if(theta<EPS) return [a];
  if(Math.PI-theta<EPS) return []; // No privileged arc for antipodal directions.
  return Array.from({length:count+1},(_,i)=>add(scale(a,Math.sin((1-i/count)*theta)/Math.sin(theta)),scale(b,Math.sin(i/count*theta)/Math.sin(theta))));
}
export type Intersection = {kind:'none'|'tangent'|'two'|'coincident',points:Vec3[]};
export function intersections(a:Vec3,alpha:number,b:Vec3,beta:number):Intersection {
  if(![alpha,beta].every(x=>Number.isFinite(x)&&x>=0&&x<=180))throw new RangeError('固定角需在 0–180°');
  a=unit(a);b=unit(b);
  const c1=Math.cos(alpha*RAD),c2=Math.cos(beta*RAD),d=dot(a,b),den=1-d*d;
  if(den<EPS) {
    if(Math.abs(c1-(d>0?c2:-c2))>1e-9) return {kind:'none',points:[]};
    if(Math.abs(Math.abs(c1)-1)<EPS) return {kind:'tangent',points:[scale(a,c1)]};
    return {kind:'coincident',points:[]};
  }
  const q=add(scale(a,(c1-d*c2)/den),scale(b,(c2-d*c1)/den)),disc=1-dot(q,q);
  if(disc < -EPS) return {kind:'none',points:[]};
  if(disc<=EPS) return {kind:'tangent',points:[unit(q)]};
  const offset=scale(unit(cross(a,b)),Math.sqrt(disc));
  return {kind:'two',points:[unit(add(q,offset)),unit(add(q,scale(offset,-1)))]};
}
export type CurveSegment = {hemisphere:Hemisphere,points:Vec3[]};
export function splitHemisphere(points:Vec3[]):CurveSegment[] {
  if(!points.length)return [];
  const out:CurveSegment[]=[];
  let h=hemisphere(points.find(p=>Math.abs(p[2])>EPS)??points[0]);
  let segment:CurveSegment={hemisphere:h,points:[points[0]]};
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],next=Math.abs(b[2])<EPS?h:hemisphere(b);
    if(next!==h) {
      const t=Math.abs(a[2])<EPS?0:a[2]/(a[2]-b[2]);
      const edge=unit(add(scale(a,1-t),scale(b,t)));edge[2]=0;
      segment.points.push(edge);out.push(segment);
      h=next;segment={hemisphere:h,points:[edge,b]};
    } else segment.points.push(b);
  }
  out.push(segment);return out;
}
export function rotateZ(v:Vec3,degrees:number):Vec3 {
  const c=Math.cos(degrees*RAD),s=Math.sin(degrees*RAD);
  return [v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]];
}
/** tilt is the crossing's polar distance on the rotated positive X meridian. */
export const netNormal = (rotation:number,tilt:number):Vec3 => rotateZ([Math.cos(tilt*RAD),0,-Math.sin(tilt*RAD)],rotation);
export function netSettings(n:Vec3) {
  n=unit(n);let rotation=Math.atan2(n[1],n[0])/RAD;
  let tilt=Math.atan2(-n[2],Math.hypot(n[0],n[1]))/RAD;
  // Equivalent normals ±n define the same plane; choose a readable net rotation.
  if(rotation>90){rotation-=180;tilt=-tilt;}
  if(rotation< -90){rotation+=180;tilt=-tilt;}
  return {rotation,tilt};
}
export function planeDeviation(n:Vec3,v:Vec3) { return Math.asin(clamp(Math.abs(dot(unit(n),unit(v)))))/RAD; }
export function wrongCircleSamples(a:Vec3,radius:number,count=72) {
  const p=project(a);
  // A single south-pole projection chart is used even outside the primitive circle.
  // Outside r=1 inverse points are on the lower hemisphere; never clamp them.
  return Array.from({length:count},(_,i)=>{
    const t=i*2*Math.PI/count,xy:Point2=[p[0]+radius*Math.cos(t),p[1]+radius*Math.sin(t)];
    const v=unproject(xy,hemisphere(a));return {xy,v,angle:angle(a,v)};
  });
}
