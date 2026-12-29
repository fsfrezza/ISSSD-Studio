// Diagnostic only: stream temporary bytes to the emulator, no ROM file.
import fs from 'node:fs';
import {buildDeluxeProject} from '../../src/core/deluxe-project.mjs';
const [basePath,projectPath]=process.argv.slice(2);
if(!basePath||!projectPath)throw Error('Usage: championship-build.mjs BASE PROJECT');
const raw=new Uint8Array(fs.readFileSync(basePath));
const base=raw.length%32768===512?raw.subarray(512):raw;
const project=JSON.parse(fs.readFileSync(projectPath));
if(!project.changes.championshipPots)throw Error('Configure os potes no projeto antes do teste.');
if(process.env.ISSSD_CUP_BRACKET_STYLE)project.changes.cupBracketVisual={style:process.env.ISSSD_CUP_BRACKET_STYLE,theme:'estadio',inherit:false,colors:{}};
if(process.env.ISSSD_COMPETITION_PRESENTATION)project.changes.competitionVisuals=Object.fromEntries(['menu','defeat'].map(id=>[id,{style:'clean',theme:'estadio',inherit:false,colors:{background:'#153b30'}}]));
const built=await buildDeluxeProject(base,project);
if(!built.championshipApplied)throw Error('Copa do Mundo não aplicada pelo fluxo experimental');
process.stdout.write(built.rom);
