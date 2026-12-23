import test from 'node:test';
import assert from 'node:assert/strict';
import {DESIGN_FONT_GROUPS,DESIGN_FONT_VALUES,designFontFamily} from '../src/core/deluxe-design-fonts.mjs';
import {createDesignFontSelect} from '../deluxe-editor/design-font-select.mjs';
import {screenDesign,effectiveDesign,writeScreenDesign,validateScreenDesigns} from '../src/core/deluxe-screen-designs.mjs';
import {designModel,renderDesign} from '../deluxe-editor/screen-designs.mjs';
import {renderSelectionDesign} from '../deluxe-editor/selection-designs.mjs';

test('seletor compartilhado tem três grupos, fontes conhecidas e opções genéricas distintas',()=>{
 class El{constructor(tag){this.tag=tag;this.children=[];this.style={};}append(...items){this.children.push(...items);}}
 const select=createDesignFontSelect({createElement:tag=>new El(tag)});
 assert.deepEqual(select.children.map(group=>group.label),['Sem serifa','Serifada','Monoespaçada']);
 assert.ok(select.children.every(group=>group.tag==='optgroup'&&group.children.length>=6));
 assert.deepEqual(select.children.flatMap(group=>group.children.map(option=>option.value)),DESIGN_FONT_VALUES);
 for(const name of ['Arial','Century Gothic','Comic Sans MS','Times New Roman','Consolas'])assert.ok(DESIGN_FONT_VALUES.includes(name));
 assert.equal(designFontFamily('Century Gothic'),'"Century Gothic", sans-serif');
 assert.equal(designFontFamily('Times New Roman'),'"Times New Roman", serif');
 assert.equal(designFontFamily('Consolas'),'"Consolas", monospace');
 assert.equal(designFontFamily('serif'),'serif');
});
test('todas as fontes persistem nas quatro telas e são aplicadas ao canvas; antigas continuam válidas',()=>{
 const project={changes:{}};
 const layouts={'01':'lista','02':'lista','04':'grade','05':'grade-destaque'};
 const team={projectSlot:0,plusId:0,name:'Brasil'},selection={team,group:{name:'Grupo A',teams:[team]},ratings:{gk:10,df:20,mf:30,fw:40},footer:'A: OK'};
 for(const font of DESIGN_FONT_VALUES)for(const [id,layout] of Object.entries(layouts)){
  writeScreenDesign(project.changes,id,{...screenDesign(project.changes,id),layout,font});
  const copy=JSON.parse(JSON.stringify(project));validateScreenDesigns(copy.changes.screenDesigns);
  const d=effectiveDesign(copy.changes,id);
  assert.equal(d.font,font);
  const drawn=[];
  const ctx={fillRect(){},strokeRect(){},beginPath(){},arc(){},moveTo(){},lineTo(){},stroke(){},drawImage(){},fillText(){drawn.push(this.font);},measureText(t){return {width:t.length*6};}};
  if(id==='05')renderSelectionDesign(ctx,selection,d);else renderDesign(ctx,id,designModel(id,copy),d);
  assert.ok(drawn.length&&drawn.every(f=>f.endsWith('px '+designFontFamily(font))),id+' / '+font);
 }
 assert.throws(()=>writeScreenDesign(project.changes,'01',{...screenDesign(project.changes,'01'),font:'invalid font'}));
});
