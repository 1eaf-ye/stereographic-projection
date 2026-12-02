// Shared scenarios: run with ordinary Playwright, or the CUA Playwright API.
// All edits go through visible controls; no application-state mutation shortcuts.
import assert from 'node:assert/strict';
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const field=(page,name)=>page.getByLabel(name,{exact:true});
export async function numeric(page,name,value){await field(page,name).fill(String(value));await field(page,name).press('Tab');}
async function start(page,task,mode='explore'){
  await page.locator(`[data-task="${task}"]`).click(); // 1.2: UI is always freely adjustable.
  // 1.1 preserves workspaces; reset explicitly to isolate scenario fixtures.
  await button(page,'重設').click();
}
export async function exploration(page){
  await start(page,'explore');
  await numeric(page,'極距 ρ 精確輸入',0);await numeric(page,'方位角 φ 精確輸入',70);await numeric(page,'極距 ρ 精確輸入',30);
  assert.match(await page.locator('#readout').innerText(),/φ 70.00°/);
  await numeric(page,'方位角 φ 精確輸入',35);await numeric(page,'極距 ρ 精確輸入',60);
  assert.match(await page.locator('#readout').innerText(),/φ 35.00°[\s\S]*ρ 60.00°/);
  await field(page,'極距 ρ').press('ArrowRight');await field(page,'極距 ρ').press('Tab');
  assert.match(await page.locator('#readout').innerText(),/ρ 60.50°/);
  await field(page,'鎖定 φ').check();assert.equal(await field(page,'方位角 φ').isEnabled(),false);
  await field(page,'鎖定 φ').uncheck();await field(page,'留下每 10° 的位置標記').check();
  await numeric(page,'投影示範進度 精確輸入',80);
  const before=await page.locator('#readout').innerText();
  for(const name of ['2D 作圖','3D 球面','並排對照'])await button(page,name).click();
  assert.equal(await page.locator('#readout').innerText(),before);
  await button(page,'← 倒退').click();assert.equal(await field(page,'投影示範進度 精確輸入').evaluate(e=>e.value),'70');
  await button(page,'↶ 撤銷').click();assert.equal(await field(page,'投影示範進度 精確輸入').evaluate(e=>e.value),'70');assert.match(await page.locator('#readout').innerText(),/ρ 60.00°/);
  await button(page,'↷ 重做').click();assert.equal(await field(page,'投影示範進度 精確輸入').evaluate(e=>e.value),'70');
  await button(page,'步驟回放').click();assert.equal(await field(page,'步驟回放進度').isEnabled(),true);
  await field(page,'步驟回放進度').press('End');await button(page,'離開回放').click();assert.equal(await page.locator('#readout').innerText(),before);
  return 'slider/number/keyboard/lock/views/undo/redo/replay';
}
export async function greatPractice(page){
  await start(page,'great','practice');await button(page,'＋ 標點').click();
  await numeric(page,'標點 φ 精確輸入',24);await numeric(page,'標點 ρ 精確輸入',44);await button(page,'以輸入值標點').click();
  await numeric(page,'標點 φ 精確輸入',-32);await numeric(page,'標點 ρ 精確輸入',74);await button(page,'以輸入值標點').click();
  const points=await page.locator('[data-pole]').evaluateAll(els=>els.map(e=>e.outerHTML));
  await button(page,'⌒ 描大圓').click();await numeric(page,'Wulff 相對對齊 精確輸入',43);await numeric(page,'大圓中線極距 精確輸入',42.5);
  assert.deepEqual(await page.locator('[data-pole]').evaluateAll(els=>els.map(e=>e.outerHTML)),points);
  await button(page,'描下候選大圓').click();await button(page,'∠ 量角').click();
  await numeric(page,'量角起點 精確輸入',-76.9);await numeric(page,'量角終點 精確輸入',-21.8);await button(page,'記錄兩端點讀值').click();
  await button(page,'提交檢查').click();assert.match(await page.locator('#feedback').innerText(),/^通過/);
  await field(page,'驗收精度').selectOption('numeric');await numeric(page,'角度答案',55.13);await button(page,'提交檢查').click();
  assert.match(await page.locator('#feedback').innerText(),/^通過/);
  return 'manual plot/net/trace/measure/numeric assessment';
}
export async function constraintCases(page){
  await start(page,'constraints');await numeric(page,'方位角 φ 精確輸入',0);await numeric(page,'極距 ρ 精確輸入',90);
  await button(page,'◆ B').click();await numeric(page,'方位角 φ 精確輸入',90);await numeric(page,'極距 ρ 精確輸入',90);
  await field(page,'加入 B 的角度限制').check();await numeric(page,'與 A 的夾角 α 精確輸入',45);await numeric(page,'與 B 的夾角 β 精確輸入',45);
  assert.match(await page.locator('#intersection-status').innerText(),/相切／單點/);
  await numeric(page,'與 A 的夾角 α 精確輸入',30);await numeric(page,'與 B 的夾角 β 精確輸入',30);assert.match(await page.locator('#intersection-status').innerText(),/無交點/);
  await numeric(page,'與 A 的夾角 α 精確輸入',90);await numeric(page,'與 B 的夾角 β 精確輸入',90);assert.match(await page.locator('#intersection-status').innerText(),/完整球面 2 解，本視圖 1 解/);
  await page.getByText('圖層與半球',{exact:true}).click();await field(page,'顯示半球').selectOption('both');
  assert.match(await page.locator('#intersection-status').innerText(),/完整球面 2 解，本視圖 2 解/);
  assert.equal(await page.locator('[data-pole="I1"]').count(),1);assert.equal(await page.locator('[data-pole="I2"]').count(),1);
  await numeric(page,'方位角 φ 精確輸入',0);assert.match(await page.locator('#intersection-status').innerText(),/條件相依/);
  return 'none/tangent/two/coincident/hemisphere filtering';
}
export async function constraintPractice(page){
  await start(page,'constraints','practice');assert.equal(await field(page,'方位角 φ').isEnabled(),true);
  await field(page,'加入 B 的角度限制').check();await button(page,'描下 A 的固定角軌跡').click();await button(page,'描下 B 的固定角軌跡').click();
  assert.equal(await page.locator('[data-pole="I1"]').count(),1);
  await button(page,'✚ 標交點').click();
  await numeric(page,'標交點 φ 精確輸入',-34.93);await numeric(page,'標交點 ρ 精確輸入',44.10);await button(page,'以輸入值標交點').click();
  await numeric(page,'標交點 φ 精確輸入',-1.29);await numeric(page,'標交點 ρ 精確輸入',77.79);await button(page,'以輸入值標交點').click();
  assert.equal(await field(page,'標交點 φ').evaluate(e=>Number(e.value)),-1.5);
  await button(page,'檢查幾何條件').click();assert.match(await page.locator('#feedback').innerText(),/^通過/);
  return 'free conditions/manual loci/two manually marked intersections';
}
// Supersedes removed mode/error-entry UI coverage; their geometry tests remain in Vitest.
export async function interfaceCleanup(page){
  await start(page,'explore');
  for(const selector of ['#mode','[data-task="errors"]','.insight','[data-action="paper-left"]','[data-action="paper-right"]'])assert.equal(await page.locator(selector).count(),0);
  const ranges=await page.locator('input[data-angle="true"]').evaluateAll(es=>es.map(e=>e.getAttribute('step')));assert.ok(ranges.every(s=>s==='0.5'));
  await numeric(page,'圖紙旋轉角度',359.7);assert.equal(await field(page,'圖紙旋轉角度').evaluate(e=>Number(e.value)),0);
  await numeric(page,'圖紙旋轉角度',1.01);assert.equal(await field(page,'圖紙旋轉角度').evaluate(e=>Number(e.value)),1.01);
  await button(page,'圖紙歸零').click();assert.equal(await field(page,'圖紙旋轉角度').evaluate(e=>Number(e.value)),0);
  return 'removed entries/strict angle slider steps/home snap';
}
export async function freeDrawing(page){
  await start(page,'explore');
  await field(page,'先預覽再確認（觸控）').check();
  await page.locator('[data-phi-tick="30"]').click();
  assert.equal(await page.locator('[data-number="paper"]').evaluate(e=>Number(e.value)),0);
  assert.equal(await page.locator('#result-list .construction-row').count(),0);
  await page.locator('[data-action="confirm-phi"]').click();
  await numeric(page,'圖紙旋轉角度',-29.6);
  assert.equal(await page.locator('[data-number="paper"]').evaluate(e=>Number(e.value)),-30);
  assert.match(await page.locator('.drawing-flow').innerText(),/✓ 吸附對準/);
  await page.locator('[data-rho-tick="60"]').click();
  assert.equal(await page.locator('[data-preview="rho"]').count(),1);
  assert.equal(await page.locator('#result-list .construction-row').count(),0);
  await page.locator('[data-action="confirm-rho"]').click();
  assert.match(await page.locator('#result-list').innerText(),/C · φ 30.00° \/ ρ 60.00°/);
  await button(page,'↶ 撤銷').click();assert.equal(await page.locator('#result-list .construction-row').count(),0);
  await button(page,'↷ 重做').click();assert.equal(await page.locator('#result-list .construction-row').count(),1);
  await button(page,'數值繪圖').click();await numeric(page,'標點 φ 精確輸入',30);await numeric(page,'標點 ρ 精確輸入',60);await button(page,'以輸入值標點').click();
  assert.match(await page.locator('#result-list').innerText(),/D · φ 30.00° \/ ρ 60.00°/);
  const before=await page.locator('#result-list').innerText();
  for(const name of ['2D 作圖','3D 球面','並排對照'])await button(page,name).click();
  await page.locator('[data-task="great"]').click();await page.locator('[data-task="explore"]').click();
  assert.equal(await page.locator('#result-list').innerText(),before);
  await page.locator('[data-action="result-delete-P1"]').click();assert.equal(await page.locator('#result-list .construction-row').count(),1);
  await button(page,'↶ 撤銷').click();assert.equal(await page.locator('#result-list .construction-row').count(),2);
  await button(page,'清空工作區').click();assert.equal(await page.locator('#result-list .construction-row').count(),0);
  await button(page,'↶ 撤銷').click();assert.equal(await page.locator('#result-list').innerText(),before);
  return 'manual/tap-preview/snap/rho/numeric equivalence/one-step undo/workspace persistence/delete/clear';
}
export async function drawingEdges(page){
  await start(page,'explore');await field(page,'先預覽再確認（觸控）').check();
  await numeric(page,'圖紙旋轉角度',73);await page.locator('[data-phi-tick="30"]').click();
  assert.match(await page.locator('[data-action="confirm-phi"]').innerText(),/30.0°/);
  assert.equal(await field(page,'圖紙旋轉角度').evaluate(e=>Number(e.value)),73);
  await page.locator('[data-action="confirm-phi"]').click();await numeric(page,'圖紙旋轉角度',-30);
  await page.getByText('圖層與半球',{exact:true}).click();await field(page,'顯示半球').selectOption('lower');
  await page.locator('[data-rho-tick="120"]').click();
  for(const name of ['3D 球面','2D 作圖','並排對照'])await button(page,name).click();
  assert.match(await page.locator('[data-action="confirm-rho"]').innerText(),/120.0°/);
  await page.locator('[data-action="confirm-rho"]').click();assert.match(await page.locator('#readout').innerText(),/ρ 120.00°[\s\S]*下半球/);
  await button(page,'下一個點').click();await page.locator('[data-phi-tick="0"]').click();await page.locator('[data-action="confirm-phi"]').click();
  await numeric(page,'圖紙旋轉角度',0);await page.locator('[data-rho-tick="120"]').click();
  await numeric(page,'圖紙旋轉角度',.4);assert.match(await page.locator('.drawing-flow').innerText(),/吸附對準/);
  await numeric(page,'圖紙旋轉角度',1.01);
  assert.match(await page.locator('.drawing-flow').innerText(),/尚未對準/);
  assert.equal(await page.locator('[data-preview="rho"]').count(),0);
  await button(page,'取消').click();assert.equal(await page.locator('#result-list .construction-row').count(),1);
  await button(page,'圖紙歸零').click();assert.equal(await page.locator('#result-list .construction-row').count(),1);
  return 'rotated-paper inverse selection/lower hemisphere/candidate view persistence/snap hysteresis/cancel';
}
export async function readingLesson(page){
  await start(page,'read');assert.doesNotMatch(await page.locator('#readout').innerText(),/44.00|24.00/);
  assert.equal(await field(page,'方位角 φ 精確輸入').count(),0);
  await numeric(page,'判讀 φ 精確輸入',24.5);await numeric(page,'判讀 ρ 精確輸入',44.5);await numeric(page,'圖紙旋轉角度',137);
  await button(page,'提交判讀').click();assert.match(await page.locator('#lesson-result').innerText(),/^通過/);
  assert.equal(await page.locator('#result-list .construction-row').count(),0);assert.match(await page.locator('#reading-notes').innerText(),/24.5/);
  await button(page,'返回重讀').click();assert.doesNotMatch(await page.locator('#readout').innerText(),/44.00|24.00/);
  assert.equal(await field(page,'判讀 φ 精確輸入').evaluate(e=>e.value),'24.5');
  return 'reverse reading/no prior answer/no new pole/original frame grading/retained student annotation';
}
export async function zoneAndAntipole(page){
  await start(page,'explore');await button(page,'⌒ 描大圓').click();await numeric(page,'大圓中線極距 精確輸入',-90);await button(page,'描下候選大圓').click();
  await button(page,'⊥ Zone Axis').click();await numeric(page,'圖紙旋轉角度',0);assert.equal(await page.locator('[data-pole="zone-axis"]').count(),0);
  await page.locator('[data-zone-measure]').click();assert.match(await page.locator('#feedback').innerText(),/通過/);assert.match(await page.locator('#result-list').innerText(),/C/);
  await start(page,'antipole');assert.equal(await page.locator('[data-pole="A′"]').count(),1);assert.equal(await button(page,'提交判讀').count(),0);
  const old=await page.locator('[data-pole="A′"]').evaluate(e=>e.outerHTML);await numeric(page,'方位角 φ 精確輸入',60);assert.notEqual(await page.locator('[data-pole="A′"]').evaluate(e=>e.outerHTML),old);
  await field(page,'教學操作對象').selectOption('B');assert.equal(await page.locator('[data-pole="B′"]').count(),1);assert.equal(await page.locator('[data-pole="A′"]').count(),0);
  return 'manual Zone pole construction / live dependent Antipole';
}
export async function linkedLoci(page){
  await start(page,'explore');await numeric(page,'標點 φ 精確輸入',20);await numeric(page,'標點 ρ 精確輸入',50);await button(page,'以輸入值標點').click();
  await button(page,'◌ 固定夾角').click();await numeric(page,'與 C 的夾角 α 精確輸入',35);await button(page,'描下 C 的固定角軌跡').click();
  const paths=()=>page.locator('[data-curve="construction-2"]').evaluateAll(es=>es.map(e=>e.getAttribute('d')));
  const old=await paths();await numeric(page,'方位角 φ 精確輸入',80);assert.notDeepEqual(await paths(),old);await button(page,'↶ 撤銷').click();assert.deepEqual(await paths(),old);await button(page,'↷ 重做').click();assert.notDeepEqual(await paths(),old);
  const grid=await page.locator('#grid').evaluate(e=>e.outerHTML);await numeric(page,'圖紙旋轉角度',67);assert.equal(await page.locator('#grid').evaluate(e=>e.outerHTML),grid);
  await page.locator('[data-action="result-delete-P1"]').click();assert.equal(await page.locator('#construction-count').innerText(),'0');await button(page,'↶ 撤銷').click();assert.equal(await page.locator('#construction-count').innerText(),'1');
  return 'linked fixed-angle curve updates/numeric/undo/redo/fixed net/cascading reversible delete';
}
export async function guideQuadrants(page){
  await start(page,'explore');const samples=[];
  for(const phi of [-179.5,-135.5,-134.5,-.5,.5,45,90,134.5,135.5,179.5]){
    await button(page,'↖ 選取').click();await numeric(page,'方位角 φ 精確輸入',phi);await numeric(page,'圖紙旋轉角度',0);await button(page,'◌ 固定夾角').click();
    const values=await page.locator('#fixed-reference animateTransform').getAttribute('values');assert.ok(values);
    const [from,to]=values.split(';').map(s=>Number(s.split(' ')[0]));const delta=to-from;
    assert.ok(Math.abs(delta)<=180);assert.ok(Math.abs((((to+90)%360)+360)%360)<1e-8);
    const instruction=await page.locator('#fixed-reference').textContent();assert.ok(instruction.includes(delta>=0?'順時針':'逆時針'));
    samples.push({phi,from,to,delta});
  }
  await numeric(page,'圖紙旋轉角度',-269.5);assert.equal(await page.locator('#fixed-reference animateTransform').count(),0);
  return samples;
}


