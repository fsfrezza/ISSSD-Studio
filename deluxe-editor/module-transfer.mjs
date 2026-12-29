import {DELUXE_MODULES,exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';

export function installModuleTransfer({document,getProject,getFile,validate,commit,onStatus,urlApi=URL}){
 const controls=[];let busy=false;
 const refresh=()=>{for(const {input,importButton,exportButton} of controls)input.disabled=importButton.disabled=exportButton.disabled=busy||!getProject()||!getFile();};
 for(const panel of document.querySelectorAll('[data-panel]')){
  const scope=panel.dataset.panel,m=DELUXE_MODULES[scope];if(!m)continue;
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
  const root=el('div'),label=el('strong','Importação e exportação'),actions=el('div'),input=el('input'),importButton=el('button','Importar '+m.label),exportButton=el('button','Exportar '+m.label),link=el('a','Baixar arquivo'),feedback=el('small');let url=null;
  root.className='module-transfer card';actions.className='module-transfer-actions';input.type='file';input.accept=m.extension+',application/json';input.hidden=true;importButton.type=exportButton.type='button';feedback.setAttribute('role','status');feedback.textContent='Arquivo '+m.extension+' · a importação substitui somente os dados desta área, inclusive valores originais.';
  link.hidden=true;actions.append(importButton,exportButton,link,input);root.append(label,actions,feedback);panel.prepend(root);controls.push({input,importButton,exportButton});
  const status=message=>{feedback.textContent=message;onStatus(message);};
  exportButton.onclick=()=>{try{const p=getProject();if(!p)return;const data=exportDeluxeModule(p,scope);if(url)urlApi.revokeObjectURL(url);url=urlApi.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));link.href=url;link.download='Deluxe-'+scope+m.extension;link.textContent='Baixar '+link.download;link.hidden=false;try{link.click();}catch{}status(m.label+': arquivo preparado. Se não baixar automaticamente, use o link.');}catch(error){status('Exportação não realizada: '+error.message);}};
  importButton.onclick=()=>input.click();
  input.onchange=async()=>{
   const f=input.files[0],current=getProject(),rom=getFile();if(!f||!current||!rom||busy)return;
   busy=true;refresh();const snapshot=JSON.stringify(current);
   try{
    status('Validando '+m.label+'…');
    if(f.size>100*1024*1024)throw Error('Arquivo excede 100 MB.');
    const payload=JSON.parse(await f.text()),next=importDeluxeModule(current,scope,payload);
    await validate(rom,next);
    if(current!==getProject()||rom!==getFile()||snapshot!==JSON.stringify(current))throw Error('O projeto mudou durante a validação. Repita a importação.');
    commit(next);status(m.label+': importação concluída. Salve o projeto para gravar as alterações.');
   }catch(error){status('Importação não realizada: '+error.message);}
   finally{input.value='';busy=false;refresh();}
  };
 }
 document.addEventListener('deluxe:editor-ready',refresh);refresh();
 return {refresh};
}
