import {RomSpace} from './deluxe-rom-space.mjs';
import {reclaimOpeningSpace} from './deluxe-opening-space.mjs';
import {konamiLzCompress,konamiLzDecompress} from './konami-lz.mjs';
import {decodePlusMainMenuTile} from './plus-main-menu-renderer.mjs';
export const OPENING_SCREENS=[{id:'konami',title:'Tela 1 · Konami'},{id:'international',title:'Tela 2 · International'},{id:'we-love-soccer',title:'Tela 3 · We Love Soccer'}];
export function encodeOpeningFrame(rgba,background){
 if(rgba.length!==256*224*4)throw Error('Abertura: quadro deve ter 256 × 224.');
 const hist=new Map(),values=new Uint16Array(256*224);for(let i=0;i<values.length;i++){const k=i*4,c=rgba[k+3]<128?0:(rgba[k]>>3)|((rgba[k+1]>>3)<<5)|((rgba[k+2]>>3)<<10);values[i]=c;hist.set(c,(hist.get(c)??0)+1);}
 const bg=background===undefined?undefined:openingBackgroundWord(background),available=bg===undefined?16:15,colors=[...hist.keys()].filter(c=>c!==bg);let boxes=colors.length?[colors]:[];const channels=c=>[c&31,c>>5&31,c>>10&31];
 if(colors.length<=available)boxes=colors.map(c=>[c]);
 while(boxes.length<available){let chosen=-1,score=0,axis=0;for(let i=0;i<boxes.length;i++){if(boxes[i].length<2)continue;for(let a=0;a<3;a++){const v=boxes[i].map(c=>channels(c)[a]),range=Math.max(...v)-Math.min(...v),s=range*boxes[i].reduce((n,c)=>n+hist.get(c),0);if(s>score){score=s;chosen=i;axis=a;}}}if(chosen<0)break;const b=boxes.splice(chosen,1)[0].sort((x,y)=>channels(x)[axis]-channels(y)[axis]),total=b.reduce((n,c)=>n+hist.get(c),0);let sum=0,at=1;for(;at<b.length;at++){sum+=hist.get(b[at-1]);if(sum>=total/2)break;}at=Math.min(at,b.length-1);boxes.push(b.slice(0,at),b.slice(at));}
 const palette=boxes.map(b=>{const total=b.reduce((n,c)=>n+hist.get(c),0);return [0,1,2].reduce((word,a)=>word|(Math.round(b.reduce((n,c)=>n+channels(c)[a]*hist.get(c),0)/total)<<(a*5)),0);});if(bg!==undefined)palette.unshift(bg);while(palette.length<16)palette.push(palette[0]);
 const indices=new Map();for(const c of hist.keys()){const rgb=channels(c);let best=0,d=Infinity;palette.forEach((v,i)=>{const a=channels(v),n=a.reduce((sum,v,k)=>sum+(v-rgb[k])**2,0);if(n<d){d=n;best=i;}});indices.set(c,best);}
 const map=new Uint8Array(2048),tiles=[],cache=new Map();for(let ty=0;ty<28;ty++)for(let tx=0;tx<32;tx++){const raw=new Uint8Array(32);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=indices.get(values[(ty*8+y)*256+tx*8+x]),bit=7-x;for(let p=0;p<4;p++)raw[(p>>1)*16+y*2+(p&1)]|=((v>>p)&1)<<bit;}const key=Array.from(raw).join(',');let id=cache.get(key);if(id===undefined){id=tiles.length;tiles.push(raw);cache.set(key,id);}const at=(ty*32+tx)*2;map[at]=id&255;map[at+1]=id>>8;}
 return {tiles:Array.from(konamiLzCompress(Uint8Array.from(tiles.flatMap(t=>Array.from(t))))),map:Array.from(konamiLzCompress(map)),palette};
}
export function openingFramePixels(frame){const raw=konamiLzDecompress(Uint8Array.from(frame.tiles)).data,map=konamiLzDecompress(Uint8Array.from(frame.map)).data,tiles=Array.from({length:raw.length/32},(_,i)=>decodePlusMainMenuTile(raw.slice(i*32,i*32+32))),rgba=new Uint8ClampedArray(256*224*4);for(let y=0;y<224;y++)for(let x=0;x<256;x++){const at=((y>>3)*32+(x>>3))*2,id=map[at]|map[at+1]<<8,c=frame.palette[tiles[id][(y&7)*8+(x&7)]];rgba.set([...( [0,5,10].map(s=>Math.round((c>>s&31)*255/31))),255],(y*256+x)*4);}return rgba;}
export function openingBackgroundWord(color){if(!/^#[0-9a-f]{6}$/i.test(color))throw Error('Cor de fundo inválida.');const n=parseInt(color.slice(1),16);return ((n>>16)&255)>>3|(((n>>8)&255)>>3)<<5|((n&255)>>3)<<10;}
export function validateOpeningPlacement(p){if(!p||!Number.isFinite(p.zoom)||p.zoom<10||p.zoom>400||!Number.isInteger(p.x)||!Number.isInteger(p.y)||Math.abs(p.x)>256||Math.abs(p.y)>224)throw Error('Posicionamento de mídia inválido.');if(p.background!==undefined)openingBackgroundWord(p.background);return p;}
export function makeOpeningSource(width,height,rgba){let binary='';for(let i=0;i<rgba.length;i+=8192)binary+=String.fromCharCode(...rgba.subarray(i,i+8192));return {width,height,rgba:btoa(binary)};}
export function transformOpeningSource(source,placement){
 const {zoom,x,y,background='#000000'}=validateOpeningPlacement(placement),{width:sw,height:sh}=source,src=Uint8Array.from(atob(source.rgba),c=>c.charCodeAt(0)),out=new Uint8Array(256*224*4),scale=Math.min(256/sw,224/sh)*zoom/100,w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale)),left=Math.round((256-w)/2+x),top=Math.round((224-h)/2+y),bg=[1,3,5].map(i=>parseInt(background.slice(i,i+2),16));
 // Area-weighted sampling for reduction; bilinear filtering for enlargement.
 const weights=(p,srcSize,dstSize)=>{const ratio=srcSize/dstSize;if(ratio>1){const a=p*ratio,b=(p+1)*ratio,parts=[];for(let i=Math.floor(a);i<Math.ceil(b)&&i<srcSize;i++)parts.push([i,Math.max(0,Math.min(b,i+1)-Math.max(a,i))/ratio]);return parts;}const pos=Math.max(0,Math.min(srcSize-1,(p+.5)*ratio-.5)),i=Math.floor(pos),f=pos-i;return [[i,1-f],[Math.min(srcSize-1,i+1),f]];};
 const wx=Array.from({length:w},(_,i)=>weights(i,sw,w)),wy=Array.from({length:h},(_,i)=>weights(i,sh,h));
 for(let dy=0;dy<224;dy++)for(let dx=0;dx<256;dx++){const dst=(dy*256+dx)*4;out.set([...bg,255],dst);if(dx<left||dx>=left+w||dy<top||dy>=top+h)continue;const rgb=[0,0,0];for(const [sy,ay] of wy[dy-top])for(const [sx,ax] of wx[dx-left]){const at=(sy*sw+sx)*4,a=src[at+3]/255,weight=ax*ay;for(let c=0;c<3;c++)rgb[c]+=weight*(src[at+c]*a+bg[c]*(1-a));}for(let c=0;c<3;c++)out[dst+c]=Math.round(rgb[c]);}return encodeOpeningFrame(out,background);
}
// Source frames are fitted to the native screen once, then kept unmodified so
// repeated edits or reopening a project never resample a previously cropped frame.
export function transformOpeningFrame(source,placement){const {zoom,x,y,background}=validateOpeningPlacement(placement);if(zoom===100&&x===0&&y===0&&background===undefined)return source;return transformOpeningSource(makeOpeningSource(256,224,openingFramePixels(source)),placement);}
export function openingPlaybackState(value,elapsedFrames){const fi=value.fadeInFrames,hold=value.kind==='video'?value.frames.length*10:value.holdFrames,fo=value.fadeOutFrames,total=fi+hold+fo,t=Math.max(0,Math.min(total,elapsedFrames)),index=Math.min(value.frames.length-1,Math.max(0,Math.floor((t-fi)/10)));const brightness=t<fi?Math.floor(15*t/fi):fo&&t>=fi+hold?Math.max(0,Math.floor(15*(total-t)/fo)):15;return {index,brightness,total,phase:t<fi?'Fade-in':t<fi+hold?'Exibição':fo&&t<total?'Fade-out':'Concluído'};}
const word=n=>[n&255,n>>8&255],long=n=>[...word(n),n>>16&255],cpu=p=>0x800000|((p>>15)<<16)|32768|(p&32767);
class Code{constructor(){this.b=[];this.labels={};this.refs=[];}put(...b){this.b.push(...b);return this;}label(n){this.labels[n]=this.b.length;return this;}branch(op,n){if(op!==0x80)this.put(({0xd0:0xf0,0xf0:0xd0,0x90:0xb0,0xb0:0x90})[op],3);this.put(0x82);this.refs.push([this.b.length,n]);return this.put(0,0);}finish(){for(const[at,n]of this.refs){if(this.labels[n]===undefined)throw Error('Rótulo de abertura ausente '+n);const d=this.labels[n]-at-2;this.b[at]=d&255;this.b[at+1]=d>>8&255;}return Uint8Array.from(this.b);}}
export function validateOpeningMedia(values){if(values===undefined)return null;if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(id=>!OPENING_SCREENS.some(s=>s.id===id)))throw Error('Telas de abertura inválidas');let frames=0;for(const value of Object.values(values)){if(!value||!['image','video'].includes(value.kind)||!Array.isArray(value.frames)||value.frames.length<1||value.frames.length>30||value.kind==='image'&&value.frames.length!==1||value.fps!==6||!Number.isInteger(value.holdFrames)||value.holdFrames<30||value.holdFrames>600||![value.fadeInFrames,value.fadeOutFrames].every(v=>Number.isInteger(v)&&v>=0&&v<=180&&v%15===0))throw Error('Abertura: duração, efeito ou número de quadros inválido.');for(const f of value.frames){for(const k of ['tiles','map','palette'])if(!Array.isArray(f[k])||f[k].some(v=>!Number.isInteger(v)||v<0||v>(k==='palette'?32767:255)))throw Error('Abertura: dados de quadro inválidos');if(f.palette.length!==16||f.tiles.length>32767||f.map.length>32767)throw Error('Abertura: paleta ou bloco excede limite');const raw=konamiLzDecompress(Uint8Array.from(f.tiles)).data,map=konamiLzDecompress(Uint8Array.from(f.map)).data;if(raw.length<32||raw.length>896*32||raw.length%32||map.length!==2048)throw Error('Abertura: atlas ou mapa inválido');for(let i=0;i<28*32;i++)if((map[i*2]|map[i*2+1]<<8)>=raw.length/32)throw Error('Abertura: tile fora do atlas');}frames+=value.frames.length;}if(frames>84)throw Error('Abertura: até 84 quadros nas três telas.');return values;}
export function validateOpeningProjectMedia(values){const model=validateOpeningMedia(values);if(!model)return model;for(const [id,v]of Object.entries(model)){if(v.sourceFrames===undefined&&v.placement===undefined&&v.rawSources===undefined)continue;validateOpeningPlacement(v.placement);if(v.rawSources!==undefined){if(!Array.isArray(v.rawSources)||v.rawSources.length!==v.frames.length||v.rawSources.some(s=>!s||!Number.isInteger(s.width)||!Number.isInteger(s.height)||s.width<1||s.height<1||s.width>1024||s.height>896||typeof s.rgba!=='string'||s.rgba.length!==4*Math.ceil(s.width*s.height*4/3)||atob(s.rgba).length!==s.width*s.height*4))throw Error('Abertura: quadros de origem inválidos.');}else{if(!Array.isArray(v.sourceFrames)||v.sourceFrames.length!==v.frames.length)throw Error('Abertura: quadros de origem inválidos.');validateOpeningMedia({[id]:{...v,frames:v.sourceFrames}});}}return model;}
export function validateOpeningStart(values){if(values===undefined)return {};if(!values||typeof values!=='object'||Array.isArray(values)||Object.entries(values).some(([id,value])=>!OPENING_SCREENS.some(s=>s.id===id)||!['next','title'].includes(value)))throw Error('Ação do Start inválida');return values;}
export function openingStartDefault(id,media){return id==='konami'&&media?'next':'title';}
export function prepareOpeningSpace(input,base,hidden={},releases){
 if(!hidden||typeof hidden!=='object'||Array.isArray(hidden)||Object.entries(hidden).some(([id,v])=>v!==true||!OPENING_SCREENS.some(s=>s.id===id)))throw Error('Tela de abertura inibida inválida.');
 return new RomSpace(reclaimOpeningSpace(input,base,hidden,releases));
}
export function applyDeluxeOpeningMedia(input,base,values,startValues,hidden={},space){
 const model={...validateOpeningProjectMedia(values)},start={...validateOpeningStart(startValues)};
 if(Object.keys(hidden).length){
  input=new Uint8Array(input);
  if(!(space instanceof RomSpace)){
   const pool=prepareOpeningSpace(input,base,hidden);
   if(space)Object.assign(space,pool.summary());
   space=pool;
  }
  // Reuse the native exits. State 4 already displays We Love Soccer. State 16 starts the stadium sequence.
  const skip=(id,at,expected,bytes)=>{
   if(!hidden[id])return;
   if(expected.some((v,i)=>base[at+i]!==v||input[at+i]!==v))throw Error('Rotina de abertura incompatível: '+id);
   input.set(bytes,at);
   delete model[id];
   delete start[id];
  };
  skip('konami',0x480,[0xa6,0x34,0xd0],[0x4c,0xa0,0x84]);
  const third='we-love-soccer';
  if(hidden.international){
   if(hidden[third]||model[third]){
    skip('international',0x1e11e,[0x22,5,0x83,0x80,0x22,0x33,0x9f],hidden[third]?[0x4c,0xc1,0xea]:[0xa9,16,0,0x8d,0xa0,0x19,0x6b]);
   }else{
    // Finish shared VRAM loading under blank, then enter the TV static transition.
    skip('international',0x1e173,[0xa9,0x50,0xff,0x8d,0xa0,0x13,0xa9,0xb0,0,0x8d,0xb0],[0x64,0x3e,0xa9,3,0,0x8d,0xa0,0x19,0x4c,0x6b,0xe2]);
    skip('international',0x1e290,[0x77,1],[0x22,1]);
   }
  }
  skip(third,0x1e26b,[0xa9,16,0],[0x4c,0xc1,0xea]);
  if(hidden[third])delete start.international;
 }
 if(!Object.keys(model).length&&!Object.keys(start).length)return input;const out=new Uint8Array(0x400000).fill(255);out.set(input);out[0x7fd7]=12;
 // Native descriptors must stay in bank $82, after the goalkeeper corner helpers ($17B80–$17BB2).
 const descriptors=new Map();
 let dataNext=0x250000,scriptNext=0x17bb4,codeNext=0x240000;
 const scriptEnd=out[0x17fb0]!==255?0x17fb0:out[0x17fe0]!==255?0x17fe0:0x18000;
 const occupiedBanks=new Set();for(let at=0x250000;at<0x3f8000;at+=0x8000)if(out.subarray(at,at+0x8000).some(v=>v!==255))occupiedBanks.add(at);
 const reserve=(at,data)=>{if(at+data.length>out.length||out.slice(at,at+data.length).some(v=>v!==255))throw Error('Abertura: reserva ocupada ou sem espaço.');out.set(data,at);};
 const allocate=b=>{const at=codeNext;codeNext=(at+b.length+1)&~1;if(codeNext>0x240800)throw Error('Código de abertura excede reserva');reserve(at,b);return at;};
 const block=bytes=>{
  const reclaimed=space?.take('Abertura',bytes.length)??null;
  if(reclaimed!==null){reserve(reclaimed,bytes);return long(cpu(reclaimed));}
  if((dataNext&32767)+bytes.length>32768)dataNext=(dataNext+32767)&~32767;while(occupiedBanks.has(dataNext&~32767))dataNext=(dataNext&~32767)+32768;const at=dataNext;dataNext+=bytes.length;if(dataNext>0x3f8000)throw Error('Vídeos excedem o espaço da ROM. Reduza duração ou complexidade.');reserve(at,bytes);return [...word(cpu(at)),(cpu(at)>>16)&127];};
 const descriptorPointers=[],palettes=[],configs=[];let total=0;
 for(const [slot,screen]of OPENING_SCREENS.entries()){const value=model[screen.id];if(!value){configs.push(...new Array(16).fill(0));continue;}const first=total;for(const f of value.frames){
  // Frames can share graphics even when their palette or timing differs.
  const key=f.tiles.join(',')+'|'+f.map.join(',');
  if(!descriptors.has(key)){
   const desc=[0,0,0,0,...block(Uint8Array.from(f.tiles)),0,0x78,...block(Uint8Array.from(f.map)),255];
   if(scriptNext<0x17f6c&&scriptNext+desc.length>0x17f50&&out.subarray(0x17f50,0x17f6c).some(v=>v!==255))scriptNext=0x17f6c;
   if(scriptNext+desc.length>scriptEnd)throw Error('Descritores de vídeo excedem reserva');
   reserve(scriptNext,Uint8Array.from(desc));
   descriptors.set(key,cpu(scriptNext)&65535);
   scriptNext+=desc.length;
  }
  descriptorPointers.push(descriptors.get(key));
  palettes.push(...f.palette.flatMap(word));total++;}const fi=value.fadeInFrames,fo=value.fadeOutFrames,hold=value.kind==='video'?value.frames.length*10:value.holdFrames;configs.push(...[first,value.frames.length,10,hold,fi,fo,fi+hold+fo,slot+1].flatMap(word));}
 reserve(0x240800,Uint8Array.from(configs));reserve(0x240c00,Uint8Array.from(descriptorPointers.flatMap(word)));reserve(0x241000,Uint8Array.from(palettes));
 const loader=new Code();loader.put(0x08,0x8b,0xda,0x5a,0x22,...long(0x808305),0x22,...long(0x8082e0),0xe2,0x20,0xa9,0,0x8d,0x0b,0x21,0xc2,0x20,0xa9,1,0,0x8d,0xa4,0x1e,0x8d,0xbe,0x1e,0xa9,0x78,0,0x8d,0xac,0x1e);for(const at of[0x1ec0,0x1edc,0x1ede,0x13a0,0x13b0,0x13c0,0x13d0,0x13e0,0x13f0])loader.put(0x9c,...word(at));loader.put(0xad,0xca,0x19,0x0a,0xaa,0xbf,...long(cpu(0x240c00)),0xaa,0x22,...long(0x80b527),0xad,0xca,0x19,0x0a,0x0a,0x0a,0x0a,0x0a,0x18,0x69,...word(cpu(0x241000)),0xaa,0xa0,0,0x2c,0xa9,31,0,0x8b,0x54,0x7e,0xc8,0xab,0x22,...long(0x80a310),0x22,...long(0x8082f2),0xe2,0x20,0xad,0xa0,0x1e,0x8d,0,0x21,0xc2,0x20,0x7a,0xfa,0xab,0x28,0x6b);const loadFrame=allocate(loader.finish());
 const engine=new Code();engine.put(0x8c,0xc8,0x19,0xcd,0xc0,0x19).branch(0xf0,'tick').put(0x8d,0xc0,0x19,0x9c,0xc2,0x19,0x9c,0xc4,0x19,0xa9,10,0,0x8d,0xc6,0x19,0x22,...long(0x808305),0x22,...long(0x809f33),0xac,0xc8,0x19,0xbb,0xbf,...long(cpu(0x240800)),0x8d,0xca,0x19,0x22,...long(cpu(loadFrame)));
 engine.label('tick').put(0xac,0xc8,0x19,0xbb,0xad,0xc2,0x19,0xdf,...long(cpu(0x24080c))).branch(0xb0,'done').put(0xa5,0x28,0x29,0,0x30).branch(0xd0,'done');
 engine.put(0xad,0xc2,0x19,0xdf,...long(cpu(0x240808))).branch(0x90,'fadeIn').put(0xbf,...long(cpu(0x24080c)),0x38,0xed,0xc2,0x19,0x48,0xbf,...long(cpu(0x24080a)),0x85,0x02,0x68,0xc5,0x02).branch(0x90,'fadeOut').put(0xa9,15,0).branch(0x80,'brightness');
 // Fade durations are multiples of fifteen; use the native unsigned divider.
 engine.label('fadeIn').put(0xbf,...long(cpu(0x240808)),0x85,0x02,0xad,0xc2,0x19).branch(0x80,'ratio');
 engine.label('fadeOut').branch(0x80,'ratio');
 engine.label('ratio').put(0x48,0xa5,0x02,0xa2,0,0).label('step15').put(0x38,0xe9,15,0,0xe8,0xc9,0,0).branch(0xd0,'step15').put(0x86,0x02,0x68,0xa2,0,0).label('quotient').put(0xc5,0x02).branch(0x90,'quotientDone').put(0x38,0xe5,0x02,0xe8,0xe0,15,0).branch(0x90,'quotient');engine.label('quotientDone').put(0x8a);
 engine.label('brightness').put(0x8d,0xa0,0x1e,0xac,0xc8,0x19,0xbb,0xad,0xc2,0x19,0xdf,...long(cpu(0x240808))).branch(0x90,'next').put(0xce,0xc6,0x19).branch(0xd0,'next').put(0xa9,10,0,0x8d,0xc6,0x19,0xad,0xc4,0x19,0x1a,0xdf,...long(cpu(0x240802))).branch(0xb0,'next').put(0x8d,0xc4,0x19,0x18,0x7f,...long(cpu(0x240800)),0x8d,0xca,0x19,0x22,...long(cpu(loadFrame)));
 engine.label('next').put(0xee,0xc2,0x19,0xa9,0,0,0x6b).label('done').put(0x9c,0xc0,0x19,0xa9,1,0,0x6b);const run=allocate(engine.finish());
 // Low descriptor bank markers select expanded LoROM banks without planar conversion.
 const bankFix=allocate(Uint8Array.from([0xc9,0x40,0x90,8,0xc9,0x7e,0xb0,4,0x09,0x80,0x80,2,0x29,0xbf,0x85,0x0c,0x6b])),planeFix=allocate(Uint8Array.from([0xc9,0x40,0x90,8,0xc9,0x7e,0xb0,4,0xa9,0,0x80,2,0x29,0x40,0x04,0x05,0x6b]));
 const hook=(at,expected,target)=>{if(expected.some((v,i)=>base[at+i]!==v))throw Error('Rotina de abertura incompatível em '+at.toString(16));out.set([0x5c,...long(cpu(target))],at);};
 // Imported frames put BG1/2 tile data at VRAM zero ($210B=00). The
 // native title assumes the normal $22/$44 tile bases and does not set
 // them itself. Restore them under forced blank before entering the title,
 // irrespective of which screen was skipped or how the intro finished.
 const restorePpu=allocate(Uint8Array.from([0x08,0x48,0x22,...long(0x808305),0xe2,0x20,0xa9,0x22,0x8d,0x0b,0x21,0xa9,0x44,0x8d,0x0c,0x21,0xc2,0x20,0x22,...long(0x8082f2),0x68,0x28,0x6b]));
 if(Object.keys(model).length){const titleEntry=allocate(Uint8Array.from([0x22,...long(cpu(restorePpu)),0x9c,0xb6,0x19,0x9c,0xb8,0x19,0x5c,...long(0x8bd1c3)]));const at=0x5d1bd;hook(at,[0x9c,0xb6,0x19,0x9c,0xb8,0x19],titleEntry);out.set([0xea,0xea],at+4);}
 // Native Konami skip: Start can request the next screen instead of title.
 if(!model.konami&&start.konami==='next'){const c=new Code().put(0xa5,0xf8,0x89,0,0x10).branch(0xf0,'native').put(0x22,...long(0x80a0df),0xa9,9,0,0x85,0x32,0x64,0x34,0x6b).label('native').put(0x22,...long(0x80a0a8),0x5c,...long(0x808497));hook(0x493,[0x22,0xa8,0xa0,0x80],allocate(c.finish()));}
 // Intro dispatcher normally sends Start to state 24 (title). State 16 is
 // the native entry of screen 3; reuse its own initialization and cleanup.
 if(start.international==='next'){const c=new Code().put(0xad,0xa0,0x19,0xc9,16,0).branch(0xb0,'native').put(0x22,...long(cpu(restorePpu)),0x9c,0xc0,0x19,0xa9,16,0,0x8d,0xa0,0x19,0xa5,0x28,0x29,0xff,0xef,0x85,0x28,0x5c,...long(0x83e0cd)).label('native').put(0xa9,24,0,0x8d,0xa0,0x19,0x5c,...long(0x83e0cd));const at=0x1e0c7;if(base[at]!==0xa9||base[at+1]!==24||base[at+2]!==0||base[at+3]!==0x8d)throw Error('Rotina Start incompatível');out.set([0x5c,...long(cpu(allocate(c.finish()))),0xea,0xea],at);}
 for(const[at,target,expected]of[[0x3775,bankFix,[0x29,0xbf,0x85,0x0c]],[0x3783,planeFix,[0x29,0x40,0x04,0x05]]]){if(expected.some((v,i)=>base[at+i]!==v))throw Error('Leitor de abertura incompatível');out.set([0x22,...long(cpu(target))],at);}
 let original2;if(model.international&&!hidden['we-love-soccer'])original2=allocate(Uint8Array.from([0x22,...long(0x808305),0x5c,...long(0x83e122)]));
 for(const [slot,screen]of OPENING_SCREENS.entries()){if(!model[screen.id])continue;const wrapper=new Code();wrapper.put(0xa0,...word(slot*16),0xa9,...word(slot+1),0x22,...long(cpu(run)),0xc9,0,0).branch(0xd0,'end').put(0x6b).label('end');if(slot===0){if(start.konami==='title')wrapper.put(0xa5,0x28,0x89,0,0x10).branch(0xf0,'next').put(0x5c,...long(0x8084a8)).label('next');wrapper.put(0x22,...long(0x80a0df),0xa9,9,0,0x85,0x32,0x64,0x34);}else if(slot===1&&!hidden['we-love-soccer'])wrapper.put(0x22,...long(0x80a0df),0x22,...long(0x83e056),0x22,...long(cpu(original2)),0xa9,16,0,0x8d,0xa0,0x19);else wrapper.put(0x22,...long(0x80a0df),0xa9,1,0,0x85,0x36);wrapper.put(0x6b);hook([0x480,0x1e11e,0x1e817][slot],[[0xa6,0x34,0xd0,0x0f],[0x22,5,0x83,0x80],[0x22,5,0x83,0x80]][slot],allocate(wrapper.finish()));}
 return out;
}
