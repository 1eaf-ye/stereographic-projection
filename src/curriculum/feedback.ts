import { angle, planeDeviation, intersections, visible, greatCircle, arc } from '../math/geometry';
import { constructionAxis } from '../state/relations';
import type { State } from '../state/store';
export function assess(s:State):{passed:boolean,text:string} {
  const [a,b]=s.poles,issues:string[]=[];
  if(s.task==='great') {
    for(const p of [a,b]){
      const mark=s.marks.find(m=>m.id===p.id);
      if(!mark)issues.push(`尚未標出 ${p.id}。`);
      else if(angle(mark.v,p.v)>1)issues.push(`${p.id} 標點偏差 ${angle(mark.v,p.v).toFixed(2)}°；請重新核對 φ 與 ρ。`);
    }
    const good=s.constructions.some(c=>c.kind==='great'&&planeDeviation(c.axis,a.v)<=1&&planeDeviation(c.axis,b.v)<=1);
    if(!good)issues.push('尚無同時通過 A、B 的描線：請讓兩點到平面的角偏差都小於 1°。');
    if(!s.measured)issues.push('請使用量角工具，將兩個量角端點分別移至 A、B 附近並記錄讀值。');
    const expected=angle(a.v,b.v),tol=s.precision==='manual'?1:.02;
    if(Math.abs(s.answer-expected)>tol)issues.push(`角度答案與球面角距不符（本次容差 ±${tol}°）。應沿共同大圓計數，不可用紙上直線長度換算。`);
    return {passed:issues.length===0,text:issues.length?issues.join('\n'):`通過：兩標點、共同平面及量角條件均成立。球面角距 ${expected.toFixed(5)}°；人工讀圖約 ${Math.round(expected)}°。不同轉紙角與等價平面均可接受。`};
  }
  if(s.task==='constraints') {
    const result=intersections(a.v,s.alpha,b.v,s.beta),expected=result.points.filter(p=>visible(p,s.hemisphere));
    if(!s.second)issues.push('請先加入第二個方向限制。');
    for(const [pole,alpha] of [[a,s.alpha],[b,s.beta]] as const){
      if(!s.constructions.some(c=>c.kind==='small'&&((angle(constructionAxis(s,c)??c.axis,pole.v)<1&&Math.abs(c.alpha-alpha)<1)||(angle(constructionAxis(s,c)??c.axis,pole.v)>179&&Math.abs(c.alpha-(180-alpha))<1))))issues.push(`請建立 ${pole.id} 的固定角軌跡。`);
    }
    if(result.kind==='coincident')return {passed:false,text:'兩條件相依，交集是整條軌跡，不是有限個點。請更改探索條件。'};
    if(s.solutions.length!==expected.length||expected.some(p=>!s.solutions.some(q=>angle(p,q)<=2))||s.solutions.some(q=>!expected.some(p=>angle(p,q)<=2)))issues.push(`目前半球需要 ${expected.length} 個不同的交點；請用「標交點」逐一標出（角位置容差 2°）。`);
    return {passed:issues.length===0,text:issues.length?issues.join('\n'):`通過：完整球面有 ${result.points.length} 解，本視圖 ${expected.length} 解；每個解同時滿足兩個角度條件。`};
  }
  return {passed:true,text:'探索紀錄已完成。請試著用自己的話說明：哪個量在球面保持不變？投影後什麼量改變了？'};
}
export function pairArc(s:State){const [a,b]=s.poles;return greatCircle(a.v,b.v).kind==='unique'?arc(a.v,b.v):[];}
