import {HUD_DEFAULTS,hudOptions,validateHudOptions} from './deluxe-hud-options.mjs';
import {DESIGN_FONT_VALUES} from './deluxe-design-fonts.mjs';
// Versioned visual designs. The ROM runtime consumes menus 01, 02, 04 and
// the applied grade layout of selection 05.
export const DESIGN_SCREENS = {
  'training-mode':{title:'Treinos · modo',layouts:['lista','lateral']},
  'training-practice':{title:'Treinos · exercício',layouts:['lista','lateral']},
  options:{title:'Opções',layouts:['painel-lateral','empilhado','compacto']},
  rules:{title:'Regras e árbitro',layouts:['painel-lateral','empilhado','compacto']},
  scenarios:{title:'Cenários',layouts:['grade','quatro-colunas','jornal']},
  '01': {title:'Menu principal', layouts:['duas-colunas','lista']},
  '02': {title:'Jogatina',layouts:['lista','lateral','tres-colunas']},
  '04': {title:'Número de jogadores',layouts:['grade','lista','faixa']},
  '05': {title:'Seleção de equipes',layouts:['minimal-horizontal','minimal-vertical','grade-destaque']},
  '06': {title:'Handicap',layouts:['confronto','comparativo','compacto']},
  '07': {title:'Menu pré-partida',layouts:['lista','duas-colunas','painel-lateral']},
  '08': {title:'Seleção de estádio',layouts:['estadio-destaque','painel-lateral','compacto']},
  '09': {title:'Anúncio da partida',layouts:['transmissao','ficha','compacto']},
  'match-intro':{title:'Apresentação da partida',layouts:['confronto','faixa','vertical']},
  scoreboard:{title:'Placar',layouts:['transmissao','compacto','bandeiras','segmentado','vertical']},
  'match-statistics':{title:'Estatísticas da partida',layouts:['comparativo','barras','tabela','compacto']}
};
// R01 saved drafts are still accepted on load/save, but these non-game screens
// are no longer exposed or editable. Preserve any existing project data.
export const SELECTION_STAT_COLORS={gk:'#a552d8',df:'#28b94d',mf:'#f1d342',fw:'#ed4657'};
export const SELECTION_STAT_COLOR_LABELS={gk:'Goleiro (GK)',df:'Defesa (DF)',mf:'Meio-campo (MF)',fw:'Ataque (FW)'};
const RETIRED_DESIGNS = {'03':{layouts:['letreiro']},'11':{layouts:['letreiro']}};
export const DESIGN_PALETTES = {
 jornal:{background:'#eadbbd',header:'#f7efda',panel:'#f2e4ca',border:'#99846d',accent:'#a64830',title:'#24221d',text:'#342c22',selected:'#fff8df',icon:'#a64830',shadow:'#c5ae90'},
 estadio:{background:'#092b26',header:'#102e35',panel:'#164840',border:'#5ca797',accent:'#e9cd66',title:'#f2f3dd',text:'#e4f4e9',selected:'#132321',icon:'#8bd6b5',shadow:'#061915'},
 transmissao:{background:'#111d36',header:'#233650',panel:'#263e5e',border:'#6187b1',accent:'#51d6df',title:'#ffffff',text:'#d5e7f9',selected:'#102c40',icon:'#8ac9fe',shadow:'#080e1b'},
 arcade:{background:'#20172c',header:'#482253',panel:'#372342',border:'#bc5ab4',accent:'#ffcc47',title:'#fff3c5',text:'#f2e2f8',selected:'#341a41',icon:'#ff8ab3',shadow:'#110b17'},
 classico:{background:'#161c47',header:'#24376f',panel:'#283665',border:'#6e8cca',accent:'#ffff76',title:'#f1f3ff',text:'#e9efff',selected:'#151b47',icon:'#a0c8ff',shadow:'#080d28'},
 placar:{background:'#171b20',header:'#272f39',panel:'#303943',border:'#6e7d89',accent:'#e5ad40',title:'#fff4d2',text:'#e8e9ef',selected:'#252019',icon:'#f0ce8a',shadow:'#090c0f'}
};
export const COLOR_LABELS={background:'Fundo',header:'Cabeçalho',panel:'Painéis',border:'Bordas',accent:'Cursor / destaque',title:'Títulos',text:'Texto normal',selected:'Texto selecionado',icon:'Ícones',shadow:'Sombra'};
export const DESIGN_DEFAULT = {layout:'original',theme:'estadio',inherit:false,colors:{},positions:{},image:null,fit:'contain',font:'sans-serif',size:100,shadow:true};
// Retired layouts map to the nearest useful arrangement without discarding colors, fonts or images.
const LAYOUT_MIGRATION = {scoreboard:{'canto-esquerdo':'compacto','canto-direito':'compacto',inferior:'compacto',separado:'segmentado'},'01':{lateral:'lista',cartoes:'duas-colunas',classico:'lista',placar:'duas-colunas'},'02':{grade:'lista',abas:'tres-colunas'},'04':{'duas-colunas':'grade',painel:'grade'}};
function supportedLayout(id,layout){const m=LAYOUT_MIGRATION[id];return m&&Object.hasOwn(m,layout)?m[layout]:layout;}
export const PRIORITY_DESIGNS=['options','rules','scenarios','training-mode','training-practice'];
export const pendingPriorityDesigns=(changes,applied=[])=>PRIORITY_DESIGNS.filter(id=>screenDesign(changes,id).layout!=='original'&&!applied.includes(id));
export const MATCH_DESIGN_SCREENS=Object.freeze({'06':'handicap','07':'pre-match','08':'stadium-screen','09':'match-announcement'});
export const MATCH_HUD_DESIGNS=Object.freeze(['match-intro','scoreboard','match-statistics']);
export const isMatchDesign=id=>Object.hasOwn(MATCH_DESIGN_SCREENS,id)||MATCH_HUD_DESIGNS.includes(id);
export const SHARED_NATIVE_DESIGNS=['01','02',...Object.keys(MATCH_DESIGN_SCREENS)];
export const isImplementedMatchDesign=(id,layout)=>['06','07','08','09'].includes(id)&&DESIGN_SCREENS[id].layouts.includes(layout);
export const pendingMatchDesigns=changes=>[...Object.keys(MATCH_DESIGN_SCREENS),...MATCH_HUD_DESIGNS].filter(id=>{
 const d=screenDesign(changes,id);return !isImplementedMatchDesign(id,d.layout)&&isExperimentalScreenLayout(id,d.layout)||d.layout!=='original'&&(id==='scoreboard'&&(Object.keys(HUD_DEFAULTS).some(k=>d.hud[k]!==HUD_DEFAULTS[k])||!!changes?.screenDesigns?.scoreboard?.hud&&d.hud.phaseVisibility==='show')||id==='match-intro'&&d.introIdentity==='crest');
});
export const hasMatchDesignDraft=changes=>pendingMatchDesigns(changes).length>0;
export const MENU_NATIVE_LAYOUTS=['original','optimized'];
export function isExperimentalScreenLayout(id,layout){return layout!=='original'&&!((SHARED_NATIVE_DESIGNS.includes(id)||MATCH_HUD_DESIGNS.includes(id))&&layout==='optimized');}
export const GRADE_FLAG_SOURCES=Object.freeze({reference:'Bandeiras nacionais de referência',project:'Bandeiras cadastradas no projeto'});
export const GRADE_COMPOSITIONS=Object.freeze({'crest-flag':'Escudo no destaque · bandeiras na grade','flag-flag':'Bandeira no destaque · bandeiras na grade','flag-crest':'Bandeira no destaque · escudos na grade','crest-crest':'Escudo no destaque · escudos na grade'});
export function screenDesign(changes,id){const nativeDefault=isMatchDesign(id)||id==='01'&&changes?.mainMenu||id==='02'&&(changes?.menuTexts?.['game-type-native']||changes?.buttonLabels)?'optimized':'original';const d={...DESIGN_DEFAULT,layout:nativeDefault,...changes?.screenDesigns?.[id]};return {...d,...(id==='05'?{identity:'auto',...changes?.screenDesigns?.[id],...(d.layout==='grade-destaque'?{gradeComposition:changes?.screenDesigns?.[id]?.gradeComposition??'crest-flag',gradeFlagSource:changes?.screenDesigns?.[id]?.gradeFlagSource??'reference'}:{})}:{}),...(id==='scoreboard'?{hud:hudOptions(d.hud)}:id==='match-intro'?{introIdentity:d.introIdentity??'flag'}:{}),layout:supportedLayout(id,d.layout)};}
export function effectiveDesign(changes,id){
 const d=screenDesign(changes,id), root=screenDesign(changes,'01'), inherit=id!=='01'&&d.inherit;
 const theme=inherit?root.theme:d.theme;
 return {...d,theme,palette:{...DESIGN_PALETTES[theme],...(id==='05'?SELECTION_STAT_COLORS:{}),...(inherit?root.colors:{}),...d.colors}};
}
export function writeScreenDesign(changes,id,value){
 if(!Object.hasOwn(DESIGN_SCREENS,id))throw Error('Design de tela não disponível: '+id);
 validateScreenDesigns({...changes.screenDesigns,[id]:value});
 (changes.screenDesigns??={})[id]={...value,layout:supportedLayout(id,value.layout)};
}
export function resetScreenDesign(changes,id){if(changes.screenDesigns){delete changes.screenDesigns[id];if(!Object.keys(changes.screenDesigns).length)delete changes.screenDesigns;}}
export function playerCountLimit(context){return context==='tournament'?8:6;}
export function validateScreenDesigns(value){
 if(value===undefined)return;
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(!obj(value))throw Error('Design de telas: objeto inválido.');
 for(const [id,d] of Object.entries(value)){
  const s=Object.hasOwn(DESIGN_SCREENS,id)?DESIGN_SCREENS[id]:Object.hasOwn(RETIRED_DESIGNS,id)?RETIRED_DESIGNS[id]:null;if(!s||!obj(d))throw Error('Design de tela desconhecido: '+id);
  if(Object.keys(d).some(k=>!Object.hasOwn(DESIGN_DEFAULT,k)&&!(id==='05'&&['identity','gradeComposition','gradeFlagSource'].includes(k))&&!(id==='scoreboard'&&k==='hud')&&!(id==='match-intro'&&k==='introIdentity')&&!(['options','rules','scenarios'].includes(id)&&k==='exitLabel')))throw Error('Campo de design desconhecido.');
  if(['options','rules','scenarios'].includes(id)&&d.exitLabel!==undefined&&(typeof d.exitLabel!=='string'||!d.exitLabel.trim()||[...d.exitLabel.trim()].length>12||/[\x00-\x1f\x7f]/.test(d.exitLabel)))throw Error('Texto do botão EXIT: informe de 1 a 12 caracteres.');
  if(id==='scoreboard'&&d.hud!==undefined)validateHudOptions(d.hud);
  if(id==='match-intro'&&d.introIdentity!==undefined&&!['flag','crest'].includes(d.introIdentity))throw Error('Identidade da apresentação inválida.');
  if(id==='05'&&d.gradeFlagSource!==undefined&&!Object.hasOwn(GRADE_FLAG_SOURCES,d.gradeFlagSource))throw Error('Origem das bandeiras inválida.');
  if(id==='05'&&d.gradeComposition!==undefined&&!Object.hasOwn(GRADE_COMPOSITIONS,d.gradeComposition))throw Error('Composição da grade inválida.');
  if(id==='05'&&d.identity!==undefined&&!['auto','flag','crest'].includes(d.identity))throw Error('Identidade de equipe inválida.');
  if(!['original','personalizada',...(SHARED_NATIVE_DESIGNS.includes(id)||MATCH_HUD_DESIGNS.includes(id)||PRIORITY_DESIGNS.includes(id)?['optimized']:[]),...s.layouts].includes(supportedLayout(id,d.layout))||!Object.hasOwn(DESIGN_PALETTES,d.theme))throw Error('Layout ou tema inválido.');
  if(typeof d.inherit!=='boolean'||typeof d.shadow!=='boolean'||!['contain','cover','stretch'].includes(d.fit)||!DESIGN_FONT_VALUES.includes(d.font)||!Number.isInteger(d.size)||d.size<70||d.size>140)throw Error('Configuração visual inválida.');
  if(!obj(d.colors)||Object.entries(d.colors).some(([k,v])=>(!Object.hasOwn(COLOR_LABELS,k)&&!(id==='05'&&Object.hasOwn(SELECTION_STAT_COLORS,k)))||typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v)))throw Error('Cor inválida.');
  if(!obj(d.positions)||Object.keys(d.positions).length>40)throw Error('Posições inválidas.');
  for(const [k,p] of Object.entries(d.positions)){if(!(id==='05'?/^(title|group|position|identity|gk|df|mf|fw|footer)$/.test(k):(isMatchDesign(id)||PRIORITY_DESIGNS.includes(id))?/^(title|footer|description|item(?:[0-9]|1[012])|choice[0-5]_[0-4]|rating(?:[0-9]|1[01])|team[12]|row[0-9]|value[0-9]|left[0-9]|right[0-9]|stadium|dimensions|hour|weather|judge|duration|versus|clock|period|phase|score[12]|identity[12]|length|width)$/.test(k):/^(title|footer|description|item[0-7])$/.test(k))||!obj(p)||!Number.isInteger(p.x)||p.x<0||p.x>256||!Number.isInteger(p.y)||p.y<0||p.y>224||!Number.isInteger(p.size)||p.size<6||p.size>(id==='05'&&k==='identity'?112:40)||!['left','center','right'].includes(p.align))throw Error('Posição de texto inválida.');}
  if(d.image!==null&&(typeof d.image!=='string'||d.image.length>500000||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(d.image)))throw Error('Imagem do layout inválida.');
 }
}
