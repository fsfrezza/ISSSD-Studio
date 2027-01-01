import {importJapan,japanCalls,extras,sampleJapan} from '../src/core/deluxe-japan-audio.mjs';
import {decodeBrrPreview} from '../src/core/deluxe-sounds.mjs';
import {japanGloss} from '../src/core/deluxe-japan-gloss.mjs';

export function installJapanAudio(getProject,play,stop){
 const panel=document.querySelector('[data-panel="sounds"]');
 if(!panel)return ()=>{};
 const root=document.createElement('div');
 root.id='japanAudio';
 panel.prepend(root);
 root.innerHTML=`<details class="card" open><summary>Vozes de Fighting Eleven <span>ROM japonesa</span></summary>
 <div class="card-body"><p class="help">Selecione a ROM japonesa original uma vez. O editor guarda as falas no projeto e gera uma ROM de 4 MB quando alguma opção japonesa está ativa.</p>
 <div class="file-actions"><label>Fonte japonesa <input type="file" accept=".sfc,.smc" data-import></label>
 <button type="button" data-remove>Remover vozes japonesas</button></div><p role="status" data-status></p>
 <div class="menu-grid">
 <fieldset><legend>Narração</legend>
 <label>Voz principal <select data-narration><option value="off">Atual · original ou personalizada</option><option value="on">Japonesa · Fighting Eleven</option></select></label>
 <p class="help">A opção japonesa substitui as chamadas de jogo na exportação. Para ouvir o Galvão, FB96 ou as trocas individuais, use a voz atual.</p>
 <label>Fala <select data-call></select></label><button type="button" data-hear>Ouvir narração</button></fieldset>
 <fieldset><legend>Comentários</legend>
 <label>Voz adicional <select data-comments><option value="off">Sem comentários adicionais</option><option value="on">Japonesa · Fighting Eleven</option></select></label>
 <p class="help">Funciona com qualquer voz principal. Inclui perguntas e respostas em japonês. Desativada por padrão.</p>
 <label>Fala <select data-answer></select></label><button type="button" data-preview>Ouvir comentário</button></fieldset></div>
 <button type="button" data-stop>Parar prévia</button></div></details>`;
 const el=k=>root.querySelector('[data-'+k+']');
 const msg=s=>el('status').textContent=s;
 const main=[383,448,449,450,451,452,467,468,469];
 for(const [k,list] of [['call',[...new Set([...japanCalls.slice(1),...main])]],['answer',extras.filter(id=>!main.includes(id))]]){
  for(const id of [...list].sort((a,b)=>a-b))el(k).add(new Option(id+' · '+(japanGloss[id]??'Fala japonesa'),String(id)));
 }
 function render(){
  const p=getProject(),pack=p?.changes.japaneseAudio;
  el('import').disabled=!p;
  for(const k of ['comments','narration','call','answer','preview','hear','remove','stop'])el(k).disabled=!pack;
  for(const k of ['comments','narration'])el(k).value=pack?.[k]?'on':'off';
  msg(pack?'Vozes disponíveis neste projeto.':'Carregue Fighting Eleven para liberar as duas opções.');
 }
 el('import').onchange=async()=>{
  const p=getProject(),file=el('import').files[0];
  if(!file||!p)return;
  try{
   const pack=importJapan(new Uint8Array(await file.arrayBuffer()));
   if(p!==getProject())return;
   const old=p.changes.japaneseAudio;
   if(old){pack.narration=old.narration;pack.comments=old.comments;}
   p.changes.japaneseAudio=pack;render();
  }catch(err){msg(err.message);}finally{el('import').value='';}
 };
 el('remove').onclick=()=>{stop();delete getProject().changes.japaneseAudio;render();};
 for(const k of ['comments','narration'])el(k).onchange=()=>{
  stop();getProject().changes.japaneseAudio[k]=el(k).value==='on';
  msg('Seleção atualizada. Salve o projeto ou gere a ROM.');
 };
 el('stop').onclick=stop;
 for(const [btn,k] of [['hear','call'],['preview','answer']])el(btn).onclick=async()=>{
  try{
   const data=sampleJapan(getProject().changes.japaneseAudio,Number(el(k).value)).slice(2);
   // The DSP saturates out-of-range shifts. Approximate that behaviour
   // only in the audition buffer, leaving the original BRR intact.
   for(let i=0;i+8<data.length;i+=9)if(data[i]>>4>12){
    data[i]=(data[i]&15)|0xc0;
    for(let j=i+1;j<i+9;j++)data[j]=(data[j]&128?240:0)|(data[j]&8?15:0);
   }
   await play(decodeBrrPreview(data));
  }catch(err){msg(err.message);}
 };
 return render;
}
