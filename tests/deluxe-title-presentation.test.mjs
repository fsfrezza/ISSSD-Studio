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

test('Independent stripe effects preserve alpha, animate after entry and accept older saved projects',async()=>{
 const {animateTitleStripe}=await import('../src/core/deluxe-title-presentation.mjs');
 const d=titlePresentation({});delete d.effects.stripe;validateTitlePresentation(d);assert.equal(titlePresentation({titlePresentation:d}).effects.stripe,'native');
 d.effects.stripe='wave';d.effects.logo='none';const t=titleTimeline(d);
 assert.equal(t.tracks.find(x=>x.role==='stripe').effect,'wave');assert.equal(t.tracks.find(x=>x.role==='logo').effect,'none');
 const rgba=new Uint8ClampedArray(256*224*4);for(let i=0;i<rgba.length;i+=4)if(i%12===0)rgba.set([30,120,230,180],i);
 const original=rgba.slice();for(const effect of ['native','pulse','wave','shine']){
  const first=animateTitleStripe(rgba,effect,0),second=animateTitleStripe(rgba,effect,900);assert.notDeepEqual(first,second,effect);
  for(let i=3;i<rgba.length;i+=4)assert.equal(second[i],rgba[i],effect);
 }
 assert.deepEqual(rgba,original);assert.equal(animateTitleStripe(rgba,'none',100),rgba);
 assert.throws(()=>validateTitlePresentation({...d,effects:{...d.effects,stripe:'invalid'}}),/Efeito/);
});

test('Locked imported title retains its 160 × 54 proportions and full silhouette; explicit masks are preserved', {skip:!fixture},async()=>{
 const {composerAsset,fitTitleLayerReplacement,fitTitleGraphicClip,repairTitleGraphicLayers,validateTitleComposer}=await import('../src/core/deluxe-title-composer.mjs');
 const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,m=createTitleComposer(base),logo=m.elements.find(e=>e.role==='logo'),stripe=m.elements.find(e=>e.role==='stripe'),ball=m.elements.find(e=>e.role==='ball'),photo=m.elements.find(e=>e.role==='photo1');
 const rgba=new Uint8ClampedArray(160*54*4);for(let i=0;i<rgba.length;i+=4)rgba.set([255,150,40,255],i);
 const newArt=composerAsset({width:160,height:54,rgba});
 Object.assign(logo,{x:21,y:39,width:162,height:60,clipX:22,clipY:42,clipW:160,clipH:54});
 m.assets[logo.assetKey]=newArt;fitTitleLayerReplacement(logo,newArt);fitTitleGraphicClip(logo,newArt);
 assert.deepEqual([logo.x,logo.y,logo.width,logo.height,logo.scaleX,logo.scaleY],[22,42,160,54,100,100]);
 assert.equal(renderTitleComposer(m,{onlyId:logo.id}).rgba.filter((v,i)=>i%4===3&&v).length,160*54);
 const before=structuredClone(photo.maskPoints);stripe.clipX=40;stripe.clipY=50;stripe.clipW=150;stripe.clipH=20;ball.clipW=20;
 const full=structuredClone(m);for(const e of full.elements.filter(e=>['stripe','ball'].includes(e.role)))Object.assign(e,{clipX:0,clipY:0,clipW:256,clipH:224});
 assert.equal(repairTitleGraphicLayers(m),true);for(const role of ['stripe','ball'])assert.deepEqual(renderTitleComposer(m,{onlyId:role}).rgba,renderTitleComposer(full,{onlyId:role}).rgba);
 assert.deepEqual(photo.maskPoints,before);validateTitleComposer(m);assert.equal(repairTitleGraphicLayers(m),false);
 const prepared=structuredClone(m);prepared.prepared=true;assert.equal(repairTitleGraphicLayers(prepared),false);
});

