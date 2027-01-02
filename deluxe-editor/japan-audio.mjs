import {importJapan,japanCalls,narrationIds,commentIds,selectedJapan,sampleJapan} from '../src/core/deluxe-japan-audio.mjs';
import {decodeBrrPreview} from '../src/core/deluxe-sounds.mjs';
import {japanGloss} from '../src/core/deluxe-japan-gloss.mjs';

export function installJapanAudio(getProject,play,stop){
 const panel=document.querySelector('[data-panel="sounds"]');
 if(!panel)return ()=>{};
 const root=document.createElement('div');
 root.id='japanAudio';
 panel.prepend(root);
 root.innerHTML=`<details class="card" open><summary>Vozes de Fighting Eleven <span>ROM japonesa</span></summary>
 <div class="card-body"><p class="help">Selecione a ROM japonesa original uma vez. A biblioteca fica nesta sessão. Só as seções ativadas são salvas no projeto. A ROM gerada com vozes japonesas terá 4 MB ou, se faltar espaço, 8 MB para uso no Snes9x.</p>
 <div class="file-actions"><label>Fonte japonesa <input type="file" accept=".sfc,.smc" data-import></label>
 <button type="button" data-remove>Limpar biblioteca e desativar vozes</button></div><p role="status" data-status></p>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px">
 <fieldset style="min-width:0;display:grid;gap:10px;align-content:start"><legend>Narração</legend>
 <label>Voz principal <select style="width:100%;min-width:0;max-width:100%" data-narration><option value="off">Atual · original ou personalizada</option><option value="on">Japonesa · Fighting Eleven</option></select></label>
 <p class="help">A opção japonesa substitui as chamadas de jogo na exportação. Para ouvir o Galvão, FB96 ou as trocas individuais, use a voz atual.</p>
 <label>Chamada do Deluxe <select style="width:100%" data-slot></select></label>
 <label>Áudio japonês <select style="width:100%;min-width:0;max-width:100%" data-call></select></label><button type="button" data-hear>Ouvir narração</button>
 <button type="button" data-assign>Ativar narração japonesa e aplicar a esta chamada</button>
 <button type="button" data-default>Restaurar chamada japonesa padrão</button></fieldset>
 <fieldset style="min-width:0;display:grid;gap:10px;align-content:start"><legend>Comentários</legend>
 <label>Voz adicional <select style="width:100%;min-width:0;max-width:100%" data-comments><option value="off">Sem comentários adicionais</option><option value="on">Japonesa · Fighting Eleven</option></select></label>
 <p class="help">Funciona com qualquer voz principal. Inclui perguntas e respostas em japonês. Desativada por padrão.</p>
 <label>Fala <select style="width:100%;min-width:0;max-width:100%" data-answer></select></label><button type="button" data-preview>Ouvir comentário</button></fieldset></div>
 <button type="button" data-stop>Parar prévia</button></div></details>`;
 const labels=[
  '', 'Escanteio','Tiro de meta','Lateral','Falta','Pênalti','Impedimento','Replay','Intervalo','Acréscimos',
  'Defesa','Bola levantada','Lançamento','Cruzamento','Cabeçada','Desarme','Voleio','Chute forte','Domínio',
  'Derrota','Vitória','Empate','Substituição','Corte','Falha do goleiro','Acima do gol','Ao lado do gol',
  'Passe em profundidade','Interceptação','Finta','Soco do goleiro','Chute bloqueado','Jogo segue','Mano a mano',
  'Tabela','Jogo violento','Ultrapassagem','Semifinal','Final','Saída de bola','Falta','Cartão amarelo',
  'Cartão vermelho','Expulsão','Finalização','Chutão','Controle de bola','Gol','Incentivo','Lamento','Gol contra',
  'Acima do gol','Chutão','Interceptação','Disputa física','Falta','Defesa','Desarme','Cabeçada','Lançamento',
  'Cobertura','Finta','Ao lado do gol','Soco do goleiro','Finalização','Lamento','Escanteio','Fim de tempo',
  'Cobertura','Comemoração','Gol prolongado'
 ];
 const el=k=>root.querySelector('[data-'+k+']');
 const msg=s=>el('status').textContent=s;
 let library={},owner;
 for(let i=1;i<japanCalls.length;i++)el('slot').add(new Option(i+' · '+labels[i],String(i)));
 for(const [k,list] of [['call',narrationIds],['answer',commentIds]]){
  for(const id of [...list].sort((a,b)=>a-b))el(k).add(new Option(id+' · '+japanGloss[id],String(id)));
 }
 function selectSlot(){
  const slot=el('slot').value;
  el('call').value=String(getProject()?.changes.japaneseAudio?.choices?.[slot]??japanCalls[slot]);
 }
 el('slot').onchange=selectSlot;
 function render(){
  const p=getProject(),pack=p?.changes.japaneseAudio;
  if(p!==owner){owner=p;library={...library,...pack?.clips};}
  const main=narrationIds.every(i=>library[i]),extra=commentIds.every(i=>library[i]);
  el('import').disabled=!p;
  el('remove').disabled=!p||!Object.keys(library).length;
  for(const k of ['hear','assign','default'])el(k).disabled=!p||!main;
  el('default').disabled=!pack?.narration;
  el('preview').disabled=!p||!extra;
  for(const k of ['comments','narration']){
   el(k).disabled=!p;
   el(k).value=pack?.[k]?'on':'off';
  }
  selectSlot();
  msg(main&&extra?'Biblioteca disponível para prévia.':'Carregue Fighting Eleven para liberar todas as prévias e opções.');
 }
 el('import').onchange=async()=>{
  const p=getProject(),file=el('import').files[0];
  if(!file||!p)return;
  try{
   const pack=importJapan(new Uint8Array(await file.arrayBuffer()));
   if(p!==getProject())return;
   library=pack.clips;render();
  }catch(err){msg(err.message);}finally{el('import').value='';}
 };
 el('remove').onclick=()=>{stop();library={};delete getProject().changes.japaneseAudio;render();};
 function apply(choices=getProject().changes.japaneseAudio?.choices){
  stop();
  try{
   const changes=getProject().changes;
   const next=selectedJapan(library,el('narration').value==='on',el('comments').value==='on',choices);
   if(next)changes.japaneseAudio=next;
   else delete changes.japaneseAudio;
   render();msg('Seleção atualizada. Salve o projeto ou gere a ROM.');
  }catch(err){render();msg(err.message);}
 }
 for(const k of ['comments','narration'])el(k).onchange=()=>apply();
 for(const k of ['assign','default'])el(k).onclick=()=>{
  const choices={...getProject().changes.japaneseAudio?.choices};
  if(k==='assign')choices[el('slot').value]=Number(el('call').value);
  else delete choices[el('slot').value];
  el('narration').value='on';apply(choices);
 };
 el('stop').onclick=stop;
 for(const [btn,k] of [['hear','call'],['preview','answer']])el(btn).onclick=async()=>{
  try{
   const data=sampleJapan({clips:library},Number(el(k).value)).slice(2);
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