export async function angleOriginAndTopView(page){
 await start(page,'explore');await button(page,'◌ 固定夾角').click();await field(page,'先預覽再確認（觸控）').check();await numeric(page,'圖紙旋轉角度',-114);
 await page.locator('[data-alpha-tick="0"]').click();assert.match(await page.locator('[data-action="confirm-rho"]').innerText(),/0.0°/);
 await page.locator('[data-alpha-tick="10"]').click();assert.match(await page.locator('[data-action="confirm-rho"]').innerText(),/10.0°/);
 const ticks=await page.locator('[data-alpha-tick]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-alpha-tick'))));assert.ok(ticks.every(n=>n%10===0));
 const count=await page.locator('#replay-label').innerText();await button(page,'正上方俯視').click();assert.match(await page.locator('#camera-status').innerText(),/俯視偏角 0.0°/);assert.equal(await page.locator('#replay-label').innerText(),count);
 return 'A-relative alpha zero / 10 degree markings / top view excluded from history';
}

async function sheetPoint(page,name,phi,rho){
  await page.locator('#point-name').fill(name);
  await page.locator('#phi').fill(String(phi));
  await page.locator('#rho').fill(String(rho));
  await button(page,'加入點').click();
}
const sheetPick=(page,kind,id)=>page.locator(`[data-pick="${kind}:${id}"]`).click();

