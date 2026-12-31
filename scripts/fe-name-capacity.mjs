import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {encodeTallMenuChar,decodeTallMenuChar} from '../src/core/plus-player-name.mjs';

// Standalone fixtures only. No editor state or ROM files are written.
const probe=fileURLToPath(new URL('./fe_pad.py',import.meta.url));
for(const width of [10,12]){
  const names=Array.from({length:720},(_,i)=>'Player'.padEnd(width-4,'Z')+String(i).padStart(4,'0'));
  const bytes=Uint8Array.from(names.join(''),encodeTallMenuChar);
  assert.equal(bytes.length,width*720);
  for(let team=0;team<36;team++){
    for(let player=0;player<20;player++){
      const id=20*team+player;
      const record=bytes.slice(id*width,(id+1)*width);
      assert.equal(Array.from(record,decodeTallMenuChar).join(''),names[id]);
    }
  }
  const result=spawnSync('python',['-B',probe,'usa','store',String(width)],{input:bytes,encoding:'utf8'});
  console.log(result.stdout);
  assert.equal(result.status,0,result.stderr);
}

// 12 native glyphs x 7 bits = 84 bits. Pack two players into 21 bytes.
// Use ordinal codes, because native glyph bytes can exceed 127.
const alphabet=Array.from({length:256},(_,n)=>n).filter(n=>decodeTallMenuChar(n)!==null);
assert.ok(alphabet.length<=128);
function pack(bytes){
  if(bytes.length%8)throw Error('Expected groups of eight symbols');
  const data=new Uint8Array(bytes.length*7/8);
  bytes.forEach((value,i)=>{
    const code=alphabet.indexOf(value);
    if(code<0)throw Error('Unsupported glyph');
    const bit=i*7,j=bit>>3,r=bit&7;
    data[j]|=code<<r;
    if(r>1)data[j+1]|=code>>(8-r);
  });
  return data;
}
function read(data,i){
  const bit=i*7,j=bit>>3,r=bit&7;
  const code=((data[j]|((data[j+1]??0)<<8))>>r)&127;
  if(code>=alphabet.length)throw Error('Invalid ordinal');
  return alphabet[code];
}
const raw=Uint8Array.from({length:720*12},(_,i)=>alphabet[i%alphabet.length]);
const packed=pack(raw);
assert.equal(packed.length,7560);
for(let i=0;i<raw.length;i++)assert.equal(read(packed,i),raw[i]);
for(let team=0;team<36;team++){
  const block=packed.slice(210*team,210*(team+1));
  for(let i=0;i<240;i++)assert.equal(read(block,i),raw[240*team+i]);
}
console.log('Glyphs',alphabet.length);
const probe7=spawnSync('python',['-B',probe,'usa','store','12','packed'],{input:packed,encoding:'utf8'});
console.log(probe7.stdout);
assert.equal(probe7.status,0,probe7.stderr);
