import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {build} from 'vite';
const root=resolve('.'),pkg=JSON.parse(await readFile('package.json','utf8'));
const version=pkg.version,prefix=`crystal-stereographic-lab-${version}`;
const digest=data=>createHash('sha256').update(data).digest('hex');
async function walk(dir){const files=[];for(const item of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){const path=join(dir,item.name);if(item.isSymbolicLink())throw Error(`No symlinks in release: ${path}`);if(item.isDirectory())files.push(...await walk(path));else files.push(path);}return files;}
const roots=['src','docs','tests','tools','.github'];
const rootFiles=['AGENTS.md','SPEC.md','PLAN.md','STATUS.md','README.md','NOTICE.md','LICENSE','.gitignore','.npmrc','package.json','package-lock.json','tsconfig.json','vite.config.ts','vitest.config.ts','playwright.config.ts','index.html'];
const files=[...rootFiles,...(await Promise.all(roots.map(walk))).flat()].sort();
const source=[];
for(const path of files){const name=relative(root,resolve(path)).replaceAll('\\','/');if(/\.pdf$|(^|\/)tmp\/|node_modules|\.npm-cache|page-\d+\.png/i.test(name))throw Error(`Excluded source asset: ${name}`);source.push({name,data:await readFile(path)});}
const website=[];for(const path of await walk('dist'))website.push({name:relative('dist',path).replaceAll('\\','/'),data:await readFile(path)});
website.push({name:'serve.mjs',data:await readFile('tools/serve.mjs')},{name:'LICENSE',data:await readFile('LICENSE')},{name:'NOTICE.md',data:await readFile('NOTICE.md')},{name:'START-HERE.txt',data:Buffer.from('晶體赤平投影 v'+version+'\n需要 Node.js 22.12 以上。在此資料夾執行 node serve.mjs，開啟 http://127.0.0.1:4173/。不要雙擊 HTML。\n案例與第三方授權範圍見 NOTICE.md。\n','utf8')});
// Store-mode ZIP with fixed timestamp/order. No extra package or external archiver.
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(data){let crc=0xffffffff;for(const b of data)crc=table[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function zip(entries){const local=[],central=[];let offset=0;const date=((2026-1980)<<9)|(11<<5)|11;
  for(const {name,data} of entries.sort((a,b)=>a.name.localeCompare(b.name,'en'))){const fn=Buffer.from(name),crc=crc32(data),h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(date,12);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(fn.length,26);local.push(h,fn,data);
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(date,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(fn.length,28);c.writeUInt32LE(offset,42);central.push(c,fn);offset+=h.length+fn.length+data.length;
  }
  const cb=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cb.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...local,cb,end]);
}
async function portableHtml() {
  const built=await build({mode:'portable',build:{write:false}});
  if(Array.isArray(built)||!('output' in built))throw new Error('Expected one portable build');
  const chunks=built.output.filter(file=>file.type==='chunk');
  const entry=chunks[0];
  if(chunks.length!==1||entry.imports.length||entry.dynamicImports.length)throw new Error('Portable build has external scripts');
  const assets=new Map(built.output.filter(file=>file.type==='asset').map(file=>[file.fileName,String(file.source)]));
  let html=assets.get('index.html');
  if(!html)throw new Error('Portable build is missing index.html');
  const script=/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/;
  if(!script.test(html))throw new Error('Portable HTML is missing its entry script');
  html=html.replace(script,()=>'<script type="module">'+entry.code.replace(/<\/script/gi,'<\\/script')+'</script>');
  html=html.replace(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/g,(_,href)=>{
    const css=assets.get(href.replace(/^\.\//,''));
    if(css===undefined)throw new Error('Missing stylesheet '+href);
    return '<style>'+css.replace(/<\/style/gi,'<\\/style')+'</style>';
  });
  const license=await readFile('LICENSE','utf8');
  const thirdParty=assets.get('THIRD-PARTY-LICENSES.txt')??'';
  return Buffer.from(html.replace('</head>',()=>`<!-- ${prefix}\n${(license+'\n\n'+thirdParty).replace(/-->/g,'-- >')}\n-->\n</head>`),'utf8');
}
await mkdir('release',{recursive:true});
const portableName=`Stereographic-Projection-${version}.html`;
const portable=await portableHtml();
await writeFile(join('release',portableName),portable);
const artifacts=[{name:portableName,bytes:portable.length,sha256:digest(portable)}];
for(const [suffix,entries] of [['source',source],['site',website]]){const name=`${prefix}-${suffix}.zip`,data=zip(entries);await writeFile(join('release',name),data);artifacts.push({name,bytes:data.length,sha256:digest(data)});}
const manifest={version,buildEnvironment:{node:process.version},artifacts,sourceFiles:source.map(f=>({path:f.name,sha256:digest(f.data)})),websiteFiles:website.map(f=>({path:f.name,sha256:digest(f.data)}))};
await writeFile('release/manifest.json',JSON.stringify(manifest,null,2)+'\n');await writeFile('release/SHA256SUMS.txt',artifacts.map(a=>`${a.sha256}  ${a.name}`).join('\n')+'\n');
console.log(JSON.stringify({version,artifacts,sourceFileCount:source.length,websiteFileCount:website.length},null,2));
