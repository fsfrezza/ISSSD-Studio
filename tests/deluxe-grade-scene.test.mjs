import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeGradeFrame,GRADE_TILE_SLOTS} from '../src/core/deluxe-grade-scene.mjs';
import {snapGradeTextMask} from '../src/core/deluxe-grade-renderer.mjs';
import {effectiveDesign,screenDesign} from '../src/core/deluxe-screen-designs.mjs';

test('grade scene converts custom colors into valid SNES 4bpp tiles and palette',()=>{
 const changes={screenDesigns:{'05':{...screenDesign({},'05'),layout:'grade-destaque',colors:{background:'#ff0000',text:'#00ff00'}}}};
 const design=effectiveDesign(changes,'05'),rgba=new Uint8ClampedArray(256*224*4);
 for(let y=0;y<224;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4;rgba.set(x<8&&y<8?[0,255,0,255]:[255,0,0,255],i);}
 const f=encodeGradeFrame({rgba,sources:[],design});
 assert.equal(f.tilemap.length,2048);assert.equal(f.palette.length,256);assert.equal(f.blocks.length,6);assert.ok(f.count<=GRADE_TILE_SLOTS.length);
 const pixel=(tx,ty)=>{const pos=(ty*32+tx)*2,entry=f.tilemap[pos]|f.tilemap[pos+1]<<8,slot=GRADE_TILE_SLOTS.indexOf(entry&1023),tile=f.blocks[slot>>6].subarray((slot%64)*32);const ix=[0,1,16,17].reduce((n,k,p)=>n|((tile[k]>>7&1)<<p),0);const a=((entry>>10&7)*16+ix)*2;return f.palette[a]|f.palette[a+1]<<8;};
 assert.equal(pixel(0,0),0x03e0);assert.equal(pixel(1,0),0x001f);
});

test('double page atlas preserves pixels and reserves only the new SRAM tail',async()=>{
 const {prepareGradePages,GRADE_PAGES,GRADE_SRAM_SIZE,GRADE_NAVIGATION_TASKS,GRADE_ENTRY_TASK}=await import('../src/core/deluxe-grade-runtime.mjs');
 const design=effectiveDesign({screenDesigns:{'05':{...screenDesign({},'05'),layout:'grade-destaque'}}},'05');
 const make=flip=>{const rgba=new Uint8ClampedArray(256*224*4);for(let y=0;y<224;y++)for(let x=0;x<256;x++){const a=(y*256+x)*4;rgba.set((flip?7-x%8:x%8)<y%8?[255,255,255,255]:[0,0,0,255],a);}return encodeGradeFrame({rgba,sources:[],design});};
 const frames=[make(false),make(true)],prepared=prepareGradePages(frames);
 assert.ok(prepared.common>0);
 function decode(tilemap,palette,getTile){
  const pixels=[];
  for(let y=0;y<224;y++)for(let x=0;x<256;x++){
   const n=((y>>3)*32+(x>>3))*2,v=tilemap[n]|tilemap[n+1]<<8,til=getTile(v&1023),tx=(x&7)^((v&0x4000)?7:0),ty=(y&7)^((v&0x8000)?7:0);
   const ix=[0,1,16,17].reduce((sum,k,p)=>sum|((til[ty*2+k]>>(7-tx)&1)<<p),0),addr=((v>>10&7)*16+ix)*2;
   pixels.push(palette[addr]|palette[addr+1]<<8);
  }
  return pixels;
 }
 for(const [i,f] of frames.entries()){
  const p=prepared.frames[i];assert.deepEqual(decode(p.map,p.palette,n=>p.bytes.subarray(n*32,n*32+32)),decode(f.tilemap,f.palette,n=>{const slot=GRADE_TILE_SLOTS.indexOf(n);return f.blocks[slot>>6].subarray((slot&63)*32,(slot&63)*32+32);}));
 }
 assert.deepEqual(prepared.frames[0].bytes.slice(0,prepared.common*32),prepared.frames[1].bytes.slice(0,prepared.common*32));
 assert.equal(1024*2**GRADE_SRAM_SIZE,32768);
 assert.deepEqual(GRADE_PAGES.map(p=>[p.backup,p.backup+0x3000]),[[8192,20480],[20480,32768]]);
 assert.ok([0xacc4,0xae30,0xad13,0xad1c,0xabe1,0xadf1,0x86dd].every(t=>GRADE_NAVIGATION_TASKS.includes(t)));
 assert.ok(!GRADE_NAVIGATION_TASKS.includes(0xadb0));
 assert.equal(GRADE_ENTRY_TASK,0xacbc);
 assert.ok(GRADE_NAVIGATION_TASKS.includes(GRADE_ENTRY_TASK));
});

