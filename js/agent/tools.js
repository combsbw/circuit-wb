// Build agent ↔ app bridge: the tools the model can call, and how each one runs inside the page.
// The tool list is fixed for a whole conversation (prompt caching and preserved thinking depend on that);
// the agent mode only decides, when a tool runs, whether a change is blocked, needs approval or goes ahead.
import { TYPES, PARTS, ICS, PALETTE, CATEGORIES, getPins, partInfo, propDefs, defaultProps, applyPartFill, registerCustomPart, icGeom } from '../library.js';
import { makeComp, addWire, removeComps, cleanup, nextRef, compBBox, designBBox, pinPos, newDesign, snap, uid, wirePoints } from '../doc.js';
import { calcSpecs, runCalc, insertCalc, openTools } from '../tools.js';
import { EXAMPLES } from '../examples.js';
import { referenceData, isReferenceOpen, closeReference } from '../refView.js';
import { isCourseOpen, closeCourse } from '../courseView.js';
import { isBoardOpen, closeBoard, openBoard } from '../boardView.js';
import { isPcbOpen, closePcb, openPcb, newPcbFrom } from '../pcbView.js';
import { pcbModel, runDrc, autoPlace, autoRoute, stitchVias, netCurrents, onPcb, legalize } from '../pcb.js';
import { newBoard, PHYSICAL, BOARD_TYPES } from '../boards.js';
import { designSvg } from '../editor.js';
import { saveList } from '../partEditor.js';
import { fmt } from '../units.js';

const $ = (s, r = document) => r.querySelector(s);
const normPin = (s) => String(s ?? '').trim().toLowerCase().replace(/[−–—]/g, '-');
const isGndName = (n) => /^(gnd|0v|ground|vss|agnd|dgnd)$/i.test(String(n || '').trim());
const r2 = (x) => (Number.isFinite(x) ? +x.toPrecision(4) : null);

// ---------------------------------------------------------------- tool definitions
const S = (props, required = []) => ({ type: 'object', properties: props, required, additionalProperties: false });
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const num = (description) => ({ type: 'number', description });
const bool = (description) => ({ type: 'boolean', description });
const arr = (items, description) => ({ type: 'array', items, description });
const COMP_SPEC = S({
  ref: str('Wanted reference designator, e.g. "R1", "U2". Kept if free, otherwise the next free one is used (the result tells you).'),
  type: str('Component type key: ' + Object.keys(TYPES).join(', ')),
  part: str('Exact library part name for that type (from search_parts), e.g. "1N4148", "NE555", "ESP32-S3 SuperMini". Required for type "ic".'),
  props: { type: 'object', description: 'Property values as strings with units/SI prefixes, e.g. {"value":"4.7k"}, {"volts":"3.3"}, {"color":"red"}, {"name":"VOUT"} for rails/labels. Use get_part_info to see each type\'s property keys.', additionalProperties: { type: ['string', 'number', 'boolean'] } },
  x: num('Schematic x (grid is 10 units; parts are ~60 wide). Optional: omit to auto-place.'),
  y: num('Schematic y (y grows downwards). Optional.'),
  rot: { type: 'integer', enum: [0, 1, 2, 3], description: 'Rotation in 90° steps clockwise.' },
  flip: bool('Mirror horizontally.'),
}, ['type']);

export const WRITE_TOOLS = new Set(['add_components', 'connect', 'update_components', 'remove_items', 'build_circuit', 'new_design', 'load_example', 'insert_tool_circuit', 'create_custom_part', 'create_layout', 'pcb_action', 'set_build_status', 'update_notes']);

