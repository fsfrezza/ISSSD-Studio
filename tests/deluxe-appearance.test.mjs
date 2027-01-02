import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createDeluxeProject,buildDeluxeProject,splitRom} from '../src/core/deluxe-project.mjs';import {deluxePlayerOffsets} from '../src/core/deluxe-players.mjs';import {prepareDeluxeStructure} from '../src/core/deluxe-structure.mjs';
import {deluxeTeamPicture,deluxeTeamFlag} from '../src/core/deluxe-team-preview.mjs';import {deluxePlayerPicture,deluxePlayerPalette,deluxeVisualRow,deluxeAppearance} from '../src/core/deluxe-visual-preview.mjs';import {changeDeluxePlayerColors} from '../src/core/deluxe-player-colors.mjs';
import {executeHook} from './65816-hook-harness.mjs';import {deluxeGoalkeeperCornerWrites} from '../src/core/deluxe-goalkeeper-corner.mjs';import {applyDeluxeGameplay,DELUXE_GAMEPLAY_IDS} from '../src/core/deluxe-gameplay.mjs';
const fixture=process.env.ISSSD_DELUXE_ROM,projectPath=process.env.ISSSD_GG_RECOVERED_PROJECT;
test('free kick and corner pickers independently allow goalkeeper zero',{skip:!fixture},()=>{
 const base=splitRom(new Uint8Array(fs.readFileSync(fixture))).rom;
 for(const [ids,mask] of [[['goalkeeper-free-kick'],1],[['goalkeeper-corner'],2],[['goalkeeper-free-kick','goalkeeper-corner'],3]]){
  const out=applyDeluxeGameplay(base,base,ids),m=new Uint8Array(0x1000000);m.set(out.slice(0x3fe000),0xffe000);
  assert.equal(out[0x3fed80],mask);
  for(const picker of [0,1,2,3,4,5])for(const player of [0,1,10]){m[0x1542]=player;m[0x151e]=picker;const {calls}=executeHook(m,0xffed00,{dp:0x1500},new Set([0x86ab53,0x86ab70]));assert.equal(calls[0].target,player!==0||(picker===3&&(mask&1))||(picker===4&&(mask&2))?0x86ab53:0x86ab70);}
 }
});
test('native player pictures cover all sixteen Plus hair types and the real goalkeeper in three directions',{skip:!fixture},()=>{const base=splitRom(new Uint8Array(fs.readFileSync(fixture))).rom;for(const direction of ['Down','Up','Side'])for(let hair=0;hair<16;hair++){const view=deluxePlayerPicture(base,{direction,hair});assert.equal(view.pixels.length,view.width*view.height);assert.ok(view.pixels.some(v=>v));const keeper=deluxePlayerPicture(base,{direction,keeper:true});assert.ok(keeper.pixels.some(v=>v));assert.notDeepEqual(view.pixels,keeper.pixels);}});
test('sixty team photos and flags resolve by stable identity and use current project colors',{skip:!fixture||!projectPath},()=>{const base=splitRom(new Uint8Array(fs.readFileSync(fixture))).rom,p=JSON.parse(fs.readFileSync(projectPath));for(let t=0;t<60;t++){const photo=deluxeTeamPicture(base,p,t),flag=deluxeTeamFlag(base,p,t);assert.ok(photo&&photo.pixels.some(v=>v),'photo '+t);assert.equal(flag.pixels.length,384);assert.ok(flag.pixels.some(v=>v));}const before=deluxeTeamPicture(base,p,54);p.changes.teamPhotos.teams['54'].palettes[0][2]^=31;const after=deluxeTeamPicture(base,p,54);assert.deepEqual(before.pixels,after.pixels);assert.notDeepEqual(before.colors,after.colors);});
test('appearance edits survive JSON, export independent hair and both keeper palettes, and restore original projects',{skip:!fixture||!projectPath},async()=>{const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,p=JSON.parse(fs.readFileSync(projectPath)),before=structuredClone(p);p.changes.players['54:1'].appearance={hair:15,palette:1};const colors=deluxePlayerPalette(deluxeVisualRow(base,p,54),0,true).slice(1);colors[0]^=31;p.changes.players['54:0'].appearance={hair:0,palette:0,colors};const built=await buildDeluxeProject(file,JSON.parse(JSON.stringify(p))),out=built.rom.slice(built.base.headerSize),prepared=prepareDeluxeStructure(base,p.changes.structure),at=deluxePlayerOffsets(prepared,54,1).record;assert.equal(out[at+6]&31,31);
 const read=i=>out[i]|out[i+1]<<8,entry=0x2a6800+54*40;
 assert.ok(read(entry)&32768);
 assert.equal(read(entry+22)&32768,0);
 const palette=0x2a0000+(read(entry)&32767);
 assert.deepEqual(colors.map((_,i)=>read(palette+i*2)),colors);
 assert.equal(out[0x266fb],0x22);assert.deepEqual(p.changes.structure,before.changes.structure);assert.equal(p.changes.players['54:2'].name,before.changes.players['54:2'].name);});
