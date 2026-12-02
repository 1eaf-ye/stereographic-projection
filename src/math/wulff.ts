import { circleFromNormal, netNormal, smallCircle, type Vec3 } from './geometry';
export type NetCurve = {points:Vec3[],major:boolean};
export function wulffNet():NetCurve[] {
  const curves:NetCurve[]=[];
  for(let tilt=-88;tilt<=88;tilt+=2) curves.push({points:circleFromNormal(netNormal(0,tilt),180),major:tilt%10===0});
  for(let alpha=2;alpha<180;alpha+=2)curves.push({points:smallCircle([0,1,0],alpha,180),major:alpha%10===0});
  return curves;
}