export async function sheetZoneAndFace(page,mouse){
  await page.locator('#view').selectOption('2d');
  await page.getByText('精確座標',{exact:true}).click();
  for(const [name,phi,rho] of [['A',24,44],['B',-32,74],['C1',-34.93,44.10],['C2',-1.29,77.79],['pole N',120,50]]){
    await sheetPoint(page,name,phi,rho);
  }
  await button(page,'大圓').click();
  for(const id of ['P1','P2']) await sheetPick(page,'point',id);
  await button(page,'晶帶軸').click();
  await sheetPick(page,'circle',6);
  assert.equal(await button(page,'標出晶帶軸').isEnabled(),false);
  const grid=await page.locator('#grid').evaluate(el=>el.outerHTML);
  await dragSheet(page,mouse,30,-13,'right');
  assert.equal(await button(page,'標出晶帶軸').isEnabled(),true);
  assert.equal(await page.locator('.zone-guide text').textContent(),'90°');
  assert.equal(await page.locator('#grid').evaluate(el=>el.outerHTML),grid);
  await button(page,'標出晶帶軸').click();
  assert.match(await page.locator('#objects').innerText(),/Zone Axis M/);
  assert.match(await page.locator('#objects').innerText(),/Zone M/);
  await button(page,'Face').click();
  await sheetPick(page,'point','P5');
  assert.equal(await button(page,'標出晶帶面').isEnabled(),false);
  assert.equal(await page.locator('.face-guide').count(),0);
  await dragSheet(page,mouse,-20,83,'right');
  assert.equal(await page.locator('.face-guide text').textContent(),'Face pole N · 90°');
  assert.equal(await sheetRotationDegrees(page),60);
  assert.equal(await page.locator('#grid').evaluate(el=>el.outerHTML),grid);
  await button(page,'標出晶帶面').click();
  assert.match(await page.locator('[data-pick="circle:8"]').innerText(),/Face pole N/);
  const faceColor=await page.locator('[data-curve="construction-8"]').first().getAttribute('stroke');
  const zoneColor=await page.locator('[data-curve="construction-6"]').first().getAttribute('stroke');
  assert.notEqual(faceColor,zoneColor);
  assert.equal(await page.locator('[data-pick="circle:8"] strong').getAttribute('style'),`color:${faceColor}`);
  assert.equal(await page.locator('[data-pick="circle:6"] strong').getAttribute('style'),`color:${zoneColor}`);
  const poleColor=await page.locator('[data-pole="P2"]').getAttribute('stroke');
  assert.equal(await page.locator('[data-pick="point:P2"] strong').getAttribute('style'),`color:${poleColor}`);
  await sheetPick(page,'point','P5');
  await dragSheet(page,mouse,0,-90,'right');
  await dragSheet(page,mouse,0,-90,'right');
  assert.equal(await page.locator('.face-guide text').textContent(),'Face pole N · 90°');
  assert.equal(await sheetRotationDegrees(page),-120);
  await button(page,'大圓').click();
  for(const id of ['P7','P5']) await sheetPick(page,'point',id);
  await button(page,'量角').click();
  assert.match(await page.locator('[data-pick="circle:9"]').innerText(),/Zone N/);
  await sheetPick(page,'circle',9);
  await sheetPick(page,'point','P1');
  assert.match(await page.locator('#message').innerText(),/不在所選大圓/);
  for(const id of ['P7','P5']) await sheetPick(page,'point',id);
  assert.match(await page.locator('#message').innerText(),/Zone Axis M 和 pole N 夾角為 72\.0°/);
  const callout=page.locator('[data-angle]');
  const arc=page.locator('.angle-arc');
  assert.equal(await arc.isVisible(),true);
  assert.equal(await callout.isVisible(),false);
  const hover=await arc.evaluate(path=>{
    const local=path.getPointAtLength(path.getTotalLength()/2);
    const screen=local.matrixTransform(path.getScreenCTM());
    return {x:screen.x,y:screen.y};
  });
  await mouse.move(hover.x,hover.y);
  assert.equal(await callout.isVisible(),true);
  assert.match(await callout.textContent(),/Zone Axis M ∧ pole N = 72\.0°/);
  assert.ok(await callout.locator('text').evaluate(text=>{
    const {x,y,width,height}=text.getBBox();
    const matrix=text.getScreenCTM();
    const svg=text.ownerSVGElement;
    const circle=svg.querySelector('.primitive');
    const bottom=new DOMPoint(circle.cx.baseVal.value,circle.cy.baseVal.value+circle.r.baseVal.value)
      .matrixTransform(svg.getScreenCTM()).y;
    return [[x,y],[x+width,y],[x,y+height],[x+width,y+height]]
      .every(([u,v])=>new DOMPoint(u,v).matrixTransform(matrix).y>bottom);
  }));
  await mouse.move(0,0);
  assert.equal(await callout.isVisible(),false);
  assert.equal(await page.locator('#drawing [data-pole]').count(),6);
  assert.equal(await page.locator('[data-pick^="circle:"]').count(),3);
  return 'Original exercise / six directions / three great circles / measured angle';
}

