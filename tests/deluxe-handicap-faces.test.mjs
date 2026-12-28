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

test('compact animated cursor wraps the whole selected condition and updates both variants',async()=>{
 const {compactHandicapFaceFrames,compactHandicapConditionMap,COMPACT_FACE_SLOTS}=await import('../src/core/deluxe-handicap-faces.mjs');
 const p=effectiveDesign({},'06').palette,f=compactHandicapFaceFrames(p);
 assert.equal(COMPACT_FACE_SLOTS,73);assert.equal(f.phases.length,12);
 for(const phase of f.phases)for(let i=0;i<6;i++)assert.notDeepEqual(phase.slice(i*384,i*384+192),phase.slice(i*384+192,(i+1)*384));
 const map=compactHandicapConditionMap(5,0,100),reverse=compactHandicapConditionMap(5,1,100),read=(m,i)=>(m[i]|m[i+1]<<8)&1023;
 assert.equal(read(map,0),172);assert.equal(read(map,24+20),166);assert.equal(read(reverse,24),166);
 // All six selected tiles in each side reference the outline variant.
 for(let y=0;y<3;y++)for(let x=0;x<2;x++)assert.equal(read(map,((y+1)*12+10+x)*2),166+y*2+x);
});
