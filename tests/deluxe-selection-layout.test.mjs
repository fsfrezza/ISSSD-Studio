import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSelectionLayoutEditor,selectionComposition,compositionLayout} from '../deluxe-editor/selection-layout.mjs';

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.handlers = {};
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(key, value) { this[key] = value; }
  addEventListener(key, value) { this.handlers[key] = value; }
  getContext() {
    return {
      drawImage: source => { this.source = source; },
      createImageData: (width, height) => ({data: new Uint8ClampedArray(width * height * 4)}),
      putImageData: data => { this.image = data; },
    };
  }
}

test('selection preview renders the real group and switches the displayed artwork', async () => {
  const root = new Element('div');
  root.ownerDocument = {
    createElement: tag => new Element(tag),
    createTextNode: text => text,
  };
  const team = {projectSlot: 0, plusId: 14, name: 'Brasil'};
  const rival = {projectSlot: 1, plusId: 12, name: 'Argentina'};
  const crest = {width: 32, height: 32, colors: [0, 31], pixels: Array(1024).fill(1)};
  const project = {changes: {identityAssets: {teams: {14: {crest}}}}};
  const photoCanvas = {width: 96, height: 64};
  const flagCanvas = {width: 24, height: 16};
  let nextLayout;
  let activeSlot;
  let applied;
  const editor = renderSelectionLayoutEditor(root, {
    project, teamId: team.plusId, teamSlot: team.projectSlot, teamName: team.name,
    groupTeams: [team, rival], photoCanvas, flagCanvas, getFlag: () => flagCanvas,
    onSelectTeam: slot => { activeSlot = slot; },
    onChange: next => { nextLayout = next.changes.selectionLayout; },
    onApply: async layout => { applied = layout; },
  });
  const [, , label, native, preview, apply, status] = editor.children;
  const picker = label.children[0];
  const primary = () => preview.children[0].children[0].children[0];
  const title = () => preview.children[0].children[1].children[0];
  const cells = () => preview.children[1].children;
  assert.equal(primary().source, photoCanvas);
  assert.equal(cells().length, 2);
  assert.equal(cells()[0].children[1].textContent, 'Brasil');
  assert.equal(cells()[0]['aria-pressed'], 'true');
  cells()[1].onclick();
  assert.equal(activeSlot, 1);

  picker.value = 'optimized';
  picker.handlers.change();
  assert.equal(nextLayout.mode, 'optimized');
  assert.equal(primary().width, 32);
  assert.equal(primary().image.data[0], 255);
  assert.equal(cells()[0].children.length, 1);
  assert.equal(cells()[1].children[0].source, flagCanvas);
  assert.equal(native.hidden, true);

  picker.value = 'mixed';
  picker.handlers.change();
  assert.equal(title().children[0].source, flagCanvas);
  assert.deepEqual(nextLayout, {mode: 'mixed', secondaryFlag: true, flagAboveCrest: false, nativeArtwork: false});
  assert.equal(applied, undefined);
  await apply.onclick();
  assert.deepEqual(applied, nextLayout);
  assert.match(status.textContent, /Misto/);
  picker.value = 'flag-grid';
  picker.handlers.change();
  assert.equal(primary().source, flagCanvas);
  assert.equal(cells()[0].children[0].image.data[(16*32+16)*4], 255);
  assert.equal(cells()[1].children[0].source, flagCanvas);
  assert.equal(native.hidden, false);

  const useNative = native.children[0];
  useNative.checked = true;
  useNative.handlers.change();
  assert.equal(primary().width, 96);
  assert.equal(primary().height, 72);
  assert.equal(cells()[1].children[0].width, 32);
  await apply.onclick();
  assert.deepEqual(applied, {mode: 'mixed', secondaryFlag: false, flagAboveCrest: true, nativeArtwork: true});

  picker.value = 'optimized';
  picker.handlers.change();
  assert.equal(nextLayout.flagAboveCrest, false);
  assert.equal(native.hidden, true);
  assert.equal(primary().width, 32);
  picker.value = 'classic';
  picker.handlers.change();
  assert.equal(applied.mode, 'mixed');
});

test('escolhas da seleção eliminam a combinação mista equivalente a otimizado, sem alterar o formato ROM',()=>{
 assert.equal(selectionComposition({mode:'mixed',secondaryFlag:false,flagAboveCrest:false}),'optimized');
 assert.equal(selectionComposition({mode:'mixed',secondaryFlag:false,flagAboveCrest:true}),'flag-grid');
 assert.deepEqual(compositionLayout('flag-grid',{nativeArtwork:true}),{mode:'mixed',secondaryFlag:false,flagAboveCrest:true,nativeArtwork:true});
});

