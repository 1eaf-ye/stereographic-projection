import { test,expect } from '@playwright/test';
// @ts-expect-error plain JS scenarios intentionally shared with the CUA runtime
import {exploration,greatPractice,constraintCases,constraintPractice,interfaceCleanup,freeDrawing,drawingEdges,readingLesson,zoneAndAntipole,linkedLoci,guideQuadrants,angleOriginAndTopView} from '../browser-flows.mjs';
for(const [name,flow] of Object.entries({exploration,greatPractice,constraintCases,constraintPractice,interfaceCleanup,freeDrawing,drawingEdges,readingLesson,zoneAndAntipole,linkedLoci,guideQuadrants,angleOriginAndTopView})){
  test(name,async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/tests/legacy-lab.html');await flow(page);expect(errors).toEqual([]);});
}
test('mobile layout and touch point drag',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();await page.goto('http://127.0.0.1:5173/tests/legacy-lab.html');
  await page.getByLabel('極距 ρ 精確輸入',{exact:true}).fill('42');
  await page.getByLabel('極距 ρ 精確輸入',{exact:true}).press('Tab');
  await page.getByRole('button',{name:'↖ 選取',exact:true}).click();
  await page.getByRole('button',{name:'2D 作圖',exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const point=page.locator('[data-pole="A"] circle[r="6"]');await point.scrollIntoViewIfNeeded();const box=await point.boundingBox();
  expect(box).not.toBeNull();
  const cdp=await context.newCDPSession(page);const x=box!.x+box!.width/2,y=box!.y+box!.height/2;
  const before=await page.locator('#readout').innerText();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-20,y:y+20}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  expect(await page.locator('#readout').innerText()).not.toEqual(before);
  await context.close();
});

test('right mouse rotates paper without changing directions',async({page})=>{
  await page.goto('/tests/legacy-lab.html');await page.getByLabel('標點 φ 精確輸入',{exact:true}).fill('30');await page.getByLabel('標點 ρ 精確輸入',{exact:true}).fill('60');
  await page.getByRole('button',{name:'以輸入值標點',exact:true}).click();await page.getByRole('button',{name:'↖ 選取',exact:true}).click();
  const desk=page.locator('#desk');await desk.scrollIntoViewIfNeeded();const box=(await desk.boundingBox())!;
  const before=await page.locator('#readout').innerText();
  await page.mouse.move(box.x+box.width*.85,box.y+box.height*.5);await page.mouse.down({button:'right'});
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.85,{steps:20});await page.mouse.up({button:'right'});
  expect(Number(await page.getByLabel('圖紙旋轉角度',{exact:true}).inputValue())).toBeCloseTo(90,0);
  expect(await page.locator('#readout').innerText()).toBe(before);
});

test('touch previews phi and rho before explicit confirmation',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
  await page.goto('http://127.0.0.1:5173/tests/legacy-lab.html');await page.getByRole('button',{name:'2D 作圖',exact:true}).click();
  await page.locator('[data-phi-tick="0"]').tap();expect(await page.locator('[data-action="confirm-phi"]').isEnabled()).toBe(true);
  expect(await page.locator('#result-list .construction-row').count()).toBe(0);await page.locator('[data-action="confirm-phi"]').tap();
  await page.locator('[data-rho-tick="60"]').tap();expect(await page.locator('#result-list .construction-row').count()).toBe(0);
  await page.locator('[data-action="confirm-rho"]').tap();expect(await page.locator('#result-list').innerText()).toContain('ρ 60.00°');await context.close();
});
