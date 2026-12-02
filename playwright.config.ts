import {defineConfig} from '@playwright/test';
const webkit=process.env.PLAYWRIGHT_WEBKIT==='1';
const port=process.env.PLAYWRIGHT_PORT??'5173';
const baseURL=`http://127.0.0.1:${port}`;
export default defineConfig({
  testDir:'tests/e2e',fullyParallel:false,workers:1,timeout:60000,
  reporter:[['list'],['html',{open:'never'}]],
  use:{baseURL,viewport:{width:1440,height:1000},screenshot:'only-on-failure',trace:'retain-on-failure',
    launchOptions:process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}},
  webServer:{command:`npm run dev -- --port ${port} --strictPort`,url:baseURL,reuseExistingServer:!process.env.CI},
  projects:webkit?[{name:'webkit',testMatch:'**/sheet.spec.ts',use:{browserName:'webkit'}}]:[{name:'chromium',use:{browserName:'chromium'}}]
});