test('Photo-only and group transforms work on every layout, preserving stored geometry', {skip:!fixture},async()=>{
 const {moveTitlePhoto,resizeTitlePhoto,titleMaskBounds}=await import('../deluxe-editor/title-workspace.mjs');
 const {validateTitleComposer}=await import('../src/core/deluxe-title-composer.mjs');
 const base=splitRom(new Uint8Array(fs.readFileSync(fixture))).rom,native=createTitleComposer(base);
 for(const layout of Object.keys(TITLE_LAYOUTS)){
  const d=chooseTitleLayout(titlePresentation({}),native,layout,native),m=layout==='current'?structuredClone(native):d.draft,e=m.elements.find(q=>q.role==='photo1');e.visible=true;
  const a=m.assets[e.assetKey],old=structuredClone(e),b=titleMaskBounds(e);
  moveTitlePhoto(e,old,e.x+3,e.y+4,'photo');assert.deepEqual(titleMaskBounds(e),b,layout);
  const moved=structuredClone(e),scale=Math.min(1.2,512/a.width,448/a.height);resizeTitlePhoto(e,moved,a,a.width*scale,a.height*scale,'photo');assert.deepEqual(titleMaskBounds(e),b,layout);
  const resized=structuredClone(e);moveTitlePhoto(e,resized,e.x+2,e.y-3,'group');assert.notDeepEqual(titleMaskBounds(e),b,layout);
  const oldGroup=structuredClone(e),oldBounds=titleMaskBounds(oldGroup);resizeTitlePhoto(e,oldGroup,a,e.width*.8,e.height*.8,'group');assert.ok(Math.abs(titleMaskBounds(e).w-oldBounds.w*.8)<1e-6,layout);
  validateTitleComposer(JSON.parse(JSON.stringify(m)));assert.ok(renderTitleComposer(m).rgba.some(v=>v),layout);
 }
});

test('Optional draft border follows the edited crop instead of the native polygon',async()=>{
 const {composerAsset}=await import('../src/core/deluxe-title-composer.mjs');
 const {moveTitlePhoto}=await import('../deluxe-editor/title-workspace.mjs');
 const rgba=new Uint8ClampedArray(10*10*4);for(let i=0;i<rgba.length;i+=4)rgba.set([20,100,150,255],i);
 const e={id:'p',role:'photo1',assetKey:'p',x:20,y:30,width:10,height:10,scaleX:100,scaleY:100,clipX:20,clipY:30,clipW:10,clipH:10,maskPoints:null,rotationX:0,rotationY:0,rotationZ:0,opacity:100,priority:0,visible:true,transparent:true,conversion:'auto'};
 const m={elements:[e],assets:{p:composerAsset({width:10,height:10,rgba})}};
 const at=(frame,x,y)=>Array.from(frame.rgba.slice((y*256+x)*4,(y*256+x)*4+4));
 assert.deepEqual(at(renderTitleComposer(m,{photoBorder:true}),20,30),[255,255,255,255]);
 moveTitlePhoto(e,structuredClone(e),40,50,'group');const frame=renderTitleComposer(m,{photoBorder:true});
 assert.deepEqual(at(frame,20,30),[0,0,0,0]);assert.deepEqual(at(frame,40,50),[255,255,255,255]);assert.deepEqual(at(frame,44,54),[20,100,150,255]);
});

