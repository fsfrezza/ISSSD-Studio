// Screen content rules shared by Editor previews and future ROM patcher.
// The legacy Classic layout keeps its original composition until a safe ROM variant is validated.
export const TEAM_KINDS=Object.freeze(['national','club']);
export const SELECTION_MODES=Object.freeze(['classic','optimized','mixed']);
export function selectionIdentityPlan({kind='national',mode='optimized',hasCrest=false,groupIsGG=false}={}){
 if(!TEAM_KINDS.includes(kind)||!SELECTION_MODES.includes(mode))throw Error('Tipo de equipe ou layout inválido');
 if(groupIsGG)return {main:'original-photo',bottom:'original-flags',showLowerNames:true,secondary:null,preserveGG:true};
 if(mode==='classic')return {main:'original-photo',bottom:'original-flags',showLowerNames:true,secondary:null,preserveGG:false};
 // The flag remains the hero image for national teams; the federation crest is the navigation icon.
 if(kind==='national')return {main:'flag',bottom:hasCrest?'crest':'flag',showLowerNames:false,secondary:null,preserveGG:false};
 // No country flag is displayed anywhere on a club selection screen.
 return {main:hasCrest?'crest':'missing-crest',bottom:hasCrest?'crest':'missing-crest',showLowerNames:false,secondary:null,preserveGG:false};
}
export function teamKind(changes,id){return changes?.identityAssets?.teams?.[String(id)]?.kind==='club'?'club':'national';}