export async function sheetObjects(page,mouse){
  await page.locator('#view').selectOption('2d');
  await page.getByText('精確座標',{exact:true}).click();
  for(const args of [['A',-90,40],['B',20,55],['C',60,70]])await sheetPoint(page,...args);
  await page.locator('#view').selectOption('split');
  await page.locator('#projection').check();
  await page.locator('#view').selectOption('2d');
  await button(page,'大圓').click();
  await sheetPick(page,'point','P3');
  await button(page,'小圓').click();
  assert.equal(await page.locator('#objects [aria-pressed="true"]').count(),0);
  assert.match(await page.locator('#instruction').innerText(),/先選小圓的基準點/);
  assert.equal(await button(page,'加入小圓').isEnabled(),false);
  await button(page,'選取').click();
  assert.equal(await page.locator('#rename-form').isVisible(),false);
  await button(page,'小圓').click();
  await sheetPick(page,'point','P1');
  await page.locator('[data-alpha-tick="20"]').click();
  assert.match(await page.locator('#objects').innerText(),/與 A 夾 20°/);
  const locusColor=await page.locator('[data-curve="construction-4"]').first().getAttribute('stroke');
  assert.equal(await page.locator('[data-pick="circle:4"] strong').getAttribute('style'),`color:${locusColor}`);
  await sheetPick(page,'point','P2');
  await page.locator('#alpha').fill('30');
  await button(page,'加入小圓').click();
  assert.equal(await button(page,'連線').isVisible(),false);
  await page.getByText('設定',{exact:true}).click();
  await page.locator('#enable-line').check();
  await button(page,'連線').click();
  for(const id of ['P1','P2','P2','P3'])await sheetPick(page,'point',id);
  assert.equal(await page.locator('[data-pick^="arc:"]').count(),2);
  assert.equal(await page.locator('[data-pick^="circle:"]').count(),2);
  await button(page,'刪除 B').click();
  assert.equal(await page.locator('[data-pick^="arc:"]').count(),0);
  assert.equal(await page.locator('[data-pick^="circle:"]').count(),1);
  await button(page,'復原').click();
  assert.equal(await page.locator('[data-pick^="arc:"]').count(),2);
  assert.equal(await page.locator('[data-pick^="circle:"]').count(),2);
  await button(page,'連線').click();
  await sheetPick(page,'point','P2');
  await page.locator('#enable-line').uncheck();
  assert.equal(await button(page,'連線').isVisible(),false);
  assert.equal(await page.locator('#objects [aria-pressed="true"]').count(),0);
  assert.equal(await page.locator('[data-pick^="arc:"]').count(),2);
  assert.equal(await page.locator('#hemisphere').count(),0);
  await button(page,'Antipole').click();
  await sheetPick(page,'point','P1');
  await sheetPick(page,'point','P1');
  assert.match(await page.locator('#objects').innerText(),/A′\s+φ 90.00° · ρ 140.00°/);
  assert.equal(await page.locator('#drawing [data-pole]').count(),4);
  assert.equal(await page.getByRole('button',{name:'極點 A′',exact:true}).count(),1);
  const before=await page.locator('#objects').innerText();
  await page.locator('#view').selectOption('3d');
  await page.locator('#projection').check();
  await button(page,'俯視').click();
  const sphere=page.locator('#sphere-canvas');
  assert.equal(await sphere.isVisible(),true);
  const camera=()=>page.evaluate(()=>window.__labState.camera);
  const top=await camera();
  assert.equal(top.azimuth,-90);
  assert.equal(top.elevation,90);
  const box=await sphere.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await mouse.move(x,y);await mouse.down();
  await mouse.move(x+40,y+55,{steps:8});await mouse.up();
  assert.ok((await camera()).elevation<90);
  await button(page,'俯視').click();
  assert.deepEqual(await camera(),top);
  assert.equal(await page.locator('#objects').innerText(),before);
}

