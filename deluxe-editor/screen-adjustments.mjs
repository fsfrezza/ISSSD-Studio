import {SCREEN_ADJUSTMENTS,screenAdjustmentState,migrateScreenAdjustments} from '../src/core/deluxe-screen-adjustments.mjs';

export const ADJUSTMENT_HOSTS={'pre-match':'screenAdjustmentPrematch',handicap:'screenAdjustmentHandicap','match-statistics':'screenAdjustmentStatistics',scoreboard:'screenAdjustmentScoreboard','match-intro':'screenAdjustmentIntro'};
export function installScreenAdjustments({getProject,getFile,build,onStatus,onPreviewChange=()=>{},doc=globalThis.document}){
 const controls=new Map();let busy=false;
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
   apply.onclick=async()=>{
    const p=getProject(),file=getFile();if(!p||!file||busy||box.disabled)return;
    const signature=JSON.stringify(p.changes),next=structuredClone(p),choice=screenAdjustmentState(p.changes,key).draft;
    migrateScreenAdjustments(next.changes);next.changes.screenAdjustments[key].enabled=choice;
    busy=true;render();message.textContent='Verificando a aplicação na ROM…';
    try{await build(file,next);if(getProject()!==p||getFile()!==file||JSON.stringify(p.changes)!==signature)throw Error('O projeto mudou durante a verificação. Repita a ação.');
     migrateScreenAdjustments(p.changes);p.changes.screenAdjustments[key].enabled=choice;onStatus('Ajuste de tela salvo no projeto. Gere a ROM para aplicar.');
    }catch(error){onStatus(error.message);busy=false;render();message.textContent=error.message;return;}
    busy=false;render();onPreviewChange(config.panel);
   };
  }
 }
 function render(){const p=getProject();for(const [key,{box,apply,message,config}] of controls){
  const state=p?screenAdjustmentState(p.changes,key):{enabled:false,draft:false};
  // Existing native patches marked structure-dependent cannot be applied to
  // the unexpanded project. Pending legacy values are retained, not discarded.
  const available=!!p&&(!config.structure||!!p.changes.structure);
  box.checked=state.draft;box.disabled=!available||busy;apply.disabled=box.disabled||state.enabled===state.draft;
  message.textContent=!available?(p?'Este patch exige a estrutura ampliada de equipes.':'Abra a ROM para editar.'):state.enabled!==state.draft?'Alteração pendente. Clique em Implementar na ROM.':state.enabled?'Ativo no projeto. Será aplicado na próxima ROM.':'Desativado no projeto.';
 }}
 render();return {render};
}
