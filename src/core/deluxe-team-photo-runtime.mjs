import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {GRID_OBJ_PALETTES,selectionGridRecords} from './deluxe-selection-grid.mjs';
import {scaleSelectionPoster,usesFlagAboveCrest} from './deluxe-selection-runtime.mjs';
import {validateTeamPhotoDrafts,TEAM_PHOTO_WIDTH,TEAM_PHOTO_HEIGHT} from './deluxe-team-photo-drafts.mjs';
import {DELUXE_PROJECT_TO_PLUS} from './deluxe-team-identity.mjs';
import {konamiLzDecompress} from './konami-lz.mjs';

const w=n=>[n&255,n>>8&255],l=n=>[...w(n),n>>16&255],cpu=p=>0x800000|((p>>15)<<16)|0x8000|(p&32767),pc=c=>((c>>16&127)*32768)+(c&32767);
const PHOTO_VRAM=0x7400,PHOTO_BYTES=4096,PHOTO_OBJECT=0x5800;
// Keep all six 32px grid cards inside the native group frame, between L/R.
export function gradeSelectionPosition(i){
 if(!Number.isInteger(i)||i<0||i>5)throw new RangeError('Índice de equipe inválido.');
 const x=32+i*32,y=150;
 return {x,y,dx:x+3-[59,115,171][i%3],dy:y+6-(i<3?150:182)};
}
// A vblank can drain and reset the DMA queue while the asset loader is
// still filling it. Mask NMI only while publishing each batch and restore
// the game's own NMITIMEN shadow. The accumulator is 16-bit at both sites.
const suspendNmi=[0xe2,0x20,0x48,0xa9,0,0x8f,0,0x42,0,0x68,0xc2,0x20];
const resumeNmi=[0xe2,0x20,0x48,0xaf,0xa2,0x1e,0,0x8f,0,0x42,0,0x68,0xc2,0x20];
class Code{constructor(){this.b=[];this.labels={};this.refs=[];}put(...b){this.b.push(...b);return this;}label(n){this.labels[n]=this.b.length;return this;}branch(op,n){if(op!==0x80)this.put(({0xd0:0xf0,0xf0:0xd0,0x90:0xb0,0xb0:0x90})[op],3);this.put(0x82);this.refs.push([this.b.length,n]);return this.put(0,0);}finish(){for(const[at,n]of this.refs){const d=this.labels[n]-at-2;this.b[at]=d&255;this.b[at+1]=d>>8&255;}return Uint8Array.from(this.b);}}

// 16×16 OBJ layout uses a 16-tile stride, not a packed 12-tile row.
export function encodeFormationTiles(photo){
 const {height=TEAM_PHOTO_HEIGHT,pixels}=photo;
 const raw=new Uint8Array(height>TEAM_PHOTO_HEIGHT?0x1180:PHOTO_BYTES);
 for(let y=0;y<height;y++)for(let x=0;x<TEAM_PHOTO_WIDTH;x++){
  const tile=(y>>3)*16+(x>>3),value=pixels[y*TEAM_PHOTO_WIDTH+x],bit=7-(x&7);
  for(let plane=0;plane<4;plane++)raw[tile*32+(plane>>1)*16+(y&7)*2+(plane&1)]|=((value>>plane)&1)<<bit;
 }
 return raw;
}

function originalFormationTiles(base){const data=new Uint8Array(PHOTO_BYTES);for(const [source,dest] of [[0x9b9935,0x7400],[0x9b9faf,0x7900],[0x9b9fe3,0x79e0],[0x9ba3d0,0x78e0],[0x9ba078,0x7b00],[0xa18f86,0x7a80]]){const at=pc(source),decoded=konamiLzDecompress(base,at).data;let bytes=decoded;if(base[at+1]&128){bytes=new Uint8Array(decoded.length);for(let g=0;g<decoded.length;g+=16)for(let i=0;i<8;i++){bytes[g+i*2]=decoded[g+i];bytes[g+i*2+1]=decoded[g+8+i];}}data.set(bytes,(dest-PHOTO_VRAM)*2);}return data;}

