// Zero-dependency static server for an extracted site archive. No student data.
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,dirname,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(process.argv[2]??dirname(fileURLToPath(import.meta.url)));
const port=Number(process.env.PORT??4173);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
http.createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method??'')){res.writeHead(405);res.end();return;}
    let urlPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(urlPath.endsWith('/'))urlPath+='index.html';
    const file=resolve(root,'.'+urlPath);
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
    const info=await stat(file);if(!info.isFile())throw Error('not a file');
    res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:await readFile(file));
  }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('找不到檔案');}
}).listen(port,'127.0.0.1',()=>console.log(`Static site: http://127.0.0.1:${port}/\nRoot: ${root}\nPress Ctrl+C to stop.`));
