import test from 'node:test';
import assert from 'node:assert/strict';
import {compileHandicapFaces,decodeConditionAtlas,handicapConditionMap,CONDITION_PHASES} from '../src/core/deluxe-handicap-faces.mjs';
import {effectiveDesign} from '../src/core/deluxe-screen-designs.mjs';
test('native face atlas gives twelve original animation frames, all six conditions and correct 2P reverse order',()=>{
 assert.equal(decodeConditionAtlas().length,96*240);
 const f=compileHandicapFaces(effectiveDesign({},'06').palette);
 assert.equal(f.phases.length,CONDITION_PHASES);assert.equal(f.palettes.length,3);assert.ok(f.palettes.every(p=>p.length===32));
 assert.ok(f.phases.every(p=>p.length===72*32));assert.ok(new Set(f.phases.map(p=>p.join(','))).size>1);
 const [a,b]=handicapConditionMap(5,5,200),read=(v,i)=>(v[i]|v[i+1]<<8)&1023;
 assert.equal(read(a,0),200);assert.equal(read(a,20),200+66);assert.equal(read(b,0),200+66);assert.equal(read(b,20),200);
 assert.notDeepEqual(handicapConditionMap(0,5,200)[0],a);
});
