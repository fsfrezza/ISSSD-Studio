// Keep saving editable project drafts independent of ROM patch validation.
// The builder remains strict; generation never silently drops a failing change.
export function serializeProjectDraft(project){
 if(!project||project.schema!=='isssd-deluxe-project-v1'||project.version!==1||!project.base?.sha256||!project.changes||typeof project.changes!=='object'||Array.isArray(project.changes))throw Error('Abra um projeto Deluxe válido antes de salvar.');
 return JSON.stringify(project,null,2);
}
export function installProjectFileActions({saveButton,exportButton,downloadLink,feedback,getProject,getFile,build,prepareProject=()=>{},describeResult=()=>'',onStatus=()=>{},doc=globalThis.document,urlApi=URL}){
 let busy=false,objectUrl=null;
 function report(message,kind='info'){
  feedback.textContent=message;feedback.dataset.kind=kind;onStatus(message);
 }
 function clearDownload(){
  if(objectUrl)urlApi.revokeObjectURL(objectUrl);
  objectUrl=null;downloadLink.hidden=true;downloadLink.removeAttribute('href');
 }
 function offer(data,name,type){
  const next=urlApi.createObjectURL(new Blob([data],{type}));
  clearDownload();objectUrl=next;downloadLink.href=next;downloadLink.download=name;downloadLink.textContent='Baixar '+name;downloadLink.hidden=false;
  // A real, visible fallback stays available if the browser blocks automatic download.
  try{downloadLink.click();}catch{/* direct user click remains available */}
 }
 function ready(){
  saveButton.disabled=!getProject();exportButton.disabled=!getProject()||!getFile()||busy;
 }
 saveButton.onclick=()=>{
  try{
   const project=getProject();if(!project)throw Error('Abra uma ROM ou projeto primeiro.');
   const draft=structuredClone(project);
   offer(serializeProjectDraft(draft),'Deluxe.issdproj','application/json');
   report('Projeto preparado para download. Se não iniciar automaticamente, use o link. A validação da ROM é feita em Gerar ROM.','success');
  }catch(error){report('Não foi possível salvar o projeto: '+error.message,'error');}
 };
 exportButton.onclick=async()=>{
  if(busy)return;
  const file=getFile(),project=getProject();if(!file||!project){report('Abra uma ROM original e um projeto antes de gerar a ROM.','error');return;}
  busy=true;ready();clearDownload();
  const started=Date.now(),label=exportButton.textContent;
  const elapsed=()=>Math.floor((Date.now()-started)/1000);
  const progress=()=>{exportButton.textContent='Gerando ROM… '+elapsed()+' s';};
  progress();
  const timer=setInterval(progress,1000);
  report('Gerando ROM com as alterações atuais. Você pode continuar usando o editor.');
  try{
   const snapshot=structuredClone(project);prepareProject(snapshot);
   const result=await build(file,snapshot);
   if(getFile()!==file||getProject()!==project){report('O projeto foi trocado durante a geração. Gere novamente.','error');return;}
   offer(result.rom,'Deluxe-editado.'+(snapshot.base.headerSize?'smc':'sfc'),'application/octet-stream');
   report('Arquivo pronto em '+elapsed()+' s · '+result.rom.byteLength.toLocaleString('pt-BR')+' bytes. '+describeResult(result,snapshot)+' Alterações feitas durante a geração ficam para a próxima ROM. Se não baixar automaticamente, use o link.','success');
  }catch(error){report('Não foi possível gerar a ROM: '+error.message+' Seu projeto pode ser salvo normalmente.','error');}
  finally{clearInterval(timer);exportButton.textContent=label;busy=false;ready();}
 };
 doc?.defaultView?.addEventListener('pagehide',event=>{if(!event.persisted)clearDownload();});
 return {ready,clearDownload,report};
}
