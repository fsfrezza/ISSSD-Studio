import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hudCoverage,hudPaletteMix,hudTextMask,hudTextPixels,hudTiles} from '../src/core/deluxe-hud-raster.mjs';
import {HUD_SKIN,compileHudSkin,skinScoreCells,compileHudClockStrip,applyHudClockStrip} from '../src/core/deluxe-hud-skin.mjs';
import {compileVerticalScoreboard,sevenSegmentAtlas} from '../src/core/deluxe-vertical-scoreboard.mjs';
import {executeHook} from './65816-hook-harness.mjs';
const changes={structure:{teams:[{name:'Brasil',abbreviation:'BRA'},{name:'Inglaterra',abbreviation:'ING'}]},screenDesigns:{scoreboard:{layout:'vertical',font:'Century Gothic',hud:{backgroundOpacity:39,dataOpacity:100,teamShape:'rounded',clockShape:'rounded',gap:8,divider:'line',identity:'flag',clockStyle:'digital'}}}};
const mod=(hud)=>({...changes,screenDesigns:{scoreboard:{...changes.screenDesigns.scoreboard,hud:{...changes.screenDesigns.scoreboard.hud,...hud}}}});
test('independent raster coverage: no text pixels lost at data=100, background=0, 39% quantized to 6/16',()=>{
 let n=0;for(let y=0;y<4;y++)for(let x=0;x<4;x++)n+=hudCoverage(x,y,39);assert.equal(n,6);
 const m=hudTextMask('BRA',32,16,11),hidden=hudTextPixels(m,32,16,{bg:0,data:0}),visible=hudTextPixels(m,32,16,{bg:0,data:100,shadow:false});
 assert.ok(m.some(Boolean));assert.ok(hidden.every(x=>x===0));assert.deepEqual(visible,m);
 assert.equal(hudTiles(visible,32,16).length,128);
});
test('vertical scores, team text, gap, divider and shape compile independently',()=>{
 const a=compileHudSkin(changes),b=compileHudSkin(mod({scoreFontScale:160})),c=compileHudSkin(mod({teamFontScale:160})),d=compileHudSkin(mod({gap:14})),e=compileHudSkin(mod({backgroundOpacity:0})),f=compileHudSkin(mod({divider:'none'}));
 assert.notDeepEqual(a.atlas,b.atlas);assert.deepEqual(a.names,b.names);
 assert.deepEqual(a.atlas,c.atlas);assert.notDeepEqual(a.names,c.names);
 assert.notDeepEqual(a.atlas,d.atlas);assert.equal(d.nameStride,256);
 assert.notDeepEqual(a.atlas,e.atlas);assert.notDeepEqual(a.atlas,f.atlas);
 assert.equal(a.nameStride,128);
 for(let y=0;y<4;y++)assert.deepEqual(skinScoreCells(y,a).slice(0,3),[0x2000,0x2000,0x2000]); // do not obscure OBJ flags
 assert.notEqual(a.atlas[16*(HUD_SKIN.corner-HUD_SKIN.digits)],a.atlas[16*(HUD_SKIN.fill-HUD_SKIN.digits)]);
});
test('live and backing map use score-only glyphs and correct digits for both orientations',()=>{
 const a=compileHudSkin(changes),mem=new Uint8Array(0x1000000),set=(n,v)=>{mem[n]=v&255;mem[n+1]=v>>8;},get=n=>mem[n]|mem[n+1]<<8;
 for(const backup of [false,true])for(const reverse of [false,true]){
  mem.set(compileVerticalScoreboard(backup,0x2c00,a),0xb0d000);set(0x7e0da2,17);set(0x7e0ea2,9);set(0x7e0da4,reverse?0x8000:0);
  const {calls}=executeHook(mem,0xb0d000,{},new Set([0x808de8,0x808e17,0x808e22]));
  for(let y=0;y<4;y++){const score=(reverse?[9,17]:[17,9])[y>>1],expected=[score>=10?0x2c00|HUD_SKIN.digits+(y>>1)*20+Math.floor(score/10)*2+(y&1):y===1?a.divider:a.fill,0x2c00|HUD_SKIN.digits+(y>>1)*20+(score%10)*2+(y&1)];
   const got=backup?[get(0x7ff280+(y*32+7)*2),get(0x7ff280+(y*32+8)*2)]:calls.filter(c=>c.target===0x808e17).slice(y*14+7,y*14+9).map(c=>c.a);
   assert.deepEqual(got,expected);
  }
 }
});
test('period glyph size and phase labels are independent of clock display',()=>{
 const a=compileHudClockStrip(changes),b=compileHudClockStrip(mod({periodFontScale:160})),c=compileHudClockStrip(mod({phaseVisibility:'hide'}));
 assert.equal(a.data.length,320);assert.deepEqual(a.phase,b.phase);assert.notDeepEqual(a.periods,b.periods);assert.notDeepEqual(a.phase,c.phase);assert.deepEqual(a.periods,c.periods);
});
test('digital clock scaling retains native shared/rotated atlas geometry',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const b=fs.readFileSync(process.env.ISSSD_DELUXE_ROM);const a=sevenSegmentAtlas(b,true,80),c=sevenSegmentAtlas(b,true,115);
 assert.equal(a.length,240);assert.notDeepEqual(a,c);
});
test('palette mix respects exact available colors and independent header targets',()=>{
 const colors=['#164840','#e4f4e9','#061915'];const one=hudPaletteMix(colors[0],colors),two=hudPaletteMix(colors[1],colors);
 assert.equal(one(0,0),1);assert.equal(two(0,0),2);
 assert.notDeepEqual(Array.from({length:16},(_,i)=>hudPaletteMix('#102e35',colors)(i%4,i>>2)),Array.from({length:16},(_,i)=>hudPaletteMix('#658080',colors)(i%4,i>>2)));
});
