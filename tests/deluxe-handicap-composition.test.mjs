import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileHandicapComposition} from '../src/core/deluxe-handicap-composition.mjs';
import {DESIGN_SCREENS,screenDesign} from '../src/core/deluxe-screen-designs.mjs';
test('handicap variants fit the native tile capacity, preserve all six conditions and independent controls',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const rom=fs.readFileSync(process.env.ISSSD_DELUXE_ROM);
 for(const layout of DESIGN_SCREENS['06'].layouts)for(const theme of ['estadio','classico']){
  const p={changes:{screenDesigns:{'06':{...screenDesign({},'06'),layout,theme}}}},c=compileHandicapComposition(rom,p);
  assert.ok(c.tileCount<=384);assert.deepEqual(c.groups.map(g=>g.variants.length),[36,36,2,2,6,6,10,10,10,10]);
  assert.equal(c.faces.phases.length,12);assert.equal(c.faces.palettes.length,3);
  assert.notDeepEqual(c.groups[4].variants[0].map,c.groups[4].variants[5].map);
  assert.notDeepEqual(c.groups[5].variants[0].map,c.groups[5].variants[5].map);
  for(const g of c.groups)if(g.absoluteMap)for(const v of g.variants)for(let i=0;i<v.map.length;i+=2)assert.ok(((v.map[i]|v.map[i+1]<<8)&1023)<c.tileCount);
 }
});
