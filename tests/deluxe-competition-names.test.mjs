import test from 'node:test';
import assert from 'node:assert/strict';
import {planDeluxeMainMenu} from '../src/core/deluxe-main-menu.mjs';
import {PLUS_MAIN_MENU_REGIONS} from '../src/core/plus-main-menu-renderer.mjs';
import {MENU_PORTUGUESE} from '../src/core/deluxe-text-presets.mjs';
test('new competition names fit the native Deluxe sprite regions on one line at project scale 95',()=>{
 const plan=planDeluxeMainMenu({scale:95,texts:{...MENU_PORTUGUESE,openGame:'JOGATINA',scenario:'CENÁRIOS',penalty:'PÊNALTIS',options:'OPÇÕES'}});
 assert.deepEqual(plan.rendered.wrapped[2],['COPA DO MUNDO']);
 assert.deepEqual(plan.rendered.wrapped[4],['LIGA MUNDIAL']);
 assert.deepEqual(plan.regions.map(r=>r.pc),[PLUS_MAIN_MENU_REGIONS.sprite.pc,PLUS_MAIN_MENU_REGIONS.oam.pc,PLUS_MAIN_MENU_REGIONS.pointers.pc]);
});
