// Build agent panel: chat, approvals, questions, settings and history. Docked on the right on wide
// screens (the app stays usable beside it); a full-screen sheet that can be minimised on phones.
import { icon } from '../icons.js';
import { Agent, MODELS, EFFORTS, modelCaps, newConversation } from './agent.js';
import { describeCall } from './tools.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const WIDE = () => matchMedia('(min-width: 900px)').matches;
const TOOL_LABEL = {
  get_app_state: 'Checked what is on screen', get_design: 'Read the design', simulate: 'Ran the simulation', view_screen: 'Looked at the screen', search_parts: 'Searched the parts library',
  get_part_info: 'Read a part card', search_reference: 'Searched the reference', read_reference: 'Read a reference entry', list_tools: 'Listed the tools', run_tool: 'Ran a calculator',
  list_examples: 'Listed examples', list_course: 'Read the course', get_layouts: 'Read the layouts', navigate: 'Moved your view', highlight: 'Highlighted', ask_user: 'Asked you',
};

let A = null, root = null, appRef = null;
const V = { view: 'chat', live: null, pending: [], tools: new Map(), autoApprove: false, minimized: false };

export async function initAgent(app) {
  appRef = app;
  A = new Agent(app, {
    approve: (name, summary, input) => approveCard(name, summary, input),
    ask: (q, opts, multi) => askCard(q, opts, multi),
    onBlockStart: (b, i) => { if (!V.live) V.live = { blocks: [] }; V.live.blocks[i] = { type: b.type, text: b.text || b.thinking || '', name: b.name, input: b.input }; renderLive(); },
    onStream: (kind, t, i) => { if (!V.live) V.live = { blocks: [] }; const b = V.live.blocks[i] || (V.live.blocks[i] = { type: kind, text: '' }); b.text += t; renderLiveSoon(); },
    onUpdate: () => { V.live = null; if (root && !root.hidden && V.view === 'chat') renderMessages(); },
    onNotice: (t, level) => notice(t, level),
    onBusy: (b) => { if (!b) V.autoApprove = false; syncBusy(); },
    onTool: (e) => { V.tools.set(e.id, e); if (e.phase === 'start') renderLive(); },
  });
  await A.load();
  const btn = $('#btnAgent');
  if (btn) { btn.innerHTML = icon('spark'); btn.onclick = () => toggle(); }
  window.addEventListener('online', syncBusy); window.addEventListener('offline', syncBusy);
  window.addEventListener('resize', () => { if (root && !root.hidden) dock(); });
}
export const agent = () => A;
export function isAgentOpen() { return !!root && !root.hidden; }

export function toggle(force) {
  build();
  const show = force ?? root.hidden;
  root.hidden = !show;
  V.minimized = false;
  root.classList.remove('min');
  $('#btnAgent')?.classList.toggle('on', show);
  dock();
  if (show) { V.view = A.settings.apiKey ? 'chat' : 'settings'; render(); setTimeout(() => { if (matchMedia('(pointer:fine)').matches) $('#agText')?.focus(); }, 50); }
}
function dock() {
  const docked = !!root && !root.hidden && WIDE();
  document.body.classList.toggle('agent-docked', docked);
  document.body.classList.toggle('agent-sheet', !!root && !root.hidden && !WIDE() && !V.minimized);
  requestAnimationFrame(() => appRef.render?.());
}
function minimize(on) { V.minimized = on; root.classList.toggle('min', on); dock(); }

