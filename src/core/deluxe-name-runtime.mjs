import {PLUS_MAIN_MENU_GLYPHS as FONT} from './plus-main-menu-renderer.mjs';
import {encodeTallMenuChar as enc,decodeTallMenuChar as dec} from './plus-player-name.mjs';
import {STRUCTURE_LAYOUT} from './deluxe-structure.mjs';
import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';

const w=n=>[n&255,n>>8&255],long=n=>[...w(n),n>>16&255];
// Bank 70 remains available for password and competition saves.
export function nameLayout(changes){
 const teams=changes.structure?.teams;
 const shared=!!teams||changes.improvements?.includes('password-save')||!!changes.championshipPots||!!changes.megaCup;
 return {count:teams?.length??36,bank:shared?0x71:0x70,shadow:shared?0x4000:0x2400};
}
export function makeCode(base){
 const bytes=[],labels={},fix=[];
 const emit=(...args)=>bytes.push(...args);
 function label(name){if(name in labels)throw Error(name);labels[name]=base+bytes.length;}
 function ref(op,name,kind=2){emit(op);fix.push([bytes.length,name,kind]);emit(...Array(kind).fill(0));}
 function finish(){
  for(const [i,name,k] of fix){
   if(!(name in labels))throw Error(name);
   let n=labels[name];
   if(k===1){n-=base+i+1;if(n< -128||n>127)throw Error('Salto distante '+name);}
   bytes.splice(i,k,...long(n).slice(0,k));
  }
  return Uint8Array.from(bytes);
 }
 return {bytes,emit,label,ref,finish};
}
const text=s=>Array.from(s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase(),enc);
const glyph=c=>FONT[c.toUpperCase()]??({'.':[0,0,0,0,0,24,24],'-':[0,0,0,124],'/':[4,4,8,16,32,64,64]})[c]??[60,66,2,12,16,0,16];
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.-';
const keys=Array.from(alphabet,enc);
function assets(){
 const tiles=new Uint8Array(256*16),map=new Uint8Array(2048);
 for(let i=1;i<256;i++){
  const c=dec(i);if(!c)continue;
  const lower=/[a-z]/.test(c);
  glyph(c).forEach((v,j)=>{if(j<7)tiles[i*16+(j+(lower?1:0))*2]=lower?v>>1:v;});
 }
 const put=(y,x,s,p=0)=>text(s).forEach((v,i)=>map.set([v,p*4],(32*y+x+i)*2));
 put(2,5,'DELUXE / EDITAR NOMES',1);
 put(6,3,'TIME',1);put(8,3,'JOGADOR',1);put(12,3,'NOME',1);
 put(4,3,'L R  TIME     X  CURSOR');
 put(10,3,'A  TECLADO    B  VOLTAR');
 for(let i=0;i<64;i++)map[2*((15+(i>>3))*32+5+3*(i%8))]=keys[i];
 put(24,3,'Y  ESPACO   START  SALVAR',1);
 put(25,3,'CIMA BAIXO  JOGADOR');
 for(let i=1;i<map.length;i+=2)map[i]++;
 return {tiles,map};
}
// Existing long names need the display tables independently of the keyboard.
export function usesLongNames(changes){
 return !!changes.internalNames||Object.values(changes.players??{}).some(p=>typeof p?.name==='string'&&p.name.trim().length>8);
}
export function applyNameRuntime(out,changes,romSpace){
 if(!usesLongNames(changes))return false;
 const {count,bank,shadow}=nameLayout(changes),expanded=!!changes.structure;
 const pc=expanded?0x249000:0x17c000,origin=expanded?0xc99000:0xafc000;
 // Expanded name data sits between field flags and palettes.
 const seedBytes=count*240,seedPC=romSpace?.take('Nomes',seedBytes,2)??(expanded?0x228000:0x184400);
 const nativeNames=expanded?STRUCTURE_LAYOUT.expandedNames:0x3818e;
 const nativeBank=0x80+(nativeNames>>>15);
 const firstName=0x8000|(nativeNames&32767);
 // Retain legacy saves for 36 and 60 teams. Intermediate layouts must
 // not load another roster's shorter or longer SRAM table.
 const marker=count===36||count===60?0x31:count;
 if((bank===0x70&&(out[0x7fd8]||out[0x7fd6]))||out[0x7ffc]!==0x90||out[0x7ffd]!==0xff||seedPC+seedBytes>out.length)
  throw Error('Inicialização incompatível com o editor de nomes.');
 const ptr=expanded?STRUCTURE_LAYOUT.tables:0x38138;
 for(let i=0;i<count;i++)if((out[ptr+i*2]|out[ptr+i*2+1]<<8)!==firstName+i*160)throw Error('Tabela de jogadores incompatível.');
 const {bytes,emit:e,label:L,ref:r,finish}=makeCode(origin);
 const branch=(op,s)=>r(op,s,1),go=s=>r(0x4c,s),call=s=>r(0x20,s);
 const store=(addr,v)=>e(0xa9,v,0x8d,...w(addr));
 const word=(addr,v)=>e(0xa9,...w(v),0x8d,...w(addr));
 const vram=(row,col)=>word(0x2116,0x400+row*32+col);
 // DP 00 team, 02 player, 04 cursor, 06 pressed, 08 held, 0A offset.
 e(0x78,0x18,0xfb,0xc2,0x30,0xa2,0xff,0x1f,0x9a,0xa9,0,0,0x5b,0x4b,0xab);
 // Set DB to zero for PPU access.
 e(0xf4,0,0,0xab,0xab,0xe2,0x20);
 store(0x2100,0x80);store(0x4200,1);e(0xc2,0x20);
 e(0xaf,0,0,bank,0xc9,0x4e,marker);branch(0xf0,'ready');
 // The original short table stays intact. Seed the SRAM only on first boot.

 if(out.subarray(seedPC,seedPC+seedBytes).some(b=>b!==255))throw Error('Área dos nomes longos ocupada.');
 for(let i=0;i<count*20;i++){
  const name=changes.players?.[Math.floor(i/20)+':'+i%20]?.name;
  const nameBytes=name===undefined?out.slice(nativeNames+8*i,nativeNames+8*i+8):Array.from(name.trim().replace(/['‘`´]/g,'’'),enc);
  if(nameBytes.length>12)throw Error('Nome excede 12 caracteres.');
  const dst=seedPC+12*i;
  out.fill(0,dst,dst+12);out.set(nameBytes,dst);
 }
 e(0x8b,0xa2,...w(seedPC|0x8000),0xa0,0x00,0x01,0xa9,...w(seedBytes-1),0x54,bank,0x80+(seedPC>>15),0xab);
 e(0xa9,0x4e,marker,0x8f,0,0,bank);
 L('ready');e(0x64,14);call('wait');call('wait');e(0xad,0x18,0x42,0x89,0,0x20);
 if(changes.internalNames)branch(0xd0,'menu');
 go('exit');
 L('menu');e(0x64,14);go('init');
 // Entry from the native Options task. Preserve its direct page and stack.
 const entry=origin+bytes.length;
 e(0x08,0x78,0x8b,0x0b,0xc2,0x30,0xa9,0,0,0x5b,0x48,0xab,0xab);
 for(let i=0;i<=20;i+=2)e(0xa5,i,0x48);
 e(0xe2,0x20);store(0x4200,1);store(0x420c,0);store(0x2100,128);
 e(0xc2,0x20,0xa9,1,0,0x85,14);
 L('init');e(0x64,0,0x64,2,0x64,4,0x64,16,0x64,18,0x64,20,0xe2,0x20);
 for(const [reg,v] of [[0x212e,0],[0x212f,0],[0x2130,0],[0x2105,0],[0x2107,4],[0x210b,1],[0x212c,1],[0x212d,0],[0x2131,0],[0x210d,0],[0x210d,0],[0x210e,0],[0x210e,0],[0x2115,128],[0x2121,0]])store(reg,v);
 for(const v of [0x2484,0x7fff,0,0,0,0x57ea,0,0,0x7fff,0x03ff])for(const b of w(v))store(0x2122,b);
 for(const [name,dst,size] of [['tiles',0x1800,4096],['map',0x400,2048]]){
  e(0xc2,0x20);word(0x2116,dst);word(0x4300,0x1801);r(0xa9,name);e(0x8d,2,0x43);word(0x4305,size);e(0xe2,0x20);store(0x4304,origin>>16);store(0x420b,1);
 }
 e(0xc2,0x20,0xad,0x18,0x42,0x85,8,0xa5,14,0xc9,1,0);branch(0xf0,'options');go('loop');
 L('options');vram(0,0);e(0xa2,0,4,0xa9,0,1);L('clear');e(0x8d,0x18,0x21,0xca);branch(0xd0,'clear');
 for(const [row,col,str] of [[6,12,'OPCOES'],[11,9,'CONFIGURACOES'],[14,9,'EDITAR NOMES'],[21,8,'A  CONFIRMAR']]){
  vram(row,col);for(const c of text(str))word(0x2118,c+256+(row===6?1024:0));
 }
 L('choice');call('wait');
 for(const [i,row] of [[0,11],[1,14]]){
  vram(row,6);e(0xa5,20,0x49,i,0,0xf0,5,0xa9,0,1,0x80,3,0xa9,enc('-'),5,0x8d,0x18,0x21);
 }
 call('padRead');e(0x89,0,12);branch(0xf0,'confirm');e(0xa5,20,0x49,1,0,0x85,20);
 L('confirm');e(0xa5,6,0x89,0,128);branch(0xd0,'resume');e(0x89,128,16);branch(0xf0,'choice');
 e(0xa5,20);branch(0xf0,'resume');e(0xe2,0x20);store(0x2100,128);e(0xc2,0x20);go('initEditor');
 L('resume');e(0xe2,0x20);store(0x2100,128);
 store(0x210b,0x22);e(0xc2,0x20);// BG3's animated backdrop at $1000 must survive the editor.
 for(const [k,dst,size] of [[0,0x400,1024],[1,0x1800,2048]]){
  word(0x2116,dst);e(0xa2,...w(size),0xa9,0,0);L('restore'+k);e(0x8d,0x18,0x21,0xca);branch(0xd0,'restore'+k);
 }
 for(let i=20;i>=0;i-=2)e(0x68,0x85,i);
 e(0x2b,0xab,0xe2,0x20,0xa9,0x81,0x8f,0,0x42,0,0x28);
 e(0x22,0x44,0xa7,0x85,0x5c,0x2c,0x9b,0x8a);
 L('initEditor');e(0x64,14,0xe6,14,0xe6,14);go('init');
 L('loop');call('wait');call('offset');
 vram(6,12);e(0xa5,0,0x0a,0x0a,0x0a,0x0a,0xaa,0xa0,16,0);L('team');
 r(0xbf,'teams',3);e(0x29,255,0,0x09,0,1,0x8d,0x18,0x21,0xe8,0x88);branch(0xd0,'team');
 vram(8,12);e(0xa5,2,0x0a,0xaa);r(0xbf,'nums',3);e(0x48,0x29,255,0,0x09,0,1,0x8d,0x18,0x21,0x68,0xeb,0x29,255,0,0x09,0,1,0x8d,0x18,0x21);
 vram(12,12);e(0xa6,10,0xa0,12,0);L('name');e(0xbf,0,1,bank,0x29,255,0,0x09,0,1,0x8d,0x18,0x21,0xe8,0x88);branch(0xd0,'name');
 vram(13,12);e(0xa2,0,0);L('cursor');e(0xa9,0,1,0xe4,4);branch(0xd0,'space');e(0xa9,enc('-'),5);L('space');e(0x8d,0x18,0x21,0xe8,0xe0,12,0);branch(0xd0,'cursor');
 // Restore the previous key and highlight the active one.
 e(0xa6,20);call('key');e(0x8d,0x18,0x21,0xa6,16,0x86,20);call('key');
 e(0xa4,18);branch(0xf0,'plain');e(0x09,0,8);L('plain');e(0x8d,0x18,0x21);
 vram(8,17);e(0xa5,18,0xd0,5,0xa9,0,1,0x80,3,0xa9,enc('K'),5,0x8d,0x18,0x21);
 call('padRead');e(0x89,0,16);branch(0xf0,'move');go('exit');L('move');
 function move(mask,dp,max,step,id){
  e(0xa5,6,0x89,...w(mask));branch(0xf0,id);
  e(step>0?0xe6:0xc6,dp,0xa5,dp,0xc9,max,0);branch(0x90,id);e(0xa9,step>0?0:max-1,0,0x85,dp);L(id);
 }
 for(const [mask,dp,max,step] of [[32,0,count,-1],[16,0,count,1],[64,4,12,1]])move(mask,dp,max,step,'skip'+mask);
 e(0xa5,18);branch(0xd0,'keyboard');
 for(const [mask,dp,max,step] of [[2048,2,20,-1],[1024,2,20,1],[512,4,12,-1],[256,4,12,1]])move(mask,dp,max,step,'skip'+mask);
 e(0xa5,6,0x89,0,128);branch(0xf0,'open');go('exit');
 L('open');e(0x89,128,0);branch(0xf0,'noKey');e(0xe6,18);go('loop');
 L('noKey');e(0x89,0,64);branch(0xd0,'spaceKey');go('loop');
 L('keyboard');e(0xa5,6,0x89,0,128);branch(0xf0,'arrows');e(0x64,18);go('loop');
 L('arrows');
 for(const [mask,step] of [[2048,-8],[1024,8],[512,-1],[256,1]]){
  e(0xa5,6,0x89,...w(mask));branch(0xf0,'k'+mask);
  e(0xa5,16,0x18,0x69,...w(step),0x29,63,0,0x85,16);L('k'+mask);
 }
 e(0xa5,6,0x89,0,64);branch(0xd0,'spaceKey');e(0x89,128,0);branch(0xd0,'type');go('loop');
 L('type');e(0xa6,16);r(0xbf,'keys',3);go('write');
 L('spaceKey');e(0xa9,0,0);
 L('write');e(0x48);call('offset');e(0xa5,10,0x18,0x65,4,0xaa,0x68,0xe2,0x20,0x9f,0,1,bank,0xc2,0x20);
 e(0xa5,4,0xc9,11,0,0xb0,2,0xe6,4);go('loop');
 L('key');e(0x8a,0x0a,0xa8,0xda,0xbb);r(0xbf,'positions',3);e(0x8d,0x16,0x21,0xfa);r(0xbf,'keys',3);e(0x29,255,0,0x09,0,1,0x60);
 L('padRead');e(0xe2,0x20);store(0x2100,15);e(0xc2,0x20,0xad,0x18,0x42,0xa8,0x45,8,0x84,8,0x25,8,0x85,6,0x60);
 L('offset');e(0xa5,0,0x0a,0x0a,0x65,0); // ASL leaves carry clear for team 0..35
 e(0x0a,0x0a,0x18,0x65,2,0x0a,0x0a,0x85,10,0x0a,0x18,0x65,10,0x85,10,0x60);
 L('wait');e(0xe2,0x20);L('visible');e(0xad,0x12,0x42);branch(0x30,'visible');L('blank');e(0xad,0x12,0x42);branch(0x10,'blank');
 e(0xa2,0x30,0);L('delay');e(0xca);branch(0xd0,'delay');L('pad');e(0xad,0x12,0x42,0x29,1);branch(0xd0,'pad');e(0xc2,0x20,0x60);
 L('exit');e(0xe2,0x20);store(0x2100,128);store(0x4200,0);e(0xc2,0x20,0xa2,0,0,0xa0,0,0);
 // Keep the original WRAM stride for short fields.
 L('shadow');e(0x86,12,0xbb);
 for(let k=0;k<8;k+=2)e(0xbf,...long((bank<<16)+256+k),0x48);
 e(0xa6,12);for(let k=6;k>=0;k-=2)e(0x68,0x9f,...long((bank<<16)+shadow+k));
 e(0x98,0x18,0x69,12,0,0xa8,0x8a,0x18,0x69,8,0,0xaa,0xe0,...w(count*160));branch(0xd0,'shadow');
 e(0xa5,14);branch(0xf0,'boot');e(0xe2,0x20);store(0x4200,1);e(0xc2,0x20,0x64,20,0xad,0x18,0x42,0x85,8);go('options');
 L('boot');e(0x38,0xfb,0x5c,0x90,0xff,0);
 const {tiles,map}=assets();
 L('tiles');e(...tiles);L('map');e(...map);L('teams');for(const team of changes.structure?.teams.map(t=>t.name)??DELUXE_TEAMS)e(...text(team.padEnd(16).slice(0,16)));
 L('nums');for(let i=1;i<=20;i++)e(...text(String(i).padStart(2,'0')));
 L('keys');e(...keys);L('positions');for(let i=0;i<64;i++)e(...w(0x400+(15+(i>>3))*32+5+3*(i%8)));
 // A=byte offset, X=destination, Y=team*2. Special teams still read ROM.
 const one=origin+bytes.length;
 e(0xda,0x48,0xbb,0xe0,count*2,0);branch(0xb0,'special');
 for(const special of [false,true]){
  if(special){L('special');e(0xbf,0x38,0x81,0x87);}
  else r(0xbf,'pointers',3);
  e(0x85,22,0x68,0x18,0x65,22,0xaa,0x7a,0x8b,0xf4,0,0x7e,0xab,0xab);
  for(let k=0;k<8;k+=2)e(0xbf,k,0,special?0x87:bank,0x99,k,0);
  e(0xab,0x6b);
 }
 L('pointers');
 const data=finish();
 if(changes.internalNames&&![0x22,0x44,0xa7,0x85].every((b,i)=>out[0x51b28+i]===b))throw Error('Entrada de Opções ocupada.');
 if(changes.internalNames)out.set([0x5c,...long(entry)],0x51b28);

 if(pc+data.length+count*2>(expanded?0x24c000:0x17e400)||out.subarray(pc,pc+data.length+count*2).some(b=>b!==255))throw Error('Área de nomes ocupada por outro módulo.');
 if(![0xda,0x48,0xbb,0xbf,expanded?0:0x38].every((v,i)=>out[0x121cc4+i]===v))throw Error('Leitor de nomes ocupado.');
 out.set([0x22,...long(one),0x60],0x121cc4);
 out.set(data,pc);
 // Bank 00 reset stub redirects to the expanded startup routine.
 const stub=out[0x7828]===255&&!expanded?0x7828:0x7e70;
 if(out.subarray(stub,stub+4).some(b=>b!==255))throw Error('Vetor de inicialização ocupado.');
 out.set([0x5c,...long(origin)],stub);out.set(w(0x8000|stub),0x7ffc);out[0x7fd6]=2;out[0x7fd8]=bank===0x71?6:4;
 const table=pc+data.length;
 for(let i=0;i<count;i++)out.set(w(shadow+i*160),table+2*i);
 for(const at of [0x4f3c,0x4f5f]){
  if(out[at]!==0xbf||out[at+14]!==nativeBank)throw Error('Cópia de nomes incompatível.');
  out.set(long(origin+data.length),at+1);out[at+14]=bank;
 }
 return true;
}