export function toolDefinitions() {
  const T = (name, description, input_schema) => ({ name, description, input_schema, eager_input_streaming: true });
  return [
    T('get_app_state', 'What the user is looking at right now: the open view (schematic, board, PCB, reference entry, course page, tools), Edit/Build/Debug/Measure mode, selection, design name and size, live-simulation status and warnings count. Call this first when the user says "this", "here" or "what I have open".', S({})),
    T('get_design', 'Read the current schematic as data: every component (ref, type, part, properties, position) with each pin and the net it is on, the nets with their member pins, plus boards, PCBs and design notes. Use detail "summary" for big designs, or pass refs to read just some parts.', S({ detail: str('"full" (default) or "summary"', { enum: ['full', 'summary'] }), refs: arr({ type: 'string' }, 'Only these components (and the nets they touch).') })),
    T('simulate', 'Run the DC operating-point simulation of the schematic and return node voltages per net, current and power per component, and the design checks (errors/warnings such as overloaded resistors, reverse-biased electrolytics, floating inputs, missing power pins).', S({ refs: arr({ type: 'string' }, 'Limit component currents to these refs.') })),
    T('view_screen', 'Take a picture of what the user sees so you can follow along: the schematic viewport (with selection, live voltages and probes), an open breadboard/PCB layout, or the whole design. Text views (reference, course, tool panels) come back as their text. Use it whenever the user points at something on screen.', S({ target: str('"auto" (default: whatever is open), "schematic", "layout" (open board/PCB), or "whole_design" (fit the full schematic).', { enum: ['auto', 'schematic', 'layout', 'whole_design'] }) })),
    T('search_parts', 'Search the parts library (generic components, real part numbers, ICs, MCU boards, sensors, ADCs, modules, connectors) by words such as "logic level mosfet", "esp32 s3", "imu", "ldo 3.3". Returns type + part names to use with add_components/build_circuit.', S({ query: str('Search words'), category: str('Optional category: ' + CATEGORIES.join(', ')), limit: { type: 'integer', description: 'Max results (default 20)' } }, ['query'])),
    T('get_part_info', 'Full card for a library part or a placed component: description, package, pinout (pin names, numbers, functions), key specs, notes, and the editable property keys with their defaults/options.', S({ part: str('Library part name, e.g. "LM358"'), type: str('Component type, e.g. "resistor" (for generic parts)'), ref: str('Or the ref of a placed component, e.g. "U1"') })),
    T('search_reference', 'Search the built-in reference library (component guides, circuit theory, PCB & RF design). Returns ids, titles and summaries.', S({ query: str('Search words'), limit: { type: 'integer', description: 'Max results (default 8)' } }, ['query'])),
    T('read_reference', 'Read one reference entry in full by id (from search_reference): purpose, how it works, integration, typical circuits, tips, traps, theory sections and formulas.', S({ id: str('Reference entry id') }, ['id'])),
    T('list_tools', 'List the engineering calculators/designers in Tools (filters, op-amp gain, dividers, LED, 555, regulators, decoupling, sensor/ADC front-end, RF link budget, power budget, battery life, charger, PCB trace width, impedance, vias, crosstalk, matching networks…) with their input keys, units and options.', S({})),
    T('run_tool', 'Run one calculator with inputs and get its results, warnings and notes (values in SI units, or strings with prefixes like "4.7k"). Inputs you omit keep their current values. The tool remembers the inputs, so the user sees the same numbers if they open it.', S({ id: str('Tool id from list_tools'), inputs: { type: 'object', description: 'Input key → value', additionalProperties: { type: ['string', 'number'] } } }, ['id'])),
    T('list_examples', 'List the built-in example designs (index, name, description).', S({})),
    T('list_course', 'List the PCB & RF design course modules and lessons, or read one lesson/project in full.', S({ module: str('Module id to read (omit to list all)'), lesson: str('Lesson id, or "project" for the module project') })),
    T('get_layouts', 'Read the physical layouts: breadboard/perfboard boards (parts, type) and PCBs (size, layers, parts, tracks, vias, pours, and the design-rule check: unrouted nets, clearance errors, RF warnings).', S({ id: str('Optional board or PCB id/name for detail') })),
    T('navigate', 'Move the user\'s view: back to the schematic, switch Edit/Build/Debug/Measure mode, open a Tools calculator, a Reference entry, a course module/lesson, a board or PCB layout, the parts drawer, or fit the schematic on screen.', S({ target: str('Where to go', { enum: ['schematic', 'mode', 'tool', 'reference', 'course', 'board', 'pcb', 'parts', 'fit'] }), id: str('Tool id, reference id, course module id, or board/PCB id or name'), mode: str('For target "mode"', { enum: ['edit', 'build', 'debug', 'measure'] }), lesson: str('Course lesson id or "project"') }, ['target'])),
    T('highlight', 'Point at things on the schematic: select and centre components (by ref) or a net (by name), briefly flashing them, so the user can see what you mean.', S({ refs: arr({ type: 'string' }, 'Component refs'), net: str('Net name, e.g. "VOUT" or "GND"') })),
    T('ask_user', 'Ask the user a clarifying question and wait for the answer. Use it whenever a requirement, value, part choice or intent is unclear instead of guessing. Offer short options when there are obvious choices; the user can always type their own answer.', S({ question: str('The question'), options: arr({ type: 'string' }, 'Up to 6 short suggested answers'), multi: bool('Allow choosing several options') }, ['question'])),
    T('add_components', 'Add components to the schematic. Positions are optional (free space near the view centre is used). Returns the refs actually used and every pin name so you can connect them.', S({ components: arr(COMP_SPEC, 'Components to add') }, ['components'])),
    T('connect', 'Make connections. Each item joins a set of pins ("R1.2", "U1.VCC", "Q1.G", "U2.3" – by pin name or number) into one net. If you give a net name the pins get net labels of that name (labels with the same name are connected; "GND" joins ground). Without a name, pins are wired directly (chained). Wire style "auto" uses wires for short hops and labels otherwise.', S({ connections: arr(S({ pins: arr({ type: 'string' }, 'Pins to join, e.g. ["R1.2","C1.1","U1.TRIG"]'), net: str('Optional net name, e.g. "VOUT", "5V", "SDA", "GND"'), style: str('"auto" (default), "wire" or "label"', { enum: ['auto', 'wire', 'label'] }) }, ['pins']), 'Connections') }, ['connections'])),
    T('update_components', 'Change placed components: property values, part, position, rotation, mirroring or ref.', S({ updates: arr(S({ ref: str('Component ref'), props: { type: 'object', additionalProperties: { type: ['string', 'number', 'boolean'] } }, part: str('New library part'), x: num('x'), y: num('y'), rot: { type: 'integer', enum: [0, 1, 2, 3] }, flip: bool('Mirror'), new_ref: str('Rename the ref') }, ['ref']), 'Updates') }, ['updates'])),
    T('remove_items', 'Delete components (with their wires and any labels/grounds hanging only on them), or disconnect pins (removes wires touching those pins).', S({ refs: arr({ type: 'string' }, 'Components to delete'), disconnect_pins: arr({ type: 'string' }, 'Pins to disconnect, e.g. "R1.2"') })),
    T('build_circuit', 'Draw a whole circuit from a netlist in one step: components plus named nets. Parts are laid out automatically (or at the x/y you give), short two-pin nets become wires and the rest become net labels; GND nets get ground symbols. Use it to turn a description, a photo of a circuit or a hand sketch into a schematic. Power rails: add a component {type:"rail", props:{name:"5V", volts:"5"}} and use the same name for the net. By default the circuit is added beside the existing design; set replace to start a fresh design.', S({ name: str('Design name (used with replace)'), replace: bool('Start a new design instead of adding to the current one'), components: arr(COMP_SPEC, 'All components'), nets: arr(S({ name: str('Net name, e.g. "VIN", "GND", "N_BASE"'), pins: arr({ type: 'string' }, 'Pins on this net, e.g. ["R1.1","Q1.B"]') }, ['name', 'pins']), 'Every net with all of its pins'), notes: str('Optional design notes to store with the design (assumptions, unread values, things to check)') }, ['components', 'nets'])),
    T('new_design', 'Start a new empty design (the current one stays saved in Files only if the user saved it — check get_app_state.dirty and ask first).', S({ name: str('Design name') })),
    T('load_example', 'Open a built-in example design (replaces the current design).', S({ index: { type: 'integer', description: 'Example index from list_examples' } }, ['index'])),
    T('insert_tool_circuit', 'Insert the circuit a calculator designs (e.g. an active filter, divider, LED driver, 555 timer, regulator) into the schematic, after optionally setting its inputs. Places measurement probes too.', S({ id: str('Tool id'), inputs: { type: 'object', additionalProperties: { type: ['string', 'number'] } } }, ['id'])),
    T('create_custom_part', 'Save a new custom part (MCU board, module, sensor breakout or IC) to the on-device library so it can be placed. Header boards list pins down the left and right edges; DIP/IC parts list pins in order with a function.', S({ name: str('Unique part name'), category: str('One of: MCU boards, Sensors, ADCs, Signal sources, ICs'), description: str('Short description'), layout: str('"header" (board with two pin rows) or "dip" (IC numbered pins)', { enum: ['header', 'dip'] }), left: arr({ type: 'string' }, 'Header: left pins top→bottom'), right: arr({ type: 'string' }, 'Header: right pins top→bottom'), pins: arr(S({ name: str('Pin name'), fn: str('pwr, gnd, in, out, io, nc', { enum: ['pwr', 'gnd', 'in', 'out', 'io', 'nc'] }) }, ['name']), 'DIP: pins in number order'), is_mcu: bool('It is a microcontroller board'), logic_volts: num('Logic level, e.g. 3.3'), supply_pin: str('Main supply pin name, e.g. "3V3" or "VCC"'), ground_pin: str('Ground pin name'), load_mA: num('Typical supply current in mA'), specs: arr({ type: 'array', items: { type: 'string' } }, '[[name, value], …]'), notes: str('Notes'), add_to_design: bool('Also place one in the schematic') }, ['name', 'layout'])),
    T('create_layout', 'Create a physical layout from schematic parts: a breadboard/perfboard plan (with jumper routing and build steps) or a PCB (footprints auto-placed on a board outline). Opens it for the user.', S({ kind: str('"board" or "pcb"', { enum: ['board', 'pcb'] }), refs: arr({ type: 'string' }, 'Parts to include (default: all physical parts)'), name: str('Layout name'), board_type: str('Board type: ' + Object.keys(BOARD_TYPES).join(', ')), width_mm: num('PCB width'), height_mm: num('PCB height'), open: bool('Open it (default true)') }, ['kind'])),
    T('pcb_action', 'Work on a PCB layout: auto-place parts, auto-route traces, add/remove GND pours, stitch GND vias, resize the board, set rules, or just run the design-rule check. Returns the DRC result afterwards.', S({ pcb: str('PCB id or name (default: the open or only PCB)'), action: str('What to do', { enum: ['autoplace', 'autoroute', 'pour_gnd', 'remove_pours', 'stitch', 'resize', 'set_rules', 'drc'] }), layer: str('For pour_gnd: "F", "B" or "both"', { enum: ['F', 'B', 'both'] }), width_mm: num('For resize'), height_mm: num('For resize'), layers: { type: 'integer', enum: [2, 4], description: 'For set_rules: copper layers' }, track_mm: num('For set_rules: default track width'), clearance_mm: num('For set_rules: clearance') }, ['action'])),
    T('set_build_status', 'Track the physical build and troubleshooting (Build and Debug modes): mark parts or wires as placed/connected, set a debug state (ok, suspect, fault) and attach notes, e.g. while walking the user through a build or a fault-finding session.', S({ items: arr(S({ ref: str('Component ref'), wire: str('Or a wire as "R1.2-C1.1"'), placed: bool('Built/connected'), state: str('Debug state', { enum: ['unchecked', 'ok', 'suspect', 'fault'] }), note: str('Note') }), 'Items') }, ['items'])),
    T('update_notes', 'Write to the design notes (shown in the app and saved with the design): requirements, decisions, test results, build instructions.', S({ text: str('Text'), mode: str('"append" (default) or "replace"', { enum: ['append', 'replace'] }) }, ['text'])),
  ];
}

// ---------------------------------------------------------------- helpers
class ToolError extends Error {}
const fail = (m) => { throw new ToolError(m); };

