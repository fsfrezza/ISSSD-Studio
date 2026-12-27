import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreboardClock,hudOptions,validateHudOptions} from '../src/core/deluxe-hud-options.mjs';
import {screenDesign,writeScreenDesign,validateScreenDesigns,effectiveDesign} from '../src/core/deluxe-screen-designs.mjs';
import {designModel,renderDesign} from '../src/core/deluxe-menu-design-renderer.mjs';
test('clock modes derive from elapsed period time instead of changing duration',()=>{
 const sim={halfMinutes:5,extraMinutes:2,minute:1,second:30};
 for(const [direction,scope,first,second,extra] of [
  ['up','period','01:30','01:30','01:30'],['down','period','03:30','03:30','00:30'],
  ['up','continuous','01:30','06:30','11:30'],['down','continuous','08:30','03:30','02:30']]){
  const o={direction,scope};assert.deepEqual([0,1,2].map(p=>scoreboardClock(o,p,sim)),[first,second,extra]);
 }
 assert.equal(scoreboardClock({direction:'down',scope:'continuous'},1,{...sim,minute:5,second:0}),'00:00');
 assert.equal(scoreboardClock({direction:'up',scope:'continuous'},3,{...sim,minute:2,second:0}),'14:00');
});
test('new design options survive serialization without affecting older projects',()=>{
 const c={};const d=screenDesign(c,'scoreboard');assert.equal(d.hud.direction,'down');
 writeScreenDesign(c,'scoreboard',{...d,layout:'vertical',hud:{...d.hud,direction:'up',scope:'continuous',gap:14,backgroundOpacity:0,dataOpacity:75,clockShape:'oval',identity:'crest'}});
 writeScreenDesign(c,'match-intro',{...screenDesign(c,'match-intro'),introIdentity:'crest'});
 const r=JSON.parse(JSON.stringify(c));validateScreenDesigns(r.screenDesigns);assert.equal(screenDesign(r,'scoreboard').hud.dataOpacity,75);assert.equal(screenDesign(r,'match-intro').introIdentity,'crest');
 assert.throws(()=>validateHudOptions({gap:99}));assert.throws(()=>validateHudOptions({direction:'wat'}));assert.throws(()=>validateHudOptions({foo:'bar'}));
});
test('score data remain separate, supports two-digit scores and both opacities',()=>{
 const c={};for(const layout of ['transmissao','segmentado','vertical']){
 const d={...screenDesign(c,'scoreboard'),layout,hud:{...hudOptions(),gap:14,backgroundOpacity:20,dataOpacity:90}};
 writeScreenDesign(c,'scoreboard',d);const m=designModel('scoreboard',{changes:c},1,'league',{homeScore:99,awayScore:99});m.scoreOriginalImage={};m.scoreCleanImage={};
 const events=[],ctx={globalAlpha:1,fillRect(...a){events.push(['rect',this.globalAlpha,...a])},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},drawImage(){},fillText(...a){events.push(['text',this.globalAlpha,...a])},measureText:t=>({width:t.length*6})};
 const hit=renderDesign(ctx,'scoreboard',m,effectiveDesign(c,'scoreboard'));
 const a=hit.find(q=>q.id==='score1'),b=hit.find(q=>q.id==='score2');assert.equal(a.text,'99');assert.equal(b.text,'99');assert.ok(layout==='vertical'?a.y<b.y:a.left+a.width<b.left);assert.ok(events.some(e=>e[0]==='rect'&&e[1]===0.2));assert.ok(events.some(e=>e[0]==='text'&&e[1]===0.9));assert.equal(ctx.globalAlpha,1);
 }
});

test('four independent font sizes affect each scoreboard element, including digital clock',()=>{
 const ctx={globalAlpha:1,fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},drawImage(){},fillText(){},measureText(t){return {width:t.length*Number(/(\d+)px/.exec(this.font)?.[1]??8)*.55};}};
 const groups={teamFontScale:['team1','team2'],scoreFontScale:['score1','score2'],periodFontScale:['period'],clockFontScale:['clock']};
 for(const layout of ['optimized','compacto','transmissao','bandeiras','segmentado','vertical','personalizada'])for(const clockStyle of ['digital','font','mono']){
  const render=(patch={},abbr=true)=>{const changes={screenAdjustments:{teamAbbreviations:{enabled:false,draft:abbr}}};writeScreenDesign(changes,'scoreboard',{...screenDesign(changes,'scoreboard'),layout,hud:{...hudOptions(),clockStyle,...patch}});const m=designModel('scoreboard',{changes},2,'league',{homeScore:99,awayScore:98});m.scoreOriginalImage={};m.scoreCleanImage={};return Object.fromEntries(renderDesign(ctx,'scoreboard',m,effectiveDesign(changes,'scoreboard')).map(q=>[q.id,q]));};
  for(const [key,ids] of Object.entries(groups)){
   const low=render({[key]:60}),high=render({[key]:180});
   for(const id of Object.keys(low)){if(ids.includes(id))assert.ok(high[id].renderedSize>low[id].renderedSize,layout+' '+clockStyle+' '+id);else assert.equal(low[id].renderedSize,high[id].renderedSize);}
   assert.ok(high.score1.left+high.score1.width<=high.score2.left||layout==='vertical');
   assert.ok(Object.values(high).every(q=>q.top>=0&&q.top+q.height<=34));
  }
  assert.notEqual(render({},false).team1.text,render({},true).team1.text);
 }
});
test('editable phase labels and optional visibility persist, and overtime uses 1T and 2T',()=>{
 const c={},base=screenDesign(c,'scoreboard');
 writeScreenDesign(c,'scoreboard',{...base,hud:{...base.hud,normalTimeLabel:'REGULAR',overtimeLabel:'EXTRA',teamFontScale:115,scoreFontScale:135,periodFontScale:85,clockFontScale:125}});
 const saved=JSON.parse(JSON.stringify(c));validateScreenDesigns(saved.screenDesigns);
 assert.equal(screenDesign(saved,'scoreboard').hud.clockFontScale,125);
 for(const [i,phase,period] of [[0,'REGULAR','1T'],[1,'REGULAR','2T'],[2,'EXTRA','1T'],[3,'EXTRA','2T']]){
  const layers=designModel('scoreboard',{changes:saved},i).layers;
  assert.equal(layers.find(q=>q.id==='phase').text,phase);assert.equal(layers.find(q=>q.id==='period').text,period);
 }
 saved.screenDesigns.scoreboard.hud.phaseVisibility='hide';
 assert.ok(!designModel('scoreboard',{changes:saved},2).layers.some(q=>q.id==='phase'));
 assert.throws(()=>validateHudOptions({overtimeLabel:'x'.repeat(33)}));
 assert.throws(()=>validateHudOptions({teamFontScale:181}));
});
