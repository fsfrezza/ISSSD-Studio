// Diagnostic only: stream temporary bytes to the emulator, no ROM file.
import fs from 'node:fs';
import {buildDeluxeProject} from '../../src/core/deluxe-project.mjs';
import {applyChampionshipDiagnostic} from '../../src/core/deluxe-championship-compact.mjs';
const [basePath,projectPath]=process.argv.slice(2);
if(!basePath||!projectPath)throw Error('Usage: championship-build.mjs BASE PROJECT');
const raw=new Uint8Array(fs.readFileSync(basePath));
const base=raw.length%32768===512?raw.subarray(512):raw;
const project=JSON.parse(fs.readFileSync(projectPath));
if(!project.changes.championshipPots)throw Error('Configure os potes no projeto antes do teste.');
const built=await buildDeluxeProject(base,project);
process.stdout.write(applyChampionshipDiagnostic(built.rom,base,project.changes).rom);
