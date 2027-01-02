import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const runner=fileURLToPath(new URL('./diagnostics/native_preview.py',import.meta.url));
const scenes=new Set(['password','defeat','victory','menu','bracket','group','main-menu','open-game','participants','teams','handicap','stadium','prematch','announcement','scenarios','penalty-match','training-menu','training-options','training-start','options']);
export const NATIVE_PREVIEW_BYTES=0x800000;
export function previewRequest(url){
 const scene=url.searchParams.get('scene'),phase=url.searchParams.get('phase')??'0';
 if(!scenes.has(scene)||! /^[0-3]$/.test(phase))throw Error('Tela ou fase inválida.');
 return {scene,phase};
}
export function parseNativePreview(output){
 const line=output.split(/\r?\n/).find(l=>l.startsWith('ISSSD_PREVIEW_JSON:'));
 if(!line)throw Error('O emulador não retornou um quadro.');
 const result=JSON.parse(line.slice('ISSSD_PREVIEW_JSON:'.length));
 if(!scenes.has(result.scene)||!Array.isArray(result.frames)||!result.frames.length||result.frames.length>128||result.frames.some(f=>!Number.isInteger(f.frame)||typeof f.png!=='string'||!f.png.startsWith('iVBORw0KGgo')))throw Error('Resposta de prévia inválida.');
 return result;
}
export function createNativePreviewHandler({core=process.env.ISSSD_SNES_CORE,python=process.env.ISSSD_PYTHON||(process.platform==='win32'?'python':'python3'),timeout=120000}={}){
 let busy=false;
 function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
 return async (req,res,url)=>{
  if(url.pathname!=='/api/native-preview')return false;
  if(req.headers.origin&&req.headers.origin!==('http://'+req.headers.host)){json(res,403,{error:'Origem não autorizada.'});return true;}
  if(req.method==='GET'){json(res,200,{available:!!core&&fs.existsSync(core),busy});return true;}
  if(req.method!=='POST'){json(res,405,{error:'Método inválido.'});return true;}
  if(!core||!fs.existsSync(core)){json(res,503,{error:'Configure ISSSD_SNES_CORE com o núcleo Snes9x libretro local.'});return true;}
  if(busy){json(res,409,{error:'Já existe uma captura nativa em andamento.'});return true;}
  let options;
  try{options=previewRequest(url);if(req.headers['content-type']!=='application/octet-stream'||![NATIVE_PREVIEW_BYTES/4,NATIVE_PREVIEW_BYTES/2,NATIVE_PREVIEW_BYTES].includes(Number(req.headers['content-length'])))throw Error('Envie somente a ROM compilada de 2, 4 ou 8 MB.');}
  catch(e){json(res,400,{error:e.message});return true;}
  busy=true;
  let child;
  try{
   const chunks=[];let total=0;
   for await(const chunk of req){total+=chunk.length;if(total>NATIVE_PREVIEW_BYTES)throw Error('ROM acima do limite.');chunks.push(chunk);}
   if(total!==Number(req.headers['content-length']))throw Error('ROM incompleta.');
   const result=await new Promise((resolve,reject)=>{
    child=spawn(python,[runner,'--core',core,'--scene',options.scene,'--phase',options.phase],{stdio:['pipe','pipe','pipe'],windowsHide:true});
    const timer=setTimeout(()=>{child.kill();reject(Error('Tempo limite da captura atingido.'));},timeout);
    const abort=()=>child.kill();res.once('close',abort);
    let out='',err='';
    child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
    child.stdout.on('data',s=>{out+=s;if(out.length>16*1024*1024){child.kill();reject(Error('Captura acima do limite.'));}});
    child.stderr.on('data',s=>{err=(err+s).slice(-4000);});
    child.stdin.on('error',()=>{});
    child.on('error',e=>{clearTimeout(timer);res.off('close',abort);reject(e);});
    child.on('close',code=>{clearTimeout(timer);res.off('close',abort);if(code!==0){reject(Error('Captura não concluída: '+(err.trim().split('\n').at(-1)||code)));return;}try{resolve(parseNativePreview(out));}catch(e){reject(e);}});
    child.stdin.end(Buffer.concat(chunks));
   });
   if(!res.destroyed)json(res,200,result);
  }catch(e){if(!res.destroyed)json(res,422,{error:e.message});}
  finally{busy=false;}
  return true;
 };
}