test('native text coverage produces solid pixels with exact design color',()=>{
 const image={data:new Uint8ClampedArray([0,0,0,0,255,255,255,111,255,255,255,112,255,255,255,200,255,255,255,255])};
 assert.equal(snapGradeTextMask(image,'#a1b2c3'),image);
 assert.deepEqual([...image.data],[161,178,195,0,161,178,195,0,161,178,195,255,161,178,195,255,161,178,195,255]);
});

test('small statistics use stable integer-pixel glyphs and aligned digits',async()=>{
 const {drawGradeDataText}=await import('../src/core/deluxe-grade-renderer.mjs');
 for(const size of [8,12,14]){
  const pixels=[],ctx={fillRect:(...args)=>pixels.push(args)};
  assert.equal(drawGradeDataText(ctx,'59',234,72,{size,align:'right',color:'#ffffff'}),true);
  assert.ok(pixels.every(([x,y,w,h])=>Number.isInteger(x)&&Number.isInteger(y)&&w===1&&h===1));
  assert.ok(pixels.every(([x])=>x>=223&&x<234));
  assert.ok(pixels.some(([x])=>x===233));
  assert.equal(ctx.fillStyle,'#ffffff');
  assert.equal(drawGradeDataText(ctx,'GK',120,72,{size,color:'#abcdef'}),true);
 }
});

test('grade explicit flag overrides crest-only preference without editing the team',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {readFileSync}=await import('node:fs');
 const {selectionGradeArtwork}=await import('../src/core/deluxe-selection-runtime.mjs');
 const {deluxeTeamFlag}=await import('../src/core/deluxe-team-preview.mjs');
 const {createDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const {deluxeTeamIdentity}=await import('../src/core/deluxe-team-identity.mjs');
 const rom=new Uint8Array(readFileSync(process.env.ISSSD_DELUXE_ROM));
 const p=await createDeluxeProject(rom),slot=0,id=deluxeTeamIdentity(slot,p.changes.structure).plusId;
 const crest={width:32,height:32,colors:[0,31],pixels:Array(1024).fill(1)};
 p.changes.identityAssets={enabled:true,teams:{[id]:{useFlag:false,useCrest:true,crest}}};
 p.changes.selectionLayoutApplied={mode:'mixed',secondaryFlag:false,flagAboveCrest:true,gridLabels:true,designIdentity:'auto'};
 assert.equal(selectionGradeArtwork(rom,p,slot),crest);
 const saved=JSON.stringify(p.changes.identityAssets);
 p.changes.selectionLayoutApplied.designIdentity='flag';
 assert.deepEqual(selectionGradeArtwork(rom,p,slot),deluxeTeamFlag(rom,p,slot));
 assert.equal(JSON.stringify(p.changes.identityAssets),saved);
 p.changes.selectionLayoutApplied.designIdentity='crest';
 assert.equal(selectionGradeArtwork(rom,p,slot),crest);
});