function refMap(d) { const m = new Map(); for (const c of d.comps) if (!TYPES[c.type]?.noRef) m.set(c.ref.toUpperCase(), c); return m; }
function byRef(d, ref) {
  const c = refMap(d).get(String(ref || '').trim().toUpperCase());
  if (!c) fail(`No component "${ref}". Components: ${[...refMap(d).keys()].slice(0, 60).join(', ') || '(none)'}`);
  return c;
}
function pinIndex(c, tok) {
  const pins = getPins(c), t = normPin(tok);
  let i = pins.findIndex((p) => normPin(p.name) === t);
  if (i < 0) i = pins.findIndex((p) => p.num != null && normPin(p.num) === t);
  if (i < 0 && /^pin\s*\d+$/.test(t)) { const n = t.replace(/\D/g, ''); i = pins.findIndex((p) => String(p.num) === n); if (i < 0 && +n >= 1 && +n <= pins.length) i = +n - 1; }
  if (i < 0 && /^\d+$/.test(t) && +t >= 1 && +t <= pins.length && !pins.some((p) => p.num != null)) i = +t - 1;
  if (i < 0 && (t === '+' || t === 'a' || t === 'anode')) i = pins.findIndex((p) => ['+', 'a'].includes(normPin(p.name)));
  if (i < 0 && (t === '-' || t === 'k' || t === 'cathode')) i = pins.findIndex((p) => ['-', 'k'].includes(normPin(p.name)));
  if (i < 0) fail(`${c.ref} has no pin "${tok}". Pins: ${pins.map((p) => p.num != null ? `${p.name}(${p.num})` : p.name).join(', ')}`);
  return i;
}
function resolvePin(d, spec) {
  const s = String(spec || '').trim();
  const k = s.indexOf('.');
  if (k < 1) fail(`Pin "${spec}" must look like REF.PIN, e.g. "R1.2" or "U1.VCC"`);
  const c = byRef(d, s.slice(0, k));
  return { c, p: pinIndex(c, s.slice(k + 1)) };
}
const pinLabel = (c, i) => { const p = getPins(c)[i]; return `${c.ref}.${p ? p.name : i}`; };
/** Direction a pin points away from its part: 'L','R','U','D'. */
function pinDir(c, i) {
  const b = compBBox(c), [x, y] = pinPos(c, i);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = x - cx, dy = y - cy;
  if (c.type === 'ic' || c.type === 'reg' || c.type === 'opamp') { const nx = dx / Math.max(1, b.w / 2), ny = dy / Math.max(1, b.h / 2); if (Math.abs(nx) >= Math.abs(ny)) return nx < 0 ? 'L' : 'R'; return ny < 0 ? 'U' : 'D'; }
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'L' : 'R';
  return dy < 0 ? 'U' : 'D';
}
function boxesOverlap(a, b, m = 16) { return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y; }
function freeSpot(d, c, x, y) {
  c.x = snap(x, 10); c.y = snap(y, 10);
  const boxes = d.comps.filter((o) => o !== c).map((o) => compBBox(o));
  const hits = () => { const b = compBBox(c); return boxes.some((o) => boxesOverlap(b, o)); };
  for (let r = 0; r < 24 && hits(); r++) for (let a = 0; a < 8; a++) {
    c.x = snap(x + Math.cos((a * Math.PI) / 4) * (r + 1) * 50, 20); c.y = snap(y + Math.sin((a * Math.PI) / 4) * (r + 1) * 50, 20);
    if (!hits()) return;
  }
}
function resolveType(spec) {
  let type = spec.type ? String(spec.type).trim().toLowerCase() : null, part = spec.part ? String(spec.part).trim() : null;
  const alias = { res: 'resistor', r: 'resistor', cap: 'capacitor', c: 'capacitor', electrolytic: 'cap_pol', polarized_capacitor: 'cap_pol', l: 'inductor', voltage_source: 'vdc', dc_source: 'vdc', ac_source: 'vac', current_source: 'idc', gnd: 'ground', label: 'netlabel', net_label: 'netlabel', power: 'rail', mosfet: 'nmos', nfet: 'nmos', pfet: 'pmos', bjt: 'npn', transistor: 'npn', regulator: 'reg', op_amp: 'opamp', 'op-amp': 'opamp', potentiometer: 'pot', pushbutton: 'button', led_diode: 'led', zener_diode: 'zener' };
  if (type && !TYPES[type] && alias[type]) type = alias[type];
  if (part) {
    const pk = Object.keys(PARTS).find((k) => k.toLowerCase() === part.toLowerCase());
    const ik = Object.keys(ICS).find((k) => k.toLowerCase() === part.toLowerCase());
    if (pk && (!type || PARTS[pk].type === type || (type === 'diode' && PARTS[pk].type === 'diode'))) { part = pk; type = type || PARTS[pk].type; }
    else if (ik && (!type || type === 'ic')) { part = ik; type = 'ic'; }
    else if (pk && type && PARTS[pk].type !== type) { part = pk; type = PARTS[pk].type; }
    else {
      const sug = searchParts(part, null, 6).map((r) => r.part || r.label).filter(Boolean);
      fail(`Unknown part "${spec.part}"${type ? ` for type ${type}` : ''}. ${sug.length ? 'Closest library parts: ' + sug.join(', ') + '. ' : ''}Use search_parts, use a generic type without a part, or create_custom_part.`);
    }
  }
  if (!type || !TYPES[type]) fail(`Unknown component type "${spec.type}". Types: ${Object.keys(TYPES).join(', ')}`);
  if (type === 'ic' && !part) fail('Type "ic" needs a part name (search_parts), or "Generic IC" with props pinCount/pinNames.');
  return { type, part };
}
function applyProps(c, props, warns) {
  if (!props) return;
  const keys = new Set(propDefs(c).map((o) => o.key));
  for (const [k, v] of Object.entries(props)) {
    if (k === 'part') continue;
    if (!keys.has(k) && !['name', 'volts'].includes(k)) warns.push(`${c.ref || c.type}: property "${k}" is not one of ${[...keys].join(', ')} — stored anyway`);
    c.props[k] = typeof v === 'boolean' ? v : String(v);
  }
}
function makeFromSpec(d, spec, warns) {
  const { type, part } = resolveType(spec);
  const c = makeComp(d, type, part, spec.x ?? 0, spec.y ?? 0);
  if (spec.rot != null) c.rot = spec.rot & 3;
  if (spec.flip) c.flip = true;
  if (type === 'ic' && part && spec.props) { /* part-specific extras */ }
  applyProps(c, spec.props, warns);
  if (type === 'rail' || type === 'netlabel') { if (spec.props?.name) c.props.name = String(spec.props.name); }
  const want = spec.ref && String(spec.ref).trim();
  if (want && !TYPES[type].noRef) {
    if (!refMap(d).has(want.toUpperCase())) c.ref = want;
    else warns.push(`Ref ${want} is taken — used ${c.ref}`);
  }
  return c;
}
function pinsList(c) { return getPins(c).map((p) => p.num != null ? `${p.name}(${p.num})` : p.name); }

/** Put a label (or ground symbol) on a pin, pointing away from the part. */
function labelPin(d, c, i, name) {
  const [x, y] = pinPos(c, i), dir = pinDir(c, i);
  if (isGndName(name) && dir === 'D') {
    const g = makeComp(d, 'ground', null, x, y + 20); d.comps.push(g); addWire(d, { c: c.id, p: i }, { c: g.id, p: 0 }); return g;
  }
  const off = { L: [-20, 0], R: [20, 0], U: [0, -20], D: [0, 20] }[dir];
  const l = makeComp(d, 'netlabel', null, x + off[0], y + off[1]);
  l.props.name = isGndName(name) ? 'GND' : name;
  if (dir === 'L') l.flip = true;
  d.comps.push(l);
  addWire(d, { c: c.id, p: i }, { c: l.id, p: 0 });
  return l;
}
function hasLabel(d, c, i, name) {
  return d.wires.some((w) => {
    const ends = [w.a, w.b];
    const me = ends.find((e) => e.c === c.id && e.p === i), other = ends.find((e) => !(e.c === c.id && e.p === i));
    if (!me || !other || other.c == null) return false;
    const o = d.comps.find((x) => x.id === other.c);
    return o && ((o.type === 'netlabel' && String(o.props.name).toUpperCase() === String(name).toUpperCase()) || (o.type === 'ground' && isGndName(name)));
  });
}
function joinPins(d, pins, net, style = 'auto') {
  const made = [];
  if (pins.length < 2 && !net) fail('A connection needs at least two pins, or one pin and a net name.');
  const dist = (a, b) => { const [x1, y1] = pinPos(a.c, a.p), [x2, y2] = pinPos(b.c, b.p); return Math.abs(x1 - x2) + Math.abs(y1 - y2); };
  const useWire = style === 'wire' || (style === 'auto' && (!net || (pins.length === 2 && dist(pins[0], pins[1]) <= 160 && !isGndName(net))));
  if (useWire) {
    for (let k = 1; k < pins.length; k++) { addWire(d, { c: pins[k - 1].c.id, p: pins[k - 1].p }, { c: pins[k].c.id, p: pins[k].p }); made.push(`wire ${pinLabel(pins[k - 1].c, pins[k - 1].p)}–${pinLabel(pins[k].c, pins[k].p)}`); }
    // keep a meaningful net name visible (and addressable) with one label
    if (net && !/^(n|net)?[_$]?\d+$/i.test(net) && !pins.some((q) => hasLabel(d, q.c, q.p, net))) { labelPin(d, pins[0].c, pins[0].p, net); made.push(`${pinLabel(pins[0].c, pins[0].p)}→${net}`); }
    return made;
  }
  for (const q of pins) { if (hasLabel(d, q.c, q.p, net)) continue; labelPin(d, q.c, q.p, net); made.push(`${pinLabel(q.c, q.p)}→${isGndName(net) ? 'GND' : net}`); }
  return made;
}

