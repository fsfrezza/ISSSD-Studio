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
