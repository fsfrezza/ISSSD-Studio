import {DELUXE_MENU_SECTIONS} from './deluxe-menu-text.mjs';
export const TRAINING_DESIGNS=['training-mode','training-practice'];
export const isTrainingDesign=id=>TRAINING_DESIGNS.includes(id);
const fields=DELUXE_MENU_SECTIONS.find(s=>s.id==='training-native').fields;
const field=(c,key)=>String(c.menuTexts?.['training-native']?.['data_'+key]??fields.find(f=>f[0]==='data_'+key)?.[1]??'').trim();
export function trainingDesignModel(id,project,selected=0){
 const c=project?.changes??{},mode=id==='training-mode',t=k=>field(c,k);
 const items=(mode?['87de77','87de80']:['87df39','87df3d','87df52','87df5b']).map(t);
 const descriptions=(mode?['87de89','87dee1']:['87e808','87e880','87e8f8','87e970']).map(t);
 const index=Math.max(0,Math.min(items.length-1,selected));
 return {training:true,title:mode?'TREINOS':'EXERCÍCIO',items,selected:index,description:descriptions[index].replace(/\s+/g,' '),footer:'A: '+(c.buttonLabels?.confirm??'CONFIRMA')+'    B: '+(c.buttonLabels?.cancel??'CANCELA')};
}
