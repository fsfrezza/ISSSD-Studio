import test from 'node:test';
import assert from 'node:assert/strict';
import {GRADE_PARTICIPANTS,GRADE_BADGE,gradeParticipantColor,gradeBadgePixels,gradeBadgeTiles} from '../src/core/deluxe-grade-participant.mjs';
import {prepareGradePages} from '../src/core/deluxe-grade-runtime.mjs';
import {GRADE_TILE_SLOTS} from '../src/core/deluxe-grade-scene.mjs';
test('all eight participants and CPU have distinct badges and default backgrounds',()=>{
 assert.deepEqual(GRADE_PARTICIPANTS,['1P','2P','3P','4P','5P','6P','7P','8P','CPU']);
 assert.equal(gradeParticipantColor('#102030',0),'#102030');
 assert.equal(new Set(GRADE_PARTICIPANTS.map((_,i)=>gradeParticipantColor('#102030',i))).size,9);
 assert.equal(new Set(GRADE_PARTICIPANTS.map((_,i)=>String(gradeBadgePixels(i)))).size,9);
 for(let i=0;i<9;i++){
  const pix=gradeBadgePixels(i),b=gradeBadgeTiles(i,2,7);
  for(let y=0;y<8;y++)for(let x=0;x<16;x++){
   let v=0;for(let p=0;p<4;p++)v|=(b[(x>>3)*32+(p>>1)*16+y*2+(p&1)]>>(7-(x&7))&1)<<p;
   assert.equal(v,pix[y*16+x]?7:2);
  }
 }
});
test('only grade maps reserve the two runtime badge tiles',()=>{
 const tilemap=new Uint8Array(2048);for(let i=0;i<tilemap.length;i+=2){tilemap[i]=GRADE_TILE_SLOTS[0]&255;tilemap[i+1]=GRADE_TILE_SLOTS[0]>>8;}
 const f={count:1,blocks:[new Uint8Array(2048)],tilemap,palette:new Uint8Array(256)};
 const {frames}=prepareGradePages([f,f],[1,2],1);
 const at=(GRADE_BADGE.y/8*32+GRADE_BADGE.x/8)*2;
 assert.equal(frames[0].map[at]|frames[0].map[at+1]<<8,GRADE_BADGE.tile);
 assert.equal(frames[0].map[at+2]|frames[0].map[at+3]<<8,GRADE_BADGE.tile+1);
 assert.equal(frames[1].map[at]|frames[1].map[at+1]<<8,0);
});