// ---------------------------------------------------------------- reading the design
function netTable(app) {
  const N = app.nets(), d = app.doc, out = new Map();
  for (const c of d.comps) {
    const pins = getPins(c);
    for (let i = 0; i < pins.length; i++) {
      const id = N.pinNet(c.id, i); if (id == null) continue;
      if (!out.has(id)) out.set(id, { id, name: N.nets[id].name, gnd: !!N.nets[id].isGnd, pins: [], labels: [] });
      const e = out.get(id);
      if (c.type === 'netlabel' || c.type === 'rail') e.labels.push(c.type === 'rail' ? `rail ${c.props.name}${c.props.volts ? ' ' + c.props.volts + 'V' : ''}` : `label ${c.props.name}`);
      else if (c.type === 'ground') { if (!e.labels.includes('ground')) e.labels.push('ground'); }
      else e.pins.push(pinLabel(c, i));
    }
  }
  return out;
}
const PROP_SKIP = new Set(['gpio', 'duty']);
function compRecord(app, c, nets, full = true) {
  const N = app.nets();
  const r = { ref: c.ref, type: c.type };
  if (c.props.part) r.part = c.props.part;
  const props = {}, keys = new Set([...propDefs(c).map((o) => o.key), 'name', 'volts']);
  for (const [k, v] of Object.entries(c.props)) if (k !== 'part' && !PROP_SKIP.has(k) && keys.has(k) && v !== '' && v != null) props[k] = v;
  if (Object.keys(props).length) r.props = props;
  if (full) {
    r.at = [c.x, c.y]; if (c.rot) r.rot = c.rot; if (c.flip) r.flip = true;
    r.pins = getPins(c).map((p, i) => { const id = N.pinNet(c.id, i); const conn = N.connected(c.id, i); return `${p.name}${p.num != null ? '(' + p.num + ')' : ''}→${conn ? nets.get(id)?.name ?? '?' : 'unconnected'}`; });
  }
  if (c.type === 'ic') { const g = ICS[c.props.part]; if (g?.desc) r.desc = g.desc.slice(0, 140); }
  return r;
}
function designData(app, { detail = 'full', refs } = {}) {
  const d = app.doc, nets = netTable(app);
  let comps = d.comps.filter((c) => !TYPES[c.type]?.noRef);
  if (refs?.length) { const want = new Set(refs.map((x) => String(x).toUpperCase())); comps = comps.filter((c) => want.has(c.ref.toUpperCase())); }
  const full = detail !== 'summary';
  const out = { name: d.name, components: comps.map((c) => compRecord(app, c, nets, full)) };
  let netList = [...nets.values()].filter((n) => n.pins.length + n.labels.length > 0 && (n.pins.length > 1 || n.labels.length));
  if (refs?.length) { const want = new Set(comps.map((c) => c.ref)); netList = netList.filter((n) => n.pins.some((p) => want.has(p.split('.')[0]))); }
  out.nets = netList.map((n) => ({ name: n.name, ...(n.gnd ? { ground: true } : {}), pins: n.pins, ...(n.labels.length ? { via: [...new Set(n.labels)] } : {}) }));
  const single = [...nets.values()].filter((n) => n.pins.length === 1 && !n.labels.length).map((n) => n.pins[0]);
  if (full && single.length && !refs?.length) out.unconnected_pins = single.slice(0, 120);
  if (!refs?.length) {
    out.boards = (d.boards || []).map((b) => ({ id: b.id, name: b.name, type: b.type, parts: b.compIds.length }));
    out.pcbs = (d.pcbs || []).map((p) => ({ id: p.id, name: p.name, size_mm: [p.w, p.h], layers: p.layers, parts: p.compIds.length, tracks: p.tracks.length, vias: p.vias.length }));
    if (d.notes) out.notes = String(d.notes).slice(0, 4000);
    out.counts = { components: comps.length, wires: d.wires.length, labels: d.comps.filter((c) => c.type === 'netlabel').length };
  }
  return out;
}
function simData(app, refs) {
  app.runSim();
  const ck = app.ckt, out = {};
  if (!ck || !ck.op) return { ok: false, checks: app.visibleChecks().map((w) => ({ level: w.level, ref: w.ref, msg: w.msg })), note: 'The simulation did not converge or there is nothing to simulate (needs a source and a ground reference).' };
  const N = ck.nl, nets = netTable(app);
  out.ground_reference = N.implicitGnd ? 'implicit (negative terminal of the first source — add a ground symbol)' : 'GND';
  out.node_voltages = {};
  for (const n of nets.values()) if (!n.gnd && (n.pins.length || n.labels.length)) out.node_voltages[n.name] = r2(ck.V(n.id));
  const want = refs?.length ? new Set(refs.map((x) => String(x).toUpperCase())) : null;
  out.components = [];
  for (const e of ck.elems) {
    const c = e.c; if (TYPES[c.type]?.noRef) continue;
    if (want && !want.has(c.ref.toUpperCase())) continue;
    const I = ck.pinI?.get(c.id); if (!I) continue;
    const pins = getPins(c);
    let P = 0; const pi = {};
    pins.forEach((p, i) => { const v = ck.pinV(c.id, i); if (Number.isFinite(v) && Number.isFinite(I[i])) P += v * I[i]; pi[p.name] = r2(I[i]); });
    out.components.push({ ref: c.ref, pin_current_into_A: pi, power_W: r2(P) });
  }
  if (out.components.length > 80) { out.components = out.components.slice(0, 80); out.truncated = true; }
  out.checks = app.visibleChecks().map((w) => ({ level: w.level, ...(w.ref ? { ref: w.ref } : {}), msg: w.msg }));
  return out;
}

// ---------------------------------------------------------------- what is on screen
function appState(app) {
  const d = app.doc, N = app.nets();
  const view = isPcbOpen() ? 'pcb' : isBoardOpen() ? 'board' : isCourseOpen() ? 'course' : isReferenceOpen() ? 'reference' : !$('#modal').hidden ? 'dialog' : 'schematic';
  const st = { view, mode: app.mode, design: d.name, unsaved_changes: !!app.dirty, components: d.comps.filter((c) => !TYPES[c.type]?.noRef).length, wires: d.wires.length, live_voltages: !!app.simOn };
  if (view === 'pcb') st.pcb = $('#pcbView .bv-name')?.value || '';
  if (view === 'board') st.board = $('#boardView .bv-name')?.value || '';
  if (view === 'dialog') st.dialog = $('#modalTitle')?.textContent || '';
  if (view === 'reference') st.reference_heading = $('#refView h1, #refView h2, .ref-entry h1, .ref-entry h2')?.textContent || '';
  if (view === 'course') st.course_heading = $('.cv-body h1, .cv-body h2, #courseView h1, #courseView h2')?.textContent || '';
  const sel = [...app.sel.comps].map((id) => app.comp(id)).filter(Boolean);
  st.selection = { components: sel.map((c) => c.ref) };
  if (app.sel.net != null && N.nets[app.sel.net]) st.selection.net = N.nets[app.sel.net].name;
  if (app.sel.wire) { const w = d.wires.find((x) => x.id === app.sel.wire); if (w) st.selection.wire = describeWire(app, w); }
  const chk = app.visibleChecks();
  st.design_checks = { errors: chk.filter((w) => w.level === 'err').length, warnings: chk.filter((w) => w.level === 'warn').length };
  if (app.mode === 'build') st.build_progress = app.progress();
  if (app.mode === 'measure') st.probes = { red: probeDesc(app, app.probes.red), black: probeDesc(app, app.probes.black), function: app.meterFn };
  st.boards = (d.boards || []).length; st.pcbs = (d.pcbs || []).length;
  st.screen = `${innerWidth}×${innerHeight}${matchMedia('(pointer:coarse)').matches ? ' touch' : ''}`;
  return st;
}
function describeWire(app, w) {
  const d = app.doc, end = (e) => { if (e.j != null) return 'junction'; const c = app.comp(e.c); return c ? (TYPES[c.type]?.noRef ? (c.props.name || c.type) : pinLabel(c, e.p)) : '?'; };
  return `${end(w.a)} – ${end(w.b)}`;
}
function probeDesc(app, p) {
  if (!p) return null;
  if (p.kind === 'pin') { const c = app.comp(p.c); return c ? pinLabel(c, p.p) : null; }
  return p.kind;
}
const STYLE_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-family', 'font-weight', 'text-anchor', 'dominant-baseline', 'display', 'visibility', 'paint-order'];
async function svgElToJpeg(svg, maxSide = 1400) {
  const r = svg.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return null;
  const clone = svg.cloneNode(true);
  const src = svg.querySelectorAll('*'), dst = clone.querySelectorAll('*');
  for (let i = 0; i < src.length && i < 20000; i++) {
    const cs = getComputedStyle(src[i]);
    let s = '';
    for (const p of STYLE_PROPS) { const v = cs.getPropertyValue(p); if (v) s += `${p}:${v};`; }
    dst[i].setAttribute('style', s);
  }
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', r.width); clone.setAttribute('height', r.height);
  if (!clone.getAttribute('viewBox') && !svg.viewBox?.baseVal?.width) clone.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
  const bg = getComputedStyle(document.body).backgroundColor || '#fff';
  const xml = new XMLSerializer().serializeToString(clone);
  return rasterize(xml, r.width, r.height, maxSide, bg);
}
function rasterize(svgText, w, h, maxSide, bg = '#ffffff') {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(2, maxSide / Math.max(w, h));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      const g = cv.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      resolve({ data: cv.toDataURL('image/jpeg', 0.85).split(',')[1], w: cv.width, h: cv.height });
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
  });
}
function biggestSvg(root) {
  let best = null, area = 0;
  for (const s of root.querySelectorAll('svg')) { if (s.parentElement?.closest('svg')) continue; const r = s.getBoundingClientRect(); if (r.width * r.height > area) { area = r.width * r.height; best = s; } }
  return best;
}
async function viewScreen(app, target = 'auto') {
  const st = appState(app);
  const text = (el, title) => { const t = (el?.innerText || '').replace(/\n{3,}/g, '\n\n').trim(); return [{ type: 'text', text: `${title} (text view):\n${t.slice(0, 9000)}${t.length > 9000 ? '\n…(truncated)' : ''}` }]; };
  if (target === 'whole_design') {
    const vb = designBBox(app.doc) || { w: 200, h: 120 };
    const w = 1400, h = Math.max(200, Math.round((w * (vb.h + 74)) / (vb.w + 60)));
    const pic = await rasterize(designSvg(app.doc, { width: w }), w, Math.min(h, 2400), 1400);
    return pic ? [{ type: 'text', text: `Whole schematic of "${app.doc.name}" (${pic.w}×${pic.h}).` }, img(pic)] : [{ type: 'text', text: 'Could not render the design.' }];
  }
  let el = null, what = '';
  if ((target === 'auto' || target === 'layout') && isPcbOpen()) { el = biggestSvg($('#pcbView')); what = `PCB layout "${st.pcb}"`; }
  else if ((target === 'auto' || target === 'layout') && isBoardOpen()) { el = biggestSvg($('#boardView')); what = `Board layout "${st.board}"`; }
  else if (target === 'layout') return [{ type: 'text', text: 'No board or PCB layout is open.' }];
  else if (target === 'auto' && st.view === 'reference') return text($('#refView') || document.querySelector('[id*=ref]'), 'Reference');
  else if (target === 'auto' && st.view === 'course') return text($('#courseView') || $('.cv-body'), 'Course');
  else if (target === 'auto' && st.view === 'dialog') {
    const body = $('#modalBody'), out = text(body, `Dialog "${st.dialog}"`);
    const s = body && biggestSvg(body); if (s) { const p = await svgElToJpeg(s); if (p) out.push(img(p)); }
    return out;
  }
  if (!el) { el = $('#canvas'); what = `Schematic viewport (${app.mode} mode)`; }
  const pic = await svgElToJpeg(el);
  if (!pic) return [{ type: 'text', text: `Could not capture the ${what}.` }];
  const sel = st.selection.components.length ? ` Selected: ${st.selection.components.join(', ')}.` : '';
  return [{ type: 'text', text: `${what}, ${pic.w}×${pic.h} px.${sel}${el.id === 'canvas' ? ' Only the visible part of the schematic is shown; use target whole_design for all of it.' : ''}` }, img(pic)];
}
const img = (p) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.data } });

