import {PLUS_MAIN_MENU_GLYPHS as FONT} from './plus-main-menu-renderer.mjs';
import {encodeTallMenuChar as enc,decodeTallMenuChar as dec} from './plus-player-name.mjs';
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
function assets(){
 const tiles=new Uint8Array(256*16),map=new Uint8Array(2048);
 for(let i=1;i<256;i++){
  const c=dec(i);if(!c)continue;
  const lower=/[a-z]/.test(c);
  glyph(c).forEach((v,j)=>{if(j<7)tiles[i*16+(j+(lower?1:0))*2]=lower?v>>1:v;});
 }
 const put=(y,x,s,p=0)=>text(s).forEach((v,i)=>map.set([v,p*4],(32*y+x+i)*2));
 put(3,5,'DELUXE   /   JOGADORES',1);
 put(6,3,'TIME',1);put(8,3,'JOGADOR',1);put(12,3,'NOME',1);
 put(17,3,'L / R      MUDAR TIME');put(18,3,'CIMA BAIXO JOGADOR');
 put(19,3,'ESQ DIR    CURSOR');put(20,3,'A / B      LETRA');
 put(21,3,'Y          ESPACO');put(24,3,'START   SALVAR E JOGAR',1);
 return {tiles,map};
}
export function applyNameRuntime(out,changes){
 if(!changes.internalNames)return false;
 const {count,bank,shadow}=nameLayout(changes),expanded=count===60;
 const pc=expanded?0x249000:0x17c000,origin=expanded?0xc99000:0xafc000;
 // Expanded name data sits between field flags and palettes.
 const seedPC=expanded?0x228000:0x184400,seedBytes=count*240;
 const nativeNames=expanded?0x200000:0x3818e;
 if(changes.structure&&!expanded)throw Error('Editor interno requer a estrutura original ou 60 equipes.');
 if((bank===0x70&&(out[0x7fd8]||out[0x7fd6]))||out[0x7ffc]!==0x90||out[0x7ffd]!==0xff||seedPC+seedBytes>out.length)
  throw Error('Inicialização incompatível com o editor de nomes.');
 const ptr=expanded?0x176500:0x38138;
 for(let i=0;i<count;i++)if((out[ptr+i*2]|out[ptr+i*2+1]<<8)!==(expanded?0x8000:0x818e)+i*160)throw Error('Tabela de jogadores incompatível.');
 const {bytes,emit:e,label:L,ref:r,finish}=makeCode(origin);
 const branch=(op,s)=>r(op,s,1),go=s=>r(0x4c,s),call=s=>r(0x20,s);
 const store=(addr,v)=>e(0xa9,v,0x8d,...w(addr));
 const word=(addr,v)=>e(0xa9,...w(v),0x8d,...w(addr));
 const vram=(row,col)=>word(0x2116,row*32+col);
 // DP 00 team, 02 player, 04 cursor, 06 pressed, 08 held, 0A offset.
 e(0x78,0x18,0xfb,0xc2,0x30,0xa2,0xff,0x1f,0x9a,0xa9,0,0,0x5b,0x4b,0xab);
 // Set DB to zero for PPU access.
 e(0xf4,0,0,0xab,0xab,0xe2,0x20);
 store(0x2100,0x80);store(0x4200,1);e(0xc2,0x20);
 e(0xaf,0,0,bank,0xc9,0x4e,0x31);branch(0xf0,'ready');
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
 e(0xa9,0x4e,0x31,0x8f,0,0,bank);
 L('ready');call('wait');call('wait');e(0xad,0x18,0x42,0x89,0,0x20);
 branch(0xd0,'menu');go('exit');
 L('menu');e(0x64,0,0x64,2,0x64,4,0x64,8,0xe2,0x20);
 for(const [reg,v] of [[0x2105,0],[0x2107,0],[0x210b,1],[0x212c,1],[0x212d,0],[0x2131,0],[0x210d,0],[0x210d,0],[0x210e,0],[0x210e,0],[0x2115,128],[0x2121,0]])store(reg,v);
 for(const v of [0x2484,0x7fff,0,0,0,0x2bf9])for(const b of w(v))store(0x2122,b);
 for(const [name,dst,size] of [['tiles',0x1000,4096],['map',0,2048]]){
  e(0xc2,0x20);word(0x2116,dst);word(0x4300,0x1801);r(0xa9,name);e(0x8d,2,0x43);word(0x4305,size);e(0xe2,0x20);store(0x4304,origin>>16);store(0x420b,1);
 }
 e(0xc2,0x20);
 L('loop');call('wait');call('offset');
 vram(6,12);e(0xa5,0,0x0a,0x0a,0x0a,0x0a,0xaa,0xa0,16,0);L('team');
 r(0xbf,'teams',3);e(0x29,255,0,0x8d,0x18,0x21,0xe8,0x88);branch(0xd0,'team');
 vram(8,12);e(0xa5,2,0x0a,0xaa);r(0xbf,'nums',3);e(0x48,0x29,255,0,0x8d,0x18,0x21,0x68,0xeb,0x29,255,0,0x8d,0x18,0x21);
 vram(12,12);e(0xa6,10,0xa0,12,0);L('name');e(0xbf,0,1,bank,0x29,255,0,0x8d,0x18,0x21,0xe8,0x88);branch(0xd0,'name');
 vram(13,12);e(0xa2,0,0);L('cursor');e(0xa9,0,0,0xe4,4);branch(0xd0,'space');e(0xa9,enc('-'),4);L('space');e(0x8d,0x18,0x21,0xe8,0xe0,12,0);branch(0xd0,'cursor');
 e(0xe2,0x20);store(0x2100,15);e(0xc2,0x20,0xad,0x18,0x42,0xa8,0x45,8,0x84,8,0x25,8,0x85,6,0x89,0,16);
 branch(0xf0,'move');go('exit');L('move');
 for(const [mask,dp,max,step] of [[32,0,count,-1],[16,0,count,1],[2048,2,20,-1],[1024,2,20,1],[512,4,12,-1],[256,4,12,1]]){
  const id='skip'+mask;
  e(0xa5,6,0x89,...w(mask));branch(0xf0,id);
  e(step>0?0xe6:0xc6,dp,0xa5,dp,0xc9,max,0);branch(0x90,id);e(0xa9,step>0?0:max-1,0,0x85,dp);L(id);
 }
 call('offset');e(0xa5,10,0x18,0x65,4,0xaa,0xa5,6,0x89,0x80,0xc0);branch(0xd0,'edit');go('loop');
 L('edit');e(0x89,0,0x40);branch(0xf0,'letter');e(0xa9,0,0);go('write');
 L('letter');e(0xbf,0,1,bank,0x29,255,0,0x85,12,0xa5,6,0x89,0x80,0);branch(0xd0,'next');e(0xa5,12,0x09,0,1,0x85,12);
 L('next');e(0xda,0xa6,12);r(0xbf,'cycle',3);e(0xfa);L('write');e(0xe2,0x20,0x9f,0,1,bank,0xc2,0x20);go('loop');
 L('offset');e(0xa5,0,0x0a,0x0a,0x65,0); // ASL leaves carry clear for team 0..59
 e(0x0a,0x0a,0x18,0x65,2,0x0a,0x0a,0x85,10,0x0a,0x18,0x65,10,0x85,10,0x60);
 L('wait');e(0xe2,0x20);L('visible');e(0xad,0x12,0x42);branch(0x30,'visible');L('blank');e(0xad,0x12,0x42);branch(0x10,'blank');
 e(0xa2,0x30,0);L('delay');e(0xca);branch(0xd0,'delay');L('pad');e(0xad,0x12,0x42,0x29,1);branch(0xd0,'pad');e(0xc2,0x20,0x60);
 L('exit');e(0xe2,0x20);store(0x2100,128);store(0x4200,0);e(0xc2,0x20,0xa2,0,0,0xa0,0,0);
 // Keep the original WRAM stride for short fields.
 L('shadow');e(0x86,12,0xbb);
 for(let k=0;k<8;k+=2)e(0xbf,...long((bank<<16)+256+k),0x48);
 e(0xa6,12);for(let k=6;k>=0;k-=2)e(0x68,0x9f,...long((bank<<16)+shadow+k));
 e(0x98,0x18,0x69,12,0,0xa8,0x8a,0x18,0x69,8,0,0xaa,0xe0,...w(count*160));branch(0xd0,'shadow');
 e(0x38,0xfb,0x5c,0x90,0xff,0);
 const {tiles,map}=assets();
 L('tiles');e(...tiles);L('map');e(...map);L('teams');for(const team of changes.structure?.teams.map(t=>t.name)??DELUXE_TEAMS)e(...text(team.padEnd(16).slice(0,16)));
 L('nums');for(let i=1;i<=20;i++)e(...text(String(i).padStart(2,'0')));
 const chars=text(' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-').concat(Array.from('abcdefghijklmnopqrstuvwxyz',enc));
 L('cycle');for(const step of [1,-1])for(let i=0;i<256;i++)e(chars[(Math.max(0,chars.indexOf(i))+step+chars.length)%chars.length]);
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
  if(out[at]!==0xbf||out[at+14]!== (expanded?0xc0:0x87))throw Error('Cópia de nomes incompatível.');
  out.set(long(origin+data.length),at+1);out[at+14]=bank;
 }
 return true;
}