test('Plus corner gate permits roster zero only for corners, not free kicks or other menus',{skip:!fixture},()=>{const base=splitRom(new Uint8Array(fs.readFileSync(fixture))).rom,out=applyDeluxeGameplay(base,base,['goalkeeper-corner']),m=new Uint8Array(0x1000000);m.set(out.slice(0x3fe000,0x400000),0xffe000);for(const picker of [0,1,2,3,4,5])for(const player of [0,1,10]){m[0x1542]=player;m[0x151e]=picker;const result=executeHook(m,0xffed00,{dp:0x1500,x:0x1234,y:0x2345},new Set([0x86ab53,0x86ab70]));assert.equal(result.calls[0].target,player!==0||picker===4?0x86ab53:0x86ab70);}assert.equal(out[0x3fed80],2);});
test('hour picker cycles automatic/day/evening/night independently of stadium and weather',{skip:!fixture||!projectPath},async()=>{const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,out=applyDeluxeGameplay(base,base,['match-hour']),m=new Uint8Array(0x1000000);
 m.set(out.slice(0x126680,0x126770),0xa4e680);
 assert.deepEqual([...out.slice(0x121ee8,0x121eec)],[128,230,160,230]);
 const calls=new Set([0xa49fbe,0xa49faf,0xa4e770,0xa49f2f]);
 for(const [addr,field,n,delta] of [[0xa4e680,28,3,-1],[0xa4e6a0,28,3,1],[0xa4e730,16,4,-1],[0xa4e750,16,4,1]]){
  for(let i=0;i<n*2;i++){
   executeHook(m,addr,{dp:0x1500},calls);
   assert.equal(m[0x1500+field],(2*n+(i+1)*delta)%n);
  }
 }
 m.set(out.slice(0x34b9e,0x34baf),0x86cb9e);for(let value=1;value<=3;value++){m[0x1510]=value;const r=executeHook(m,0x86cb9e,{dp:0x1500});assert.equal(r.r.a,value-1);}const p=JSON.parse(fs.readFileSync(projectPath)),before=structuredClone(p);p.changes.improvements=[...DELUXE_GAMEPLAY_IDS];await buildDeluxeProject(file,p);p.changes.improvements=before.changes.improvements;assert.deepEqual(p,before);});

test('per-player skin and hair use the Plus two-combination allocator without changing other teams',{skip:!fixture||!projectPath},async()=>{const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,p=JSON.parse(fs.readFileSync(projectPath)),other=structuredClone(p.changes.teamVisuals.teams['55']);for(let player=1;player<20;player++){if(player===11)continue;p.changes.players['54:'+player].appearance={hair:deluxeAppearance(base,p,54,player).hair,palette:0};}const original=deluxePlayerPalette(deluxeVisualRow(base,p,54),0),choice=original.slice();choice[1]^=31;const next=changeDeluxePlayerColors(base,p,54,1,choice),a=deluxeAppearance(base,next,54,1),b=deluxeAppearance(base,next,54,2);assert.deepEqual(deluxePlayerPalette(deluxeVisualRow(base,next,54),a.palette).slice(1,7),choice.slice(1,7));assert.deepEqual(deluxePlayerPalette(deluxeVisualRow(base,next,54),b.palette).slice(1,7),original.slice(1,7));assert.deepEqual(next.changes.teamVisuals.teams['55'],other);assert.equal(next.changes.players['54:1'].name,p.changes.players['54:1'].name);await buildDeluxeProject(file,next);});

test('skin color ramp covers all five outfield colors while preserving four keeper shades',async()=>{
 const {appearanceSkinRamp}=await import('../src/core/player-appearance.mjs');
 assert.equal(appearanceSkinRamp('#ffffff').length,4);
 const ramp=appearanceSkinRamp('#ffffff',5);assert.equal(ramp.length,5);assert.equal(ramp[4],32767);assert.ok(ramp.every((v,i)=>i===0||v>ramp[i-1]));
});
test('primary outfield palette updates skin and hair on both kits without changing uniform colors',{skip:!fixture||!process.env.ISSSD_DELUXE_MODULE_PROJECT},async()=>{
 const base=splitRom(new Uint8Array(fs.readFileSync(fixture))).rom,p=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_MODULE_PROJECT)),team=0;
 const {deluxeAppearanceCapacity}=await import('../src/core/deluxe-player-colors.mjs');
 for(let i=1;i<20;i++)if(i!==11){const key=team+':'+i;p.changes.players[key]={...p.changes.players[key],appearance:{hair:deluxeAppearance(base,p,team,i).hair,palette:0}};}
 assert.equal(deluxeAppearanceCapacity(base,p,team).used,1);
 const row=deluxeVisualRow(base,p,team),oldAway=deluxePlayerPalette(row,0,false,1),colors=deluxePlayerPalette(row,0);colors[1]^=31;
 const next=changeDeluxePlayerColors(base,p,team,1,colors),newRow=deluxeVisualRow(base,next,team),newAway=deluxePlayerPalette(newRow,0,false,1);
 assert.deepEqual(newAway.slice(1,7),colors.slice(1,7));assert.deepEqual(newAway.slice(7),oldAway.slice(7));
 assert.equal(deluxeAppearanceCapacity(base,next,team).used,2);
 const third=colors.slice();third[1]^=0x3e0;
 assert.throws(()=>changeDeluxePlayerColors(base,next,team,2,third),/duas/);
});
