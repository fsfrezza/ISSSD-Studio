// Experimental WRAM layout, confined to the competition's existing shared
// workspace. Not installed until all callers (including password restore)
// are migrated. Other game modes keep their original layout.
export const MEGACUP_WRAM=Object.freeze({
 records:0x7edc26,recordBytes:120, // runtime ID is the byte offset; W in high byte, L in low byte
 ranks:0x7edca0,rankBytes:60,    // indexed by runtime ID / 2
 scratch:0x7edcdc,scratchBytes:16,
 sorted:0x7edd08,sortedBytes:60, // one runtime ID per position
 penalties:0x7edd50,penaltyBytes:60,
 scores:0x7edd98,scoreBytes:60,
 player:0x7e19a6,
});
const validateIds=ids=>{
 if(!Array.isArray(ids)||ids.length<2||ids.length>60||ids.length%2||new Set(ids).size!==ids.length||ids.some(id=>!Number.isInteger(id)||id<0||id>=120||id%2))throw Error('Megacopa: quantidade par de IDs regulares distintos necessária (até 60).');
};
export function megaCupStandingsReference(ids,records,player){
 validateIds(ids);
 const key=id=>records[id/2]&0x7f7f;
 const sorted=[...ids].sort((a,b)=>key(b)-key(a)||Number(b===player)-Number(a===player)||a-b);
 return {sorted,ranks:sorted.map(id=>1+ids.filter(other=>key(other)>key(id)).length)};
}
const le16=n=>[n&255,n>>>8&255],le24=n=>[...le16(n),n>>>16&255];
// Isolated 65816 routine for calculating native-style classification.
// Input: N runtime IDs in a ROM table of words (sorted ascending),
// current player's ID in $7E19A6, packed win/loss records in $7EDC26.
// Output: rank by slot and compact sorted team IDs. Preserves A/X/Y/P/DB/DP.
// The native displayed rank counts all strictly greater records (not a
// sequential rank for ties); the player takes priority within an equal
// record, with slot order as deterministic fallback for the expanded list.
export function compileMegaCupStandingsRoutine(ids,teamTableCpu){
 validateIds(ids);
 if(!Number.isInteger(teamTableCpu)||teamTableCpu<0x808000||teamTableCpu>0xffffff||(teamTableCpu&0xffff)<0x8000||(teamTableCpu&0xffff)+ids.length*2>0x10000)throw Error('Megacopa: tabela de equipes fora do banco.');
 const table=Uint8Array.from([...ids].sort((a,b)=>a-b).flatMap(le16)), bytes=[],labels=new Map(),branches=[];
 const emit=(...v)=>bytes.push(...v),label=n=>labels.set(n,bytes.length);
 const branch=(op,target)=>{emit(op,0);branches.push({at:bytes.length-1,target});};
 const long=(op,a)=>emit(op,...le24(a)),word=(op,v)=>emit(op,...le16(v));
 const w=MEGACUP_WRAM,s=w.scratch;
 const outer=s,inner=s+2,team=s+4,key=s+6,rank=s+8,position=s+10,other=s+12;
 const lda=a=>long(0xaf,a),sta=a=>long(0x8f,a),cmp=a=>long(0xcf,a),imm=v=>word(0xa9,v);
 const inc=a=>{lda(a);emit(0x1a);sta(a);};
 emit(0x08,0xc2,0x30,0x48,0xda,0x5a,0xd8); // PHP REP #$30 PHA PHX PHY CLD
 imm(0);sta(outer);
 label('outer');lda(outer);emit(0xaa);long(0xbf,teamTableCpu);sta(team);emit(0xaa);long(0xbf,w.records);word(0x29,0x7f7f);sta(key);
 imm(1);sta(rank);imm(0);sta(position);sta(inner);
 label('inner');lda(inner);emit(0xaa);long(0xbf,teamTableCpu);sta(other);emit(0xaa);long(0xbf,w.records);word(0x29,0x7f7f);cmp(key);
 branch(0x90,'next');branch(0xd0,'better');
 // Tie: player's team first; otherwise ascending original slot.
 lda(other);cmp(team);branch(0xf0,'next');cmp(w.player);branch(0xf0,'before');
 lda(team);cmp(w.player);branch(0xf0,'next');lda(other);cmp(team);branch(0x90,'before');branch(0x80,'next');
 label('better');inc(rank);
 label('before');inc(position);
 label('next');lda(inner);emit(0x1a,0x1a);sta(inner);word(0xc9,ids.length*2);branch(0x90,'inner');
 lda(team);emit(0x4a,0xaa);lda(rank);emit(0xe2,0x20);long(0x9f,w.ranks);emit(0xc2,0x20);
 lda(position);emit(0xaa);lda(team);emit(0xe2,0x20);long(0x9f,w.sorted);emit(0xc2,0x20);
 lda(outer);emit(0x1a,0x1a);sta(outer);word(0xc9,ids.length*2);
 // backwards jump exceeds a relative byte; exit via conditional skip + BRL.
 branch(0xb0,'done');emit(0x82,0,0);const at=bytes.length-2,delta=labels.get('outer')-bytes.length;bytes[at]=delta&255;bytes[at+1]=(delta>>8)&255;
 label('done');emit(0x7a,0xfa,0x68,0x28,0x6b);
 for(const {at,target} of branches){const d=labels.get(target)-at-1;if(d< -128||d>127)throw Error('Megacopa: salto fora do alcance: '+target);bytes[at]=d&255;}
 return {table,code:Uint8Array.from(bytes)};
}