export function applyDeluxeFormationPhotos(input,base,project,drafts=project.changes.teamPhotoDrafts,romSpace){
 const ids=validateTeamPhotoDrafts(drafts);if(!ids.length)return input;
 const layout=project.changes.selectionLayoutApplied;
 const splitArtwork=usesFlagAboveCrest(layout);
 const grade=layout?.gridLabels===true;
 const gradeColors=grade?effectiveDesign(project.changes,'05').palette:null;
 const photoBytes=splitArtwork?0x1180:PHOTO_BYTES;
 const out=new Uint8Array(0x400000).fill(255);out.set(input);out[0x7fd7]=12;
 // Allocate after every other subsystem, with each DMA entirely in one LoROM bank.
 // Allocate within each bank, retaining free spans for smaller records.
 // Index free spans once in descending bank/address order. Consuming the
 // highest aligned address preserves the original first-fit placement.
 const spans=[];
 for(let bank=0x3f0000;bank>=(splitArtwork?0x2b0000:0x2e0000);bank-=0x8000){
  // ZSNES 1.42 maps CPU banks F0-F3 to SRAM, including ROM reads and DMA.
  if(bank>=0x380000&&bank<0x3a0000)continue;
  let cursor=bank+0x8000;
  while(cursor>bank){
   while(cursor>bank&&out[cursor-1]!==255)cursor--;
   const end=cursor;
   while(cursor>bank&&out[cursor-1]===255)cursor--;
   const start=(cursor+1)&~1;
   if(start<end)spans.push({start,end});
  }
 }
 function alloc(bytes){
  const shared=romSpace?.take('Formação',bytes.length,2);
  if(shared!=null){out.set(bytes,shared);return shared;}
  for(const span of spans){
   const at=(span.end-bytes.length)&~1;
   if(at<span.start)continue;
   out.set(bytes,at);
   // Reserve the whole record, including any 0xff bytes inside it.
   // At most one unaligned byte remains above it and cannot start a record.
   span.end=at;
   return at;
  }
  throw Error('Fotos de formação: espaço de ROM insuficiente.');
 }
 const table=new Uint8Array(128*4),n=project.changes.structure?.teams.length??36,applied=new Set();for(let slot=0;slot<n;slot++){const id=project.changes.structure?.teams[slot]?.plusId??DELUXE_PROJECT_TO_PLUS[slot],photo=drafts[id];if(!photo)continue;const record=new Uint8Array(photoBytes+32);record.set(encodeFormationTiles(splitArtwork?scaleSelectionPoster(photo):photo));record.set(photo.colors.flatMap(w),photoBytes);const address=cpu(alloc(record));table.set([...w(address),address>>16,0],slot*4);applied.add(id);}if(ids.some(id=>!applied.has(id)))throw Error('Foto importada pertence a equipe fora da estrutura atual.');
 const tableAt=cpu(alloc(table)),restoreAt=cpu(alloc(originalFormationTiles(base)));
 // Native frame interior begins at screen (24,40), not (16,48).
 const photoObjects=splitArtwork?36:24,objectBytes=photoObjects*2;
 const rows=[[],[],[],[]];
 for(let y=0;y<4;y++)for(let x=0;x<6;x++){
  rows[0].push(...w(0xff00|(x===0&&y===0?photoObjects:0)));
  rows[1].push(...w(8+x*16));rows[2].push(...w(8+y*16));rows[3].push(...w(0x140+y*32+x*2));
 }
 // The bottom eight lines use small sprites. Their second tile row belongs
 // to the shared VS/CPU graphics in the following menus.
 if(splitArtwork)for(let x=0;x<12;x++){
  rows[0].push(0,0);rows[1].push(...w(4+x*8));rows[2].push(...w(68));rows[3].push(...w(0x1c0+x));
 }
 const objectAt=cpu(alloc(Uint8Array.from(rows.flat())));
 // Four rows of 4bpp tiles per crest in OBJ table zero.
 const grid=layout&&layout.mode!=='classic'?selectionGridRecords(base,project):[];
 const gridCode=new Code(),gridObjects=[];
 if(grid.length){
  // OBJ tiles $40–$43 carry the VS/CPU labels in the following menus.
  // The split grid uses the rest of the upper block and four lower columns.
  const bases=splitArtwork?[0x48,0x44,0xcc,0xc0,0xc4,0xc8]:[0x40,0x44,0x48,0xc0,0xc4,0xc8];
  const objectBase=splitArtwork?0x5848:0x5840;
  const sharedRecords=new Map();
  for(let position=0;position<6;position++){
   const paletteSlot=GRID_OBJ_PALETTES[position];
   const addresses=new Uint8Array(128*4);
   for(let slot=0;slot<grid.length;slot++){
    const record=grid[slot][position];
    if(!record)continue;
    const {tiles,palette}=record,bytes=new Uint8Array(544);
    bytes.set(tiles);
    bytes.set(palette.flatMap(w),512);
    const key=bytes.join(',');
    if(!sharedRecords.has(key))sharedRecords.set(key,cpu(alloc(bytes)));
    addresses.set([...l(sharedRecords.get(key)),0],slot*4);
   }
   const table=cpu(alloc(addresses));
   const pointer=objectBase+position*8;
   const entries=[0xff04,0xff00,0xff00,0xff00,8,24,8,24,8,8,24,24,bases[position],bases[position]+2,bases[position]+32,bases[position]+34];
   const sprites=cpu(alloc(Uint8Array.from(entries.flatMap(w))));
   const next='grid'+(position+1),done='gridPaletteDone'+position;
   gridCode.label('grid'+position).put(0xa5,0x10,0xc9,position*2,0).branch(0xd0,next);

   if(position===0){
    // The native NMI blank counter keeps all group DMAs in a safe display-off frame.
    gridCode.put(0xa5,0x3e,0xc9,3,0).branch(0xb0,'gridTransfer');
    gridCode.put(0xa9,3,0,0x85,0x3e).label('gridTransfer');
   }
   // Original A is the team number scaled by 64 bytes.
   gridCode.put(0xa5,6,0x4a,0x4a,0x4a,0x4a,0xaa,0xbf,...l(table+2)).branch(0xf0,'gridDone');
   gridCode.put(0x85,0,0x85,4,0xbf,...l(table),0x85,2);
   for(let row=0;row<4;row++){
    gridCode.put(0xa5,2,0x18,0x69,...w(row*128),0xa2,128,0,0xa0,...w(0x6000+bases[position]*16+row*0x100),0x22,...l(0x808e37));
   }
   // Skip native colors used by the UI and the separately drawn header flag.
   gridCode.put(0xa5,2,0x18,0x69,0,2,0x85,2,0xa0,0,0).label('gridPalette'+position);
   gridCode.put(0xb7,2,0xc9,0xff,0xff).branch(0xf0,done);
   gridCode.put(0xbb,0x9f,...l(0x7e2d00+paletteSlot*32),0x9f,...l(0x7e2f00+paletteSlot*32));
   gridCode.label(done).put(0xc8,0xc8,0xc0,32,0).branch(0x90,'gridPalette'+position);
   gridCode.put(0x22,...l(0x80a310));
   gridObjects.push({pointer,sprites,paletteSlot});
   gridCode.branch(0x80,'gridDone');
  }
  gridCode.label('grid6').label('gridDone').put(0x6b);
 }
 const gridAt=grid.length?cpu(alloc(gridCode.finish())):null;
 if(splitArtwork&&gridAt){
  // The replacement grid supplies all six images. Avoid duplicating the
  // twelve legacy flag transfers in the native DMA queue.
  const hook=0x2aed7;
  if(base[hook]!==0xa4||out[hook]!==0xa4)throw Error('Seleção: carregador nativo de bandeiras incompatível.');
  out[hook]=0x60;
 }
 // Three small OBJ tiles form a square after horizontal/vertical flips.
 const cursorTile=0x5c;
 const cursorGraphics=splitArtwork?cpu(alloc(Uint8Array.from(Array.from({length:3},(_,tile)=>
  Array.from({length:32},(_,byte)=>{
   const row=(byte&15)>>1;
   const mask=tile!==2&&row<2?0xff:tile!==1?0xc0:0;
   // Index 11 from the native cursor palette, kept clear by the grid.
   return (byte<16||(byte&1))?mask:0;
  })
 ).flat()))):null;
 const blueBand=splitArtwork?cpu(alloc(Uint8Array.from([0x1801,0x1802,0x1802,0x1802,0x1803,0x1804,0x1804,0x1804].flatMap(w)))):null;
 // The two 2bpp title rows use six DMA transfers of 64 bytes.
 // Keep the tilemap and cursor intact by replacing only their tile source.
 if(layout&&layout.mode!=='classic'){
  const hook=0x2af59,original=[0xa2,0x40,0,0x22,0x37,0x8e,0x80];
  const relocated=out[hook]===0x22&&out[hook+4]===0xea&&out[hook+5]===0xea&&out[hook+6]===0xea;
  if(!original.every((byte,i)=>base[hook+i]===byte)||
     (!original.every((byte,i)=>out[hook+i]===byte)&&!relocated))throw Error('Seleção: rotina de legendas incompatível.');
  const blank=cpu(alloc(new Uint8Array(64)));
  const helper=cpu(alloc(Uint8Array.from([
   0x08,...(splitArtwork?suspendNmi:[]),0x48,0xa5,0,0x48,0xa9,blank>>16,0,0x85,0,
   0xa9,...w(blank),0xa2,0x40,0,0x22,...l(0x808e37),
   0x68,0x85,0,0x68,
   ...(gridAt?[0x48,0xda,0x5a,0xa5,0,0x48,0xa5,2,0x48,0xa5,4,0x48,0xa5,6,0x48,0xa3,13,0x85,6,
    0x22,...l(gridAt),0x68,0x85,6,0x68,0x85,4,0x68,0x85,2,0x68,0x85,0,0x7a,0xfa,0x68]:[]),
   ...(splitArtwork?resumeNmi:[]),0x28,0x6b
  ])));
  out.set([0x22,...l(helper),0xea,0xea,0xea],hook);
 }
 const hideHeader=layout&&(layout.mode==='optimized'||(layout.mode==='mixed'&&(!layout.secondaryFlag||usesFlagAboveCrest(layout))));
 if(hideHeader||grid.length){
  const hook=0x3078d,expected=[0xa5,0x1e,0x85,0x0c];
  if(!expected.every((byte,i)=>base[hook+i]===byte&&out[hook+i]===byte))throw Error('Seleção: rotina da bandeira incompatível.');
  const flag=new Code();
  flag.put(0xa5,0,0xc9,0x98,0xe8).branch(0x90,'native');
  flag.put(0xc9,0xc6,0xe8).branch(0xb0,'native');
  const positions=grid.length?[
   [60,152],[116,152],[172,152],[60,184],[116,184],[172,184],
  ]:[];
  // A restored native flag can have different object IDs after switching
  // players. Match its grid coordinates and verify the installed crest object.
  for(const [index,[x,y]] of positions.entries()){
   const next='object'+index;
   flag.put(0xa5,6,0xc9,...w(x)).branch(0xd0,next);
   flag.put(0xa5,0x0a,0xc9,...w(y)).branch(0xd0,next);
   const address=[0x1240,0x1280,0x12a0,0x12e0,0x1300,0x1320][index];
   flag.put(0xaf,...l(0x7e0000+address),0xc9,...w(gridObjects[index].pointer)).branch(0xd0,next);
   flag.branch(0x80,'offscreen').label(next);
  }
  if(hideHeader){
   flag.put(0x7b,0xc9,...w(0x0700)).branch(0xf0,'header');
   flag.put(0xc9,...w(0x0a00)).branch(0xd0,'native').label('header');
   flag.put(0xa5,6,0xc9,...w(135)).branch(0xd0,'native');
   flag.put(0xa5,0x0a,0xc9,...w(33)).branch(0xf0,'offscreen');
  }
  flag.branch(0x80,'native');
  flag.label('offscreen').put(0xa9,0xe8,0,0x85,0x1e);
  flag.label('native').put(...expected,0x6b);
  out.set([0x22,...l(cpu(alloc(flag.finish())))],hook);
 }
 const code=new Code();
 let gradeCursorFrames=null;
 // The native caller has already stored the selected team*2 in DP $26.
 code.put(0xa5,0x26,0x0a,0xaa,0xbf,...l(tableAt+2)).branch(0xf0,'native');
 // Custom: skip native photo DMA and palette script. Preserve caller DP/DB.
 code.put(...(splitArtwork?suspendNmi:[]),0x0b,0x48,0xa9,0,0,0x5b,0x68,0xda);
 if(blueBand){
  // A normal poster update uses a shorter forced-blank interval. Keep the longer
  // window already requested by a group change. The NMI decrements $3E
  // before deciding whether to blank the display.
  code.put(0xda,0x48,0xa5,0x3e,0xc9,2,0).branch(0xb0,'photoTransfer');
  code.put(0xa9,2,0,0x85,0x3e).label('photoTransfer');
  // Move the first tile of the name band from column 20 to column 17.
  code.put(0xa9,blueBand>>16,0,0x85,0,0xa9,...w(blueBand),
   0xa2,8,0,0xa0,...w(4*32+17),0x22,...l(0x808e37),
   0xa9,...w(blueBand+8),0xa2,8,0,0xa0,...w(5*32+17),0x22,...l(0x808e37),
   0xa9,cursorGraphics>>16,0,0x85,0,0xa9,...w(cursorGraphics),
   0xa2,96,0,0xa0,...w(0x6000+cursorTile*16),0x22,...l(0x808e37),0x68,0xfa);
 }
 code.put(0x85,0,0xbf,...l(tableAt),0xa2,...w(photoBytes),0xa0,...w(PHOTO_VRAM),0x22,...l(0x808e37),0xfa);
 // Read the palette directly after tile data, into the native OBJ palette #6.
 code.put(0xbf,...l(tableAt),0x18,0x69,...w(photoBytes),0x85,0,0xbf,...l(tableAt+2),0x85,2,0xa0,0,0).label('pal').put(0xb7,0,0xbb,0x9f,...l(0x7e2dc0),0x9f,...l(0x7e2fc0),0xc8,0xc8,0xc0,32,0).branch(0x90,'pal').put(0x22,...l(0x80a310));
 if(gradeColors){
  const bgr=hex=>{const n=parseInt(hex.slice(1),16);return Math.round((n>>16&255)*31/255)|(Math.round((n>>8&255)*31/255)<<5)|(Math.round((n&255)*31/255)<<10);};
  const palette=new Map();
  for(let i=1;i<16;i++)palette.set(0x2c20+i*2,gradeColors.background);
  for(const [address,key] of [[0x2cfc,'border'],[0x2cfe,'panel'],[0x2ccc,'header'],[0x2cce,'header'],[0x2c12,'accent'],[0x2ca2,'gk'],[0x2ca4,'gk'],[0x2ca6,'df'],[0x2ca8,'df'],[0x2caa,'mf'],[0x2cac,'mf'],[0x2cae,'fw'],[0x2cb0,'fw'],[0x2cb2,'panel'],[0x2cb4,'panel'],[0x2cb6,'panel']])palette.set(address,gradeColors[key]);
  // The second selector (CPU/2P) reloads the native theme on entry.
  // Reapply only when the selector's animation has replaced the background.
  const themeCode=new Code();
  themeCode.put(0x08,0x48,0xda,0x5a,0x0b,0xa9,0,0,0x5b);
  for(const [address,color] of palette)themeCode.put(0xaf,...l(0x7e0000+address),0xc9,...w(bgr(color))).branch(0xd0,'themeApply');
  themeCode.branch(0x80,'themeDone').label('themeApply');
  for(const [address,color] of palette){
   const bytes=[0xa9,...w(bgr(color)),0x8f,...l(0x7e0000+address)];
   themeCode.put(...bytes);code.put(...bytes);
  }
  themeCode.put(0x22,...l(0x80a310)).label('themeDone').put(0x2b,0x7a,0xfa,0x68,0x28,0x5c,...l(0x858151));
  const hook=0x2acc9,expected=[0x22,0x51,0x81,0x85];
  if(expected.some((v,i)=>base[hook+i]!==v||out[hook+i]!==v))throw Error('Seleção: atualização de tema incompatível.');
  out.set([0x22,...l(cpu(alloc(themeCode.finish())))],hook);
  code.put(0x22,...l(0x80a310));
 }
 // Copy the four interleaved native OAM tables to the unused selection-only
 // region just after the decompressed native formation record at $57dc.
 code.put(0x8b);for(let i=0;i<4;i++)code.put(0xa9,...w(objectBytes-1),0xa2,...w(objectAt+i*objectBytes),0xa0,...w(PHOTO_OBJECT+i*0x2000),0x54,0x7e,objectAt>>16);code.put(0xab);
 const formationObjects=[0x1240,0x1280,0x12a0,0x12e0,0x1300,0x1320];
 if(gridObjects.length){
  for(const [position,{pointer,sprites,paletteSlot}] of gridObjects.entries()){
   code.put(0x8b);
   for(let i=0;i<4;i++)code.put(0xa9,7,0,0xa2,...w(sprites+i*8),0xa0,...w(pointer+i*0x2000),0x54,0x7e,sprites>>16);
   code.put(0xab);
   const {x,y}=grade?gradeSelectionPosition(position):{x:[56,112,168][position%3],y:position<3?144:176};
   const descriptor=[pointer,paletteSlot*0x200,0xb000,0,x,0,y,0,0,0x29,0,0,0,0,0,0];
   for(const [i,value] of descriptor.entries())code.put(0xa9,...w(value),0x8f,...l(0x7e0000+formationObjects[position]+i*2));
  }
 }else{
  code.put(0xa9,0,0);
  for(const address of formationObjects)code.put(0x8f,...l(0x7e0000+address));
 }
 if(splitArtwork){
  // Keep the selected-team anchor and redefine the native cursor frames.
  const cursorX=[1,25,1,25,9,17,9,17,1,1,25,25];
  const cursorY=[-2,-2,22,22,-2,-2,22,22,6,14,6,14];
  const c=cursorTile,h=c+1,v=c+2;
  const tiles=[0x0200|c,0x4200|c,0x8200|c,0xc200|c,
   0x0200|h,0x0200|h,0x8200|h,0x8200|h,0x0200|v,0x0200|v,0x4200|v,0x4200|v];
  const frameBytes=cursorX.length*2;
  const cursor=cpu(alloc(Uint8Array.from([cursorX.map((_,i)=>i?0:cursorX.length),cursorX,cursorY,tiles].flat().flatMap(w))));
  if(grade)gradeCursorFrames=Array.from({length:6},(_,i)=>{
   const {dx,dy}=gradeSelectionPosition(i);
   return cpu(alloc(Uint8Array.from([cursorX.map(x=>x+dx),cursorY.map(y=>y+dy)].flat().flatMap(w))));
  });
  for(const pointer of [0x47be,0x47da,0x47f6]){
   code.put(0x8b);
   for(let i=0;i<4;i++)code.put(0xa9,...w(frameBytes-1),0xa2,...w(cursor+i*frameBytes),
    0xa0,...w(pointer+i*0x2000),0x54,0x7e,cursor>>16);
   code.put(0xab);
  }
 }
 const desc=[PHOTO_OBJECT,0x0c00,0xb000,0,24,0,40,0,0,0x29,0,0,0,0,0,0];for(let i=0;i<desc.length;i++)code.put(0xa9,...w(desc[i]),0x8f,...l(0x7e12c0+i*2));
 code.put(0x2b);
 // Apply the offsets to cursor sprite frames, not to the native logical
 // coordinates; right/left already traverse all six positions in order.
 if(gradeCursorFrames){
  for(const [i,frame] of gradeCursorFrames.entries()){
   const next='cursorPosition'+i;
   code.put(0xa5,0x44,0xc9,...w(i)).branch(0xd0,next);
   for(const pointer of [0x47be,0x47da,0x47f6]){
    code.put(0x8b,0xa9,23,0,0xa2,...w(frame),0xa0,...w(pointer+0x2000),0x54,0x7e,frame>>16,
     0xa9,23,0,0xa2,...w(frame+24),0xa0,...w(pointer+0x4000),0x54,0x7e,frame>>16,0xab);
   }
   code.branch(0x80,'cursorPositionDone').label(next);
  }
  code.label('cursorPositionDone');
 }
 code.put(...(splitArtwork?resumeNmi:[]),0xa5,0x26,0xaa,0x5c,...l(0x85b14d));
 // Switching back to a native team restores the static tiles before the
 // original routine reloads the team-dependent body strips.
 code.label('native').put(0x0b,0xa9,0,0,0x5b,0xa9,restoreAt>>16,0,0x85,0,0xa9,...w(restoreAt),0xa2,...w(PHOTO_BYTES),0xa0,...w(PHOTO_VRAM),0x22,...l(0x808e37),0x2b).put(0xa5,0x26,0xaa,0x5c,...l(0x85afa4));
 const helper=cpu(alloc(code.finish())),hook=0x2afa0,expected=[0x20,0x6f,0xaf,0xaa];if(expected.some((v,i)=>base[hook+i]!==v||out[hook+i]!==v))throw Error('Foto de formação: rotina original incompatível.');out.set([0x5c,...l(helper)],hook);return out;
}