// ---------------------------------------------------------------- skeleton
function build() {
  if (root) return;
  root = document.createElement('aside');
  root.id = 'agentPanel';
  root.hidden = true;
  root.setAttribute('aria-label', 'Build agent');
  root.innerHTML = `
    <header class="ag-top">
      <div class="ag-title">${icon('spark')}<b>Agent</b></div>
      <div class="seg ag-mode" role="tablist" aria-label="Agent mode">
        <button data-m="reference" title="Reference: read-only advice, reviews and explanations">Reference</button>
        <button data-m="collaborate" title="Collaborate: the agent proposes changes and you approve each one">Collaborate</button>
        <button data-m="build" title="Build: the agent makes changes directly (you can still undo)">Build</button>
      </div>
      <div class="ag-btns">
        <button class="ib" data-a="history" title="Chats" aria-label="Chats">${icon('file')}</button>
        <button class="ib" data-a="new" title="New chat" aria-label="New chat">${icon('plus')}</button>
        <button class="ib" data-a="settings" title="Agent settings" aria-label="Settings">${icon('toggle')}</button>
        <button class="ib ag-minbtn" data-a="min" title="Minimise (see the app)" aria-label="Minimise">▾</button>
        <button class="ib" data-a="close" title="Close" aria-label="Close">${icon('x')}</button>
      </div>
    </header>
    <div class="ag-banner" hidden></div>
    <div class="ag-body"></div>
    <footer class="ag-foot">
      <div class="ag-atts"></div>
      <div class="ag-compose">
        <button class="ib" data-a="attach" title="Attach photos (circuit, board, sketch, datasheet)" aria-label="Attach photo">${icon('image')}</button>
        <button class="ib ag-scr" data-a="screen" title="Attach the current view to the next message" aria-label="Attach view">${icon('fit')}</button>
        <textarea id="agText" rows="1" placeholder="Ask, describe a project, or attach a photo…" autocomplete="off" spellcheck="true"></textarea>
        <button class="btn pri ag-send" data-a="send" aria-label="Send">Send</button>
      </div>
      <input type="file" id="agFile" accept="image/*" multiple hidden>
    </footer>
    <button class="ag-pill" data-a="restore">${icon('spark')}<span>Agent</span></button>`;
  document.body.appendChild(root);
  root.addEventListener('click', onClick);
  const ta = $('#agText', root);
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } });
  $('#agFile', root).addEventListener('change', async (e) => { for (const f of e.target.files) await addImage(f); e.target.value = ''; });
  ta.addEventListener('paste', async (e) => { for (const it of e.clipboardData?.items || []) if (it.type.startsWith('image/')) { e.preventDefault(); await addImage(it.getAsFile()); } });
}
const ATT = { images: [], screen: false };
async function addImage(file) {
  if (!file) return;
  try { ATT.images.push(await shrink(file)); } catch { appRef.toast('Could not read that image'); }
  renderAtts();
}
/** Downscale to ≤1568 px (the model's useful maximum) and re-encode as JPEG. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve({ media_type: 'image/jpeg', data: cv.toDataURL('image/jpeg', 0.86).split(',')[1], name: file.name });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
function renderAtts() {
  const el = $('.ag-atts', root);
  el.innerHTML = ATT.images.map((im, i) => `<span class="ag-att"><img src="data:${im.media_type};base64,${im.data}" alt=""><button data-rm="${i}" aria-label="Remove">×</button></span>`).join('') + (ATT.screen ? `<span class="ag-att ag-chipatt">${icon('fit')} current view<button data-a="screen" aria-label="Remove">×</button></span>` : '');
  el.hidden = !ATT.images.length && !ATT.screen;
  $('.ag-scr', root).classList.toggle('on', ATT.screen);
}

async function onClick(e) {
  const rm = e.target.closest('[data-rm]'); if (rm) { ATT.images.splice(+rm.dataset.rm, 1); renderAtts(); return; }
  const m = e.target.closest('[data-m]'); if (m) { A.settings.mode = m.dataset.m; A.saveSettings(); syncMode(); appRef.toast(`Agent mode: ${m.textContent}`); return; }
  const lk = e.target.closest('[data-go]'); if (lk) { const [k, id] = lk.dataset.go.split(':'); if (k === 'ref') appRef.openReference(id); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  switch (b.dataset.a) {
    case 'close': toggle(false); break;
    case 'min': minimize(true); break;
    case 'restore': minimize(false); break;
    case 'new': if (A.busy) { appRef.toast('Stop the agent first'); return; } A.newChat(); V.view = 'chat'; render(); break;
    case 'history': V.view = V.view === 'history' ? 'chat' : 'history'; render(); break;
    case 'settings': V.view = V.view === 'settings' ? 'chat' : 'settings'; render(); break;
    case 'attach': $('#agFile', root).click(); break;
    case 'screen': ATT.screen = !ATT.screen; renderAtts(); break;
    case 'send': if (A.busy) A.stop(); else send(); break;
    case 'example': $('#agText', root).value = b.dataset.t; $('#agText', root).focus(); break;
  }
}

async function send() {
  const ta = $('#agText', root);
  const text = ta.value.trim();
  if (!text && !ATT.images.length) return;
  if (!A.settings.apiKey) { V.view = 'settings'; render(); notice('Add your API key first.', 'warn'); return; }
  if (!navigator.onLine) { notice('You are offline — the agent needs an internet connection.', 'err'); return; }
  const imgs = ATT.images.splice(0), screen = ATT.screen; ATT.screen = false;
  ta.value = ''; ta.style.height = 'auto'; renderAtts();
  V.view = 'chat'; render();
  await A.send(text || (imgs.length ? 'Please look at the attached image(s).' : ''), imgs, { attachScreen: screen || A.settings.autoScreen });
}

// ---------------------------------------------------------------- rendering
function render() {
  if (!root) return;
  syncMode(); syncBusy();
  root.querySelectorAll('[data-a=history],[data-a=settings]').forEach((x) => x.classList.toggle('on', x.dataset.a === V.view));
  $('.ag-foot', root).hidden = V.view !== 'chat';
  if (V.view === 'settings') return renderSettings();
  if (V.view === 'history') return renderHistory();
  renderMessages();
}
function syncMode() { root?.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === A.settings.mode)); }
function syncBusy() {
  if (!root) return;
  const s = $('.ag-send', root); s.textContent = A.busy ? 'Stop' : 'Send'; s.classList.toggle('danger', A.busy); s.classList.toggle('pri', !A.busy);
  root.classList.toggle('busy', A.busy);
  const bn = $('.ag-banner', root);
  bn.hidden = navigator.onLine;
  bn.textContent = 'Offline — the agent needs an internet connection. The rest of the app works offline.';
  const pill = $('.ag-pill span', root); if (pill) pill.textContent = A.busy ? 'Agent working…' : V.pending.length ? 'Agent needs you' : 'Agent';
}
function notice(t, level = 'info') {
  if (!root) return;
  const body = $('.ag-body', root);
  const el = document.createElement('div');
  el.className = 'ag-notice ' + level; el.textContent = t;
  body.appendChild(el);
  scrollEnd();
  if (level === 'err' || level === 'warn') A.conv._notices = [...(A.conv._notices || []), { t, level, at: A.conv.messages.length }].slice(-10);
}
const scrollEnd = () => { const b = $('.ag-body', root); if (b) requestAnimationFrame(() => { b.scrollTop = b.scrollHeight; }); };

function welcome() {
  const ex = [
    'Design a 5 V → 3.3 V supply for an ESP32-S3 with a LiPo and USB-C charging. Ask me anything you need first.',
    'Review my current design and tell me what could fail.',
    'Turn this photo of a circuit into a schematic I can edit.',
    'Help me move this circuit onto a breadboard, step by step.',
    'My LED does not light — help me troubleshoot it with a multimeter.',
    'Lay out a PCB for this design and fix the DRC errors.',
  ];
  return `<div class="ag-welcome"><h3>${icon('spark')} Workbench Agent</h3><p>An electronics engineer that can see and use the whole app: your schematic, parts library, Tools, Reference, boards and PCBs. Describe a project, point at something on screen, or attach a photo of a circuit.</p>
  <p class="hint"><b>Reference</b> only advises · <b>Collaborate</b> asks before each change · <b>Build</b> works directly. Every change can be undone with the app's Undo button.</p>
  <div class="ag-ex">${ex.map((t) => `<button class="chip" data-a="example" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`;
}

function renderMessages() {
  const body = $('.ag-body', root);
  const c = A.conv;
  if (!c.messages.length && !V.live) { body.innerHTML = welcome(); usageLine(); return; }
  const results = new Map();
  for (const m of c.messages) if (m.role === 'user' && Array.isArray(m.content)) for (const b of m.content) if (b.type === 'tool_result') results.set(b.tool_use_id, b);
  let h = '';
  const notes = c._notices || [];
  const noteAt = (k) => notes.filter((n) => n.at === k).map((n) => `<div class="ag-notice ${n.level}">${esc(n.t)}</div>`).join('');
  h += noteAt(0);
  c.messages.forEach((m, k) => { h += (m.role === 'user' ? userMsg(m) : asstMsg(m.content, results)) + noteAt(k + 1); });
  h += notes.filter((n) => n.at > c.messages.length).map((n) => `<div class="ag-notice ${n.level}">${esc(n.t)}</div>`).join('');
  body.innerHTML = h + '<div class="ag-live"></div><div class="ag-pending"></div>';
  wireImgs(body);
  renderLive();
  for (const p of V.pending) body.querySelector('.ag-pending').appendChild(p.el);
  usageLine();
  scrollEnd();
}
function usageLine() {
  const U = A.conv.usage;
  let el = $('.ag-usage', root);
  if (!el) { el = document.createElement('div'); el.className = 'ag-usage'; $('.ag-foot', root).appendChild(el); }
  el.textContent = U.cost > 0 ? `${MODELS.find((m) => m.id === A.modelId)?.name || A.modelId} · this chat ≈ $${U.cost < 0.01 ? U.cost.toFixed(4) : U.cost.toFixed(2)} · context ${Math.round(U.lastContext / 1000)}k tokens${U.lastContext > 500000 ? ' — consider a new chat' : ''}` : `${MODELS.find((m) => m.id === A.modelId)?.name || A.modelId} · ${A.settings.effort} effort${A.conv.web ? ' · web on' : ''}`;
}
function userMsg(m) {
  if (typeof m.content === 'string') return `<div class="ag-msg user"><div class="ag-bub">${esc(m.content)}</div></div>`;
  let imgs = '', txt = '', att = false;
  for (const b of m.content) {
    if (b.type === 'image') imgs += `<img class="ag-img" src="data:${b.source.media_type};base64,${b.source.data}" alt="attached image">`;
    else if (b.type === 'text') { if (b.text.startsWith('[Attached view]')) { att = true; continue; } txt += b.text.replace(/<app_context>[\s\S]*?<\/app_context>\s*/g, ''); }
  }
  if (!imgs && !txt.trim() && !att) return '';
  return `<div class="ag-msg user"><div class="ag-bub">${att ? `<div class="ag-tag">${icon('fit')} current view attached</div>` : ''}${imgs ? `<div class="ag-imgs">${imgs}</div>` : ''}${esc(txt.trim()).replace(/\n/g, '<br>')}</div></div>`;
}
function asstMsg(content, results) {
  let h = '';
  const sources = [];
  for (const b of content || []) {
    if (b.type === 'thinking' && b.thinking) h += `<details class="ag-think"><summary>Reasoning</summary><div>${md(b.thinking)}</div></details>`;
    else if (b.type === 'text' && b.text) { h += `<div class="ag-text">${md(b.text)}</div>`; for (const ci of b.citations || []) if (ci.url) sources.push([ci.url, ci.title]); }
    else if (b.type === 'tool_use') h += toolChip(b, results.get(b.id));
    else if (b.type === 'server_tool_use') h += `<div class="ag-chip web">${b.name === 'web_fetch' ? '🌐 Read ' + esc(b.input?.url || 'a page') : '🔍 Searched: ' + esc(b.input?.query || '')}</div>`;
    else if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) if (r.url) sources.push([r.url, r.title]);
    else if (b.type === 'fallback') h += `<div class="ag-notice info">Continued on a fallback model${b.model ? ' (' + esc(b.model) + ')' : ''}.</div>`;
  }
  if (sources.length) {
    const seen = new Set(), list = sources.filter(([u]) => !seen.has(u) && seen.add(u)).slice(0, 12);
    h += `<details class="ag-src"><summary>Sources (${list.length})</summary>${list.map(([u, t]) => `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">${esc(t || u)}</a>`).join('')}</details>`;
  }
  return h ? `<div class="ag-msg asst">${h}</div>` : '';
}
function toolChip(b, res) {
  const write = describeCall(b.name, b.input || {});
  const label = TOOL_LABEL[b.name] ? `${TOOL_LABEL[b.name]}${b.name === 'run_tool' || b.name === 'navigate' ? ' (' + esc(b.input?.id || b.input?.target || '') + ')' : b.name === 'highlight' ? ' ' + esc([...(b.input?.refs || []), b.input?.net || ''].filter(Boolean).join(', ')) : b.name === 'search_parts' || b.name === 'search_reference' ? ': ' + esc(b.input?.query || '') : ''}` : esc(write);
  let cls = 'ag-chip', tail = '';
  if (!res) { cls += ' run'; tail = '…'; }
  else if (res.is_error) { const t = typeof res.content === 'string' ? res.content : ''; cls += /declined/i.test(t) ? ' no' : ' err'; tail = /declined/i.test(t) ? ' — declined' : /Reference mode/.test(t) ? ' — not done (Reference mode)' : ' — ' + esc(t.slice(0, 120)); }
  else if (b.name === 'ask_user') { const t = typeof res.content === 'string' ? res.content.replace(/^The user answered:\s*/, '') : ''; return `<div class="ag-chip ask"><b>${esc(b.input?.question || '')}</b><span>→ ${esc(t)}</span></div>`; }
  let pic = '';
  if (res && Array.isArray(res.content)) { const im = res.content.find((x) => x.type === 'image'); if (im) pic = `<img class="ag-thumb" src="data:${im.source.media_type};base64,${im.source.data}" alt="screen capture">`; }
  return `<div class="${cls}">${label}${tail}${pic}</div>`;
}
function wireImgs(body) {
  body.querySelectorAll('img.ag-img, img.ag-thumb').forEach((im) => im.onclick = () => { const w = document.createElement('div'); w.className = 'ag-lightbox'; w.innerHTML = `<img src="${im.src}" alt="">`; w.onclick = () => w.remove(); document.body.appendChild(w); });
}
let liveT = 0;
function renderLiveSoon() { if (liveT) return; liveT = requestAnimationFrame(() => { liveT = 0; renderLive(); }); }
function renderLive() {
  const el = root && $('.ag-live', root);
  if (!el) return;
  if (!A.busy && !V.live) { el.innerHTML = ''; return; }
  let h = '';
  for (const b of V.live?.blocks || []) {
    if (!b) continue;
    if (b.type === 'thinking' && b.text) h += `<details class="ag-think" open><summary>Reasoning…</summary><div>${md(b.text)}</div></details>`;
    else if (b.type === 'text' && b.text) h += `<div class="ag-text">${md(b.text)}</div>`;
    else if (b.type === 'tool_use') h += `<div class="ag-chip run">${esc(TOOL_LABEL[b.name] || describeCall(b.name, {}))}…</div>`;
    else if (b.type === 'server_tool_use') h += `<div class="ag-chip web run">${b.name === 'web_fetch' ? '🌐 Reading a page…' : '🔍 Searching the web…'}</div>`;
  }
  const running = [...V.tools.values()].filter((t) => t.phase === 'start');
  if (A.busy && !h && !running.length && !V.pending.length) h = '<div class="ag-dots"><i></i><i></i><i></i></div>';
  el.innerHTML = h ? `<div class="ag-msg asst">${h}</div>` : '';
  scrollEnd();
}

