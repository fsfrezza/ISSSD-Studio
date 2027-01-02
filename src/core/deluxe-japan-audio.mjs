import {compactPresentation} from './deluxe-comment-space.mjs';
import {makeCode} from './deluxe-name-runtime.mjs';

// IDs in the US voice driver. Preserve crowd and sound effects (71–74).
export const japanCalls=[0,
 315,312,334,404,413,275,384,338,442,370,241,274,340,409,264,415,261,253,424,330,
 371,23,299,363,243,392,336,257,403,387,297,42,306,446,36,277,329,303,287,402,
 258,441,347,332,445,279,307,282,326,273,412,240,265,280,404,366,264,410,471,319,
 403,243,395,332,326,315,27,440,291,145];
export const routes=[
 [[39],[467,469,570],'Apresentação'],
 [[10,56],[1,99],'Defesa do goleiro'],
 [[30,63],[51],'Soco ou desvio'],
 [[24],[55],'Falha do goleiro'],
 [[25,26,51,62],[13,66],'Finalização para fora'],
 [[50],[103],'Gol contra'],
 [[70],[373,259],'Gol'],
 [[35],[52],'Jogo violento'],
 [[41],[64],'Cartão amarelo'],
 [[42],[545],'Cartão vermelho'],
 [[21],[79],'Empate'],
 [[19,20],[546],'Fim de jogo'],
 [[22],[544,543],'Substituição'],
 [[8],[323,565,556],'Intervalo'],
 [[9],[77],'Acréscimos'],
 [[37,38],[542],'Semifinal ou final'],
 [[12,59],[91],'Lançamento'],
 [[34],[82],'Tabela'],
 [[46],[543],'Controle de bola'],
 [[31],[84],'Bloqueio'],
 [[33],[48],'Mano a mano'],
 [[29,61],[63],'Finta'],
 [[15,57],[51],'Desarme'],
 [[17],[535],'Chute forte']
];
export const goals=[
 [[102,105],[87,572],[104],[71],[118],[537,105],[90],[550,572]],
 [[72],[554,63],[111],[80],[102]],[[80],[102]],[[73],[65],[80],[102]],
 [[102],[82]],[[90],[94]],[[555],[65],[71]],[[59],[94]]
];
const saves=[99,558,115,99];
// Each alternative is a complete interchange, including short fragments
// which should not be uttered alone. Native US calls select the event.
export const variations={
 30:[[69],[51]],24:[[55],[52],[4,559,89],[8,88]],25:[[13,66],[112],[13,115],[558],[47],[536,13],[13],[115]],
 35:[[52],[61]],41:[[540,64],[52]],42:[[545],[103]],
 21:[[79],[60,79],[18,100],[573]],19:[[546],[70],[78],[546]],
 22:[[544,118],[544,543],[544,548],[544,574]],
 8:[[323,565,556],[323,565,84],[323,565,572],[323,565,69]],
 37:[[92,542],[17,553,539],[17,81,563],[17,552,58],[49],[375,552,58],[17,49],[92]],
 12:[[91],[82]],34:[[82],[91]],46:[[543],[80]],
 31:[[84],[51],[101],[106]],33:[[48],[541,547]],29:[[554,63],[80]],
 15:[[51],[84]],17:[[535],[572]],40:[[52],[61]],32:[[25,76],[76]],
 27:[[91],[82]],13:[[73],[87],[551],[535]],28:[[91],[535]],
 11:[[87],[535]],14:[[535],[572]],23:[[51],[91]],
 36:[[547],[91]],54:[[555],[535]],18:[[535],[543]],6:[[538,13],[13]],3:[[547],[91]],1:[[48],[542]],7:[[368,60],[573]]
};
const extraRoutes=[
 [[40],[52],'Falta'],[[32],[76],'Árbitro manda seguir'],[[27],[82],'Passe em profundidade'],
 [[13],[73],'Cruzamento'],[[28,53],[91],'Interceptação'],[[11],[87],'Bola levantada'],
 [[14,58],[535],'Cabeçada'],[[23],[51],'Corte'],[[36],[547],'Ultrapassagem'],
 [[54],[555],'Disputa física'],[[18],[535],'Domínio'],[[5],[48],'Pênalti'],
 [[6],[13],'Impedimento'],[[3],[91],'Lateral'],[[1,66],[48],'Escanteio'],[[7],[573],'Replay']
];
routes.push(...extraRoutes);
export const timeIds=[383,448,449,450,451,452];
const topics=[62,83,86,89,95,97,113,114,559,468];

