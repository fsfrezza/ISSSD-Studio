import {konamiLzCompress,konamiLzDecompress} from './konami-lz.mjs';
import {announcementTallTiles} from './deluxe-match-announcement-layout.mjs';

export const STADIUM_LAYOUT_ID='stadium-layout';
// Extend the native rectangle table without changing its existing entries.
// The additional rectangle spans both rows of the tall hour label.
export function applyDeluxeHourCursor(out,base,optimized,romSpace){
 // Keep the HORARIO: caption outside the active box. The value starts at tile column 16.
 const row=optimized?24:25,col=15,width=11,at=0x3fca0,table=new Uint8Array(244);
 table.set(out.slice(0x3ac80,0x3ad6f));
 const addr=0xd000+row*64+col*2;
 table.set([addr&255,addr>>8,width,optimized?1:0],240);
 const reserve=(pc,data)=>{if(out.slice(pc,pc+data.length).some(v=>v!==255))throw Error('Cursor de horário: reserva ocupada.');out.set(data,pc);};
 reserve(at,table);
 for(const pc of [0x29129,0x2913c,0x2914b,0x2915a,0x29171,0x291a7,0x291ef,0x29208,0x2921a,0x29229,0x29250,0x29293]){
  const offset=base[pc+1]-0x80;if(base[pc+2]!==0xac||offset<0||offset>3)throw Error('Cursor de horário: referência divergente.');
  out.set([0xa0+offset,0xfc],pc+1);
 }
 const source=out[0x112d7]|out[0x112d8]<<8|out[0x112d9]<<16;
 const mapPc=((source>>16&0x7f)<<15)|(source&0x7fff);
 const map=konamiLzDecompress(out,mapPc),tiles=new Uint16Array(map.data.buffer);
 for(let x=col;x<=col+width;x++){
  tiles[row*32+x]=x===col?0x1c0a:x===col+width?0x5c0a:0x9c08;
  tiles[(row+(optimized?3:2))*32+x]=x===col?0x9c0a:x===col+width?0xdc0a:0x9c0c;
 }
 for(let y=row+1;y<row+(optimized?3:2);y++){tiles[y*32+col]=0x5c09;tiles[y*32+col+width]=0x1c09;}
 const packed=konamiLzCompress(new Uint8Array(tiles.buffer)),dest=romSpace?.take('Estádio',packed.length)??0x177400;
 if(dest===0x177400&&packed.length>0x200)throw Error('Cursor de horário: mapa excede reserva.');
 reserve(dest,packed);out.set([dest&255,128|(dest>>8&127),128|(dest>>15)],0x112d7);
}
// Only the selection screen's own maps, text positions and weather indicators.
export function applyDeluxeStadiumLayout(out,base,withHour,romSpace){
 const write=(at,expected,replacement)=>{
  if(expected.some((v,i)=>base[at+i]!==v||out[at+i]!==v))throw Error('Layout de estádio incompatível em '+at.toString(16));
  out.set(replacement,at);
 };
 const move=(at,src,oldSize,ref,reserve)=>{
  const packed=konamiLzCompress(new Uint8Array(src.buffer));
  if(packed.length<=oldSize){write(at,base.slice(at,at+oldSize),packed);return;}
  const shared=romSpace?.take('Estádio',packed.length);
  reserve=shared??reserve;
  if(!reserve||(shared==null&&packed.length>0x200)||out.slice(reserve,reserve+packed.length).some(v=>v!==255))throw Error('Reserva do layout de estádio ocupada.');
  const cpu=0x800000|((reserve>>15)<<16)|0x8000|(reserve&32767);
  write(ref,base.slice(ref,ref+3),[cpu&255,(cpu>>8)&255,cpu>>16]);out.set(packed,reserve);
 };
 const a=konamiLzDecompress(base,0x1083f6),b=konamiLzDecompress(base,0x13e3d3);
 const m=new Uint16Array(a.data.buffer),n=m.slice(),p=new Uint16Array(b.data.buffer),q=p.slice();
 if(m.length!==1024||p.length!==1024||m[8*32+15]!==0x1830)throw Error('Mapas de estádio incompatíveis.');
 for(let y=8;y<14;y++){n.fill(0,y*32+15,y*32+19);n.set(m.slice(y*32+15,y*32+23),y*32+18);}
 for(let y=16;y<27;y++)n.set(m.slice(y*32+4,y*32+28),(y-2)*32+4);
 for(let y=25;y<27;y++)n.fill(0,y*32+4,y*32+28);
 // Give the cards their own top row. Drop one repeated sky/ground
 // fill row so the captions and hour control retain their positions.
 for(const [dest,source] of [[15,14],[16,15],[17,16],[18,17],[19,19],[20,20],[21,21]])
  n.set(m.slice((source+2)*32+4,(source+2)*32+28),dest*32+4);

 // The stadium outline uses scene-local tiles. Keep the original weather
 // edges so the cards retain their dimensions and artwork.
 const planar=(pixels)=>Array.from({length:32},(_,i)=>{
  const y=(i&15)>>1,bit=(i>>4)*2+(i&1);
  return pixels[y].reduce((mask,color,x)=>mask|(((color>>bit)&1)<<(7-x)),0);
 });
 const frame=[7,8,9].flatMap(tile=>planar(Array.from({length:8},(_,y)=>
  Array.from({length:8},(_,x)=>{
   if(tile!==8&&x<5)return 0;
   if(tile!==9&&y>=3&&y<=5)return y===4?14:15;
   return tile!==8&&(tile===9||y>=6)?x===6?14:15:0;
  }))));
 // Insert a stadium-only descriptor behind the native graphics uploads.
 const descriptor=0x17f50,frameArt=0x57c00,frameCode=0x57c80;
 const reserve=(at,data)=>{if(out.subarray(at,at+data.length).some(v=>v!==255))
  throw Error('Borda do estádio: reserva ocupada.');out.set(data,at);};
 reserve(frameArt,konamiLzCompress(Uint8Array.from(frame)));
 // L/R arrows share a five-tile OBJ animation. Fill both halves of
 // the two split frames and draw the single-tile frame in full.
 const arrow=new Uint8Array(160);
 for(const [y,width] of [2,4,6,8,8,6,4,2].entries()){
  const row=((y+4)>>3)*32+((y+4)&7)*2;
  for(const at of [row,64+row,128+y*2])arrow[at]=arrow[at+1]=(1<<width)-1;
 }
 reserve(0x57d00,konamiLzCompress(arrow));
 reserve(descriptor,[...base.subarray(0x112c0,0x112d1),
  0x40,0x27,0,0xfc,0x8a,0xb0,0x64,0,0xfd,0x8a,0xff]);
 write(0x3b162,[0xc0,0x92],[0x50,0xff]);
 // The native renderer stores the rectangle number times four in DP $02.
 // Select the inset tiles only for rectangle 8 (the stadium panel).
 for(const [index,[at,native,tile,palette]] of [
  [0x29243,7,0x74,0x1c],[0x29262,8,0x75,0x1c],
  [0x29273,7,0x74,0x5c],[0x292a3,9,0x76,0x1c],
 ].entries()){
  const pc=frameCode+index*20;
  reserve(pc,[0xa5,2,0xc9,0x20,0,0xd0,5,0xa9,tile,palette,0x80,3,
   0xa9,native,palette,0x05,0,0x6b]);
  write(at,[0xa9,native,palette,0x05,0],[0x22,pc&255,0xfc,0x8a,0xea]);
 }
 for(let x=4;x<=27;x++)n[4*32+x]=x===4?0x1c0a:x===27?0x5c0a:0x9c08;
 for(let y=5;y<14;y++){n[y*32+4]=0x5c09;n[y*32+27]=0x1c09;}
 for(let y=17;y<24;y++)q.set(p.slice(y*32+4,y*32+28),(y-2)*32+4);
 for(let y=22;y<24;y++)q.fill(0x2000,y*32+4,y*32+28);
 if(withHour){
  for(const [i,c] of [...'HORARIO: ALEATORIO'].entries())for(let h=0;h<2;h++)q[(25+h)*32+7+i]=0x2000+announcementTallTiles(base,c)[h];
 }
 move(0x1083f6,n,a.compressedSize,0x112d7,0x57e00);
 move(0x13e3d3,q,b.compressedSize,0x112dd,0x177200);
 // $87B162 script: dimension suffixes and weather captions.
 const script=0x3b162;
 // Extend the name backdrop two tiles left. Its tile stream carries
 // palette commands before the left and right caps of each row.
 const bandAt=0x3fb00;
 const band=[0xfd,0x38,1,...Array(9).fill(2),0xfd,0x78,1,
  0xfd,0x38,3,...Array(9).fill(4),0xfd,0x78,3];
 if(out.subarray(bandAt,bandAt+band.length).some(v=>v!==0xff))throw Error('Faixa do estádio: reserva ocupada.');
 out.set(band,bandAt);
 write(script+17,[0x55,0xc2,0xc7,0,9,2],[0,0xfb,0xc5,0,11,2]);
 // Keep the native focus cursor. A separate fixed underline follows
 // the selected weather even while the stadium or hour has focus.
 const marker=0x177f00,helper=0x177fb0,markerRow=23*32+4;
 const word=value=>[value&255,value>>8&255];
 if(out.subarray(marker,0x178000).some(v=>v!==255))throw Error('Clima: reserva ocupada.');
 for(let weather=0;weather<3;weather++){
  const row=n.slice(markerRow,markerRow+24);
  const first=weather*8+1,last=first+5;
  row.fill(0x1c71,first,last+1);
  row[first]=0x1c70;
  row[last]=0x5c70;
  out.set(Array.from(row).flatMap(word),marker+weather*48);
 }
 const graphics=0x177840,loadGraphics=0x177880;
 const tiles=Array.from({length:2},(_,tile)=>Array.from({length:32},(_,byte)=>{
  const y=(byte&15)>>1;
  // Color 3 around color 1, using the stadium frame palette.
  if(byte>=16)return 0;
  return byte%2===0||y===0||y===7?255:tile===0?128:0;
 })).flat();
 const upload=[0xa9,0x40,0xf8,0xa2,64,0,0xa0,0,0x27,0x22,0x37,0x8e,0x80,0x6b];
 if(out.subarray(graphics,loadGraphics+upload.length).some(v=>v!==255))throw Error('Clima: tiles da borda indisponíveis.');
 out.set(tiles,graphics);out.set(upload,loadGraphics);
 const code=[
  0x08,0x48,0xda,0x5a,0x0b,0xa5,0x4e,0x0a,0xaa,0xbf,0xf0,0xff,0xae,0x48,
  0xa9,0,0,0x5b,0xa5,0,0x48,0xa9,0xae,0,0x85,0,0x22,0x80,0xf8,0xae,0xa3,3,
  0xa2,48,0,0xa0,...word(markerRow),0x22,0x37,0x8e,0x80,
  0x68,0x85,0,0x68,0x2b,0x7a,0xfa,0x68,0x28,0x5c,0xda,0x83,0x85
 ];
 out.set(code,helper);out.set([0x00,0xff,0x30,0xff,0x60,0xff],0x177ff0);
 write(0x121fb5,[0x22,0xda,0x83,0x85],[0x22,0xb0,0xff,0xae]);
 // Native window bounds, not the country-name backdrop. Align with weather.
 write(0xd5a7,[0x31,0xce],[0x27,0xd8]);
 // HDMA dark window starts at the actual blue top edge and stops at the weather divider.
 write(0xd5a3,[0x21],[0x28]);
 write(0xd5a6,[0x56],[0x4d]);
 // Rectangle 8 is exclusive to the stadium's Op3E; 9–11 are its weather cards.
 write(0x3aca0,[0x0c,0xd1,0x13,0x08],[0x08,0xd1,0x17,0x08]);

 for(const at of [0x3aca4,0x3aca8,0x3acac])
  write(at,base.slice(at,at+4),[base[at]|0xc0,base[at+1]-1,base[at+2],base[at+3]-1]);
 // L/R indicators flank the enlarged panel without covering the pitch.
 write(0x3a60d,[0x1a,0x40,0xe4,0x40],[0x12,0x40,0xec,0x40]);
 for(const [from,to] of [[0x00f4,0x00f7],[0x016e,0x0171],[0x0326,0x02e6]]){
  const at=base.subarray(script,script+0x3d).findIndex((v,i)=>v===(from&255)&&base[script+i+1]===(from>>8));
  if(at<0)throw Error('Posição de legenda de estádio ausente.');
  write(script+at,[from&255,from>>8],[to&255,to>>8]);
 }
 write(0x122001,[0x12,0x07],[0x15,0x07]);
 // $879FA3 / $879FBF are TEAM flag positions. Leave them untouched.
 return out;
}
