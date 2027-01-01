import {SCREEN_ADJUSTMENTS,screenAdjustmentState,migrateScreenAdjustments} from '../src/core/deluxe-screen-adjustments.mjs';

export const ADJUSTMENT_HOSTS={'pre-match':'screenAdjustmentPrematch',handicap:'screenAdjustmentHandicap','match-statistics':'screenAdjustmentStatistics',scoreboard:'screenAdjustmentScoreboard','match-intro':'screenAdjustmentIntro'};
export function installScreenAdjustments({getProject,getFile,onCommit=()=>{},onStatus,onPreviewChange=()=>{},doc=globalThis.document}){
 const controls=new Map();
 const make=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e;};
 for(const [panel,id] of Object.entries(ADJUSTMENT_HOSTS)){
  const host=doc.getElementById(id);if(!host)continue;
  const card=make('details');card.className='card design-card';card.open=true;card.append(make('summary','Ajustes de layout'));
  const body=make('div');body.className='card-body';card.append(body);host.append(card);
  for(const [key,config] of Object.entries(SCREEN_ADJUSTMENTS).filter(([,v])=>v.panel===panel)){
   const row=make('div'),label=make('label'),box=make('input'),apply=make('button','Implementar na ROM'),message=make('p');
   row.className='screen-adjustment-row';label.className='stadium-unit-toggle';box.type='checkbox';box.setAttribute('aria-label',config.label);label.append(box,doc.createTextNode(' '+config.label));
   apply.type='button';message.className='hint';message.setAttribute('role','status');row.append(label,apply,message);body.append(row);
   controls.set(key,{box,apply,message,config});
   box.onchange=()=>{const p=getProject();if(!p)return;migrateScreenAdjustments(p.changes);p.changes.screenAdjustments[key].draft=box.checked;render();onPreviewChange(config.panel);};
   apply.onclick=()=>{
    const p=getProject();
    if(!p||!getFile()||box.disabled||apply.disabled)return;
    // A prévia já reflete o rascunho. Só confirmar este ajuste, sem recompilar.
    migrateScreenAdjustments(p.changes);
    const state=p.changes.screenAdjustments[key];
    state.enabled=state.draft;
    render();
    onCommit();
    onStatus('Ajuste confirmado no projeto. Clique em Gerar ROM para criar o arquivo.');
   };
  }
 }
 function render(){const p=getProject();for(const [key,{box,apply,message,config}] of controls){
  const state=p?screenAdjustmentState(p.changes,key):{enabled:false,draft:false};
  // Existing native patches marked structure-dependent cannot be applied to
  // the unexpanded project. Pending legacy values are retained, not discarded.
  const available=!!p&&(!config.structure||!!p.changes.structure);
  box.checked=state.draft;box.disabled=!available;apply.disabled=box.disabled||state.enabled===state.draft;
  message.textContent=!available?(p?'Este patch exige a estrutura ampliada de equipes.':'Abra a ROM para editar.'):state.enabled!==state.draft?'Alteração pendente. Clique em Implementar na ROM.':state.enabled?'Ativo no projeto. Será aplicado na próxima ROM.':'Desativado no projeto.';
 }}
 render();return {render};
}
