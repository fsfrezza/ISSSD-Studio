const normalize=name=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const conventional={
 BRASIL:'BRA',INGLATERRA:'ING',ARGENTINA:'ARG',ALEMANHA:'ALE',ESPANHA:'ESP',
 FRANCA:'FRA',ITALIA:'ITA',HOLANDA:'HOL',PORTUGAL:'POR','ESTADOS UNIDOS':'EUA',
 'E.U.A.':'EUA','COSTA RICA':'CRC','AFRICA DO SUL':'AFS','COREIA DO SUL':'COR',
 'C. D. SUL':'COR','PAIS DE GALES':'GAL','IRLANDA DO NORTE':'IRN','ARABIA SAUDITA':'ARA',
 'EMIRADOS ARABES':'EAU','REPUBLICA TCHECA':'TCH','ALL STAR':'ALL',
};
export function deluxeTeamAbbreviation(team){
 if(team.abbreviation!==undefined)return team.abbreviation;
 const name=normalize(team.name).trim();
 return conventional[name]??name.replace(/[^A-Z]/g,'').slice(0,3).padEnd(3,'X');
}
export function ensureDeluxeTeamAbbreviations(project){
 for(const team of project.changes.structure?.teams??[])team.abbreviation??=deluxeTeamAbbreviation(team);
}