export async function sheetRotation(page,mouse){
  await page.locator('#view').selectOption('2d');
  const pt=await sheetCoordinates(page);
  const clickAt=async(phi,r)=>{const p=pt(phi,r);await mouse.click(p.x,p.y);};
  const drag=(from,to,button)=>dragSheet(page,mouse,from,to,button);
  const grid=await page.locator('#grid').evaluate(el=>el.outerHTML);
  const confirm=button(page,'確認 φ'),width=(await confirm.boundingBox()).width;
  const hover=pt(30);await mouse.move(hover.x,hover.y);
  assert.match(await page.locator('[data-angle-label="phi"]').textContent(),/φ 30.0°/);
  assert.ok(await page.locator('[data-angle-label="phi"]').evaluate(text=>{
    const circle=text.ownerSVGElement.querySelector('.primitive');
    return text.getBBox().y+text.getBBox().height<circle.cy.baseVal.value-circle.r.baseVal.value;
  }));
  assert.equal((await confirm.boundingBox()).width,width);
  await clickAt(30);
  assert.doesNotMatch(await page.locator('#fixed-reference').textContent(),/順時針|逆時針/);
  assert.match(await page.locator('#instruction').innerText(),/右鍵轉紙/);
  await drag(30,0,'left');
  assert.equal(await sheetRotationDegrees(page),0);
  await drag(30,1.5,'right');
  assert.match(await page.locator('#instruction').innerText(),/右鍵轉紙/);
  await drag(1.5,0.5,'right');
  assert.equal(await sheetRotationDegrees(page),-30);
  assert.doesNotMatch(await page.locator('#fixed-reference').textContent(),/已對準/);
  assert.doesNotMatch(await page.locator('#instruction').innerText(),/已對準/);
  const radius=rho=>215*Math.tan(rho*Math.PI/360);
  const sample=pt(0,radius(60));await mouse.move(sample.x,sample.y);
  assert.equal(await page.locator('[data-angle-label="rho"]').getAttribute('y'),'28');
  await clickAt(0,radius(60));
  assert.match(await page.locator('#objects').innerText(),/φ 30.00° · ρ 60.00°/);
  await clickAt(0);
  await clickAt(0,radius(40));
  assert.equal(await page.locator('[data-pick^="point:"]').count(),2);
  const points=await page.locator('#drawing [data-pole]').evaluateAll(els=>els.map(el=>el.outerHTML));
  const drawing=await page.locator('#work-paper').getAttribute('style');
  await drag(0,-35,'right');
  assert.notEqual(await page.locator('#work-paper').getAttribute('style'),drawing);
  assert.deepEqual(await page.locator('#drawing [data-pole]').evaluateAll(els=>els.map(el=>el.outerHTML)),points);
  assert.equal(await page.locator('#grid').evaluate(el=>el.outerHTML),grid);
  assert.equal(await page.locator('#rotation').count(),0);
  await button(page,'描圖紙歸位').click();
  assert.equal(await sheetRotationDegrees(page),0);
  assert.deepEqual(await page.locator('#drawing [data-pole]').evaluateAll(els=>els.map(el=>el.outerHTML)),points);
  assert.equal(await page.locator('#grid').evaluate(el=>el.outerHTML),grid);
}