// ---------------------------------------------------------------- approvals and questions
function pend(el) {
  return new Promise((resolve) => {
    const p = { el, resolve };
    V.pending.push(p);
    if (root.hidden) toggle(true);
    if (V.minimized) minimize(false);
    if (V.view !== 'chat') { V.view = 'chat'; render(); }
    $('.ag-pending', root)?.appendChild(el);
    scrollEnd(); syncBusy();
    p.done = (v) => { V.pending = V.pending.filter((x) => x !== p); el.remove(); syncBusy(); resolve(v); };
    el._done = p.done;
  });
}
function approveCard(name, summary, input) {
  if (V.autoApprove && !/unsaved changes/.test(summary)) return Promise.resolve({ ok: true });
  const el = document.createElement('div');
  el.className = 'ag-card approve';
  el.innerHTML = `<div class="ag-card-h">${icon('alert')} Approve this change?</div><div class="ag-card-b">${esc(summary)}</div>
    ${detailList(name, input)}
    <input class="inp ag-note" placeholder="Optional: tell the agent what to do instead" aria-label="Note for the agent">
    <div class="actions"><button class="btn pri" data-k="yes">Approve</button><button class="btn" data-k="all" title="Approve the rest of this reply's changes too">Approve all in this reply</button><button class="btn danger" data-k="no">Decline</button></div>`;
  const pr = pend(el);
  el.addEventListener('click', (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
    if (k === 'all') V.autoApprove = true;
    el._done({ ok: k !== 'no', note: el.querySelector('.ag-note').value.trim() });
  });
  return pr;
}
function detailList(name, input) {
  const rows = [];
  if (name === 'build_circuit' || name === 'add_components') for (const c of (input.components || []).slice(0, 30)) rows.push(`${c.ref || ''} ${c.type}${c.part ? ' · ' + c.part : ''}${c.props ? ' · ' + Object.entries(c.props).map(([k, v]) => `${k}=${v}`).join(' ') : ''}`);
  if (name === 'build_circuit') for (const n of (input.nets || []).slice(0, 40)) rows.push(`net ${n.name}: ${(n.pins || []).join(', ')}`);
  if (name === 'connect') for (const c of (input.connections || []).slice(0, 30)) rows.push(`${c.net ? c.net + ': ' : ''}${(c.pins || []).join(' – ')}`);
  if (!rows.length) return '';
  return `<details class="ag-det"><summary>Details (${rows.length})</summary><ul>${rows.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></details>`;
}
function askCard(q, options, multi) {
  const el = document.createElement('div');
  el.className = 'ag-card ask';
  el.innerHTML = `<div class="ag-card-h">${icon('info')} ${esc(q)}</div>
    ${options.length ? `<div class="ag-opts">${options.map((o, i) => multi ? `<label class="ag-opt"><input type="checkbox" value="${i}"> ${esc(o)}</label>` : `<button class="btn ag-opt" data-o="${i}">${esc(o)}</button>`).join('')}</div>` : ''}
    <div class="ag-free"><input class="inp" placeholder="${options.length ? 'Or type your own answer' : 'Type your answer'}" aria-label="Answer"><button class="btn pri" data-k="send">${multi && options.length ? 'Send' : 'Reply'}</button></div>`;
  const pr = pend(el);
  const inp = el.querySelector('.ag-free input');
  const finish = (v) => { if (!v) return; el._done(v); };
  el.addEventListener('click', (e) => {
    const o = e.target.closest('[data-o]'); if (o) { finish(options[+o.dataset.o]); return; }
    if (e.target.closest('[data-k=send]')) {
      const picked = [...el.querySelectorAll('input[type=checkbox]:checked')].map((x) => options[+x.value]);
      finish([picked.join('; '), inp.value.trim()].filter(Boolean).join(' — '));
    }
  });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); el.querySelector('[data-k=send]').click(); } });
  setTimeout(() => { if (matchMedia('(pointer:fine)').matches) inp.focus(); }, 30);
  return pr;
}