test('Photo moldura color/thickness and antialiasing are independent of geometry and alpha outside the mask',async()=>{
 const {composerAsset,validateTitlePhotoStyle}=await import('../src/core/deluxe-title-composer.mjs');
 const rgba=new Uint8ClampedArray(20*20*4);for(let i=0;i<rgba.length;i+=4)rgba.set([20,100,150,255],i);
 const e={id:'p',role:'photo1',assetKey:'p',x:10,y:10,width:20,height:20,clipX:10,clipY:10,clipW:20,clipH:20,maskPoints:[[10,12],[29,17],[29,29],[10,29]],rotationX:0,rotationY:0,rotationZ:0,opacity:100,priority:0,visible:true,transparent:true,conversion:'auto',photoStyle:{smooth:'none',width:0,color:'#e03020'}};
 const m={elements:[e],assets:{p:composerAsset({width:20,height:20,rgba})}},at=(f,x,y)=>Array.from(f.rgba.slice((y*256+x)*4,(y*256+x)*4+4)),shape=structuredClone(e.maskPoints);
 const normal=renderTitleComposer(m);assert.equal(normal.rgba.filter((v,i)=>i%4===3&&v>0&&v<255).length,0);
 for(const smooth of ['light','high']){e.photoStyle.smooth=smooth;const softened=renderTitleComposer(m);assert.ok(softened.rgba.some((v,i)=>i%4===3&&v>0&&v<255));assert.deepEqual(e.maskPoints,shape);}
 e.photoStyle={smooth:'none',width:2,color:'#e03020'};const framed=renderTitleComposer(m);assert.deepEqual(at(framed,10,15),[224,48,32,255]);assert.deepEqual(at(framed,19,23),[20,100,150,255]);assert.deepEqual(at(framed,5,5),[0,0,0,0]);
 assert.throws(()=>validateTitlePhotoStyle({...e.photoStyle,width:4}),/Moldura/);
});
test('Per-photo border styles survive layouts and compile to the native title palette', {skip:!fixture},async()=>{
 const {prepareTitleComposer,validateTitleComposer}=await import('../src/core/deluxe-title-composer.mjs');
 const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,native=createTitleComposer(base),before=JSON.stringify(native);
 for(const layout of Object.keys(TITLE_LAYOUTS)){const d=chooseTitleLayout(titlePresentation({}),native,layout,native),m=d.draft??structuredClone(native),e=m.elements.find(e=>e.role==='photo1');e.photoStyle={smooth:'high',width:2,color:'#e0a030'};e.visible=true;validateTitleComposer(JSON.parse(JSON.stringify(m)));assert.ok(renderTitleComposer(m,{onlyId:e.id}).rgba.some(v=>v));}
 assert.equal(JSON.stringify(native),before);
 for(const smooth of ['none','light','high']){const p=await createDeluxeProject(file),m=structuredClone(native);for(const e of m.elements.filter(e=>e.role.startsWith('photo')))e.photoStyle={smooth,width:1,color:'#ffffff'};p.changes.titleScreen=prepareTitleComposer(base,{photoBorder:true},m);assert.equal(p.changes.titleScreen.photoBorder,undefined);assert.equal(p.changes.titleScreen.photoTiles.length,14848);assert.notDeepEqual((await buildDeluxeProject(file,p)).rom,file);}
});

test('Native title background, credit colors and pixel shadows compile; original animation and PRESS START tiles are preserved', {skip:!fixture},async()=>{
 const {nativeTitleStyle}=await import('../src/core/deluxe-title-native-style.mjs');
 const {konamiLzDecompress}=await import('../src/core/konami-lz.mjs');
 const {TITLE_FONT_DESCRIPTOR}=await import('../src/core/deluxe-title-font.mjs');
 const {readTitlePalettes}=await import('../src/core/deluxe-title-screen.mjs');
 const file=new Uint8Array(fs.readFileSync(fixture)),base=splitRom(file).rom,p=await createDeluxeProject(file);
 p.changes.titlePresentation={...titlePresentation({}),colors:{background:'#ffffff',border:'#ffffff',text:'#ffd500',shadow:'#297031'},shadow:true};
 assert.equal(hasTitlePresentationDraft(p.changes),false);
 const style=nativeTitleStyle(base,p.changes);
 const source=readTitlePalettes(base),out=splitRom((await buildDeluxeProject(file,p)).rom).rom;
 const actual=readTitlePalettes(out);
 assert.equal(actual.find(q=>q.id==='stripe').colors[0],32767);
 assert.deepEqual(actual.find(q=>q.id==='stripe').colors.slice(1),source.find(q=>q.id==='stripe').colors.slice(1));
 assert.deepEqual(actual.find(q=>q.id==='text').colors,style.palettes.text);
 const font=b=>{const at=TITLE_FONT_DESCRIPTOR,a=b[at]|b[at+1]<<8|b[at+2]<<16;return konamiLzDecompress(b,((a>>>16)&127)*32768+(a&32767)).data;};
 const before=font(base),after=font(out);
 assert.notDeepEqual(before.slice(0,32),after.slice(0,32));
 assert.deepEqual(before.slice(20*32,28*32),after.slice(20*32,28*32));
 const values=new Set();for(let y=0;y<8;y++)for(let x=0;x<8;x++)values.add([0,1,16,17].reduce((n,k,i)=>n|((after[y*2+k]>>(7-x)&1)<<i),0));
 assert.deepEqual([...values].sort(),[0,1,2]);
 p.changes.titlePresentation.effects.photos='fade';assert.equal(hasTitlePresentationDraft(p.changes),true);
});

test('classic flame is entrance-only; alternative stripe effects may loop on final title',async()=>{
 const {titleStripeContinuous}=await import('../src/core/deluxe-title-presentation.mjs');
 assert.equal(titleStripeContinuous('native'),false);assert.equal(titleStripeContinuous('none'),false);
 for(const effect of ['pulse','wave','shine'])assert.equal(titleStripeContinuous(effect),true);
});
