import {GRADE_COMPOSITIONS} from './deluxe-screen-designs.mjs';
import {deluxeGradeCrest,gradeCrestTeamName} from './deluxe-grade-crests.mjs';
import {deluxeNationalArtwork} from './deluxe-national-artwork.mjs';
import {identityEntry,identityPreviewChoice,identitySettings} from './deluxe-identity-assets.mjs';
import {deluxeTeamFlag} from './deluxe-team-preview.mjs';
import {deluxeTeamIdentity} from './deluxe-team-identity.mjs';
import {TEAM_PHOTO_WIDTH,TEAM_PHOTO_HEIGHT} from './deluxe-team-photo-drafts.mjs';

export function selectionArtworkChoice(changes,id){
 const entry=changes.identityAssets?.enabled===false?null:identityEntry(changes,id);
 return identityPreviewChoice({useCrest:entry?.useCrest,useFlag:entry?.useFlag,hasCrest:!!entry?.crest,requested:identitySettings(changes).selection});
}

export const MIXED_SCREEN_OPTIONS=Object.freeze({
 prematchCursors:'Setas animadas e confirmação na pré-partida',
 handicapHeader:'Cabeçalho e moldura da tela Vantagem',
 statisticsLayout:'Siglas e colunas na tela de estatísticas',
 teamAbbreviations:'Siglas no placar e nos nomes compactos',
 extraTimeLabels:'Rótulos 1P e 2P na prorrogação',
 introFlags:'Bandeiras ampliadas na apresentação',
});
export const mixedScreenEnabled=(layout,key)=>usesFlagAboveCrest(layout)&&!layout.gridLabels&&layout[key]!==false;

export function validateAppliedSelection(value){
 if(value===undefined)return;
 if(!value||!['classic','optimized','mixed'].includes(value.mode)||typeof value.secondaryFlag!=='boolean'||
   (value.flagAboveCrest!==undefined&&typeof value.flagAboveCrest!=='boolean')||
   (value.nativeArtwork!==undefined&&typeof value.nativeArtwork!=='boolean')||
   (value.gridLabels!==undefined&&(value.gridLabels!==true||!usesFlagAboveCrest(value)))||
   (value.designIdentity!==undefined&&(!value.gridLabels||!['auto','flag','crest'].includes(value.designIdentity)))||
   Object.keys(MIXED_SCREEN_OPTIONS).some(key=>value[key]!==undefined&&typeof value[key]!=='boolean'))throw Error('Layout de seleção aplicado inválido.');
}

export const usesFlagAboveCrest=layout=>layout?.mode==='mixed'&&layout.flagAboveCrest===true;

export function selectionNativeArtwork(layout,id,kind){
 return usesFlagAboveCrest(layout)&&layout.nativeArtwork===true?deluxeNationalArtwork(id,kind):null;
}

export function selectionGradeArtwork(base,project,slot){
 const {changes}=project,layout=changes.selectionLayoutApplied;
 const {plusId}=deluxeTeamIdentity(slot,changes.structure);
 const entry=changes.identityAssets?.enabled===false?null:identityEntry(changes,plusId);
 const crest=entry?.crest,requested=layout?.designIdentity??'auto';
 // An explicit screen-level choice overrides team-wide display permissions
 // for this screen only. Auto continues to honor the stored preferences.
 if(requested==='flag')return deluxeTeamFlag(base,project,slot);
 if(requested==='crest'&&crest)return crest;
 const choice=identityPreviewChoice({useCrest:entry?.useCrest,useFlag:entry?.useFlag,hasCrest:!!crest,requested:requested==='auto'?selectionArtworkChoice(changes,plusId):requested});
 return choice==='crest'&&crest?crest:deluxeTeamFlag(base,project,slot);
}