test('grade composition separates the two areas and preserves custom HD assets',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {readFileSync}=await import('node:fs');
 const {createDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const {gradeAreaArtwork,gradeCrestArtwork}=await import('../src/core/deluxe-selection-runtime.mjs');
 const {deluxeTeamIdentity}=await import('../src/core/deluxe-team-identity.mjs');
 const {encodeIdentityRgba,validateIdentityAssets}=await import('../src/core/deluxe-identity-assets.mjs');
 const rom=new Uint8Array(readFileSync(process.env.ISSSD_DELUXE_ROM)),p=await createDeluxeProject(rom),slot=0,id=deluxeTeamIdentity(slot,p.changes.structure).plusId;
 const asset=(w,h)=>encodeIdentityRgba(Uint8Array.from({length:w*h*4},(_,i)=>i%4===3?255:i%4===0?255:0),w,h);
 const gradeCrest=asset(64,64),gradeFlag=asset(72,48);
 p.changes.identityAssets={enabled:true,teams:{[id]:{useCrest:false,useFlag:true,gradeCrest,gradeFlag}}};
 validateIdentityAssets(p.changes.identityAssets);
 assert.equal(gradeAreaArtwork(rom,p,slot,'crest-flag','highlight'),gradeCrest);
 assert.equal(gradeAreaArtwork(rom,p,slot,'crest-flag','grid'),gradeFlag);
 assert.equal(gradeAreaArtwork(rom,p,slot,'flag-crest','highlight'),gradeFlag);
 assert.equal(gradeAreaArtwork(rom,p,slot,'flag-crest','grid'),gradeCrest);
 assert.equal(gradeCrestArtwork({},0).width,64);
 assert.equal(gradeCrestArtwork({},59).width,64);
 assert.equal(screenDesign({screenDesigns:{'05':{layout:'grade-destaque',identity:'flag'}}},'05').gradeComposition,'crest-flag');
 assert.throws(()=>validateIdentityAssets({teams:{[id]:{gradeCrest:{...gradeCrest,width:63}}}}));
});

test('all 60 grade crest masters have matching 64px indexed artwork',async()=>{
 const {readFileSync}=await import('node:fs');
 const {deluxeGradeCrest,gradeCrestMasterName}=await import('../src/core/deluxe-grade-crests.mjs');
 const {validateIdentityAssets}=await import('../src/core/deluxe-identity-assets.mjs');
 for(let id=0;id<60;id++){
  const name=gradeCrestMasterName(id),png=readFileSync(new URL('../deluxe-editor/assets/crests-128/'+name,import.meta.url)),art=deluxeGradeCrest(id);
  assert.equal(png.readUInt32BE(16),128);assert.equal(png.readUInt32BE(20),128);
  assert.equal(art.width,64);assert.equal(art.height,64);assert.equal(art.pixels.length,4096);
  assert.ok(art.pixels.some(x=>x>0));assert.ok(art.pixels.some(x=>x===0));
  validateIdentityAssets({teams:{[id]:{gradeCrest:art,gradeCrestMaster:'data:image/png;base64,'+png.toString('base64')}}});
 }
});

test('reference flags use stable national colors, custom grade flags and native project option remain available',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {readFileSync}=await import('node:fs');
 const {createDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const {gradeAreaArtwork,gradeReferenceFlag}=await import('../src/core/deluxe-selection-runtime.mjs');
 const {deluxeTeamFlag}=await import('../src/core/deluxe-team-preview.mjs');
 const {deluxeTeamIdentity}=await import('../src/core/deluxe-team-identity.mjs');
 const rom=new Uint8Array(readFileSync(process.env.ISSSD_DELUXE_ROM)),p=await createDeluxeProject(rom);
 const slot=Array.from({length:54},(_,i)=>i).find(i=>deluxeTeamIdentity(i,p.changes.structure).plusId===33);
 assert.ok(Number.isInteger(slot));
 const ref=gradeAreaArtwork(rom,p,slot,'crest-flag','grid');
 assert.equal(ref.width,72);assert.equal(ref.height,48);
 const rgb=c=>[c&31,c>>5&31,c>>10&31];
 const left=rgb(ref.colors[ref.pixels[24*72+8]]),right=rgb(ref.colors[ref.pixels[24*72+63]]);
 assert.ok(left[1]>left[0]&&left[1]>left[2]);assert.ok(right[0]>right[1]&&right[0]>right[2]);
 p.changes.screenDesigns={'05':{...screenDesign({},'05'),layout:'grade-destaque',gradeFlagSource:'project'}};
 assert.deepEqual(gradeAreaArtwork(rom,p,slot,'crest-flag','grid'),deluxeTeamFlag(rom,p,slot));
 p.changes.identityAssets={teams:{33:{gradeFlag:ref}}};
 assert.equal(gradeAreaArtwork(rom,p,slot,'crest-flag','grid'),ref);
 assert.equal(gradeReferenceFlag({structure:{teams:[{plusId:33,name:'CLUBE PERSONALIZADO'}]}},33),null);
 assert.equal(gradeReferenceFlag({},58),null);
});

