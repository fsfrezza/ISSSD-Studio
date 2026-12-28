import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DESIGN_SCREENS,MATCH_HUD_DESIGNS,screenDesign,effectiveDesign,writeScreenDesign,validateScreenDesigns,hasMatchDesignDraft} from '../src/core/deluxe-screen-designs.mjs';
import {designModel,renderDesign,textLayers} from '../src/core/deluxe-menu-design-renderer.mjs';
import {drawConditionFaces} from '../src/core/deluxe-condition-preview.mjs';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
const mock=()=>{const rects=[],texts=[],images=[],ctx={fillRect(...v){rects.push(v);},strokeRect(...v){rects.push(v);},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){},drawImage(...v){images.push(v)},fillText(t,x,y){texts.push([t,x,y]);},measureText:t=>({width:t.length*5})};return {ctx,rects,texts,images};};
test('handicap retains six native animated faces and prematch always has a centered versus',()=>{
 const m=designModel('06',{changes:{}},0,'league',{homeCondition:4});
 assert.equal(m.layers.find(q=>q.id==='left0').condition,4);assert.equal(m.layers.find(q=>q.id==='right0').condition,5);assert.equal(m.layers.find(q=>q.id==='right0').reverseCondition,true);
 const a=mock(),b=mock();const atlas={};drawConditionFaces(a.ctx,45,80,68,14,5,0,'#fff',atlas);drawConditionFaces(b.ctx,45,80,68,14,5,1,'#fff',atlas,true);assert.equal(a.images.length,6);assert.equal(b.images.length,6);assert.equal(a.images[0][1],0);assert.equal(b.images[0][1],80);assert.equal(b.images[0][2],20);assert.notDeepEqual(a.rects,b.rects);
 for(const layout of DESIGN_SCREENS['06'].layouts){const p={changes:{screenDesigns:{'06':{...screenDesign({},'06'),layout}}}},c=mock();renderDesign(c.ctx,'06',designModel('06',p),effectiveDesign(p.changes,'06'));assert.ok(!c.texts.some(([s])=>s==='Condição · 1P'||s==='Condição · CPU'));}
 for(const layout of [...DESIGN_SCREENS['07'].layouts,'personalizada']){const p={changes:{screenDesigns:{'07':{...screenDesign({},'07'),layout}}}},c=mock();const h=renderDesign(c.ctx,'07',designModel('07',p),effectiveDesign(p.changes,'07'));assert.equal(h.find(q=>q.id==='versus').x,128);}
});
test('stadium panel separates the measurements; announcement uses symmetrical panel edges',()=>{
 const changes={stadiumUnits:'meters',screenDesigns:{'08':{...screenDesign({},'08'),layout:'painel-lateral'},'09':{...screenDesign({},'09'),layout:'ficha'}}};
 const a=mock();renderDesign(a.ctx,'08',designModel('08',{changes},0),effectiveDesign(changes,'08'));assert.ok(a.texts.some(([t])=>t==='108 m'));assert.ok(a.texts.some(([t])=>t==='75 m'));
 const b=mock();renderDesign(b.ctx,'09',designModel('09',{changes},0),effectiveDesign(changes,'09'));assert.ok(b.rects.some(r=>r[0]===8&&r[1]===136&&r[2]===118));assert.ok(b.rects.some(r=>r[0]===130&&r[1]===136&&r[2]===118));
});
test('new HUD previews preserve real labels, explicit team aliases, score, time, all seven stat rows and period history',()=>{
 const c={matchStatistics:{shots:'CHUTES',ownGoal:'GOL CONTRA'},teamAbbreviations:{30:'BRZ',2:'ENG'},screenAdjustments:{teamAbbreviations:{enabled:false,draft:true},introFlags:{enabled:false,draft:true},statisticsLayout:{enabled:false,draft:true},extraTimeLabels:{enabled:false,draft:true}}};
 const sim={homeTeam:30,awayTeam:2,homeScore:3,awayScore:2,minute:1,second:9,halfMinutes:5,homeStat0:17};
 const scoreboard=designModel('scoreboard',{changes:c},1,'league',sim);
 assert.deepEqual(scoreboard.tags,['BRZ','ENG']);assert.equal(scoreboard.layers.find(q=>q.id==='clock').text,'03:51');assert.equal(scoreboard.layers.find(q=>q.id==='score1').text,'3');
 assert.ok(designModel('match-intro',{changes:c}).largeFlags);
 const stats=designModel('match-statistics',{changes:c},1,'league',sim);
 assert.equal(stats.layers.filter(q=>/^item[0-6]$/.test(q.id)).length,7);assert.equal(stats.layers.find(q=>q.id==='item0').text,'CHUTES');assert.equal(stats.layers.find(q=>q.id==='left0').text,'17');assert.ok(stats.shortNames);
 const history=designModel('match-statistics',{changes:c},3,'league',sim);assert.ok(history.layers.some(q=>q.text.startsWith('1P ·')));assert.ok(history.layers.some(q=>q.text.includes('GOL CONTRA')));
});
test('all HUD modes, themes, simulations and custom layers render and serialize',()=>{
 const c={};for(const id of MATCH_HUD_DESIGNS)for(const layout of ['original','optimized',...DESIGN_SCREENS[id].layouts,'personalizada']){
  writeScreenDesign(c,id,{...screenDesign(c,id),layout,font:'Century Gothic',positions:{team1:{x:60,y:30,size:12,align:'center'}}});
  const p={changes:c};for(let selected=0;selected<(id==='match-intro'?1:4);selected++){
   const m=designModel(id,p,selected),a=mock();m.scoreOriginalImage={};m.scoreCleanImage={};const hit=renderDesign(a.ctx,id,m,effectiveDesign(c,id));
   if(layout==='original'&&id!=='match-intro'){assert.equal(hit.length,0);continue;}assert.ok(hit.some(q=>q.id==='team1'));if(layout==='personalizada')assert.equal(hit.length,textLayers(m).length);
  }
 }
 validateScreenDesigns(JSON.parse(JSON.stringify(c.screenDesigns)));assert.ok(hasMatchDesignDraft(c));
 const html=readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8');for(const id of MATCH_HUD_DESIGNS)assert.ok(html.includes('id="design'+id+'"'));
});
test('new HUD layout drafts persist, with the independent native clock adapter applied',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const rom=new Uint8Array(readFileSync(process.env.ISSSD_DELUXE_ROM)),p=await createDeluxeProject(rom),before=await buildDeluxeProject(rom,p);
 for(const id of MATCH_HUD_DESIGNS)writeScreenDesign(p.changes,id,{...screenDesign({},id),layout:DESIGN_SCREENS[id].layouts[0]});
 const reloaded=JSON.parse(JSON.stringify(p));assert.ok(hasMatchDesignDraft(reloaded.changes));const built=await buildDeluxeProject(rom,reloaded);assert.equal(built.liveClockApplied,true);assert.notEqual(Buffer.compare(built.rom,before.rom),0);assert.ok(hasMatchDesignDraft(reloaded.changes));
});

test('scoreboard alternatives keep original HUD zones and migrate old layouts',()=>{
 for(const legacy of ['canto-esquerdo','canto-direito','inferior','separado'])assert.ok(['compacto','segmentado'].includes(screenDesign({screenDesigns:{scoreboard:{layout:legacy}}},'scoreboard').layout));
 for(const layout of ['optimized',...DESIGN_SCREENS.scoreboard.layouts,'personalizada']){
  const c={screenDesigns:{scoreboard:{...screenDesign({},'scoreboard'),layout}}},m=designModel('scoreboard',{changes:c}),a=mock();m.scoreOriginalImage={};m.scoreCleanImage={};
  const hit=renderDesign(a.ctx,'scoreboard',m,effectiveDesign(c,'scoreboard'));
  assert.equal(hit.length,7);for(const q of hit){const right=['clock','period','phase'].includes(q.id);assert.ok(q.x>=(right?196:0)&&q.x<=(right?256:116));assert.ok(q.y<34);}
 }
});
