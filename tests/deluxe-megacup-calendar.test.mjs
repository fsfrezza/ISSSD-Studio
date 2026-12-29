import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileExpandedMegaCupCalendar,validateMegaCupCalendar,readNativeMegaCupCalendar,megaCupScheduledOpponent} from '../src/core/deluxe-megacup-calendar.mjs';
const changes=()=>({structure:{teams:Array.from({length:60},(_,i)=>({name:'Equipe '+i})),groups:Array.from({length:9},(_,i)=>Array.from({length:6},(_,j)=>i*6+j)),secret:[54,55,56,57,58,59]}});
test('native-format Megacopa encodes 53 rounds and eight round orders deterministically',()=>{
 const c=changes(),a=compileExpandedMegaCupCalendar(c,123);
 assert.deepEqual(a,compileExpandedMegaCupCalendar(c,123));assert.notDeepEqual(a,compileExpandedMegaCupCalendar(c,124));
 assert.equal(a.fixtures.length,2862);assert.equal(a.orders.length,424);
 assert.equal(validateMegaCupCalendar(a),true);
 for(let order=0;order<8;order++)for(const id of a.teams){
  const opponents=Array.from({length:53},(_,r)=>megaCupScheduledOpponent(a,order,r,id));
  assert.equal(new Set(opponents).size,53);assert.ok(!opponents.includes(id));
  assert.ok(opponents.every(o=>o<108));
  opponents.forEach((o,r)=>assert.equal(megaCupScheduledOpponent(a,order,r,o),id));
 }
 assert.throws(()=>megaCupScheduledOpponent(a,0,53,0));
 assert.throws(()=>megaCupScheduledOpponent(a,0,0,108));
});
test('regular group membership, not slot number, controls secret exclusions',()=>{
 const c=changes();[c.structure.groups[0][0],c.structure.secret[0]]=[c.structure.secret[0],c.structure.groups[0][0]];
 const a=compileExpandedMegaCupCalendar(c);
 assert.ok(a.teams.includes(108));assert.ok(!a.teams.includes(0));assert.ok(!a.fixtures.includes(0));
 assert.equal(new Set(Array.from({length:53},(_,r)=>megaCupScheduledOpponent(a,7,r,108))).size,53);
});
test('invalid or duplicate calendars cannot be accepted',()=>{
 const a=compileExpandedMegaCupCalendar(changes());a.fixtures.set(a.fixtures.subarray(0,54),54);
 assert.throws(()=>validateMegaCupCalendar(a),/repetido/);
 assert.throws(()=>compileExpandedMegaCupCalendar({}),/54 equipes/);
});
test('native and expanded calendars follow the same fixture and order contract',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 const c=readNativeMegaCupCalendar(raw.length%32768===512?raw.subarray(512):raw);
 assert.equal(c.fixtures.length,1260);assert.equal(c.orders.length,280);
 for(const team of c.teams)assert.equal(new Set(Array.from({length:35},(_,r)=>megaCupScheduledOpponent(c,0,r,team))).size,35);
});
