// Isolated 65816 draw stage. Not installed in the native dispatcher until
// all eight-group consumers have been migrated. No new game screen.
import {championshipTeams,validateChampionshipPots} from './deluxe-competitions.mjs';
const w=v=>[v&255,v>>>8&255],l=v=>[...w(v),v>>>16&255];
export function championshipRuntimePots(changes){
 const pots=validateChampionshipPots(changes);
 if(!pots)throw Error('Campeonato: configure os quatro potes.');
 const slots=new Map(championshipTeams(changes).map(t=>[t.id,t.slot*2]));
 return pots.map(p=>p.map(id=>slots.get(id)));
}
// Group-major words (8 groups x 4 teams), followed by seed and player group.
// Seed is supplied by the native caller; 16 bits, including zero.
export function compileChampionshipDraw(changes,tableCpu,workspaceCpu){
 const pots=championshipRuntimePots(changes);
 if(!Number.isInteger(tableCpu)||tableCpu<0x808000||tableCpu>0xffffff||(tableCpu&65535)<0x8000||(tableCpu&65535)+64>65536)throw Error('Campeonato: tabela fora do banco.');
 if(!Number.isInteger(workspaceCpu)||workspaceCpu<0x7e0200||workspaceCpu+68>0x800000||(workspaceCpu&65535)+68>65536)throw Error('Campeonato: área de trabalho inválida.');
 const table=new Uint8Array(64);
 for(let g=0;g<8;g++)for(let p=0;p<4;p++)table.set(w(pots[p][g]),g*8+p*2);
 const rng=workspaceCpu+64,playerGroup=workspaceCpu+66;
 const b=[],labels=new Map(),refs=[];
 const emit=(...v)=>b.push(...v),label=n=>labels.set(n,b.length);
 const branch=(op,n)=>{emit(op,0);refs.push([b.length-1,n,1]);};
 const far=n=>{emit(0x82,0,0);refs.push([b.length-2,n,2]);};
 const load=a=>emit(0xaf,...l(a)),store=a=>emit(0x8f,...l(a));
 const loadX=a=>emit(0xbf,...l(a)),storeX=a=>emit(0x9f,...l(a));
 // A=seed, X=selected runtime ID; native caller in 16-bit A/X mode.
 // All registers and flags preserved; group=$FFFF if selection is invalid.
 emit(0x08,0xc2,0x30,0x48,0xda,0x5a,0xd8,0xa0,0,0);
 label('check');emit(0xbb,0x8a);loadX(tableCpu);
 // Recover selected X from saved stack (Y was pushed last).
 emit(0xc3,3);branch(0xf0,'valid');emit(0xc8,0xc8,0xc0,64,0);branch(0xd0,'check');
 emit(0xa9,255,255);store(playerGroup);far('done');
 label('valid');emit(0xa3,5);store(rng);
 emit(0xa2,0,0);label('copy');loadX(tableCpu);storeX(workspaceCpu);emit(0xe8,0xe8,0xe0,64,0);branch(0xd0,'copy');
 // Independent Fisher-Yates for each pot, with rejection sampling from
 // the upper byte of a full-period 16-bit LCG (state*5+1 mod 65536).
 for(let p=0;p<4;p++)for(let i=7;i>0;i--){
  const key=p+'_'+i,n=i+1,limit=Math.floor(256/n)*n,offset=p*2;
  label('rng'+key);load(rng);emit(0x0a,0x0a,0x18,0x6f,...l(rng),0x1a);store(rng);
  emit(0xeb,0x29,255,0);
  if(limit<256){emit(0xc9,...w(limit));branch(0xb0,'rng'+key);}
  label('mod'+key);emit(0xc9,...w(n));branch(0x90,'idx'+key);emit(0xe9,...w(n));branch(0x80,'mod'+key);
  label('idx'+key);emit(0x0a,0x0a,0x0a,0xaa);
  loadX(workspaceCpu+offset);emit(0x48);load(workspaceCpu+i*8+offset);storeX(workspaceCpu+offset);emit(0x68);store(workspaceCpu+i*8+offset);
 }
 // Locate the selected team after the draw without changing the pot order.
 emit(0xa2,0,0);label('find');loadX(workspaceCpu);emit(0xc3,3);branch(0xf0,'found');emit(0xe8,0xe8,0xe0,64,0);branch(0xd0,'find');
 emit(0xa9,255,255);branch(0x80,'saveGroup');
 label('found');emit(0x8a,0x4a,0x4a,0x4a);
 label('saveGroup');store(playerGroup);
 label('done');emit(0x7a,0xfa,0x68,0x28,0x6b);
 for(const [at,name,size] of refs){const d=labels.get(name)-at-size;if(size===1&&(d<-128||d>127)||size===2&&(d<-32768||d>32767))throw Error('Campeonato: salto fora do alcance.');b[at]=d&255;if(size===2)b[at+1]=d>>>8&255;}
 return {table,code:Uint8Array.from(b),workspaceCpu,playerGroup,rng};
}

// Three matchdays, all six distinct pairs within each group. Group order
// is the result of the draw, not the order in the Editor.
function validateGroups(groups){
 if(!Array.isArray(groups)||groups.length!==8||groups.some(g=>!Array.isArray(g)||g.length!==4)||new Set(groups.flat()).size!==32||groups.flat().some(v=>!Number.isInteger(v)||v<0||v>=120||v%2))throw Error('Campeonato: grupos de runtime inválidos.');
}
export function championshipGroupRounds(groups){
 validateGroups(groups);
 const pairings=[[[0,1],[2,3]],[[0,2],[3,1]],[[0,3],[1,2]]];
 return pairings.map(day=>groups.flatMap(g=>day.map(([a,b])=>[g[a],g[b]])));
}
// Accept the native ranked order, not a new ranking formula. Explicitly
// validate membership to prevent a missing or duplicate qualifier.
export function championshipRoundOf16(groups,ranked){
 validateGroups(groups);validateGroups(ranked);
 for(let i=0;i<8;i++)if(ranked[i].some(id=>!groups[i].includes(id)))throw Error('Campeonato: classificação incompatível com o grupo.');
 const result=[];
 for(let g=0;g<8;g+=2)result.push([ranked[g][0],ranked[g+1][1]],[ranked[g+1][0],ranked[g][1]]);
 // Separate first and second from the same group into opposite halves.
 return [result[0],result[2],result[4],result[6],result[1],result[3],result[5],result[7]];
}
export function championshipAdvanceKnockout(matches,winners){
 if(!Array.isArray(matches)||![8,4,2,1].includes(matches.length)||matches.some(m=>!Array.isArray(m)||m.length!==2)||new Set(matches.flat()).size!==matches.length*2||!Array.isArray(winners)||winners.length!==matches.length||winners.some((id,i)=>!matches[i].includes(id)))throw Error('Campeonato: vencedores das eliminatórias inválidos.');
 if(matches.length===1)return {champion:winners[0],matches:[]};
 return {champion:null,matches:Array.from({length:winners.length/2},(_,i)=>[winners[i*2],winners[i*2+1]])};
}