// ---------------------------------------------------------------- library & reference
function searchParts(q, cat, limit = 20) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const scored = [];
  for (const p of PALETTE) {
    if (cat && p.cat !== cat) continue;
    const desc = (p.part && (PARTS[p.part]?.desc || ICS[p.part]?.desc)) || TYPES[p.type]?.name || '';
    const hay = `${p.label} ${p.part || ''} ${p.type} ${p.cat} ${desc} ${p.kw || ''}`.toLowerCase(), flat = hay.replace(/[^a-z0-9]/g, '');
    let s = 0;
    for (const w of words) { const fw = w.replace(/[^a-z0-9]/g, ''); if (hay.includes(w)) s += 2; else if (fw && flat.includes(fw)) s += 1; else { s = -1; break; } }
    if (s < 0) continue;
    if ((p.part || p.label).toLowerCase() === String(q).toLowerCase()) s += 10;
    scored.push([s, { type: p.type, part: p.part || null, label: p.label, category: p.cat, desc: desc.slice(0, 160), ...(p.preset ? { preset_props: p.preset } : {}) }]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  return scored.slice(0, limit).map((x) => x[1]);
}
function partCard(app, { part, type, ref }) {
  let c;
  if (ref) c = byRef(app.doc, ref);
  else {
    const t = resolveType({ type, part });
    c = { id: 'tmp', type: t.type, ref: '?', x: 0, y: 0, rot: 0, props: defaultProps(t.type, t.part) };
  }
  const info = partInfo(c);
  const out = { title: info.title, type: c.type, desc: info.desc, package: info.pkg, pins: getPins(c).map((p) => ({ name: p.name, ...(p.num != null ? { num: p.num } : {}), ...(p.fn ? { fn: p.fn } : {}) })) };
  if (info.pinout) out.pinout = info.pinout.slice(0, 80);
  if (info.specs?.length) out.specs = info.specs;
  if (info.notes) out.notes = info.notes;
  out.properties = propDefs(c).map((o) => ({ key: o.key, label: o.label, default: o.default, ...(o.unit ? { unit: o.unit } : {}), ...(o.options ? { options: (typeof o.options === 'function' ? o.options() : o.options).slice(0, 40) } : {}) }));
  if (ref) out.current = c.props;
  return out;
}
async function refSearch(q, limit = 8) {
  const data = await referenceData();
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
  const sc = [];
  for (const e of data) {
    const f = e._f || {};
    let s = 0;
    for (const w of words) {
      if (f.title?.includes(w)) s += 6; if (f.aliases?.includes(w)) s += 4; if (f.parts?.includes(w)) s += 4; if (f.summary?.includes(w)) s += 3;
      if (Object.values(f).some((v) => typeof v === 'string' && v.includes(w))) s += 1;
    }
    if (s > 0) sc.push([s, { id: e.id, title: e.title, category: e.cat, summary: String(e.summary || '').slice(0, 240) }]);
  }
  sc.sort((a, b) => b[0] - a[0]);
  return sc.slice(0, limit).map((x) => x[1]);
}
async function refRead(id) {
  const data = await referenceData();
  const e = data.find((x) => x.id === id) || data.find((x) => x.title?.toLowerCase() === String(id).toLowerCase());
  if (!e) fail(`No reference entry "${id}" — use search_reference.`);
  const o = {};
  for (const [k, v] of Object.entries(e)) if (!k.startsWith('_') && v != null && v !== '') o[k] = v;
  const s = JSON.stringify(o);
  return s.length > 24000 ? s.slice(0, 24000) + '…(truncated)' : s;
}
async function courseData(mid, lesson) {
  const [a, b] = await Promise.all([import('../course/modules-a.js'), import('../course/modules-b.js')]);
  const mods = [...a.COURSE_A, ...b.COURSE_B].sort((x, y) => x.num - y.num);
  if (!mid) return mods.map((m) => ({ id: m.id, num: m.num, title: m.title, level: m.level, summary: m.summary, lessons: m.lessons.map((l) => ({ id: l.id, title: l.title })), project: m.project?.title }));
  const m = mods.find((x) => x.id === mid || String(x.num) === String(mid));
  if (!m) fail(`No course module "${mid}".`);
  if (!lesson) return { id: m.id, title: m.title, summary: m.summary, objectives: m.objectives, lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, keyIdeas: l.keyIdeas })), project: m.project && { title: m.project.title, brief: m.project.brief } };
  if (lesson === 'project') return m.project || fail('This module has no project.');
  const l = m.lessons.find((x) => x.id === lesson);
  if (!l) fail(`No lesson "${lesson}" in ${m.id}.`);
  return { id: l.id, title: l.title, sections: l.sections, keyIdeas: l.keyIdeas, widget: l.widget || null };
}

// ---------------------------------------------------------------- layouts
function findPcb(app, key) {
  const list = app.doc.pcbs || [];
  if (!list.length) fail('This design has no PCB yet — use create_layout {kind:"pcb"}.');
  if (!key) { const open = isPcbOpen() && $('#pcbView .bv-name')?.value; return list.find((p) => p.name === open) || (list.length === 1 ? list[0] : fail(`Several PCBs: ${list.map((p) => `${p.name} (${p.id})`).join(', ')} — say which.`)); }
  return list.find((p) => p.id === key || p.name.toLowerCase() === String(key).toLowerCase()) || fail(`No PCB "${key}". PCBs: ${list.map((p) => p.name).join(', ')}`);
}
function pcbReport(app, pcb) {
  const m = pcbModel(app.doc, pcb), cur = app.ckt ? netCurrents(m, app.ckt) : {}, drc = runDrc(m, pcb, cur);
  const iss = drc.issues;
  return {
    id: pcb.id, name: pcb.name, size_mm: [pcb.w, pcb.h], layers: pcb.layers, thickness_mm: pcb.thickness, rules: pcb.rules,
    parts: m.parts.map((p) => ({ ref: p.ref, at_mm: [r2(p.pl.x), r2(p.pl.y)], rot: p.pl.rot, side: p.pl.side })),
    tracks: pcb.tracks.length, vias: pcb.vias.length, pours: pcb.zones.filter((z) => z.kind === 'pour').map((z) => `${z.net} ${z.layer}`), keepouts: pcb.zones.filter((z) => z.kind !== 'pour').length,
    drc: { errors: iss.filter((x) => x.level === 'error').length, warnings: iss.filter((x) => x.level !== 'error').length, issues: iss.slice(0, 30).map((x) => `${x.level}: ${x.msg}`) },
  };
}
function withPcbClosed(app, pcb, fn) {
  const was = isPcbOpen();
  if (was) closePcb();
  try { return fn(); } finally { app.changed('pcb', { keepSheet: true }); if (was) openPcb(app, pcb.id); }
}

// ---------------------------------------------------------------- auto layout for build_circuit
function autoLayout(d, comps, nets, origin) {
  // order parts by connectivity: breadth-first from the most connected part
  const adj = new Map(comps.map((c) => [c, new Set()]));
  for (const n of nets) { if (isGndName(n.name)) continue; const cs = [...new Set(n.pins.map((q) => q.c))]; for (const a of cs) for (const b of cs) if (a !== b) adj.get(a)?.add(b); }
  const order = [], seen = new Set();
  const roots = [...comps].sort((a, b) => (adj.get(b).size - adj.get(a).size) || ((b.type === 'ic') - (a.type === 'ic')));
  for (const r of roots) {
    if (seen.has(r)) continue;
    const q = [r]; seen.add(r);
    while (q.length) { const c = q.shift(); order.push(c); for (const n of [...adj.get(c)].sort((a, b) => adj.get(b).size - adj.get(a).size)) if (!seen.has(n)) { seen.add(n); q.push(n); } }
  }
  const maxW = Math.max(900, Math.min(1600, 260 * Math.ceil(Math.sqrt(order.length + 1))));
  let x = origin[0], y = origin[1], rowH = 0;
  for (const c of order) {
    c.x = 0; c.y = 0;
    const b = compBBox(c), w = b.w + 150, h = b.h + 130;
    if (x - origin[0] + w > maxW && x > origin[0]) { x = origin[0]; y += rowH; rowH = 0; }
    c.x = snap(x + 75 - b.x, 20); c.y = snap(y + 65 - b.y, 20);
    x += w; rowH = Math.max(rowH, h);
  }
}