// ---------------------------------------------------------------- settings & history
function renderSettings() {
  const s = A.settings, body = $('.ag-body', root);
  const caps = modelCaps(A.modelId);
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  body.innerHTML = `<div class="ag-set">
    <h3>Agent settings</h3>
    <div class="card"><b>Anthropic API key</b>
      <div class="hint">The agent runs Claude models with your own key. It is stored only on this device (in the app's local storage) and is sent only to api.anthropic.com. Get one at <b>platform.claude.com</b> → API keys (a Claude Console account, billed separately from a claude.ai plan).</div>
      <div class="ag-row"><input class="inp" id="agKey" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(s.apiKey)}"><button class="btn" data-s="show">Show</button></div>
      <div class="actions"><button class="btn pri" data-s="savekey">Save key</button><button class="btn" data-s="test">Test key &amp; list models</button>${s.apiKey ? '<button class="btn danger" data-s="forget">Remove key</button>' : ''}</div>
      <div class="hint ag-testres"></div>
    </div>
    <div class="card"><b>Model</b>
      <select class="inp" id="agModel">${MODELS.map((m) => opt(m.id, `${m.name} — $${m.price[0]}/$${m.price[1]} per M tokens`, s.model)).join('')}${opt('custom', 'Other model ID…', s.model)}</select>
      <div class="hint" id="agModelNote">${esc(MODELS.find((m) => m.id === s.model)?.note || 'Any model ID your key can use, e.g. from “Test key”.')}</div>
      <input class="inp" id="agCustom" placeholder="claude-…" value="${esc(s.customModel)}" ${s.model === 'custom' ? '' : 'hidden'}>
      <div class="ag-row2"><label>Effort <select class="inp" id="agEffort">${EFFORTS.map((e) => opt(e, e, s.effort)).join('')}</select></label>
      <label>Max reply tokens <input class="inp" id="agMax" type="number" min="1024" max="128000" step="1024" value="${s.maxTokens}"></label></div>
      <div class="hint">Higher effort thinks longer and costs more; <b>high</b> suits design work, <b>low</b> quick questions.${caps.adaptive ? '' : ' This model does not use effort/adaptive thinking — those settings are skipped.'}${caps.fallback ? ' If the model declines a request, it is retried automatically on a fallback model.' : ''}</div>
    </div>
    <div class="card"><b>Options</b>
      <label class="ag-tg"><input type="checkbox" id="agWeb" ${s.web ? 'checked' : ''}> Web search &amp; page reading for datasheets, specs and app notes <span class="hint">(≈ $0.01 per search; applies to new chats)</span></label>
      <label class="ag-row2">Max web lookups per reply <input class="inp" id="agWebMax" type="number" min="1" max="20" value="${s.webMax}"></label>
      <label class="ag-tg"><input type="checkbox" id="agThink" ${s.showThinking ? 'checked' : ''}> Show the agent's reasoning summaries</label>
      <label class="ag-tg"><input type="checkbox" id="agScreen" ${s.autoScreen ? 'checked' : ''}> Attach the current view to every message <span class="hint">(costs more tokens; the agent can always look itself)</span></label>
    </div>
    <div class="card"><b>This chat</b><div class="hint">${A.conv.usage.cost ? `≈ $${A.conv.usage.cost.toFixed(3)} · ${A.conv.usage.input + A.conv.usage.cacheRead + A.conv.usage.cacheWrite} input / ${A.conv.usage.output} output tokens · ${A.conv.usage.cacheRead} read from cache · ${A.conv.usage.searches} web searches` : 'No usage yet.'} Estimates only — see the Claude Console for billing.</div>
      <div class="actions"><button class="btn danger" data-s="clear">Delete all chats</button></div></div>
    <div class="actions"><button class="btn pri" data-a="settings">Done</button></div>
  </div>`;
  const g = (id) => body.querySelector(id);
  const save = () => {
    s.model = g('#agModel').value; s.customModel = g('#agCustom').value.trim(); s.effort = g('#agEffort').value;
    s.maxTokens = Math.max(1024, Math.min(128000, +g('#agMax').value || 32000)); s.web = g('#agWeb').checked; s.webMax = Math.max(1, Math.min(20, +g('#agWebMax').value || 5));
    s.showThinking = g('#agThink').checked; s.autoScreen = g('#agScreen').checked;
    g('#agCustom').hidden = s.model !== 'custom';
    g('#agModelNote').textContent = MODELS.find((m) => m.id === s.model)?.note || 'Any model ID your key can use, e.g. from “Test key”.';
    if (!A.conv.messages.length) { A.conv.web = s.web; A.conv.webMax = s.webMax; }
    A.saveSettings(); usageLine();
  };
  body.querySelectorAll('select, input:not(#agKey)').forEach((x) => x.addEventListener('change', save));
  body.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-s]')?.dataset.s; if (!k) return;
    const res = g('.ag-testres');
    if (k === 'show') { const i = g('#agKey'); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Show' : 'Hide'; }
    if (k === 'savekey') { s.apiKey = g('#agKey').value.trim(); await A.saveSettings(); appRef.toast(s.apiKey ? 'API key saved on this device' : 'Key cleared'); renderSettings(); }
    if (k === 'forget') { if (!confirm('Remove the API key from this device?')) return; s.apiKey = ''; await A.saveSettings(); renderSettings(); }
    if (k === 'test') {
      s.apiKey = g('#agKey').value.trim(); await A.saveSettings();
      res.textContent = 'Checking…';
      try {
        const list = await A.testKey();
        res.innerHTML = `✓ Key works. Models on this key: ${list.map((m) => `<span class="lnk" data-pick="${esc(m.id)}">${esc(m.id)}</span>`).join(', ') || '(none listed)'}`;
        res.querySelectorAll('[data-pick]').forEach((x) => x.onclick = () => { const id = x.dataset.pick; if (MODELS.some((m) => m.id === id)) s.model = id; else { s.model = 'custom'; s.customModel = id; } A.saveSettings(); renderSettings(); });
      } catch (err) { res.textContent = '✗ ' + (err.status === 401 ? 'The key was rejected.' : err.message || String(err)); }
    }
    if (k === 'clear') { if (!confirm('Delete every agent chat stored on this device?')) return; await A.clearAll(); appRef.toast('Chats deleted'); renderSettings(); }
  });
}
function renderHistory() {
  const body = $('.ag-body', root);
  const list = A.index || [];
  body.innerHTML = `<div class="ag-set"><h3>Chats</h3>${list.length ? `<div class="list">${list.map((x) => `<div class="li" data-open="${x.id}"><div class="grow"><div class="t1">${esc(x.title)}</div><div class="t2">${new Date(x.updated).toLocaleString()}</div></div><button class="ib" data-del="${x.id}" aria-label="Delete">${icon('trash')}</button></div>`).join('')}</div>` : '<div class="hint">No saved chats yet.</div>'}
    <div class="actions"><button class="btn pri" data-a="new">${icon('plus')}New chat</button></div></div>`;
  body.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-del]')) return;
    if (A.busy) { appRef.toast('Stop the agent first'); return; }
    await A.openConv(el.dataset.open); V.view = 'chat'; render();
  }));
  body.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (A.busy && A.conv.id === b.dataset.del) return; await A.deleteConv(b.dataset.del); renderHistory(); }));
}