test('grade com siglas reserva uma faixa inferior sem colidir com o símbolo',async()=>{
 const {labelledSelectionArtwork}=await import('../src/core/deluxe-selection-grid.mjs');
 const source={width:24,height:16,colors:[0,31],pixels:Array(384).fill(1)};
 const a=labelledSelectionArtwork(source,'SPF'),b=labelledSelectionArtwork(source,'ITA');
 assert.ok(a.pixels.slice(0,24*32).some(Boolean));
 assert.deepEqual(a.pixels.slice(0,24*32),b.pixels.slice(0,24*32));
 assert.notDeepEqual(a.pixels.slice(24*32),b.pixels.slice(24*32));
 assert.ok(a.pixels.slice(24*32).some(v=>v===a.labelIndex));assert.equal(a.colors[a.labelIndex],0x7fff);
});

test('grade horizontal mantém seis cartões e cursor dentro da moldura',async()=>{
 const {gradeSelectionPosition}=await import('../src/core/deluxe-team-photo-runtime.mjs');
 for(let i=0;i<6;i++){
  const {x,y,dx,dy}=gradeSelectionPosition(i);
  assert.equal(x,32+i*32);assert.equal(y,150);
  assert.equal([59,115,171][i%3]+dx,x+3);
  assert.equal((i<3?150:182)+dy,y+6);
  assert.ok(x>=32&&x+32<=224);
 }
 assert.throws(()=>gradeSelectionPosition(6));
});

test('grade experimental integra o patch real e preserva o estado dos ajustes independentes', {skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const fs=await import('node:fs');
 const {createDeluxeProject,buildDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const {selectionGridRecords}=await import('../src/core/deluxe-selection-grid.mjs');
 const {decodeCrest4bpp}=await import('../src/core/deluxe-crest-4bpp.mjs');
 const {validateAppliedSelection}=await import('../src/core/deluxe-selection-runtime.mjs');
 const {screenAdjustmentEnabled,SCREEN_ADJUSTMENTS}=await import('../src/core/deluxe-screen-adjustments.mjs');
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 const projects=[await createDeluxeProject(rom)];
 if(process.env.ISSSD_DELUXE_PROJECT)projects.push(JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_PROJECT,'utf8')));
 const layout={mode:'mixed',secondaryFlag:false,flagAboveCrest:true,nativeArtwork:false,gridLabels:true,designIdentity:'auto'};
 validateAppliedSelection(layout);assert.throws(()=>validateAppliedSelection({...layout,mode:'classic'}));
 for(const p of projects){
  const previous=structuredClone(p.changes.selectionLayoutApplied);
  const before=Object.keys(SCREEN_ADJUSTMENTS).map(k=>screenAdjustmentEnabled(p.changes,k));
  const {migrateScreenAdjustments}=await import('../src/core/deluxe-screen-adjustments.mjs');migrateScreenAdjustments(p.changes);
  const pristine=await buildDeluxeProject(rom,p);p.changes.selectionLayoutApplied=layout;
  const previousDesign=structuredClone(p.changes.screenDesigns);
  const {screenDesign,writeScreenDesign}=await import('../src/core/deluxe-screen-designs.mjs');writeScreenDesign(p.changes,'05',{...screenDesign(p.changes,'05'),layout:'grade-destaque'});
  assert.deepEqual(Object.keys(SCREEN_ADJUSTMENTS).map(k=>screenAdjustmentEnabled(p.changes,k)),before);
  const grid=selectionGridRecords(rom,p),count=p.changes.structure?.teams.length??36;
  assert.equal(grid.flat().length,count);
  for(const record of grid.flat()){
   const white=record.palette.indexOf(0x7fff);assert.ok(white>0);
   const pal=Uint8Array.from(record.palette.flatMap(v=>[v&255,v>>8]));
   const pixels=decodeCrest4bpp(record.tiles,pal).pixels;
   assert.ok(pixels.slice(24*32).includes(white));
  }
  const out=await buildDeluxeProject(rom,p);
  assert.equal(out.rom.length,0x400000);assert.equal(out.rom[0x15f],0x22);assert.notDeepEqual(out.rom.slice(0x15f,0x163),rom.slice(0x15f,0x163));
  // Both the ordinary and the nested NMI paths must use the same guarded PPU sync.
  assert.deepEqual(out.rom.slice(0xff,0x102),out.rom.slice(0x14e,0x151));
  assert.deepEqual(out.rom.slice(0x102,0x105),out.rom.slice(0x15c,0x15f));
  assert.notDeepEqual(out.rom.slice(0xff,0x102),rom.slice(0xff,0x102));
  assert.equal(out.rom[0x7fd8],5);
  assert.deepEqual(out.rom.slice(0x2afa0,0x2afa4),pristine.rom.slice(0x2afa0,0x2afa4));
  assert.equal(out.rom.reduce((sum,b)=>(sum+b)&65535,0),out.rom[0x7fde]|out.rom[0x7fdf]<<8);
  if(previousDesign===undefined)delete p.changes.screenDesigns;else p.changes.screenDesigns=previousDesign;
  if(previous===undefined)delete p.changes.selectionLayoutApplied;else p.changes.selectionLayoutApplied=previous;
  assert.deepEqual((await buildDeluxeProject(rom,p)).rom,pristine.rom);
 }
});
