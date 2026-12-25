// Optional project-only artwork. Original Deluxe flag bytes remain untouched.
export const CREST_SIZE=32;
export const IDENTITY_DISPLAYS=['auto','crest','flag'];
export const IDENTITY_SCREENS=['selection','announcement','lineup','scoreboard','statistics'];
const defaults={selection:'crest',announcement:'crest',lineup:'crest',scoreboard:'flag',statistics:'crest'};
export function identitySettings(changes){return {...defaults,...changes?.identityAssets?.display};}
export function identityEntry(changes,id){return changes?.identityAssets?.teams?.[String(id)]??null;}
export function validateIdentityAssets(value){
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Identidade visual inválida');
 for(const k of Object.keys(value))if(!['enabled','display','teams'].includes(k))throw Error('Campo de identidade não suportado: '+k);
 if(value.enabled!==undefined&&typeof value.enabled!=='boolean')throw Error('Habilitação de identidade inválida');
 if(value.display!==undefined){if(!value.display||typeof value.display!=='object'||Array.isArray(value.display))throw Error('Preferências de exibição inválidas');for(const [k,v] of Object.entries(value.display))if(!IDENTITY_SCREENS.includes(k)||!IDENTITY_DISPLAYS.includes(v))throw Error('Preferência de exibição inválida: '+k);}
 if(value.teams!==undefined){if(!value.teams||typeof value.teams!=='object'||Array.isArray(value.teams))throw Error('Equipes da identidade inválidas');for(const [id,t] of Object.entries(value.teams)){if(!/^\d+$/.test(id)||!t||typeof t!=='object'||Array.isArray(t))throw Error('Identidade da equipe inválida');for(const key of Object.keys(t))if(!['useCrest','useFlag','crest','gradeCrest','gradeFlag','gradeCrestMaster'].includes(key))throw Error('Campo de equipe inválido: '+key);for(const key of ['useCrest','useFlag'])if(t[key]!==undefined&&typeof t[key]!=='boolean')throw Error('Uso de imagem inválido: '+key);if(t.gradeCrestMaster!==undefined&&(typeof t.gradeCrestMaster!=='string'||t.gradeCrestMaster.length>200000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(t.gradeCrestMaster)||!t.gradeCrest))throw Error('Matriz PNG 128 × 128 inválida');if(t.useFlag===false&&t.useCrest===false)throw Error('A equipe precisa exibir ao menos uma imagem');for(const [key,width,height] of [['crest',32,32],['gradeCrest',64,64],['gradeFlag',72,48]])if(t[key]!==undefined){const c=t[key];if(!c||c.width!==width||c.height!==height||!Array.isArray(c.pixels)||c.pixels.length!==width*height||!Array.isArray(c.colors)||c.colors.length<2||c.colors.length>16||c.colors.some(v=>!Number.isInteger(v)||v<0||v>32767)||c.pixels.some(v=>!Number.isInteger(v)||v<0||v>=c.colors.length))throw Error('Arte '+key+' '+width+' × '+height+' inválida');}}}
}
// Imported RGBA quantization into up to 15 opaque SNES RGB555 colors plus transparent index 0.
export function encodeCrestRgba(rgba){return encodeIdentityRgba(rgba,32,32);}
export function encodeIdentityRgba(rgba,width,height){
 if(!rgba||rgba.length!==width*height*4||![[32,32],[64,64],[72,48]].some(([w,h])=>w===width&&h===height))throw Error('Dimensões de arte inválidas');
 const bins=new Map();const keys=[];
 for(let i=0;i<rgba.length;i+=4){if(rgba[i+3]<128){keys.push(-1);continue;}const r=Math.round(rgba[i]*31/255),g=Math.round(rgba[i+1]*31/255),b=Math.round(rgba[i+2]*31/255),k=r|(g<<5)|(b<<10);keys.push(k);bins.set(k,(bins.get(k)||0)+1);}
 const chosen=[...bins].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([k])=>k);const colors=[0,...chosen];if(colors.length===1)colors.push(0);
 const pixels=keys.map(k=>{if(k===-1)return 0;let best=1,dist=Infinity;for(let i=1;i<colors.length;i++){const c=colors[i];const d=((k&31)-(c&31))**2+(((k>>5)&31)-((c>>5)&31))**2+(((k>>10)&31)-((c>>10)&31))**2;if(d<dist){dist=d;best=i;}}return best;});
 return {width,height,colors,pixels};
}
export function identityPreviewChoice({useCrest=true,useFlag=true,hasCrest=false,requested='auto',screen='selection'}){
 const wanted=requested==='auto'?(screen==='scoreboard'?'flag':'crest'):requested;
 if(wanted==='crest'&&useCrest&&hasCrest)return 'crest';
 if(wanted==='flag'&&useFlag)return 'flag';
 if(useCrest&&hasCrest)return 'crest';
 if(useFlag)return 'flag';
 return 'none';
}
