import { button,slider } from './ui';
import { selectedZone,reading } from './state/relations';
import type { State } from './state/store';
export function lessonControls(s:State){
  if(s.tool==='zoneAxis')return `<section class="lesson-controls"><label>選取大圓<select id="lesson-target" aria-label="Zone 大圓">${s.constructions.filter(c=>c.kind==='great').map(c=>`<option value="${c.id}" ${c.id===selectedZone(s)?.id?'selected':''}>${c.name}</option>`).join('')}</select></label><p>右鍵轉紙對齊大圓，再沿水平量測線讀角並點選。</p></section>`;
  if(s.task==='antipole')return `<section class="lesson-controls"><label>原點<select id="lesson-target" aria-label="教學操作對象">${[...s.poles,...s.results].map(p=>`<option value="${p.id}" ${p.id===s.lesson.targetId?'selected':''}>${p.name}</option>`).join('')}</select></label></section>`;
  if(!reading(s)&&!['zone','antipole'].includes(s.task))return '';
  const poles=[...s.poles,...s.results],z=selectedZone(s);
  return `<section class="lesson-controls"><label>${s.task==='zone'?'選取大圓':'選取既有點'}<select id="lesson-target" aria-label="教學操作對象">${s.task==='zone'?s.constructions.filter(c=>c.kind==='great').map(c=>`<option value="${c.id}" ${c.id===z?.id?'selected':''}>${c.name}</option>`).join(''):poles.map(p=>`<option value="${p.id}" ${p.id===s.lesson.targetId?'selected':''}>${p.name}</option>`).join('')}</select></label>${reading(s)?`${slider('readPhi','判讀 φ',s.lesson.phi,-180,180)}${slider('readRho','判讀 ρ',s.lesson.rho,0,180)}${button('save-reading','加入答案註記')}`:`<p class="micro">${s.task==='zone'?'轉紙對網，找距整條大圓90°的極。':'先選原點，再切換半球標對極。'}</p>${button('answer-position','在圖上標答案')}${button('answer-angles','以 φ、ρ 作答案')}`}${button('lesson-submit','提交判讀','primary')}${button('lesson-retry','返回重讀')}${button('lesson-reveal','提示：查看答案','quiet')}<div id="reading-notes" class="micro"></div><div id="lesson-result" role="status"></div></section>`;
}
