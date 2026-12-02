import { test, expect } from '@playwright/test';
// @ts-expect-error plain JS scenarios intentionally shared with the CUA runtime
import { sheetZoneAndFace, sheetObjects, sheetRotation, sheetMouseButtons, sheetPalette, sheetLanguage, sheetAntipoleAsPoint } from '../browser-flows.mjs';
for(const [name,flow] of Object.entries({sheetZoneAndFace,sheetObjects,sheetRotation,sheetMouseButtons,sheetPalette,sheetLanguage,sheetAntipoleAsPoint})){
  test(name,async({page})=>{
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/');
    await flow(page,page.mouse);
    expect(errors).toEqual([]);
  });
}
for(const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1024,768]]){
test(`touch plots an off-axis point and layout fits at ${width} × ${height}`,async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,viewport:{width,height},hasTouch:true,isMobile:true});
  try{
    const page=await context.newPage();
    await page.goto('/');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.locator('#view').selectOption('2d');
    const grid=await page.locator('#grid').innerHTML();
    await page.locator('[data-phi-tick="90"]').tap();
    await expect(page.locator('[data-pick^="point:"]')).toHaveCount(0);
    await page.getByRole('button',{name:'確認 φ'}).tap();
    const turn=page.getByRole('slider',{name:'描圖紙旋轉'});
    await expect(turn).toHaveAttribute('step','0.5');
    const range=await turn.boundingBox();
    await turn.tap({position:{x:range!.width/4,y:range!.height/2}});
    expect(Number(await turn.inputValue())).toBeLessThan(-45);
    await turn.fill('-90');
    await expect(page.locator('#paper-turn-value')).toHaveText('-90.0°');
    expect(await page.locator('#grid').innerHTML()).toBe(grid);
    const labels=await page.locator('#desk').evaluate(svg=>{
      const phi=[...svg.querySelectorAll<SVGTextElement>('.phi-label')].find(el=>el.textContent==='90°')!;
      const axis=[...svg.querySelectorAll<SVGTextElement>('.axis-label')].find(el=>el.textContent==='100')!;
      const tick=svg.querySelector<SVGCircleElement>('[data-rho-tick="60"]')!;
      const label=[...svg.querySelectorAll<SVGTextElement>('.rho-tick-label')].find(el=>el.textContent==='60°')!;
      const circle=svg.querySelector<SVGCircleElement>('.primitive')!;
      const matrix=axis.getScreenCTM()!;
      const {x,y,width,height}=label.getBBox();
      return {
        upright:Math.abs(matrix.b)<1e-6&&Math.abs(matrix.c)<1e-6,
        phiAtRight:Math.abs(phi.y.baseVal.getItem(0).value-circle.cy.baseVal.value)<0.1
          &&phi.x.baseVal.getItem(0).value>circle.cx.baseVal.value+circle.r.baseVal.value,
        axisAtRight:Math.abs(axis.y.baseVal.getItem(0).value-circle.cy.baseVal.value)<0.1
          &&axis.x.baseVal.getItem(0).value>phi.x.baseVal.getItem(0).value
          &&axis.getAttribute('text-anchor')==='middle',
        rhoAboveTick:y+height<tick.cy.baseVal.value
          &&Math.abs(x+width/2-tick.cx.baseVal.value)<2,
      };
    });
    expect(labels).toEqual({upright:true,phiAtRight:true,axisAtRight:true,rhoAboveTick:true});

    await page.locator('[data-rho-tick="60"]').tap();
    await expect(page.locator('[data-pick^="point:"]')).toHaveCount(0);
    await page.getByRole('button',{name:'確認 ρ'}).tap();
    await expect(page.locator('#objects')).toContainText('φ 90.00° · ρ 60.00°');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  } finally { await context.close(); }
});
}