// ---------------------------------------------------------------- write operations
function addComponents(app, list) {
  const d = app.doc, warns = [], added = [];
  let [vx, vy] = app.editor.viewCenterWorld();
  for (const spec of list || []) {
    const c = makeFromSpec(d, spec, warns);
    d.comps.push(c);
    if (spec.x == null || spec.y == null) { freeSpot(d, c, vx, vy); vx = c.x + 40; }
    added.push(c);
  }
  return { added: added.map((c) => ({ ref: c.ref, type: c.type, ...(c.props.part ? { part: c.props.part } : {}), at: [c.x, c.y], pins: pinsList(c) })), warnings: warns, ids: added.map((c) => c.id) };
}
function buildCircuit(app, inp) {
  let d = app.doc;
  const warns = [];
  if (inp.replace) { d = newDesign(inp.name || 'New circuit'); }
  const ex = inp.replace ? null : designBBox(d);
  const origin = ex ? [snap(ex.x + ex.w + 200, 20), snap(ex.y, 20)] : [0, 0];
  const comps = [], byWant = new Map(), tmp = { ...d, comps: [...d.comps] };
  for (const spec of inp.components || []) {
    const c = makeFromSpec(tmp, spec, warns);
    tmp.comps.push(c); comps.push(c);
    if (spec.ref) byWant.set(String(spec.ref).toUpperCase(), c);
  }
  // resolve net pins against the new parts (by the refs the model asked for), falling back to existing parts
  const look = (spec) => {
    const s = String(spec).trim(), k = s.indexOf('.');
    if (k < 1) fail(`Pin "${spec}" must look like REF.PIN`);
    const ref = s.slice(0, k).toUpperCase();
    const c = byWant.get(ref) || comps.find((x) => x.ref.toUpperCase() === ref) || (!inp.replace && refMap(d).get(ref));
    if (!c) fail(`Net pin "${spec}": no component ${s.slice(0, k)} in this circuit.`);
    return { c, p: pinIndex(c, s.slice(k + 1)) };
  };
  const nets = (inp.nets || []).map((n) => ({ name: String(n.name || '').trim(), pins: (n.pins || []).map(look) }));
  const seenPin = new Map();
  for (const n of nets) for (const q of n.pins) { const k = q.c.ref + '.' + q.p; if (seenPin.has(k) && seenPin.get(k) !== n.name) warns.push(`${pinLabel(q.c, q.p)} is on two nets (${seenPin.get(k)}, ${n.name}) — they are now joined`); seenPin.set(k, n.name); }
  const specs = inp.components || [];
  const placed = comps.filter((c, k) => specs[k]?.x == null || specs[k]?.y == null);
  const fixed = comps.filter((c) => !placed.includes(c));
  for (const c of fixed) { c.x = snap(c.x + origin[0], 10); c.y = snap(c.y + origin[1], 10); }
  autoLayout(d, placed, nets, fixed.length ? [origin[0], Math.max(...fixed.map((c) => compBBox(c).y + compBBox(c).h)) + 120] : origin);
  if (inp.replace) { d.comps = []; }
  d.comps.push(...comps);
  let wires = 0, labels = 0;
  for (const n of nets) {
    const pins = n.pins.filter((q, i, a) => a.findIndex((z) => z.c === q.c && z.p === q.p) === i);
    if (!pins.length) continue;
    if (pins.length === 1 && !n.name) continue;
    const res = joinPins(d, pins, n.name || null, 'auto');
    for (const r of res) r.startsWith('wire') ? wires++ : labels++;
  }
  if (inp.notes) d.notes = (d.notes ? d.notes + '\n\n' : '') + inp.notes;
  cleanup(d);
  return { d, comps, warns, wires, labels };
}
function removeItems(app, inp) {
  const d = app.doc, removed = [], disc = [];
  const ids = new Set((inp.refs || []).map((r) => byRef(d, r).id));
  if (ids.size) {
    // labels/grounds that only hang on removed parts go too
    for (const c of d.comps) {
      if (!TYPES[c.type]?.noRef) continue;
      const ws = d.wires.filter((w) => w.a.c === c.id || w.b.c === c.id);
      if (ws.length && ws.every((w) => { const o = w.a.c === c.id ? w.b : w.a; return o.c != null && ids.has(o.c); })) ids.add(c.id);
    }
    for (const id of ids) { const c = app.comp(id); if (c && !TYPES[c.type]?.noRef) removed.push(c.ref); }
    removeComps(d, [...ids]);
  }
  for (const spec of inp.disconnect_pins || []) {
    const { c, p } = resolvePin(d, spec);
    const n0 = d.wires.length;
    d.wires = d.wires.filter((w) => !((w.a.c === c.id && w.a.p === p) || (w.b.c === c.id && w.b.p === p)));
    const dangling = d.comps.filter((x) => TYPES[x.type]?.noRef && !d.wires.some((w) => w.a.c === x.id || w.b.c === x.id));
    if (dangling.length) removeComps(d, dangling.map((x) => x.id));
    disc.push(`${spec} (${n0 - d.wires.length} wire${n0 - d.wires.length === 1 ? '' : 's'})`);
  }
  cleanup(d);
  return { removed, disconnected: disc };
}
function updateComponents(app, list) {
  const d = app.doc, done = [], warns = [];
  for (const u of list || []) {
    const c = byRef(d, u.ref);
    if (u.part) { const t = resolveType({ type: c.type, part: u.part }); if (t.type !== c.type) fail(`${u.part} is a ${t.type}, not a ${c.type} — remove ${c.ref} and add a new part instead.`); c.props.part = t.part; applyPartFill(c.type, c.props); }
    applyProps(c, u.props, warns);
    if (u.x != null) c.x = snap(u.x); if (u.y != null) c.y = snap(u.y);
    if (u.rot != null) c.rot = u.rot & 3; if (u.flip != null) c.flip = !!u.flip;
    if (u.new_ref) { if (refMap(d).has(String(u.new_ref).toUpperCase())) warns.push(`${u.new_ref} is taken`); else c.ref = String(u.new_ref); }
    done.push(c.ref);
  }
  return { updated: done, warnings: warns };
}
const DSTATE = { unchecked: 0, ok: 1, suspect: 2, fault: 3 };
function setBuildStatus(app, items) {
  const d = app.doc, out = [];
  for (const it of items || []) {
    let id;
    if (it.ref) id = byRef(d, it.ref).id;
    else if (it.wire) {
      const [a, b] = String(it.wire).split(/\s*[-–]\s*(?=[A-Za-z])/);
      const A = resolvePin(d, a), B = resolvePin(d, b);
      const w = d.wires.find((x) => (x.a.c === A.c.id && x.a.p === A.p && x.b.c === B.c.id && x.b.p === B.p) || (x.b.c === A.c.id && x.b.p === A.p && x.a.c === B.c.id && x.a.p === B.p));
      if (!w) fail(`No direct wire ${it.wire}.`);
      id = w.id;
    } else fail('Each item needs ref or wire.');
    const s = d.status[id] || (d.status[id] = {});
    if (it.placed != null) s.b = it.placed ? 1 : 0;
    if (it.state) s.d = DSTATE[it.state] ?? 0;
    if (it.note != null) s.note = it.note;
    out.push(it.ref || it.wire);
  }
  return out;
}

// ---------------------------------------------------------------- human summaries (approval cards)
export function describeCall(name, inp = {}) {
  const n = (a) => (a || []).length;
  const lst = (a, f, k = 6) => (a || []).slice(0, k).map(f).join(', ') + (n(a) > k ? ` +${n(a) - k} more` : '');
  const cs = (s) => `${s.ref || s.type}${s.part ? ' ' + s.part : ''}${s.props?.value ? ' ' + s.props.value : ''}`;
  switch (name) {
    case 'add_components': return `Add ${n(inp.components)} part${n(inp.components) === 1 ? '' : 's'}: ${lst(inp.components, cs)}`;
    case 'connect': return `Make ${n(inp.connections)} connection${n(inp.connections) === 1 ? '' : 's'}: ${lst(inp.connections, (c) => (c.net ? c.net + ': ' : '') + (c.pins || []).join('–'), 4)}`;
    case 'update_components': return `Change ${lst(inp.updates, (u) => u.ref + (u.props ? ' ' + Object.entries(u.props).map(([k, v]) => `${k}=${v}`).join(' ') : '') + (u.part ? ' → ' + u.part : ''))}`;
    case 'remove_items': return [n(inp.refs) ? `Delete ${inp.refs.join(', ')}` : '', n(inp.disconnect_pins) ? `Disconnect ${inp.disconnect_pins.join(', ')}` : ''].filter(Boolean).join('; ');
    case 'build_circuit': return `${inp.replace ? 'Start a new design' + (inp.name ? ` “${inp.name}”` : '') + ' and draw' : 'Draw'} a circuit with ${n(inp.components)} parts and ${n(inp.nets)} nets: ${lst(inp.components, cs, 8)}`;
    case 'new_design': return `Start a new empty design${inp.name ? ` “${inp.name}”` : ''} (replaces what is on screen)`;
    case 'load_example': return `Open example #${inp.index}${EXAMPLES[inp.index] ? ` “${EXAMPLES[inp.index].name}”` : ''} (replaces what is on screen)`;
    case 'insert_tool_circuit': return `Insert the ${inp.id} tool's circuit${inp.inputs ? ' with ' + Object.entries(inp.inputs).map(([k, v]) => `${k}=${v}`).join(', ') : ''}`;
    case 'create_custom_part': return `Save custom part “${inp.name}” to your library${inp.add_to_design ? ' and place it' : ''}`;
    case 'create_layout': return `Create a ${inp.kind === 'pcb' ? 'PCB' : 'breadboard/perfboard'} layout${inp.name ? ` “${inp.name}”` : ''} from ${n(inp.refs) ? inp.refs.join(', ') : 'all physical parts'}`;
    case 'pcb_action': return `PCB: ${inp.action}${inp.layer ? ' ' + inp.layer : ''}${inp.width_mm ? ` ${inp.width_mm}×${inp.height_mm} mm` : ''}`;
    case 'set_build_status': return `Update build/debug status of ${lst(inp.items, (i) => (i.ref || i.wire) + (i.state ? ' → ' + i.state : '') + (i.placed != null ? (i.placed ? ' placed' : ' not placed') : ''))}`;
    case 'update_notes': return `${inp.mode === 'replace' ? 'Replace' : 'Add to'} the design notes`;
    default: return name;
  }
}