test('adaptive outline is theme-aware, rendering-only and audits every crest at both sizes',async()=>{
 const {gradeDisplayArtwork}=await import('../src/core/deluxe-grade-artwork.mjs');
 const {deluxeGradeCrest}=await import('../src/core/deluxe-grade-crests.mjs');
 const {DESIGN_PALETTES}=await import('../src/core/deluxe-screen-designs.mjs');
 for(const palette of Object.values(DESIGN_PALETTES))for(let i=0;i<60;i++){
  const source=deluxeGradeCrest(i),before=JSON.stringify(source);
  for(const [area,selected,width] of [['highlight',false,64],['grid',false,16],['grid',true,16]]){
   const r=gradeDisplayArtwork(source,'crest',area,palette,selected);
   assert.equal(r.width,width);assert.equal(r.height,width);assert.ok(r.colors.length<=16);
   assert.ok(r.pixels.some(Boolean));assert.ok(r.pixels.every(p=>p>=0&&p<r.colors.length));
  }
  assert.equal(JSON.stringify(source),before);
 }
 const source={width:64,height:64,colors:[0,0x0842],pixels:Array.from({length:4096},(_,i)=>i%64>10&&i%64<54&&i>>6>10&&i>>6<54?1:0)};
 const r=gradeDisplayArtwork(source,'crest','highlight',DESIGN_PALETTES.estadio);
 assert.ok(r.colors.includes(0x7fff));assert.ok(r.pixels.filter(Boolean).length>source.pixels.filter(Boolean).length);
 const mexico=deluxeGradeCrest(33);
 assert.ok(mexico.pixels.filter(p=>p&&(mexico.colors[p]&31)>=25&&(mexico.colors[p]>>5&31)>=25&&(mexico.colors[p]>>10&31)>=25).length>100);
});

test('five revised national crests use larger independent sources and retain 64px graphics',async()=>{
 const {readFileSync}=await import('node:fs');
 const {deluxeGradeCrest}=await import('../src/core/deluxe-grade-crests.mjs');
 const {gradeDisplayArtwork}=await import('../src/core/deluxe-grade-artwork.mjs');
 const {DESIGN_PALETTES}=await import('../src/core/deluxe-screen-designs.mjs');
 const manifest=JSON.parse(readFileSync(new URL('../deluxe-editor/assets/crests-128/sources.json',import.meta.url),'utf8'));
 for(const id of [12,13,45,52,53]){
  const s=manifest.find(x=>x.plusId===id),a=deluxeGradeCrest(id);
  assert.ok(s.sourceDimensions.every(n=>n>=100));assert.ok(s.quality.startsWith('high-resolution'));
  assert.match(s.source,/football-logos\/logos\//);
  assert.ok(new Set(a.pixels.filter(Boolean).map(p=>a.colors[p])).size>=5);
  for(const palette of Object.values(DESIGN_PALETTES)){
   const rendered=gradeDisplayArtwork(a,'crest','highlight',palette);
   assert.equal(rendered.width,64);assert.equal(rendered.height,64);
   assert.ok(rendered.pixels.filter(Boolean).length>=900);
  }
 }
});