// Uniform grade artwork: the area, not a team preference, determines its
// type. A missing crest uses an original neutral shield instead of a flag.
export function gradeCrestArtwork(changes,id){
 const entry=changes.identityAssets?.enabled===false?null:identityEntry(changes,id);
 const team=changes.structure?.teams?.find(t=>t.plusId===Number(id));
 const normalized=name=>String(name??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toUpperCase().trim();
 // A custom Grade crest always wins. A renamed club with its own legacy
 // crest retains its identity; standard national teams use the new HD art.
 const renamed=team&&normalized(team.name)!==normalized(gradeCrestTeamName(id));
 return entry?.gradeCrest??(renamed?entry?.crest:null)??deluxeGradeCrest(id)??entry?.crest??deluxeNationalArtwork(id,'crest')??null;
}
function neutralGradeShield(){
 const width=32,height=32,pixels=Array(width*height).fill(0);
 for(let y=3;y<29;y++){const inset=y<16?0:Math.floor((y-16)/2);for(let x=5+inset;x<27-inset;x++){const border=y===3||y===28||x===5+inset||x===26-inset;pixels[y*width+x]=border?1:2;}}
 return {width,height,colors:[0,0x56b5,0x294a],pixels};
}
// A grade uses the independent country artwork, not the native 4-color
// palette of the in-game/legacy flag. Explicit imports and club identities
// retain their artwork. The original project palette is an optional global source.
const gradeCountryName=name=>String(name??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const gradeCountryAliases={1:['PAISESBAIXOS','NETHERLANDS'],22:['TCHEQUIA','REPUBLICACHECA'],25:['COREIA','SOUTH KOREA'],34:['EUA','USA','ESTADOSUNIDOS','UNITEDSTATES'],43:['IRAN'],47:['SOUTHAFRICA']};
export function gradeReferenceFlag(changes,id){
 if(id<0||id>=54)return null;
 const team=changes.structure?.teams?.find(t=>t.plusId===Number(id));
 if(team&&![gradeCrestTeamName(id),...(gradeCountryAliases[id]??[])].map(gradeCountryName).includes(gradeCountryName(team.name)))return null;
 const a=deluxeNationalArtwork(id,'flag');if(!a)return null;
 const width=72,height=48,pixels=Array.from({length:width*height},(_,i)=>a.pixels[Math.min(a.height-1,Math.floor((Math.floor(i/width)+.5)*a.height/height))*a.width+Math.min(a.width-1,Math.floor((i%width+.5)*a.width/width))]);
 return {width,height,pixels,colors:a.colors};
}
export function gradeAreaArtwork(base,project,slot,composition='crest-flag',area='highlight'){
 if(!Object.hasOwn(GRADE_COMPOSITIONS,composition))throw Error('Composição da grade inválida');
 const {changes}=project,{plusId}=deluxeTeamIdentity(slot,changes.structure);
 const kind=composition.split('-')[area==='grid'?1:0];
 if(kind==='crest')return gradeCrestArtwork(changes,plusId)??neutralGradeShield();
 const entry=changes.identityAssets?.enabled===false?null:identityEntry(changes,plusId);
 return entry?.gradeFlag??(changes.screenDesigns?.['05']?.gradeFlagSource==='project'?null:gradeReferenceFlag(changes,plusId))??deluxeTeamFlag(base,project,slot);
}

export function selectionGridCrest(changes,id,layout){
 const native=selectionNativeArtwork(layout,id,'crest');
 if(native)return native;
 if(!usesFlagAboveCrest(layout)){
  return selectionArtworkChoice(changes,id)==='crest'?identityEntry(changes,id).crest:null;
 }
 const entry=changes.identityAssets?.enabled===false?null:identityEntry(changes,id);
 return entry?.useCrest===false?null:entry?.crest??null;
}

function selectionPanel(main,flag){
 const width=TEAM_PHOTO_WIDTH,height=TEAM_PHOTO_HEIGHT,pixels=Array(width*height).fill(0),colors=[0];
 function draw(source,x,y,w,h){
  const entries=new Map();
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
   const index=source.pixels[Math.floor(row*source.height/h)*source.width+Math.floor(col*source.width/w)];
   if(!index)continue;
   const color=source.colors[index];
   if(!entries.has(index)){
    let slot=colors.indexOf(color,1);
    if(slot<0&&colors.length<16){slot=colors.length;colors.push(color);}
    if(slot<0){
     const difference=other=>[0,5,10].reduce((sum,shift)=>sum+(((other>>shift)&31)-((color>>shift)&31))**2,0);
     slot=1;
     for(let i=2;i<colors.length;i++)if(difference(colors[i])<difference(colors[slot]))slot=i;
    }
    entries.set(index,slot);
   }
   pixels[(y+row)*width+x+col]=entries.get(index);
  }
 }
 const mainWidth=flag?48:64,mainHeight=mainWidth*main.height/main.width|0;
 draw(main,flag?8:16,(height-mainHeight)>>1,mainWidth,mainHeight);
 if(flag)draw(flag,64,24,24,16);
 while(colors.length<16)colors.push(0);
 return {width,height,pixels,colors};
}

export const SELECTION_POSTER_HEIGHT=72;

// Both the preview and the OBJ encoder sample the same opaque poster rows.
export function scaleSelectionPoster(poster){
 const {width,height,pixels}=poster;
 const rows=Array.from({length:SELECTION_POSTER_HEIGHT},(_,y)=>{
  const start=Math.floor((y+0.5)*height/SELECTION_POSTER_HEIGHT)*width;
  return pixels.slice(start,start+width);
 });
 return {...poster,height:SELECTION_POSTER_HEIGHT,pixels:rows.flat()};
}

// Reserve one opaque black index and keep the flag centered inside the poster.
export function selectionFlagPoster(flag){
 const width=TEAM_PHOTO_WIDTH,height=TEAM_PHOTO_HEIGHT;
 let left=flag.width,right=-1,top=flag.height,bottom=-1;
 const counts=Array(flag.colors.length).fill(0);
 for(let y=0;y<flag.height;y++)for(let x=0;x<flag.width;x++){
  const index=flag.pixels[y*flag.width+x];
  if(!index)continue;
  counts[index]++;
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 const colors=[0,0],pixels=Array(width*height).fill(1);
 const distance=(a,b)=>[0,5,10].reduce((sum,shift)=>sum+(((a>>shift)&31)-((b>>shift)&31))**2,0);
 for(const index of counts.map((_,i)=>i).sort((a,b)=>counts[b]-counts[a])){
  if(counts[index]&&!colors.includes(flag.colors[index],1)&&colors.length<16)colors.push(flag.colors[index]);
 }
 const mapping=flag.colors.map(color=>colors.reduce((best,value,i)=>
  i>1&&distance(color,value)<distance(color,colors[best])?i:best,1));
 if(right>=left){
  const sourceWidth=right-left+1,sourceHeight=bottom-top+1;
  // Compute width from the height actually drawn by the SNES.
  const flagWidth=Math.min(width,Math.max(1,Math.round(sourceWidth*SELECTION_POSTER_HEIGHT/sourceHeight)));
  const offset=(width-flagWidth)>>1;
  for(let y=0;y<height;y++)for(let x=0;x<flagWidth;x++){
   const sx=left+Math.floor((x+0.5)*sourceWidth/flagWidth);
   const sy=top+Math.floor((y+0.5)*sourceHeight/height);
   const index=flag.pixels[sy*flag.width+sx];
   if(index)pixels[y*width+offset+x]=mapping[index];
  }
 }
 while(colors.length<16)colors.push(0);
 return {width,height,colors,pixels};
}

export function selectionFormationDrafts(base,project){
 const changes=project.changes,layout=changes.selectionLayoutApplied;
 if(!layout||layout.mode==='classic')return changes.teamPhotoDrafts;
 const drafts={...changes.teamPhotoDrafts},count=changes.structure?.teams.length??36;
 const flagAboveCrest=usesFlagAboveCrest(layout);
 for(let slot=0;slot<count;slot++){
  const {plusId}=deluxeTeamIdentity(slot,changes.structure);
  const choice=flagAboveCrest?'flag':selectionArtworkChoice(changes,plusId);
  if(choice==='none')continue;
  if(flagAboveCrest){
   if(layout.gridLabels){drafts[plusId]=selectionFlagPoster(selectionGradeArtwork(base,project,slot));continue;}
   const flag=selectionNativeArtwork(layout,plusId,'flag')??deluxeTeamFlag(base,project,slot);
   drafts[plusId]=selectionFlagPoster(flag);
   continue;
  }
  const nativeFlag=deluxeTeamFlag(base,project,slot);
  const main=choice==='crest'?identityEntry(changes,plusId).crest:nativeFlag;
  const secondary=choice==='crest'&&layout.mode==='mixed'&&layout.secondaryFlag?nativeFlag:null;
  drafts[plusId]=selectionPanel(main,secondary);
 }
 return drafts;
}

// Explicit crest mode is global to this screen. If an identity has no
// artwork, the loaded team's flag is the fallback, never a neutral shield.
export function matchHudArtwork(base,project,slot,kind){
 const {plusId}=deluxeTeamIdentity(slot,project.changes.structure);
 return (kind==='crest'?gradeCrestArtwork(project.changes,plusId):null)??gradeAreaArtwork(base,project,slot,'flag-flag');
}
