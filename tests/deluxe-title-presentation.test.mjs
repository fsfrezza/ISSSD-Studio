import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDeluxeProject,buildDeluxeProject,splitRom} from '../src/core/deluxe-project.mjs';
import {createTitleComposer,renderTitleComposer} from '../src/core/deluxe-title-composer.mjs';
import {TITLE_LAYOUTS,titlePresentation,validateTitlePresentation,chooseTitleLayout,titleTimeline,titleTrackAt,hasTitlePresentationDraft,titlePresentationPalette} from '../src/core/deluxe-title-presentation.mjs';
import {titleCreditRows} from '../src/core/deluxe-title-screen.mjs';
const fixture=process.env.ISSSD_DELUXE_ROM;
test('Title presentation defaults, timing, and custom colors are independently configurable',()=>{
 const d=titlePresentation({});validateTitlePresentation(d);assert.equal(hasTitlePresentationDraft({titlePresentation:d}),false);
 d.effects.photos='center';d.speed=200;d.colors.background='#123456';d.theme='inherit';
 const t=titleTimeline(d);assert.equal(t.tracks[0].role,'photo3');assert.equal(t.tracks[1].start,150);assert.equal(titleTrackAt(t,'photo1',0).progress,0);assert.equal(titleTrackAt(t,'ball',t.total).progress,1);
 assert.equal(titlePresentationPalette({},d).background,'#123456');
 assert.equal(hasTitlePresentationDraft({titlePresentation:d}),true);
 assert.throws(()=>validateTitlePresentation({...d,speed:0}),/inválida/);
 assert.throws(()=>validateTitlePresentation({...d,layout:'panels'}),/inconsistente/);
});
test('Native title remains unchanged while alternative layouts, original credits and exported project survive', {skip:!fixture},async()=>{
 const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,p=await createDeluxeProject(file),native=createTitleComposer(base),snapshot=JSON.stringify(native);
 let d=titlePresentation({});for(const layout of Object.keys(TITLE_LAYOUTS).filter(l=>l!=='current')){d=chooseTitleLayout(d,native,layout,d.draft);validateTitlePresentation(d);assert.deepEqual(d.draft.assets,native.assets);assert.equal(JSON.stringify(native),snapshot);assert.ok(renderTitleComposer(d.draft).rgba.some(v=>v));}
 d=chooseTitleLayout(d,native,'current',d.draft);assert.equal(JSON.stringify(native),snapshot);assert.ok(d.draft);
 d=chooseTitleLayout(d,native,'focus',native);p.changes.titlePresentation=JSON.parse(JSON.stringify(d));assert.equal(p.changes.titlePresentation.layout,'focus');assert.equal(p.changes.titlePresentation.draft.elements.filter(e=>e.role.startsWith('photo')&&e.visible).length,5);
 const rows=titleCreditRows(base,{texts:{copyright:'2026',license:'2Z GAMES'}});assert.equal(rows.length,2);assert.equal(rows[0].text,'2026');assert.ok(rows[0].chars.every(c=>c.tile?.length===32));assert.equal(rows[1].y,206);
 assert.deepEqual((await buildDeluxeProject(file,p)).rom,file);
});
