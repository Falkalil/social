// سجلُّ وحداتِ كتابِ الدراسات الاجتماعية — الصفّ الرابع، الجزء الثاني
import * as U5 from './u5.js';
import * as U6 from './u6.js';
import * as U7 from './u7.js';
import * as U8 from './u8.js';
import * as U9 from './u9.js';
const MODS = [U5, U6, U7, U8, U9];
export const UNITS_META = MODS.map(m => m.UNIT);
export const ITEMS = {};
MODS.forEach(m => (m.ITEMS || []).forEach(it => { ITEMS[it.id] = { unit: m.UNIT.n, ...it }; }));
export const ALLBOT = [].concat(...MODS.map(m => m.BOT || []));
export const NAFES = {}, FAHM = {};
MODS.forEach(m => { if (m.NAFES && m.NAFES.length) NAFES[m.UNIT.n] = m.NAFES; if (m.FAHM && m.FAHM.length) FAHM[m.UNIT.n] = m.FAHM; });
export const PRE = null, KHAT = null;
