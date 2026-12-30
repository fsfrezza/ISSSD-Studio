import assert from 'node:assert/strict';
import test from 'node:test';
import {COMPETITION_INTRO_SCENE,competitionIntro,competitionIntroMask,competitionIntroFrames,validateCompetitionIntro,INTRO_LAYOUTS} from '../src/core/deluxe-competition-intro.mjs';
test('the native shared opening selects independent titles, layouts and themes',()=>{
 const changes={championshipPots:[],megaCup:{}};
 assert.equal(competitionIntroMask(changes),36);
 assert.equal(competitionIntro(changes,'cup').title,'COPA DO MUNDO');
 assert.equal(competitionIntro(changes,'league').title,'LIGA MUNDIAL');
 const offset=COMPETITION_INTRO_SCENE.offset,original=competitionIntroFrames({changes});
 assert.ok(original[offset]&&original[offset+1]);
 assert.notDeepEqual(original[offset].blocks,original[offset+1].blocks);
 for(const layout of Object.keys(INTRO_LAYOUTS).filter(k=>k!=='original')){
  changes.competitionIntro={cup:{...competitionIntro(changes,'cup'),layout,title:'MUNDIAL DE CLUBES'},league:{...competitionIntro(changes,'league'),layout:'original'}};
  validateCompetitionIntro(changes.competitionIntro);
  assert.equal(competitionIntroMask(changes),4);
  const frames=competitionIntroFrames({changes});
  assert.ok(frames[offset]);assert.equal(frames[offset+1],undefined);
 }
 assert.throws(()=>validateCompetitionIntro({cup:{...competitionIntro(changes,'cup'),title:'a'.repeat(25)}}),/inválida/);
});
