import {championshipTeams,validateChampionshipPots,setChampionshipTeam} from '../src/core/deluxe-competitions.mjs';
export function renderChampionship(root,project,onChange){
 if(!root)return;root.replaceChildren();if(!project)return;
 const changes=project.changes,teams=championshipTeams(changes),pots=changes.championshipPots;
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const hint=make('p','Ao gerar a ROM, os quatro potes serão usados no sorteio de oito grupos de quatro equipes. Classificam-se duas por grupo para as oitavas. Implementação experimental; retomada pela bateria.');hint.className='hint';root.append(hint);
 if(!pots){
  const start=make('button','Definir quatro potes');start.type='button';start.disabled=teams.length<32;
  start.onclick=()=>{changes.championshipPots=Array.from({length:4},(_,i)=>teams.slice(i*8,i*8+8).map(t=>t.id));onChange();};
  root.append(start);return;
 }
 try{validateChampionshipPots(changes);}catch(error){
  root.append(make('p',error.message));const reset=make('button','Remover distribuição inválida');reset.type='button';reset.onclick=()=>{delete changes.championshipPots;onChange();};root.append(reset);return;
 }
 const grid=make('div');grid.className='championship-pots';root.append(grid);
 for(let p=0;p<4;p++){
  const card=make('div');card.className='championship-pot';const title=make('h3','Pote '+(p+1)+' · 8/8');card.append(title);
  for(let i=0;i<8;i++){
   const select=make('select');select.setAttribute('aria-label','Pote '+(p+1)+', vaga '+(i+1));
   for(const team of teams){const option=make('option',team.name);option.value=String(team.id);select.append(option);}
   select.value=String(pots[p][i]);
   select.onchange=()=>{setChampionshipTeam(changes,p,i,Number(select.value));onChange();};
   card.append(select);
  }
  grid.append(card);
 }
 const used=new Set(pots.flat()),available=teams.filter(t=>!used.has(t.id));
 root.append(make('h3','Equipes disponíveis · '+available.length));
 const pool=make('div');pool.className='championship-pool';for(const team of available)pool.append(make('span',team.name));root.append(pool);
 const note=make('p','Selecionar uma equipe de outro pote troca as duas vagas. Selecionar uma equipe disponível substitui a equipe atual.');note.className='hint';root.append(note);
}
