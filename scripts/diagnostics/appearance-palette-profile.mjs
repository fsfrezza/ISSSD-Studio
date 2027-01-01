// Diagnostic profile catalog. No project or ROM mutations.
import fs from 'node:fs';
import {splitRom} from '../../src/core/deluxe-project.mjs';
import {deluxePlayerPalette,deluxeVisualRow} from '../../src/core/deluxe-visual-preview.mjs';
import {DELUXE_SKIN_TONES,deluxeSkinToneRamp} from '../../src/core/player-appearance.mjs';
const [romPath,projectPath]=process.argv.slice(2);
if(!romPath||!projectPath)throw Error('Usage: appearance-palette-profile.mjs BASE PROJECT');
const base=splitRom(new Uint8Array(fs.readFileSync(romPath))).rom,project=JSON.parse(fs.readFileSync(projectPath));
const teams=Array.from({length:project.changes.structure?.teams.length??36},(_,team)=>{
 const row=deluxeVisualRow(base,project,team);
 return {name:project.changes.structure?.teams[team].name??String(team),kits:Array.from({length:2},(_,kit)=>Array.from({length:2},(_,palette)=>deluxePlayerPalette(row,palette,false,kit)))};
});
process.stdout.write(JSON.stringify({teams,tones:DELUXE_SKIN_TONES.map(t=>({id:t.id,ramp:deluxeSkinToneRamp(t.id)}))}));
