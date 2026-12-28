import assert from 'node:assert/strict';
import test from 'node:test';
import {statisticsTableAssets,applyDeluxeStatisticsTable} from '../src/core/deluxe-statistics-table.mjs';
test('native statistics table respects BG3 free tile range and live cells',()=>{
 const {tiles,map}=statisticsTableAssets();
 assert.equal(tiles.length,12*16);
 assert.equal(map.length,16*64);
 const cell=(x,y)=>map[(y-4)*64+x*2]|map[(y-4)*64+x*2+1]<<8;
 for(let y=5;y<=18;y++){
  for(const x of [4,5,6,7,10,11,12,13,14,15,16,17,18,19,20,21,22,24,25,26,27])assert.equal(cell(x,y),0);
  for(const x of [3,8,23,28])assert.ok((cell(x,y)&0x3ff)>=0xee&&(cell(x,y)&0x3ff)<=0xf9);
 }
});
test('native statistics table opt-in and guarded original instruction',()=>{
 const out=new Uint8Array(0x200000).fill(255);
 assert.equal(applyDeluxeStatisticsTable(out,{}),false);
 const changes={screenDesigns:{'match-statistics':{layout:'tabela'}}};
 assert.throws(()=>applyDeluxeStatisticsTable(out,changes),/incompatível/);
 out.set([0x22,0x65,0x96,0xa4],0x5a381);
 assert.equal(applyDeluxeStatisticsTable(out,changes),true);
 assert.equal(out[0x5a381],0x22);
 assert.throws(()=>applyDeluxeStatisticsTable(out,changes),/incompatível/);
});

import {compileStatisticsGlyphs,statisticsThemePalette,themedStatisticsAssets,statisticsThemeSupported} from '../src/core/deluxe-statistics-table.mjs';
test('statistics bitmap font supports localized data, scales and reserved name slots',()=>{
 const values={shots:'CHUTES',freeKicks:'FALTAS',cornerKicks:'ESCANTEIOS',penaltyKicks:'PÊNALTIS',yellowCards:'AMARELOS',redCards:'VERMELHOS',offsides:'IMPEDIMENTOS'};
 const small=compileStatisticsGlyphs(values,80),large=compileStatisticsGlyphs(values,140);
 assert.ok(small&&large&&large.dash);
 assert.equal(small.glyphHeight,8);
 assert.equal(large.glyphHeight,14);
 assert.notDeepEqual(small.atlas,large.atlas);
 for(const pair of [...large.labels.flat().filter(Boolean),...large.digits,large.dash]){
  assert.equal(pair.length,2);
  for(const t of pair)assert.ok((t>=0x190&&t<0x1ea)||(t>=0x1ee&&t<0x1fa));
 }
 assert.ok(large.atlas.slice(90*16,94*16).every(x=>x===0));
 assert.equal(compileStatisticsGlyphs({...values,offsides:'UMA FRASE LONGA DEMAIS'},140),null);
});
test('themed statistic map and palette leave native name and history tiles untouched',()=>{
 assert.deepEqual(statisticsThemePalette({panel:'#000000',text:'#ffffff',border:'#ff0000'}),[0,32767,31]);
 assert.equal(statisticsThemeSupported({lowCount:30}),true);
 assert.equal(statisticsThemeSupported({lowCount:31}),false);
 const a=themedStatisticsAssets({},null,{shots:'CHUTES',freeKicks:'FALTAS',cornerKicks:'ESCANTEIOS',penaltyKicks:'PÊNALTIS',yellowCards:'AMARELOS',redCards:'VERMELHOS',offsides:'IMPEDIMENTOS'},140,true);
 assert.equal(a.top,1);
 assert.equal(a.tiles.length,12*16);
 assert.equal(a.map.length,19*64);
 assert.deepEqual(a.glyphs.map(([target,bytes])=>[target,bytes.length]),[[0x5c80,90*16],[0x5f70,12*16]]);
 const cell=(x,y)=>a.map[(y-1)*64+x*2]|a.map[(y-1)*64+x*2+1]<<8;
 for(let y=1;y<=19;y++)for(let x=3;x<=28;x++)assert.equal(cell(x,y)&0x1c00,0x0c00);
 assert.equal(cell(2,1),0);
});
