import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DESIGN_SCREENS,MATCH_DESIGN_SCREENS,screenDesign,effectiveDesign,writeScreenDesign,validateScreenDesigns,hasMatchDesignDraft} from '../src/core/deluxe-screen-designs.mjs';
import {designModel,renderDesign,textLayers} from '../src/core/deluxe-menu-design-renderer.mjs';
import {buildDeluxeProject,createDeluxeProject} from '../src/core/deluxe-project.mjs';
test('four new screens use existing native preview and support three variants and custom independent settings',()=>{
 const changes={improvements:[],screenDesigns:{'01':{...screenDesign({},'01'),colors:{background:'#abcdef'}}}};
 for(const id of Object.keys(MATCH_DESIGN_SCREENS)){
  assert.equal(screenDesign({},id).layout,'optimized');assert.equal(DESIGN_SCREENS[id].layouts.length,3);
  for(const layout of ['original','optimized',...DESIGN_SCREENS[id].layouts,'personalizada']){
   writeScreenDesign(changes,id,{...screenDesign(changes,id),layout,inherit:true,font:'Century Gothic',positions:{title:{x:100,y:20,size:12,align:'center'}}});
   assert.equal(effectiveDesign(changes,id).palette.background,'#abcdef');
  }
 }
 validateScreenDesigns(JSON.parse(JSON.stringify(changes.screenDesigns)));assert.ok(hasMatchDesignDraft(changes));
 const html=readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8');
 for(const [id,key]of Object.entries(MATCH_DESIGN_SCREENS)){const prefix='screen'+key.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');assert.equal(html.split('id="'+prefix+'Preview"').length,2);assert.ok(html.includes('id="design'+id+'"'));}
});
test('simulation keeps every native menu option, actual project labels, stadium dimensions and hour state',()=>{
 const changes={improvements:['match-hour'],handicapLabels:{condition:'CONDICAO'},preMatchLabels:{teamColors:'UNIFORMES'},stadiumUnits:'meters',menuTexts:{'stadium-native':{data_87ca80:'NEVE\nSOL\nCHUV'}}},p={changes};
 const h=designModel('06',p,0,'league',{homeCount:0,awayKeeper:4});assert.equal(h.items[0],'CONDICAO');assert.equal(textLayers(h).find(q=>q.id==='left1').text,'7P');assert.equal(textLayers(h).find(q=>q.id==='right2').text,'5 / 5');
 const pre=designModel('07',p,9);assert.equal(pre.items.length,12);assert.equal(pre.items[9],'UNIFORMES');assert.equal(textLayers(designModel('07',p,11)).find(q=>q.id==='item11').active,true);
 const stad=designModel('08',p,3,'league',{stadium:7,weather:2});assert.equal(stad.dim,'126 × 82 m');assert.equal(stad.climate[2],'CHUV');assert.ok(textLayers(stad).some(q=>q.id==='hour'&&q.text.includes('19:00')));
 assert.ok(!textLayers(designModel('08',{changes:{}},0)).some(q=>q.id==='hour'));
 const announce=designModel('09',p,2,'league',{referee:1,duration:3});assert.ok(textLayers(announce).some(q=>q.id==='judge'&&q.text.includes('CARLOS')));assert.ok(textLayers(announce).some(q=>q.id==='duration'&&q.text.includes('1 min.')));
});
test('all new drafts preserve required footer and render all custom layers',()=>{
 for(const id of Object.keys(MATCH_DESIGN_SCREENS))for(const layout of [...DESIGN_SCREENS[id].layouts,'personalizada']){
  const changes={improvements:['match-hour'],screenDesigns:{[id]:{...screenDesign({},id),layout,shadow:false}}};
  const texts=[],ctx={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){},drawImage(){},fillText(t){texts.push(t);},measureText:t=>({width:t.length*5})};
  const model=designModel(id,{changes},0),hits=renderDesign(ctx,id,model,effectiveDesign(changes,id));assert.ok(hits.some(q=>q.id==='title'));assert.ok(hits.some(q=>q.id==='footer'));assert.ok(texts.some(t=>t.startsWith('A:')));assert.ok(texts.some(t=>t.startsWith('B:')));
  if(layout==='personalizada')assert.equal(hits.length,textLayers(model).length);
 }
});
test('new visual designs survive JSON; only implemented screens modify runtime',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const rom=new Uint8Array(readFileSync(process.env.ISSSD_DELUXE_ROM)),p=await createDeluxeProject(rom),before=await buildDeluxeProject(rom,p);
 for(const id of ['06'])writeScreenDesign(p.changes,id,{...screenDesign({},id),layout:'personalizada'});
 const loaded=JSON.parse(JSON.stringify(p));assert.ok(hasMatchDesignDraft(loaded.changes));const after=await buildDeluxeProject(rom,loaded);assert.equal(Buffer.compare(after.rom,before.rom),0);
 for(const id of ['06','07','08','09'])writeScreenDesign(loaded.changes,id,{...screenDesign({},id),layout:DESIGN_SCREENS[id].layouts[0]});
 const implemented=await buildDeluxeProject(rom,loaded);assert.ok(implemented.appliedMenuScreens.includes('06'));assert.ok(implemented.appliedMenuScreens.includes('07'));assert.ok(implemented.appliedMenuScreens.includes('08'));assert.ok(implemented.appliedMenuScreens.includes('09'));assert.notEqual(Buffer.compare(implemented.rom,before.rom),0);
});