// ---------------------------------------------------------------- the bridge
/**
 * hooks: { mode(): 'reference'|'collaborate'|'build', approve(name, summary, input) → Promise<{ok, note}>, ask(q, options, multi) → Promise<string>, onChange?() }
 * run() returns { content: string | blocks[], isError?, changed?: bool, summary }
 */
export function createBridge(app, hooks) {
  const J = (o) => JSON.stringify(o, null, 0);
  const write = async (name, input, fn) => {
    const mode = hooks.mode();
    let summary = describeCall(name, input);
    if (mode === 'reference') return { content: `Not done: the agent is in Reference mode, which is read-only. Describe the change (“${summary}”) for the user to make, or suggest they switch to Collaborate or Build mode.`, isError: true, summary };
    // replacing the whole design cannot be undone: always ask when there is unsaved work
    const replaces = name === 'new_design' || name === 'load_example' || (name === 'build_circuit' && input.replace);
    const risky = replaces && app.dirty && app.doc.comps.length > 0;
    if (risky) summary += ' — ⚠ the current design has unsaved changes that will be lost (save it from Files first to keep it)';
    if (mode === 'collaborate' || risky) {
      const a = await hooks.approve(name, summary, input);
      if (!a.ok) return { content: `The user declined this change${a.note ? ': ' + a.note : ''}. Do not retry it unchanged; ask what they would like instead.`, isError: true, summary, declined: true };
    }
    app.checkpoint();
    try {
      const r = await fn();
      hooks.onChange?.();
      return { content: typeof r === 'string' ? r : J(r), changed: true, summary };
    } catch (e) {
      app.cancelCheckpoint?.();
      throw e;
    }
  };
  const ensureSchematic = () => { closeReference(); closeCourse(); if (isBoardOpen()) closeBoard(); if (isPcbOpen()) closePcb(); if (!$('#modal').hidden) app.closeModal(); };

  const H = {
    get_app_state: () => appState(app),
    get_design: (i) => designData(app, i),
    simulate: (i) => simData(app, i.refs),
    view_screen: (i) => viewScreen(app, i.target),
    search_parts: (i) => { const r = searchParts(i.query, i.category, Math.min(60, i.limit || 20)); return r.length ? r : `Nothing matches “${i.query}”. Try fewer or more general words, a generic type (resistor, npn, nmos, opamp, ic "Generic IC"), or create_custom_part.`; },
    get_part_info: (i) => partCard(app, i),
    search_reference: async (i) => { const r = await refSearch(i.query, Math.min(25, i.limit || 8)); return r.length ? r : `No reference entries match “${i.query}”.`; },
    read_reference: (i) => refRead(i.id),
    list_tools: () => calcSpecs(),
    run_tool: (i) => runCalc(app, i.id, i.inputs || {}),
    list_examples: () => EXAMPLES.map((e, k) => ({ index: k, name: e.name, desc: e.desc })),
    list_course: (i) => courseData(i.module, i.lesson),
    get_layouts: (i) => {
      const d = app.doc;
      if (i.id) {
        const b = (d.boards || []).find((x) => x.id === i.id || x.name.toLowerCase() === String(i.id).toLowerCase());
        if (b) return { id: b.id, name: b.name, type: b.type, columns: b.cols, parts: b.compIds.map((id) => app.comp(id)?.ref).filter(Boolean), objective: b.objective };
        return pcbReport(app, findPcb(app, i.id));
      }
      return { boards: (d.boards || []).map((b) => ({ id: b.id, name: b.name, type: b.type, parts: b.compIds.map((id) => app.comp(id)?.ref).filter(Boolean) })), pcbs: (d.pcbs || []).map((p) => pcbReport(app, p)) };
    },
    navigate: async (i) => {
      switch (i.target) {
        case 'schematic': ensureSchematic(); return 'Showing the schematic.';
        case 'fit': ensureSchematic(); app.editor.fit(); return 'Schematic fitted to the screen.';
        case 'mode': ensureSchematic(); app.setMode(i.mode || 'edit'); return `Mode: ${app.mode}.`;
        case 'tool': if (!calcSpecs().some((c) => c.id === i.id)) fail(`No tool "${i.id}" — list_tools.`); closeReference(); closeCourse(); openTools(app, i.id); return `Opened the ${i.id} tool.`;
        case 'reference': { const data = await referenceData(); if (i.id && !data.some((e) => e.id === i.id)) fail(`No reference entry "${i.id}".`); app.openReference(i.id); return i.id ? `Opened reference “${data.find((e) => e.id === i.id).title}”.` : 'Opened the reference library.'; }
        case 'course': app.openCourse(i.id, i.lesson); return 'Opened the course.';
        case 'board': { const b = (app.doc.boards || []).find((x) => x.id === i.id || x.name.toLowerCase() === String(i.id || '').toLowerCase()) || (app.doc.boards || [])[0]; if (!b) fail('No boards in this design.'); closeReference(); closeCourse(); if (isPcbOpen()) closePcb(); openBoard(app, b.id); return `Opened board “${b.name}”.`; }
        case 'pcb': { const p = findPcb(app, i.id); closeReference(); closeCourse(); if (isBoardOpen()) closeBoard(); openPcb(app, p.id); return `Opened PCB “${p.name}”.`; }
        case 'parts': ensureSchematic(); app.openParts(); return 'Opened the parts drawer.';
        default: fail('Unknown target.');
      }
    },
    highlight: (i) => {
      ensureSchematic();
      const ids = (i.refs || []).map((r) => byRef(app.doc, r).id);
      let net = null;
      if (i.net) { const N = app.nets(); net = N.nets.findIndex((n) => n.name.toUpperCase() === String(i.net).toUpperCase()); if (net < 0) fail(`No net "${i.net}". Nets: ${N.nets.map((n) => n.name).slice(0, 50).join(', ')}`); }
      app.select({ comps: ids, net: net >= 0 ? net : null });
      const pts = ids.map((id) => compBBox(app.comp(id)));
      if (net != null && net >= 0) for (const w of app.doc.wires) if (app.nets().endNet(w.a) === net) { const p = wirePoints(app.doc, w); if (p) pts.push({ x: p[0][0], y: p[0][1], w: 0, h: 0 }); }
      if (pts.length) {
        const x0 = Math.min(...pts.map((b) => b.x)), y0 = Math.min(...pts.map((b) => b.y)), x1 = Math.max(...pts.map((b) => b.x + b.w)), y1 = Math.max(...pts.map((b) => b.y + b.h));
        app.editor.centerOn((x0 + x1) / 2, (y0 + y1) / 2);
      }
      if (ids.length === 1) { app.flash = ids[0]; app.editor.render(); setTimeout(() => { app.flash = null; app.editor.render(); }, 1600); }
      return `Highlighted ${[...(i.refs || []), i.net ? 'net ' + i.net : ''].filter(Boolean).join(', ')}.`;
    },
    ask_user: async (i) => { const a = await hooks.ask(i.question, (i.options || []).slice(0, 6), !!i.multi); return `The user answered: ${a}`; },

    add_components: (i) => write('add_components', i, () => { ensureSchematic(); const r = addComponents(app, i.components); app.changed('add'); app.select({ comps: r.ids }); delete r.ids; return r; }),
    connect: (i) => write('connect', i, () => {
      const d = app.doc, made = [];
      for (const cn of i.connections || []) made.push(...joinPins(d, (cn.pins || []).map((p) => resolvePin(d, p)), cn.net ? String(cn.net).trim() : null, cn.style || 'auto'));
      cleanup(d); app.changed('wire');
      return { made };
    }),
    update_components: (i) => write('update_components', i, () => { const r = updateComponents(app, i.updates); app.changed('prop'); return r; }),
    remove_items: (i) => write('remove_items', i, () => { const r = removeItems(app, i); app.select({}); app.changed('delete'); return r; }),
    build_circuit: (i) => write('build_circuit', i, () => {
      ensureSchematic();
      const r = buildCircuit(app, i);
      if (i.replace) { r.d.notes = r.d.notes || ''; app._setDoc(r.d); app.dirty = true; app._updateTitle?.(); }
      else { app.changed('insert'); app.select({ comps: r.comps.map((c) => c.id) }); }
      setTimeout(() => (i.replace ? app.editor.fit() : (() => { const b = r.comps.map(compBBox); if (b.length) app.editor.centerOn((Math.min(...b.map((q) => q.x)) + Math.max(...b.map((q) => q.x + q.w))) / 2, (Math.min(...b.map((q) => q.y)) + Math.max(...b.map((q) => q.y + q.h))) / 2); })()), 60);
      const chk = (app.runSim(), app.visibleChecks());
      return { parts: r.comps.map((c) => `${c.ref}${c.props.part ? ' ' + c.props.part : ''}`), wires: r.wires, labels: r.labels, warnings: r.warns, design_checks: chk.slice(0, 20).map((w) => `${w.level}: ${w.ref ? w.ref + ' ' : ''}${w.msg}`), tip: 'Use view_screen to look at the result and update_components (x, y, rot) to tidy positions if needed.' };
    }),
    new_design: (i) => write('new_design', i, () => { ensureSchematic(); app._setDoc(newDesign(i.name || 'Untitled circuit')); return `New design “${app.doc.name}”.`; }),
    load_example: (i) => write('load_example', i, () => { const ex = EXAMPLES[i.index]; if (!ex) fail(`No example #${i.index}.`); ensureSchematic(); const was = app.dirty; app.dirty = false; try { app.loadExample(i.index); } finally { if (!ex.file) app.dirty = was || app.dirty; } return `Opened example “${ex.name}”.`; }),
    insert_tool_circuit: (i) => write('insert_tool_circuit', i, () => { ensureSchematic(); const run = i.inputs ? runCalc(app, i.id, i.inputs) : null; if (run?.inputErrors) fail('Input problems: ' + run.inputErrors.join('; ')); app.cancelCheckpoint?.(); const refs = insertCalc(app, i.id); return { inserted: refs, note: 'Measurement probes were placed on the input/output.' }; }),
    create_custom_part: (i) => write('create_custom_part', i, async () => {
      if (ICS[i.name] && !ICS[i.name].custom) fail(`“${i.name}” is a built-in part name — choose another.`);
      const def = { name: i.name, cat: i.category || (i.is_mcu ? 'MCU boards' : 'ICs'), desc: i.description || '', layout: i.layout, isMcu: !!i.is_mcu, vlogic: i.logic_volts ?? 3.3, railPin: i.supply_pin || (i.is_mcu ? '3V3' : 'VCC'), gndPin: i.ground_pin || 'GND', loadmA: i.load_mA || 0, specs: i.specs || [], notes: i.notes || '' };
      if (i.layout === 'dip') { const pins = (i.pins || []).map((p) => [p.name, p.fn || (/^(GND|VSS)$/i.test(p.name) ? 'gnd' : /^(VCC|VDD|VIN|5V|3V3)$/i.test(p.name) ? 'pwr' : 'io')]); if (!pins.length) fail('A dip part needs pins.'); if (pins.length % 2) pins.push(['NC', 'nc']); def.pins = pins; def.pkg = `custom ${pins.length}-pin`; }
      else { def.left = i.left || []; def.right = i.right || []; if (!def.left.length && !def.right.length) fail('A header part needs left and/or right pins.'); def.pkg = 'custom header'; if (i.is_mcu) def.vinPin = '5V'; }
      registerCustomPart(def);
      await saveList();
      let placed = null;
      if (i.add_to_design) { const r = addComponents(app, [{ type: 'ic', part: i.name }]); placed = r.added[0]; app.select({ comps: r.ids }); }
      app.changed('prop');
      return { saved: i.name, placed, pins: placed?.pins };
    }),
    create_layout: (i) => write('create_layout', i, () => {
      const d = app.doc;
      let ids = (i.refs?.length ? i.refs.map((r) => byRef(d, r).id) : d.comps.map((c) => c.id));
      if (i.kind === 'pcb') {
        ids = ids.filter((id) => onPcb(app.comp(id)));
        if (!ids.length) fail('No physical parts to put on a PCB.');
        app.cancelCheckpoint?.();
        const p = newPcbFrom(app, ids, { name: i.name, w: i.width_mm, h: i.height_mm });
        app.changed('pcb');
        if (i.open !== false) { closeReference(); closeCourse(); if (isBoardOpen()) closeBoard(); openPcb(app, p.id); }
        return pcbReport(app, p);
      }
      ids = ids.filter((id) => PHYSICAL(app.comp(id)));
      if (!ids.length) fail('No physical parts to put on a board.');
      d.boards ||= [];
      for (const b of d.boards) b.compIds = b.compIds.filter((id) => !ids.includes(id));
      const b = newBoard(d, ids, i.name);
      if (i.board_type && BOARD_TYPES[i.board_type]) b.type = i.board_type;
      if (ids.length <= 6) b.cols = 30;
      d.boards.push(b);
      app.changed('board');
      if (i.open !== false) { closeReference(); closeCourse(); if (isPcbOpen()) closePcb(); openBoard(app, b.id); }
      return { id: b.id, name: b.name, type: b.type, parts: ids.map((id) => app.comp(id).ref), note: 'The board view lays the parts out and lists jumpers and build steps; the user can press Optimize there.' };
    }),
    pcb_action: (i) => {
      const pcb = findPcb(app, i.pcb);
      if (i.action === 'drc') return pcbReport(app, pcb);
      return write('pcb_action', i, () => withPcbClosed(app, pcb, () => {
        const m = pcbModel(app.doc, pcb);
        const cur = app.ckt ? netCurrents(m, app.ckt) : {};
        let msg = '';
        switch (i.action) {
          case 'autoplace': autoPlace(m, pcb); msg = 'Parts auto-placed.'; break;
          case 'autoroute': { const r = autoRoute(m, pcb, cur); msg = `Auto-route: ${r.routed} of ${r.jobs} connections routed${r.failed ? `, ${r.failed} failed` : ''}.`; break; }
          case 'pour_gnd': { const L = i.layer || 'B'; pcb.zones = pcb.zones.filter((z) => !(z.kind === 'pour' && z.net === 'GND' && (L === 'both' || z.layer === L))); for (const l of L === 'both' ? ['F', 'B'] : [L]) pcb.zones.push({ id: uid('z'), kind: 'pour', layer: l, net: 'GND' }); msg = `GND pour on ${L}.`; break; }
          case 'remove_pours': pcb.zones = pcb.zones.filter((z) => z.kind !== 'pour'); msg = 'Pours removed.'; break;
          case 'stitch': msg = `${stitchVias(m, pcb, 3)} stitching vias added.`; break;
          case 'resize': if (!(i.width_mm > 3 && i.height_mm > 3)) fail('Give width_mm and height_mm.'); pcb.w = +i.width_mm; pcb.h = +i.height_mm; legalize(pcbModel(app.doc, pcb), pcb); msg = `Board is now ${pcb.w}×${pcb.h} mm.`; break;
          case 'set_rules': if (i.layers) pcb.layers = i.layers; if (i.track_mm) pcb.rules.track = i.track_mm; if (i.clearance_mm) pcb.rules.clearance = i.clearance_mm; msg = 'Rules updated.'; break;
          default: fail('Unknown action.');
        }
        return { result: msg, ...pcbReport(app, pcb) };
      }));
    },
    set_build_status: (i) => write('set_build_status', i, () => { const r = setBuildStatus(app, i.items); app.changed('status', { noDirty: false }); return `Updated ${r.join(', ')}.`; }),
    update_notes: (i) => write('update_notes', i, () => { const d = app.doc; d.notes = i.mode === 'replace' ? i.text : (d.notes ? d.notes + '\n\n' : '') + i.text; app.dirty = true; app.saveSession(); app.renderSheet(); return 'Notes saved.'; }),
  };

  return {
    has: (name) => !!H[name],
    async run(name, input) {
      const fn = H[name];
      if (!fn) return { content: `Unknown tool ${name}`, isError: true };
      try {
        const r = await fn(input || {});
        if (r && typeof r === 'object' && 'content' in r && ('summary' in r || 'isError' in r)) return r;
        if (Array.isArray(r) && r.length && r.every((b) => (b.type === 'text' && typeof b.text === 'string') || (b.type === 'image' && b.source))) return { content: r };
        return { content: typeof r === 'string' ? r : J(r) };
      } catch (e) {
        if (!(e instanceof ToolError)) console.error('agent tool', name, e);
        return { content: e instanceof ToolError ? e.message : `Tool failed: ${e.message}`, isError: true };
      }
    },
  };
}

/** Lightweight schema check for a parsed tool input (eager streaming can truncate). */
export function validateInput(def, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'input must be an object';
  const sc = def.input_schema;
  for (const k of sc.required || []) if (input[k] == null) return `missing required "${k}"`;
  for (const [k, v] of Object.entries(input)) {
    const p = sc.properties[k];
    if (!p) return `unknown field "${k}"`;
    const t = p.type;
    if (t === 'array' && !Array.isArray(v)) return `"${k}" must be an array`;
    if (t === 'string' && typeof v !== 'string') return `"${k}" must be a string`;
    if ((t === 'number' || t === 'integer') && typeof v !== 'number') return `"${k}" must be a number`;
    if (t === 'boolean' && typeof v !== 'boolean') return `"${k}" must be true/false`;
    if (t === 'object' && (typeof v !== 'object' || Array.isArray(v))) return `"${k}" must be an object`;
    if (p.enum && !p.enum.includes(v)) return `"${k}" must be one of ${p.enum.join(', ')}`;
  }
  return null;
}
export { fmt };
