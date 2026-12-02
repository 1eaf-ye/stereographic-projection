import { test, expect } from '@playwright/test';
// @ts-expect-error plain JS scenarios intentionally shared with the CUA runtime
import { sheetZoneAndFace, sheetObjects, sheetRotation, sheetMouseButtons, sheetPalette, sheetLanguage } from '../browser-flows.mjs';
for(const [name,flow] of Object.entries({sheetZoneAndFace,sheetObjects,sheetRotation,sheetMouseButtons,sheetPalette,sheetLanguage})){
  test(name,async({page})=>{
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/');
    await flow(page,page.mouse);
    expect(errors).toEqual([]);
  });
}
test('touch preview confirms a point and layout fits',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try{
    const page=await context.newPage();
    await page.goto('http://127.0.0.1:5173/');
    await page.locator('#view').selectOption('2d');
    await page.locator('[data-phi-tick="0"]').tap();
    await expect(page.locator('[data-pick^="point:"]')).toHaveCount(0);
    await page.getByRole('button',{name:'確認 φ'}).tap();
    await page.locator('[data-rho-tick="60"]').tap();
    await expect(page.locator('[data-pick^="point:"]')).toHaveCount(0);
    await page.getByRole('button',{name:'確認 ρ'}).tap();
    await expect(page.locator('#objects')).toContainText('ρ 60.00°');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  } finally { await context.close(); }
});
