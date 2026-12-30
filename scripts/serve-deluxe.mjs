import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createNativePreviewHandler} from './deluxe-native-preview-server.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.ISSSD_DELUXE_PORT||4174);
const nativePreview=createNativePreviewHandler();
http.createServer(async(req,res)=>{
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);res.end();return;}
  if(await nativePreview(req,res,new URL(req.url,'http://localhost')))return;
  if(pathname==='/')pathname='/deluxe-editor/index.html';
  if(!pathname.startsWith('/deluxe-editor/')&&!pathname.startsWith('/src/core/')){res.writeHead(404);res.end();return;}
  const target=path.resolve(root,'.'+pathname);
  if(!target.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  fs.readFile(target,(error,data)=>{
    if(error){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':target.endsWith('.html')?'text/html; charset=utf-8':target.endsWith('.css')?'text/css; charset=utf-8':target.endsWith('.json')?'application/json; charset=utf-8':target.endsWith('.png')?'image/png':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(data);
  });
}).listen(port,'127.0.0.1',()=>console.log(`ISSSD Studio · Deluxe: http://127.0.0.1:${port}/`));