// Native table getters currently receive byte offsets into word arrays.
// Compact arrays use one byte per entry. The emitted accessors retain the
// caller's X/Y/carry/width and return zero-extended A with normal LDA N/Z.
export function compactMegaCupReadRoutine(address,first=false){
 if(address!==MEGACUP_WRAM.sorted&&address!==MEGACUP_WRAM.ranks)throw Error('Megacopa: leitor de tabela inválido.');
 const body=first?[0xaf,...le24(address)]:[0x08,0xda,0x8a,0x4a,0xaa,0xbf,...le24(address),0x29,0xff,0,0xfa,0x28];
 return Uint8Array.of(...body,...(first?[0x29,0xff,0]:[0x09,0,0]),0x6b);
}
// Exact native consumers, intentionally not activated by the Editor yet.
// The former sorting routine $9F19/$9F83 must be replaced together with
// these accesses; using this plan with the old sorter would be invalid.
export const MEGACUP_COMPACT_CONSUMERS=Object.freeze([
 {cpu:0x8b95df,before:[0xaf,0x08,0xdd,0x7e],reader:'first'},
 {cpu:0x8ba1ce,before:[0xaf,0x08,0xdd,0x7e],reader:'first'},
 {cpu:0x8b9e3c,before:[0xbf,0x08,0xdd,0x7e],reader:'sorted'},
 {cpu:0x8b9ed7,before:[0xbf,0x50,0xdd,0x7e],reader:'rank'},
 {cpu:0x8b9871,before:[0xbf,0xbc,0xdd,0x7e],address:MEGACUP_WRAM.penalties},
 {cpu:0x8b9aa7,before:[0x9f,0xbc,0xdd,0x7e],address:MEGACUP_WRAM.penalties},
]);
export function planMegaCupCompactConsumers(base,readers){
 const pc=cpu=>((cpu>>>16)&127)*0x8000+(cpu&0x7fff);
 return MEGACUP_COMPACT_CONSUMERS.map(({cpu,before,reader,address})=>{
  const at=pc(cpu);
  if(before.some((v,i)=>base[at+i]!==v))throw Error('Megacopa: consumidor nativo divergente em '+cpu.toString(16));
  if(reader&&(!Number.isInteger(readers[reader])||readers[reader]<0x808000||readers[reader]>0xffffff||(readers[reader]&0xffff)<0x8000))throw Error('Megacopa: endereço de leitor inválido.');
  return {at,before:Uint8Array.from(before),after:Uint8Array.of(reader?0x22:before[0],...le24(reader?readers[reader]:address))};
 });
}
