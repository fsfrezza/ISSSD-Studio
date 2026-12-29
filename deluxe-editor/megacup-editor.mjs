import {megaCupSettings,megaCupFormatSummary,setMegaCupFormat} from '../src/core/deluxe-competitions.mjs';
export function renderMegaCup(root,project,onChange){
 if(!root)return;root.replaceChildren();if(!project)return;
 const changes=project.changes;
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const label=el('label','Formato da competição'),select=el('select');
 select.setAttribute('aria-label','Formato da Liga Mundial');
 for(const [value,text] of [['single-round','TURNO ÚNICO'],['double-round','TURNO E RETURNO']]){
  const option=el('option',text);option.value=value;select.append(option);
 }
 select.value=megaCupSettings(changes).format;
 const summary=el('p'),update=()=>{
  const {teams,rounds,matchesPerRound,totalMatches}=megaCupFormatSummary(changes);
  summary.textContent=teams+' equipes regulares · '+rounds+' rodadas · '+matchesPerRound+' partidas por rodada · '+totalMatches+' confrontos no total.';
 };
 update();select.onchange=()=>{setMegaCupFormat(changes,select.value);update();onChange();};
 label.append(select);root.append(label,summary);
 const hint=el('p','A quantidade de equipes é calculada a partir dos grupos regulares do projeto. O formato escolhido é aplicado experimentalmente na ROM. A retomada usa a bateria do cartucho (SRAM), não uma senha portátil.');hint.className='hint';root.append(hint);
}
