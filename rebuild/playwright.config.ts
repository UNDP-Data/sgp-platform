import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const chrome=process.env.SGP_TEST_BROWSER||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export default defineConfig({
 testDir:'./e2e',fullyParallel:false,workers:1,timeout:60000,
 reporter:[['list'],['json',{outputFile:'test-results/core-results.json'}]],
 use:{baseURL:'http://127.0.0.1:5183',viewport:{width:1440,height:1000},launchOptions:existsSync(chrome)?{executablePath:chrome}:undefined,trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:[
  {cwd:process.cwd(),command:'node --import tsx rebuild/e2e/server.ts',url:'http://127.0.0.1:8793/api/core/health',reuseExistingServer:false},
  {cwd:process.cwd(),command:'SGP_BACKEND_URL=http://127.0.0.1:8793 npx vite --host 127.0.0.1 --port 5183 --strictPort',url:'http://127.0.0.1:5183',reuseExistingServer:false}
 ]
});
