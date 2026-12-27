// Independent visual/clock choices for the scoreboard preview, persisted with the design.
export const HUD_OPTIONS={
 direction:{default:'down',label:'Contagem',choices:{down:'Regressiva (original)',up:'Crescente'}},
 scope:{default:'period',label:'Duração exibida',choices:{period:'Tempo atual',continuous:'Partida contínua'}},
 teamFontScale:{default:100,label:'Siglas ou nomes dos times (%)',min:60,max:180,step:5,fontSize:true},
 scoreFontScale:{default:100,label:'Gols dos times (%)',min:60,max:180,step:5,fontSize:true},
 periodFontScale:{default:100,label:'Marcador de tempo (1T, 2T) (%)',min:60,max:180,step:5,fontSize:true},
 clockFontScale:{default:100,label:'Tempo do relógio (%)',min:60,max:180,step:5,fontSize:true},
 phaseVisibility:{default:'show',label:'Identificação da fase acima do relógio',choices:{show:'Mostrar',hide:'Não mostrar'}},
 normalTimeLabel:{default:'TEMPO NORMAL',label:'Texto do tempo normal',maxLength:32},
 overtimeLabel:{default:'PRORROGAÇÃO',label:'Texto da prorrogação',maxLength:32},
 backgroundOpacity:{default:85,label:'Opacidade do fundo (%)',min:0,max:100},
 dataOpacity:{default:100,label:'Opacidade dos dados (%)',min:0,max:100},
 gap:{default:8,label:'Espaço entre gols (pixels)',min:4,max:14},
 divider:{default:'line',label:'Separador dos gols',choices:{none:'Sem separador',dash:'Traço',line:'Linha vertical',colon:'Dois pontos'}},
 clockShape:{default:'rect',label:'Formato do relógio',choices:{rect:'Retangular',rounded:'Cantos arredondados',oval:'Oval',none:'Sem fundo'}},
 clockStyle:{default:'digital',label:'Números do relógio',choices:{digital:'Digital de 7 segmentos',font:'Fonte escolhida',mono:'Monoespaçada'}},
 teamShape:{default:'rect',label:'Formato dos nomes',choices:{rect:'Retangular',rounded:'Cantos arredondados',oval:'Oval',none:'Sem fundo'}},
 teamStyle:{default:'font',label:'Tipografia dos times',choices:{font:'Fonte escolhida',mono:'Monoespaçada',condensed:'Compacta'}},
 identity:{default:'auto',label:'Identidade no placar',choices:{auto:'Conforme layout',flag:'Bandeiras',crest:'Escudos (se disponíveis)',none:'Sem bandeiras ou escudos'}}
};
export const HUD_DEFAULTS=Object.freeze(Object.fromEntries(Object.entries(HUD_OPTIONS).map(([k,v])=>[k,v.default])));
export const HUD_FONT_SCALE_KEYS=Object.freeze({team1:'teamFontScale',team2:'teamFontScale',score1:'scoreFontScale',score2:'scoreFontScale',period:'periodFontScale',clock:'clockFontScale'});
export function hudOptions(value){return {...HUD_DEFAULTS,...value};}
export function validateHudOptions(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Opções de placar inválidas.');
 for(const [k,v] of Object.entries(value)){const spec=HUD_OPTIONS[k];if(!Object.hasOwn(HUD_OPTIONS,k)||!(spec.choices?Object.hasOwn(spec.choices,v):spec.maxLength?typeof v==='string'&&v.length<=spec.maxLength&&!/[\r\n]/.test(v):Number.isInteger(v)&&v>=spec.min&&v<=spec.max))throw Error('Opção de placar inválida: '+k);}
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Math.round(Number(v)||0)));
// The simulation takes elapsed time in the CURRENT period. The displayed
// clock is derived without changing match duration or affecting game logic.
export function scoreboardClock(options,period,sim={}){
 const o=hudOptions(options),half=clamp(sim.halfMinutes??5,1,45)*60,extra=clamp(sim.extraMinutes??2,1,15)*60,i=clamp(period,0,3);
 const durations=[half,half,extra,extra],duration=durations[i],elapsed=clamp((sim.minute??2)*60+(sim.second??34),0,duration);
 const previous=durations.slice(0,i).reduce((a,b)=>a+b,0);
 // Regulation and overtime are separately scheduled. On overtime the
 // continuous ascending display includes regulation; countdown covers the
 // currently scheduled phases, not overtime which may never take place.
 const total=i<2?2*half:2*half+2*extra;
 const value=o.scope==='continuous'?(o.direction==='up'?previous+elapsed:total-previous-elapsed):(o.direction==='up'?elapsed:duration-elapsed);
 return String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
}