// ---------------------------------------------------------------- tiny safe markdown
function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : '#'; }
function inline(s) {
  return s
    .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`);
}
export function md(src) {
  const lines = esc(src).split('\n');
  let h = '', list = null, para = [];
  const flushP = () => { if (para.length) { h += `<p>${inline(para.join('<br>'))}</p>`; para = []; } };
  const flushL = () => { if (list) { h += `</${list}>`; list = null; } };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^```/.test(l)) { flushP(); flushL(); let code = ''; i++; while (i < lines.length && !/^```/.test(lines[i])) code += lines[i++] + '\n'; h += `<pre><code>${code}</code></pre>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      flushP(); flushL();
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((x) => inline(x.trim()));
      let t = `<div class="rtw"><table class="rt"><thead><tr>${cells(l).map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>`;
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) t += `<tr>${cells(lines[i++]).map((x) => `<td>${x}</td>`).join('')}</tr>`;
      i--; h += t + '</tbody></table></div>'; continue;
    }
    const hm = /^(#{1,4})\s+(.*)$/.exec(l);
    if (hm) { flushP(); flushL(); h += `<h${Math.min(6, hm[1].length + 2)}>${inline(hm[2])}</h${Math.min(6, hm[1].length + 2)}>`; continue; }
    const ul = /^\s*[-*•]\s+(.*)$/.exec(l), ol = /^\s*\d+[.)]\s+(.*)$/.exec(l);
    if (ul || ol) { flushP(); const k = ul ? 'ul' : 'ol'; if (list !== k) { flushL(); h += `<${k}>`; list = k; } h += `<li>${inline((ul || ol)[1])}</li>`; continue; }
    if (!l.trim()) { flushP(); flushL(); continue; }
    if (list && /^\s{2,}\S/.test(l)) { h = h.replace(/<\/li>$/, ' ' + inline(l.trim()) + '</li>'); continue; }
    flushL(); para.push(l);
  }
  flushP(); flushL();
  return h;
}
export { newConversation };