async function sheetRotationDegrees(page){
  return page.locator('#work-paper').evaluate(paper=>{
    const rotation=Number(paper.style.transform.match(/rotate\(([\d.-]+)deg\)/)?.[1]??0);
    return Math.round((((rotation+180)%360+360)%360-180)*10)/10;
  });
}

async function sheetCoordinates(page){
  const {a,b,c,d,e,f}=await page.locator('#desk').evaluate(svg=>{
    const {a,b,c,d,e,f}=svg.getScreenCTM();
    return {a,b,c,d,e,f};
  });
  return (phi,radius=215)=>{
    const x=260+radius*Math.cos(phi*Math.PI/180);
    const y=260+radius*Math.sin(phi*Math.PI/180);
    return {x:a*x+c*y+e,y:b*x+d*y+f};
  };
}
async function dragSheet(page,mouse,from,to,button){
  const point=await sheetCoordinates(page),a=point(from),b=point(to);
  await mouse.move(a.x,a.y);await mouse.down({button});
  await mouse.move(b.x,b.y,{steps:12});await mouse.up({button});
}

export async function sheetMouseButtons(page,mouse){
  await page.locator('#view').selectOption('2d');
  const point=await sheetCoordinates(page),a=point(0),b=point(30),c=point(60);
  await mouse.move(a.x,a.y);
  await mouse.down({button:'right'});
  await mouse.move(b.x,b.y);
  await mouse.down({button:'left'});
  await mouse.up({button:'right'});
  const rotation=await sheetRotationDegrees(page);
  await mouse.move(c.x,c.y);
  await mouse.up({button:'left'});
  assert.equal(await sheetRotationDegrees(page),rotation);
  assert.match(await page.locator('#instruction').innerText(),/圓周選 φ/);
  assert.equal(await page.locator('[data-pick^="point:"]').count(),0);
  const start=point(30);
  await mouse.move(start.x,start.y);await mouse.down({button:'left'});
  await mouse.down({button:'right'});await mouse.move(c.x,c.y);
  await mouse.up({button:'right'});await mouse.up({button:'left'});
  assert.equal(await sheetRotationDegrees(page),rotation);
  assert.match(await page.locator('#instruction').innerText(),/沿藍色|右鍵轉紙/);
  assert.equal(await page.locator('[data-pick^="point:"]').count(),0);
}

