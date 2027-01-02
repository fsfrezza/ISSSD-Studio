import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {galvaoSoundChoices,fb96SoundChoices} from '../src/core/deluxe-sounds.mjs';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {importJapan,selectedJapan,extras,commentIds} from '../src/core/deluxe-japan-audio.mjs';
const dir=process.env.FE_ROMS??'C:/EMULADORES/Super Nintendo/JOGOS';
const read=re=>new Uint8Array(fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(n=>re.test(n)))));
const usa=read(/Deluxe \(USA\)\.sfc$/),jp=importJapan(read(/Jikkyou.*Fighting.*sfc$/));
const start='220 S 60 S 60 S 60 S 75 A 60 A 60 A 60 A 60 A 60 A 60 A 60 A 60 A 60 S 75 A 100 S 80 S 90 S 90 S 150 120 A 60 A 60 A 60 S 90 180';
const actions=process.env.FE_ACTIONS??'lA 45 lB 50 lY 55 A 60 Y 70 '.repeat(18);
for(const voice of process.argv.length>2?process.argv.slice(2):['original','japan','galvao','fb96']){
 const make={galvao:galvaoSoundChoices,fb96:fb96SoundChoices}[voice];
 assert.ok(make||['original','japan'].includes(voice));
 const p=await createDeluxeProject(usa);
 if(make)p.changes.sounds=make(usa,JSON.parse(fs.readFileSync('deluxe-editor/'+voice+'-samples.json')));
 const seed=process.env.FE_CARD_SEED;
 for(const c of seed===undefined?[false,true]:[true]){
  const active=selectedJapan(jp.clips,voice==='japan',c);
  if(active)p.changes.japaneseAudio=active;
  const {rom}=await buildDeluxeProject(usa,p);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fe-match-'));
  const file=path.join(temp,'game.sfc');
  try{
   fs.writeFileSync(file,rom);
   const log=execFileSync('python',['-B','scripts/fe_pad.py','usa','hudprobe',...(start+' '+(seed===undefined?actions:'cards '+seed)).trim().split(/\s+/)],{
    encoding:'utf8',env:{...process.env,FE_TEST_ROM:file,FE_MATCH_TRACE:'1',FE_EXTRAS:extras.join(',')}
   });
   if(seed!==undefined){
    console.log(log);
    if(voice==='original'&&seed==='179'&&!process.env.FE_TACKLE)assert.match(log,/^179 .*495, 41.*569, 'jp540'.*623, 'jp64'/m);
    continue;
   }
   const events=[...log.matchAll(/^(\d+) \w+ \((\d+),/gm)].map(([,frame,id])=>[+frame,+id]);
   const heard=events.map(([,id])=>id>=75?extras[id-75]:null).filter(Boolean);
   console.log(voice,c,events.map(([frame,id])=>frame+'@'+(id>=75?'JP'+extras[id-75]:id)).join(' '));
   assert.ok(events.some(([,id])=>id===39));
   assert.equal(heard.includes(570),c);
   assert.equal(heard.includes(467),c&&voice==='japan');
   if(!c)assert.ok(!heard.some(id=>commentIds.includes(id)));
  }finally{fs.rmSync(file,{force:true});fs.rmdirSync(temp);}
 }
}
