import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {announcementRegions,compileAnnouncementComposition,composeAnnouncement} from '../src/core/deluxe-announcement-composition.mjs';
import {DESIGN_SCREENS,screenDesign} from '../src/core/deluxe-screen-designs.mjs';
test('announcement regions are aligned and do not overlap',()=>{
 for(const layout of DESIGN_SCREENS['09'].layouts){
  const regions=announcementRegions(layout),occupied=new Set();
  for(const r of regions){assert.equal((r.x|r.y|r.w|r.h)&7,0);for(let y=r.y;y<r.y+r.h;y+=8)for(let x=r.x;x<r.x+r.w;x+=8){const k=y*256+x;assert.ok(!occupied.has(k));occupied.add(k);}}
 }
});
test('independent announcement fields fit in native VRAM and only alter their own map and tile region',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=fs.readFileSync(process.env.ISSSD_DELUXE_ROM),project={changes:{screenDesigns:{'09':{...screenDesign({},'09'),layout:'transmissao'}}}},c=compileAnnouncementComposition(base,project);
 assert.ok(c.tileCount<=384);assert.deepEqual(c.groups.map(g=>g.variants.length),[36,36,8,3,4,4,3,3]);
 const a=composeAnnouncement(c),b=composeAnnouncement(c,{referee:3}),g=c.groups.find(g=>g.key==='referee');
 assert.notDeepEqual(a.bytes,b.bytes);assert.deepEqual(a.bytes.slice(0,g.offset*32),b.bytes.slice(0,g.offset*32));assert.deepEqual(a.bytes.slice((g.offset+g.slots)*32),b.bytes.slice((g.offset+g.slots)*32));
 assert.deepEqual(a.palette,b.palette);
 const h=composeAnnouncement(c,{homeTeam:2,awayTeam:3});assert.notDeepEqual(h.palette.slice(32,96),a.palette.slice(32,96));
 const night=composeAnnouncement(c,{hour:2});assert.notDeepEqual(night.map,a.map);
});