export const extras=[...new Set([...routes.flatMap(r=>r[1]),...goals.flat(2),...saves,...Object.values(variations).flat(2),...topics,67,248,260,383,448,449,450,451,452])];
const word=n=>[n&255,(n>>8)&255],long=n=>[...word(n),(n>>16)&255];
const read=(b,i)=>b[i]|b[i+1]<<8;
const address=pc=>((pc>=0x400000?0:0x800000)|((pc>>15&127)<<16)|0x8000|(pc&32767));
const hash=b=>{
 let v=-1;
 for(const x of b){v^=x;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);}
 return (v^-1)>>>0;
};
export function importJapan(input){
 const rom=input.length===0x300200?input.subarray(512):input;
 if(rom.length!==0x300000||hash(rom)!==0xe7559d73)throw Error('Selecione Fighting Eleven (Japan) original de 3 MB.');
 const clips={};
 for(const id of new Set([...japanCalls.slice(1),...extras])){
  const t=0x11c1d+3*id,pc=((rom[t+2]&127)<<15)|(read(rom,t)&32767);
  const bytes=rom.slice(pc,pc+2+3*read(rom,pc));
  let frames=0;
  for(let k=0;k<=1656;k+=3)if((read(rom,0x9264+k)&1023)===id)frames=Math.max(frames,rom[0x9266+k]);
  clips[id]={frames:frames||Math.ceil((bytes.length-2)*16/9/10300*60)+5,data:btoa(String.fromCharCode(...bytes))};
 }
 return {narration:false,comments:false,clips};
}
export function sampleJapan(pack,id){
 const entry=pack?.clips?.[id];
 if(!entry||typeof entry.data!=='string'||entry.data.length>12000||!Number.isInteger(entry.frames)||entry.frames<1||entry.frames>255)throw Error('Amostra japonesa inválida: '+id);
 const b=Uint8Array.from(atob(entry.data),c=>c.charCodeAt(0));
 if(b.length<11||b.length!==read(b,0)*3+2)throw Error('Comprimento BRR inválido: '+id);
 return b;
}
const extraId=id=>75+extras.indexOf(id);
function record(id){
 const i=extras.indexOf(id);
 if(i<0)throw Error('Fala ausente da tabela japonesa '+id);
 return 0x100+3*i;
}
function commentCode(base,table,pack){
 const {emit:e,label:L,ref:r,finish,bytes}=makeCode(base);
 const branch=(op,name)=>r(op,name,1),jump=name=>r(0x4c,name);
 const load=n=>e(0xad,...word(n)),test=n=>e(0x89,...word(n));
 const add=(...ids)=>{for(const id of ids)e(0xa9,...word(record(id)),0x99,0xa0,0x14,0xc8,0xc8);};
 // Called after the US writer's mute, mode and capacity checks. Keep
 // room for its following wait and for a higher-priority game event.
 e(0xda,0x5a,0xc0,8,0,0x90,3);jump('done');
 e(0xaa,0xbf,...long(table),0x29,255,0);
 for(const [i,[ids]] of routes.entries())for(const id of ids){
  e(0xc9,id,0,0xd0,3);jump('event'+i);
 }
 jump('done');
 for(const [i,[ids,answers]] of routes.entries()){
  L('event'+i);
  if(ids[0]===39){
   load(0xa8);e(0xf0,3);jump('done');
   load(0xda2);e(0x0d,0xa2,0x0e,0xf0,3);jump('done');
   if(pack.narration){
    load(0x1e5c);e(0xc9,2,0);branch(0xf0,'night');add(467);jump('present');
    L('night');add(468);L('present');add(469);
   }
   add(570);
   // JP $86:D9E7. Attach weather answers to the American introduction.
   load(0x1e4c);branch(0xf0,'snow');e(0xc9,2,0);branch(0xf0,'rain');
   add(559);load(0x3a);test(1);branch(0xd0,'fine');add(49);jump('done');
   L('fine');add(556);jump('done');
   L('rain');load(0x3a);test(1);branch(0xf0,'difficult');add(62);jump('done');
   L('snow');load(0x3a);test(1);branch(0xd0,'difficult');add(540,97);jump('done');
   L('difficult');add(86);jump('done');continue;
  }
  if(ids[0]===70){jump('goal');continue;}
  if(ids[0]===10){jump('save');continue;}
  // Do not interject on every pass, tackle or dribble.
  if(i>=16){load(0x3a);test(7);e(0xf0,3);jump('done');}
  if(ids[0]===22){
   // A substitution alone does not imply that a player was tired.
   load(0x19d2);test(0x400);branch(0xf0,'sub');add(541,547);jump('done');L('sub');
  }
  if(ids[0]===41){load(0x19d2);test(0x800);branch(0xf0,'card');add(540,64);jump('done');L('card');add(52);jump('done');continue;}
  if(ids[0]===9){
   load(0xda2);e(0xcd,0xa2,0x0e);branch(0xf0,'tied');add(95);jump('done');L('tied');
  }
  if(ids[0]===8){
   load(0xda2);e(0x38,0xed,0xa2,0x0e,0x10,4,0x49,255,255,0x1a);
   e(0xc9,3,0);branch(0x90,'close');add(323,559,83);jump('done');
   L('close');e(0xc9,1,0);branch(0xd0,'balanced');add(323,113);jump('done');L('balanced');e(0xc9,2,0);branch(0xd0,'equal');add(323,114);jump('done');L('equal');
  }
  const variants=variations[ids[0]];
  if(variants){
   load(0x3a);e(0x4a,0x4a,0x4a,0x29,variants.length-1,0);
   for(const [idx,line] of variants.entries()){
    e(0xc9,idx,0,0xd0,8*line.length+3);add(...line);jump('done');
   }
  }
  add(...answers);jump('done');
 }
 L('save');load(0x19d2);test(0x7000);e(0xd0,3);jump('done');load(0x3a);test(1);e(0xf0,3);jump('done');
 test(2);branch(0xd0,'short');add(1);jump('verdict');
 L('short');add(13);L('verdict');load(0x19d2);test(0x2000);
 branch(0xf0,'angle');add(67);jump('done');
 L('angle');load(0x78);e(0x29,3,0,0x0a,0xaa);r(0xbf,'saves',3);e(0x99,0xa0,0x14,0xc8,0xc8);jump('done');
 L('saves');for(const id of saves)e(...word(record(id)));
 L('goal');load(0x12f6);test(2);e(0xf0,3);jump('done');
 load(0x19d0);test(0x200);branch(0xf0,'normal');add(248,260);jump('answer');
 L('normal');add(373,259);
 L('answer');load(0x488);test(2);e(0xf0,3);jump('g2');
 load(0x19d0);
 for(const [mask,g] of [[0x8000,1],[0x4800,3],[0x2000,4],[0x1000,5],[0x400,7]]){
  test(mask);e(0xf0,3);jump('g'+g);
 }
 jump('g0');
 for(const [g,list] of goals.entries()){
  L('g'+g);
  if(g===3){test(0x800);branch(0xf0,'cross');load(0x3a);test(1);e(0xd0,3);jump('g6');L('cross');}
  if(g===7){load(0x3a);test(1);e(0xd0,3);jump('g0');}
  if(g){load(0x17b2);e(0x49,1<<g,0,0x8d,0xb2,0x17);test(1<<g);e(0xd0,3);jump('g0');}
  const counter=0x7e3fe6+2*g;
  e(0xaf,...long(counter),0x1a,0xc9,list.length,0,0x90,3,0xa9,0,0,0x8f,...long(counter));
  for(const [i,line] of list.entries()){
   e(0xc9,i,0,0xd0,8*line.length+3);add(...line);jump('done');
  }
  jump('done');
 }
 L('done');e(0x8c,0xa2,0x17,0x7a,0xfa,0xa9,0,2,0x6b);
 // Fetch extended records using long addressing. DB must remain $81.
 const dispatch=base+bytes.length;
 e(0xda,0x98,0xaa,0xbf,...long(table),0x29,255,3,0xf0,8,0xda,0x5a,0x22,0xae,0xbf,0x80,0x7a,0xfa,0xbf,...long(table+2),0x29,255,0,0xfa,0x6b);
 return {code:finish(),dispatch};
}
function installClock(out,pc,pack){
 const base=address(pc),{emit:e,ref:r,label:L,finish}=makeCode(base);
 const endIf=op=>{e(op,3);r(0x4c,'return');};
 // Called from the US match update. Use only unused bits of $17C0.
 e(0x08,0x48,0x5a);
 for(const reg of [0xba,0xbc,0xc0,0x1e56,0x17c4,0x17a2,0x17a6]){
  e(0xad,...word(reg));endIf(0xf0);
 }
 e(0xad,0xd2,0x16);endIf(0xd0);
 e(0xc9,1,1,0xb0,3);r(0x4c,'last');
 e(0xad,0xe8,0x16,0x29,0,255);
 for(let i=1;i<=5;i++){e(0xc9,0,i,0xd0,3);r(0x4c,'minute'+i);}
 r(0x4c,'return');
 for(let i=0;i<=5;i++){
  L(i?'minute'+i:'last');
  const mask=i===0?0x200:0x800<<(i-1);
  const ids=pack.narration?[timeIds[i]]:[];
  if(pack.comments&&i===2)ids.push(323,565,556);
  if(ids.length){
   e(0xad,0xc0,0x17,0x89,...word(mask));endIf(0xf0);
   e(0x09,...word(mask),0x8d,0xc0,0x17);
   ids.forEach((id,k)=>e(0xa9,...word(record(id)),0x8d,...word(0x14a0+2*k)));
   e(0xa9,ids.length*2,0,0x8d,0xa2,0x17);
  }
  r(0x4c,'return');
 }
 L('return');e(0x7a,0x68,0x28,0x6b);
 const data=finish();
 if(data.length>512||out.subarray(0x35180,0x3518b).some(b=>b!==255))throw Error('Área do relógio ocupada.');
 out.set(data,pc);
 out.set([0x20,0xc0,0xdb,0x20,0xab,0xd7,0x22,...long(base),0x6b],0x35180);
}
export const narrationIds=[...new Set([...japanCalls.slice(1),...timeIds,467,468,469])];
export const commentIds=extras.filter(id=>!narrationIds.includes(id));
export function selectedJapan(clips,narration,comments,choices={}){
 if(!narration&&!comments)return undefined;
 const ids=[...(narration?narrationIds:[]),...(comments?commentIds:[])];
 const selected={};
 for(const id of ids){
  if(!clips[id])throw Error('Carregue Fighting Eleven para usar esta voz.');
  selected[id]=clips[id];
 }
 return {narration,comments,clips:selected,choices:narration?choices:{}};
}
export function installJapan(input,pack,romSpace){
 if(pack===undefined)return input;
 if(!pack||typeof pack.comments!=='boolean'||typeof pack.narration!=='boolean')throw Error('Opções de áudio japonês inválidas.');
 if(!pack.comments&&!pack.narration)return input;
 if(input.length>0x400000)throw Error('ROM maior que 4 MB.');
 const build=extended=>writeJapan(input,pack,extended,romSpace);
 try{return romSpace?romSpace.attempt(()=>build(false)):build(false);}
 catch(error){
  if(!(error instanceof VoiceCapacityError))throw error;
  if(input.length===0x400000){
   const layout=compactVoices(input,pack);
   if(layout)return writeJapan(layout.image??input,pack,false,romSpace,layout);
  }
  return romSpace?romSpace.attempt(()=>build(true)):build(true);
 }
}
class VoiceCapacityError extends Error {}
// Fixed windows between expansion tables and in the scene allocator's
// padding. Never infer space from arbitrary FF sequences inside graphics.
const voiceWindows=[
 [0x202600,0x204000],[0x212a00,0x214000],[0x215200,0x216000],
 [0x21b400,0x21c200],[0x222600,0x224000],[0x22c600,0x22ce00],
 [0x22d700,0x22e000],[0x233c00,0x234c00],[0x238300,0x23a000],
 [0x23f500,0x240000],[0x241200,0x242000],[0x242200,0x243000],
 [0x243b00,0x245000],[0x24b600,0x24c000],[0x24d300,0x24e000],
 [0x24e400,0x24f200],[0x257700,0x258000],[0x272d00,0x273c00],
 [0x278900,0x279800],[0x2a4a00,0x2a5800],[0x2c1600,0x2c4000],
 [0x2ca800,0x2cb000],[0x2ccb00,0x2cd900],[0x2d0000,0x2d2300],
 [0x2d4600,0x2d5400],[0x2d8400,0x2d9200],[0x300000,0x302300],
 [0x304600,0x305400],[0x3cde00,0x3cec00],[0x3e0600,0x3e3400],
 [0x3e3d00,0x3e4b00],[0x3f0000,0x3f2000],[0x3fc600,0x3fe000],
 [0x3fef00,0x400000]
];
function compactVoices(input,pack){
 const empty=(start,end)=>input.subarray(start,end).every(b=>b===255);
 // Upper halves of F0-F3 are ROM in Snes9x. Never touch SRAM or cross banks.
 const bank=0x398000;
 if(!empty(bank,bank+32768))return null;
 const spans=[];
 // Only slots 1-70 can be relocated. Keep every effect, including shared
 // descriptors 71-74. A native clip has a word count in units of 3 bytes.
 const native=new Map(),effects=[];
 for(let i=1;i<=74;i++){
  const ptr=0x11d98+3*i;
  const start=(input[ptr+2]&127)*32768+(read(input,ptr)&32767);
  const end=start+2+3*read(input,start);
  if(start<0x188000||end>0x1fc0b6||(start>>15)!==((end-1)>>15))return null;
  if(i>70){effects.push({start,end});continue;}
  native.set(start,end);
 }
 for(const [start,end] of [...native].sort((a,b)=>a[0]-b[0])){
  const prev=spans.at(-1);
  if(prev&&prev.end>start)return null;
  if(prev&&prev.end===start&&start%32768)prev.end=end;
  else spans.push({start,end});
 }
 if(native.size!==69||spans.reduce((n,s)=>n+s.end-s.start,0)!==392778)return null;
 if(effects.some(e=>spans.some(s=>s.start<e.end&&s.end>e.start)))return null;
 for(const [start,end] of voiceWindows)if(empty(start,end))spans.push({start,end});
 for(let start=0x380000;start<bank;start+=32768)
  if(empty(start,start+32768))spans.push({start,end:start+32768});
 const {code}=commentCode(address(bank+0x2400),address(bank+0x12a2),pack);
 for(const [a,b] of [[0,0x12a2],[0x2100,0x2400],[0x2400+code.length,0x5000],[0x5300,0x8000]])
  if(a<b)spans.push({start:bank+a,end:bank+b});
 if(!pack.narration){
  const image=new Uint8Array(input);
  if(!compactPresentation(image,spans))return null;
  // Only relocate complete BRR streams. Keep the first end block and all
  // predictor samples, and leave original effect records and durations alone.
  const unique=new Map(),voices=[],items=[];
  for(let i=1;i<=70;i++){
   const ptr=0x11d98+3*i,start=(input[ptr+2]&127)*32768+(read(input,ptr)&32767);
   let end=start+2;
   while(end+9<=native.get(start)){
    end+=9;
    if(input[end-9]&1)break;
   }
   if(end===start+2||!(input[end-9]&1))return null;
   const bytes=input.subarray(start+2,end),key=bytes.join(',');
   if(!unique.has(key)){
    const item={bytes,size:bytes.length+2};
    unique.set(key,item);items.push(item);
   }
   voices.push(unique.get(key));
  }
  for(const id of commentIds)items.push({id,size:sampleJapan(pack,id).length});
  if(!fitComments(spans,items))return null;
  const locations=new Map();
  for(const item of items){
   if(item.bytes){
    image.set(word(item.bytes.length/3),item.pc);
    image.set(item.bytes,item.pc+2);
   }else locations.set(item.id,item.pc);
  }
  return {bank,locations,image,voices};
 }
 const ids=new Set(japanCalls.slice(1).map((id,i)=>pack.choices?.[i+1]??id));
 for(const id of extras)if(pack.comments||timeIds.includes(id))ids.add(id);
 const clips=[...ids].map(id=>({id,size:sampleJapan(pack,id).length}));
 const locations=new Map();
 for(const {id,size} of clips.sort((a,b)=>b.size-a.size)){
  let best;
  for(const s of spans)if(s.end-s.start>=size&&(!best||s.end-s.start<best.end-best.start))best=s;
  if(!best)return null;
  locations.set(id,best.start);best.start+=size;
 }
 return {bank,locations};
}
function writeJapan(input,pack,extended,romSpace,layout){
 const out=new Uint8Array(extended?0x800000:0x400000).fill(255);
 out.set(input);
 function patch(at,expected,next){
  if(expected.some((b,i)=>out[at+i]!==b)||expected.length!==next.length)throw Error('Conflito na rotina de áudio em '+at.toString(16));
  out.set(next,at);
 }
 // Allocate from the end, never crossing a LoROM bank boundary.
 const floor=extended?0x680000:0x200000;
 let cursor;
 function reserve(size){
  const shared=romSpace?.take('Áudio',size);
  if(shared!=null)return shared;
  while(cursor-size>=floor){
   if(!extended&&cursor>0x380000&&cursor<=0x3a0000){cursor=0x380000;continue;}
   // A run of FF inside previously packed graphics may be real pixels.
   const start=(cursor-1)&~32767;
   if(!extended&&cursor===start+32768&&input.subarray(start,cursor).some(b=>b!==255)){
    cursor=start;continue;
   }
   if((cursor-1)>>15!==(cursor-size)>>15){cursor=(cursor-1)&~32767;continue;}
   let i=cursor-1;
   while(i>=cursor-size&&out[i]===255)i--;
   if(i<cursor-size){cursor-=size;return cursor;}
   cursor=i;
  }
  throw new VoiceCapacityError('Espaço insuficiente para as vozes japonesas.');
 }
 // Mirror the US descriptors in a free, aligned bank. The original
 // pointer operands stay valid for sound effects and other presets.
 let bank=layout?.bank??(extended?0x778000:0x3f8000);
 if(!layout){
  while(bank>=floor&&((bank>=0x380000&&bank<0x3a0000)||out.subarray(bank,bank+32768).some(b=>b!==255)))bank-=32768;
  if(bank<floor)throw new VoiceCapacityError('Sem banco livre para a tabela de vozes.');
 }
 cursor=bank;
 const index=bank+0x1d98,table=bank+0x12a2,codePc=bank+0x2400;
 out.set(input.slice(0x11d98,0x11d98+75*3),index);
 out.set(input.slice(0x92a2,0x92a2+0xe7),table);
 layout?.voices?.forEach(({pc},i)=>out.set(long(address(pc)),index+3*(i+1)));
 const data=new Map();
 function install(id,jp){
  if(!data.has(jp)){
   const clip=sampleJapan(pack,jp),pc=layout?layout.locations.get(jp):reserve(clip.length);
   if(pc===undefined)throw new VoiceCapacityError('Fala fora do plano de áudio.');
   out.set(clip,pc);data.set(jp,address(pc));
  }
  out.set(long(data.get(jp)),index+3*id);
 }
 if(pack.narration){
  const calls=japanCalls.map((jp,id)=>pack.choices?.[id]??jp);
  for(let id=1;id<calls.length;id++){
   if(!narrationIds.includes(calls[id]))throw Error('Fala de narração inválida.');
   install(id,calls[id]);
  }
  for(let k=0;k<0xe7;k+=3){
   const id=read(input,0x92a2+k)&1023;
   if(id&&calls[id])out[table+k+2]=out[0x92a4+k]=pack.clips[calls[id]].frames;
  }
 }
 const pointerBank=address(bank)>>16;
 patch(0x3fe0,[0xbf,0,0,0x82],[0xbf,0,0,pointerBank]);
 patch(0x3fe6,[0xbf,1,0,0x82],[0xbf,1,0,pointerBank]);
 {
  for(const id of extras){
   if(!pack.comments&&!timeIds.includes(id))continue;
   if(!pack.narration&&!commentIds.includes(id))continue;
   install(extraId(id),id);
   out.set([...word(extraId(id)),pack.clips[id].frames],table+record(id));
  }
  const {code,dispatch}=commentCode(address(codePc),address(table),pack);
  out.set(code,codePc);
  if(code.length>0x2c00)throw Error('Rotinas de áudio excederam a área reservada.');
  if(pack.comments)patch(0x3549f,[0x8c,0xa2,0x17,0xa9,0,2],[0x22,...long(address(codePc)),0xea,0xea]);
  patch(0x354ca,[0xb9,0xa2,0x92,0x29,255,3,0xf0,6,0x5a,0x22,0xae,0xbf,0x80,0x7a,0xb9,0xa4,0x92,0x29,255,0],[0x22,...long(dispatch),...Array(16).fill(0xea)]);
 }
 // New stream IDs are useful to the 65816 cache, but the American
 // SPC only recognises native command numbers. Use the voice command
 // for kickoff for additional speech, keeping the actual BRR pointer.
 const alias=[0xc9,75,0,0x90,3,0xa9,39,0];
 out.set([0xa9,1,0,0x85,0x30,0xa5,8,...alias,0x6b],bank+0x5000);
 patch(0x3ff4,[0xa9,1,0,0x85,0x30,0xa5,8],[0x22,...long(address(bank+0x5000)),0xea,0xea,0xea]);
 out.set([0x9c,0x2e,0x1d,...alias,0xe2,0x20,0x6b],bank+0x5020);
 patch(0x4016,[0x0b,0xf4,0,0x1d,0x2b,0x64,0x2e,0xe2,0x20,0x2b],[0x22,...long(address(bank+0x5020)),...Array(6).fill(0xea)]);
 installClock(out,bank+0x5100,pack);
 patch(0x3534d,[0x20,0xc0,0xdb,0x20,0xab,0xd7],[0x22,0x80,0xd1,0x86,0xea,0xea]);
 out[0x7fd7]=extended?13:12;
 // Snes9x JumboLoROM maps banks 00-3F to the second half. Keep reset,
 // native code and lower-bank aliases intact outside the voice allocation.
 if(extended){
  // The upper voice bank and streams are outside the general-purpose pool.
  if(romSpace)romSpace.voiceReservation=0x780000-cursor;
  out.copyWithin(0x400000,0,cursor-0x400000);
  out.copyWithin(0x780000,0x380000,0x400000);
 }
 return out;
}
function fitComments(spans,items){
 const remaining=items.slice().sort((a,b)=>b.size-a.size);
 if(remaining.reduce((n,v)=>n+v.size,0)>spans.reduce((n,s)=>n+s.end-s.start,0))return false;
 // Fill the narrowest holes first. For larger ones use 0/1 subset sum
 // so a near-fit combination wins over a single large clip plus padding.
 for(const {start,end} of spans.sort((a,b)=>(a.end-a.start)-(b.end-b.start))){
  let pc=start;
  const put=i=>{const [item]=remaining.splice(i,1);item.pc=pc;pc+=item.size;};
  if(end-start<=8192){
   for(let i=0;i<remaining.length;){
    if(remaining[i].size<=end-pc)put(i);else i++;
   }
  }else{
   const limit=end-start,used=new Int16Array(limit+1);
   used[0]=-1;
   for(let i=0;i<remaining.length&&!used[limit];i++){
    const size=remaining[i].size;
    for(let n=limit;n>=size;n--)if(!used[n]&&used[n-size])used[n]=i+1;
   }
   let n=limit;
   while(!used[n])n--;
   // Predecessors have lower item indices, so splicing preserves them.
   while(n){const i=used[n]-1;n-=remaining[i].size;put(i);}
  }
  if(!remaining.length)return true;
 }
 return false;
}
