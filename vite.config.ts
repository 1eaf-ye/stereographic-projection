import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
export default defineConfig(({mode})=>({
  base: './',
  server: { watch: { ignored: ['**/tmp/**','**/release/**','**/.npm-cache/**','**/.browser-cache/**'] } },
  plugins:[{name:'retain-three-license',generateBundle(){this.emitFile({type:'asset',fileName:'THIRD-PARTY-LICENSES.txt',source:'Three.js 0.181.1\n\n'+readFileSync('node_modules/three/LICENSE','utf8')});}}],
  build: {
    target:'es2022',
    modulePreload:mode==='portable'?false:undefined,
    rollupOptions:{output:mode==='portable'?{inlineDynamicImports:true}:{manualChunks:{three:['three']}}}
  }
}));