export async function sheetPalette(page){
  await page.locator('#view').selectOption('2d');
  await page.getByText('精確座標',{exact:true}).click();
  for(let index=0;index<11;index++)await sheetPoint(page,`P${index+1}`,index*20-120,60);
  const colors=()=>page.locator('#drawing [data-pole]').evaluateAll(poles=>poles.map(p=>p.getAttribute('stroke')));
  const initial=await colors();
  assert.equal(new Set(initial.slice(0,10)).size,10);
  assert.equal(initial[10],initial[0]);
  await button(page,'復原').click();
  assert.deepEqual(await colors(),initial.slice(0,10));
  await button(page,'重做').click();
  assert.deepEqual(await colors(),initial);
}

export async function sheetLanguage(page){
  const language=page.locator('#language');
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hant');
  assert.equal(await page.locator('h1').innerText(),'赤平投影作圖');
  await page.getByText('精確座標',{exact:true}).click();
  await sheetPoint(page,'自訂 A',0,45);
  await page.locator('#point-name').fill('Draft name');
  await language.selectOption('en');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.locator('h1').innerText(),'Stereographic Projection');
  assert.equal(await page.locator('#language').getAttribute('aria-label'),'Language');
  assert.equal(await page.locator('#point-name').evaluate(e=>e.value),'Draft name');
  assert.equal(await page.locator('[data-pick="point:P1"] strong').textContent(),'自訂 A');
  assert.equal(await page.locator('[data-pick="point:P1"]').getAttribute('aria-pressed'),'true');
  await button(page,'Small circle').click();
  assert.match(await page.locator('#instruction').innerText(),/Select a center point/);
  await sheetPick(page,'point','P1');
  await button(page,'Add Small Circle').click();
  assert.match(await page.locator('[data-pick="circle:2"]').innerText(),/40° locus/);
  assert.match(await page.locator('[data-curve-label="construction-2"]').textContent(),/40° locus/);
  await language.selectOption('zh-Hant');
  assert.equal(await page.locator('h1').innerText(),'赤平投影作圖');
  assert.match(await page.locator('[data-pick="circle:2"]').innerText(),/固定角 40°/);
  assert.equal(await page.locator('[data-pick="point:P1"]').count(),1);
}
export async function sheetAntipoleAsPoint(page){
  await page.locator('#view').selectOption('2d');
  await page.getByText('精確座標',{exact:true}).click();
  await sheetPoint(page,'A',24,44);
  await sheetPoint(page,'B',-32,74);
  assert.equal(await page.locator('#rho').getAttribute('max'),'90');
  await button(page,'Antipole').click();
  await sheetPick(page,'point','P1');
  const point=name=>page.getByRole('button',{name:`極點 ${name}`,exact:true});
  assert.equal(await point('A′').count(),1);
  assert.equal(await point('A′').getAttribute('fill'),'#fff');
  const center=name=>point(name).locator('circle').first().evaluate(el=>[
    Number(el.getAttribute('cx')),Number(el.getAttribute('cy'))
  ]);
  const [a,b]=await Promise.all([center('A'),center('A′')]);
  for(let i=0;i<2;i++)assert.ok(Math.abs(a[i]+b[i]-520)<1e-8);

  await button(page,'大圓').click();
  await point('A′').locator('.point-label-target').click();
  assert.match(await page.locator('#instruction').innerText(),/已選 A′/);
  await point('B').locator('.point-label-target').click();
  await expectCircle();
  await button(page,'量角').click();
  await sheetPick(page,'circle',4);
  await sheetPick(page,'point','P3');
  await sheetPick(page,'point','P2');
  assert.match(await page.locator('#message').innerText(),/A′ 和 B 夾角為 124\.9°/);
  assert.ok(await page.locator('.angle-arc').count()>0);
  await button(page,'刪除 A').click();
  assert.equal(await point('A′').count(),1);
  assert.match(await page.locator('[data-pick="point:P3"]').innerText(),/A′/);
  await expectCircle();

  async function expectCircle(){
    assert.match(await page.locator('[data-pick="circle:4"]').innerText(),/大圓 · A′、B/);
    assert.ok(await page.locator('[data-curve="construction-4"]').count()>0);
    assert.equal(await page.locator('[data-curve="construction-4"][stroke-dasharray]').count(),0);
    assert.equal(await page.locator('.angle-arc[stroke-dasharray]').count(),0);
  }
}
