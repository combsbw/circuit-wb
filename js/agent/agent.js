// Build agent: conversation state and the streaming agentic loop (Claude Messages API, run in the browser
// with the user's own API key). A manual loop is used — not the SDK tool runner — because tools run inside
// this page and, in Collaborate mode, every change waits for the user's approval.
import { toolDefinitions, createBridge, validateInput } from './tools.js';
import { SYSTEM_PROMPT, contextBlock } from './prompt.js';
import { store } from '../store.js';

export const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'Recommended — strong reasoning at a moderate price', price: [4, 20], fallback: true },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'Fast and capable everyday model', price: [2, 10], fallback: true },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Fastest and cheapest — quick questions', price: [0.1, 0.5], fallback: false },
  { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', note: 'Most capable — hardest designs, highest cost', price: [8, 40], fallback: true },
  { id: 'claude-opus-5', name: 'Claude Opus 5', note: 'Previous Opus', price: [5, 25], fallback: true },
  { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', note: 'Previous Sonnet', price: [2, 10], fallback: false },
];
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
export const DEFAULT_SETTINGS = { apiKey: '', model: 'claude-opus-5-5', customModel: '', effort: 'high', web: true, webMax: 5, showThinking: true, autoScreen: false, maxTokens: 32000, mode: 'collaborate' };
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const WEB_SEARCH_PRICE = 10 / 1000; // $ per search
const MAX_TURNS = 60, MAX_PAUSES = 6;

/** What a model id supports, from its family and version (custom ids included). */
export function modelCaps(id) {
  const m = /^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d+))?/.exec(id || '');
  const ver = m ? +m[2] + (m[3] && m[3].length <= 2 ? +m[3] / 10 : 0) : 0;
  const modern = ver >= 4.6;
  const known = MODELS.find((x) => x.id === id);
  return {
    adaptive: modern && !(m && m[1] === 'haiku' && ver < 5),
    effort: modern && !(m && m[1] === 'haiku' && ver < 5),
    web: modern ? '20260318' : '20250305',
    fallback: known ? known.fallback : /^claude-(fable-5|opus-5|sonnet-5-5)/.test(id || ''),
    price: known?.price || (m && { opus: [5, 25], sonnet: [3, 15], haiku: [1, 5], fable: [8, 40], mythos: [8, 40] }[m[1]]) || [5, 25],
  };
}

let SDK = null;
async function sdk() { if (!SDK) SDK = (await import('../vendor/anthropic-sdk.js')).default; return SDK; }

const uid = () => 'a' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const titleFrom = (t) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > 60 ? s.slice(0, 57) + '…' : s || 'New chat'; };

export function newConversation(settings) {
  return { id: uid(), title: 'New chat', created: Date.now(), updated: Date.now(), web: !!settings.web, webMax: settings.webMax, messages: [], container: null, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, searches: 0, cost: 0, lastContext: 0 } };
}

export class Agent {
  /** ui: { approve, ask, onStream(kind, text, index), onBlockStart(block, index), onUpdate(), onNotice(text, level), onBusy(bool), onTool(evt) } */
  constructor(app, ui) {
    this.app = app; this.ui = ui;
    this.settings = { ...DEFAULT_SETTINGS };
    this.conv = null;
    this.busy = false;
    this.defs = toolDefinitions();
    this.bridge = createBridge(app, {
      mode: () => this.settings.mode,
      approve: (name, summary, input) => this._wait(this.ui.approve(name, summary, input), { ok: false, note: 'stopped by the user' }),
      ask: (q, opts, multi) => this._wait(this.ui.ask(q, opts, multi), '(no answer — the user stopped the agent)'),
      onChange: () => this.ui.onUpdate?.(),
    });
  }

  // ------------------------------------------------------------ persistence
  async load() {
    try { Object.assign(this.settings, (await store.getState('agentSettings')) || {}); } catch { /* first run */ }
    try {
      const idx = (await store.getState('agentIndex')) || [];
      this.index = idx;
      if (idx[0]) this.conv = (await store.getState('agentConv:' + idx[0].id)) || null;
    } catch { this.index = []; }
    if (!this.conv) this.conv = newConversation(this.settings);
  }
  saveSettings() { return store.putState('agentSettings', { ...this.settings }).catch(() => {}); }
  async saveConv() {
    const c = this.conv;
    if (!c || !c.messages.length) return;
    c.updated = Date.now();
    try {
      await store.putState('agentConv:' + c.id, c);
      this.index = [{ id: c.id, title: c.title, updated: c.updated }, ...(this.index || []).filter((x) => x.id !== c.id)].slice(0, 40);
      await store.putState('agentIndex', this.index);
    } catch (e) { console.warn('agent save', e); }
  }
  async openConv(id) { const c = await store.getState('agentConv:' + id); if (c) { this.conv = c; this.ui.onUpdate?.(); } }
  async deleteConv(id) {
    await store.deleteState('agentConv:' + id).catch(() => {});
    this.index = (this.index || []).filter((x) => x.id !== id);
    await store.putState('agentIndex', this.index).catch(() => {});
    if (this.conv?.id === id) this.conv = newConversation(this.settings);
  }
  async clearAll() { for (const x of this.index || []) await store.deleteState('agentConv:' + x.id).catch(() => {}); this.index = []; await store.putState('agentIndex', []); this.conv = newConversation(this.settings); }
  newChat() { if (this.busy) return; this.conv = newConversation(this.settings); this.ui.onUpdate?.(); }

  get modelId() { return (this.settings.model === 'custom' ? this.settings.customModel : this.settings.model) || DEFAULT_SETTINGS.model; }
  async client() {
    const A = await sdk();
    if (!this.settings.apiKey) throw Object.assign(new Error('Add your Anthropic API key in the agent settings first.'), { code: 'nokey' });
    return new A({ apiKey: this.settings.apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  }
  async testKey() {
    const c = await this.client();
    const page = await c.models.list({ limit: 100 });
    return (page.data || []).map((m) => ({ id: m.id, name: m.display_name || m.id }));
  }

  // ------------------------------------------------------------ the loop
  stop() {
    this.stopping = true;
    try { this.stream?.abort(); } catch { /* already done */ }
    for (const w of [...(this.waiters || [])]) w();
  }
  _wait(promise, onStop) {
    return new Promise((resolve) => {
      this.waiters ||= new Set();
      const cancel = () => { this.waiters.delete(cancel); resolve(onStop); };
      this.waiters.add(cancel);
      Promise.resolve(promise).then((v) => { this.waiters.delete(cancel); resolve(v); });
    });
  }

  /** Send a user message: text plus optional images [{media_type, data}] and optional extra text blocks. */
  async send(text, images = [], { attachScreen = this.settings.autoScreen } = {}) {
    if (this.busy) return;
    const c = this.conv;
    let state = {};
    try { state = this.bridge && (await this.bridge.run('get_app_state', {})); state = JSON.parse(state.content); } catch { /* best effort */ }
    const blocks = [];
    for (const im of images) blocks.push({ type: 'image', source: { type: 'base64', media_type: im.media_type, data: im.data } });
    if (attachScreen) {
      const shot = await this.bridge.run('view_screen', { target: 'auto' });
      if (Array.isArray(shot.content)) for (const b of shot.content) blocks.push(b.type === 'text' ? { type: 'text', text: `[Attached view] ${b.text}` } : b);
    }
    blocks.push({ type: 'text', text: `${contextBlock(state, this.settings.mode)}\n\n${text}` });
    const last = c.messages[c.messages.length - 1];
    if (last && last.role === 'user') last.content.push(...blocks); // e.g. after a stop that left tool results
    else c.messages.push({ role: 'user', content: blocks });
    if (c.title === 'New chat') c.title = titleFrom(text);
    this.ui.onUpdate?.();
    await this.loop();
  }

  params() {
    const id = this.modelId, caps = modelCaps(id), c = this.conv, s = this.settings;
    const tools = [...this.defs];
    if (c.web) tools.push({ type: `web_search_${caps.web}`, name: 'web_search', max_uses: Math.max(1, Math.min(20, +c.webMax || 5)) }, { type: `web_fetch_${caps.web}`, name: 'web_fetch', max_uses: Math.max(1, Math.min(20, +c.webMax || 5)) });
    const p = {
      model: id,
      max_tokens: Math.max(1024, Math.min(128000, +s.maxTokens || 32000)),
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools,
      tool_choice: { type: 'auto' },
      messages: c.messages,
      cache_control: { type: 'ephemeral' },
    };
    if (caps.adaptive) p.thinking = { type: 'adaptive', display: s.showThinking ? 'summarized' : 'omitted' };
    if (caps.effort && s.effort) p.output_config = { effort: s.effort };
    if (c.container) p.container = c.container;
    return { p, caps };
  }

  async request(retry = {}) {
    const client = await this.client();
    const { p, caps } = this.params();
    const body = caps.fallback ? { ...p, betas: [FALLBACK_BETA], fallbacks: 'default' } : p;
    const stream = caps.fallback ? client.beta.messages.stream(body) : client.messages.stream(body);
    this.stream = stream;
    stream.on('streamEvent', (ev) => {
      if (ev.type === 'content_block_start') this.ui.onBlockStart?.(ev.content_block, ev.index);
      else if (ev.type === 'content_block_delta') {
        const d = ev.delta;
        if (d.type === 'text_delta') this.ui.onStream?.('text', d.text, ev.index);
        else if (d.type === 'thinking_delta') this.ui.onStream?.('thinking', d.thinking, ev.index);
      }
    });
    try {
      return await stream.finalMessage();
    } catch (e) {
      const A = await sdk();
      if (this.stopping || e instanceof A.APIUserAbortError) return null;
      if (e instanceof A.APIError) {
        const msg = String(e.message || '');
        if (e.status === 400 && /different conversation|thinking/i.test(msg) && !retry.stripped) { stripThinking(this.conv.messages); return this.request({ ...retry, stripped: true }); }
        if (e.status === 400 && /container/i.test(msg) && this.conv.container && !retry.container) { this.conv.container = null; return this.request({ ...retry, container: true }); }
        throw e;
      }
      if (/json/i.test(String(e.message)) && (retry.json || 0) < 2) { this.ui.onNotice?.('Retrying a garbled response…', 'info'); return this.request({ ...retry, json: (retry.json || 0) + 1 }); }
      throw e;
    } finally { this.stream = null; }
  }

  async loop() {
    this.busy = true; this.stopping = false; this.ui.onBusy?.(true);
    const c = this.conv;
    let pauses = 0;
    try {
      for (let turn = 0; turn < MAX_TURNS; turn++) {
        if (this.stopping) break;
        const msg = await this.request();
        if (!msg) { this.ui.onNotice?.('Stopped.', 'info'); break; }
        c.messages.push({ role: 'assistant', content: msg.content });
        if (msg.container?.id) c.container = msg.container.id;
        this.account(msg.usage);
        this.ui.onUpdate?.();
        const sr = msg.stop_reason;
        if (sr === 'pause_turn') { if (++pauses > MAX_PAUSES) { this.ui.onNotice?.('The agent paused several times in a row — send “continue” to let it carry on.', 'warn'); break; } continue; }
        const uses = msg.content.filter((b) => b.type === 'tool_use');
        if (sr === 'refusal') {
          const cat = msg.stop_details?.category || msg.stop_details?.type || '';
          this.ui.onNotice?.(`The model declined to continue this request${cat ? ` (${cat})` : ''}. Try rephrasing, or start a new chat.`, 'warn');
          if (uses.length) c.messages.push({ role: 'user', content: uses.map((u) => ({ type: 'tool_result', tool_use_id: u.id, content: 'Not run (response was declined).', is_error: true })) });
          break;
        }
        if (sr === 'max_tokens') {
          this.ui.onNotice?.('The reply hit the output limit (raise “Max reply tokens” in settings, or ask it to continue).', 'warn');
          if (uses.length) c.messages.push({ role: 'user', content: uses.map((u) => ({ type: 'tool_result', tool_use_id: u.id, content: 'Not run: the output limit was reached while writing this call. Re-issue it, smaller if needed.', is_error: true })) });
          break;
        }
        if (sr !== 'tool_use' || !uses.length) break;
        const results = [];
        for (const u of uses) {
          if (this.stopping) { results.push({ type: 'tool_result', tool_use_id: u.id, content: 'Not run: the user stopped the agent.', is_error: true }); continue; }
          const def = this.defs.find((d) => d.name === u.name);
          const bad = def ? validateInput(def, u.input) : `unknown tool ${u.name}`;
          if (bad) { results.push({ type: 'tool_result', tool_use_id: u.id, content: `INVALID_INPUT: ${bad}. Re-issue the call with a complete, valid input.`, is_error: true }); this.ui.onTool?.({ id: u.id, name: u.name, phase: 'end', isError: true, text: bad }); continue; }
          this.ui.onTool?.({ id: u.id, name: u.name, phase: 'start', input: u.input });
          const r = await this.bridge.run(u.name, u.input);
          this.ui.onTool?.({ id: u.id, name: u.name, phase: 'end', isError: !!r.isError, changed: !!r.changed, summary: r.summary, declined: !!r.declined });
          results.push({ type: 'tool_result', tool_use_id: u.id, content: r.content, ...(r.isError ? { is_error: true } : {}) });
        }
        c.messages.push({ role: 'user', content: results });
        this.ui.onUpdate?.();
        if (this.stopping) { this.ui.onNotice?.('Stopped.', 'info'); break; }
        if (turn === MAX_TURNS - 1) this.ui.onNotice?.('Reached the step limit for one request — send “continue” to keep going.', 'warn');
      }
    } catch (e) {
      this.ui.onNotice?.(await explainError(e), 'err');
    } finally {
      this.busy = false; this.stopping = false; this.ui.onBusy?.(false);
      for (const w of [...(this.waiters || [])]) w();
      this.ui.onUpdate?.();
      await this.saveConv();
    }
  }

  account(u) {
    if (!u) return;
    const U = this.conv.usage, pr = modelCaps(this.modelId).price;
    const inp = u.input_tokens || 0, out = u.output_tokens || 0, cr = u.cache_read_input_tokens || 0, cw = u.cache_creation_input_tokens || 0, ws = u.server_tool_use?.web_search_requests || 0;
    U.input += inp; U.output += out; U.cacheRead += cr; U.cacheWrite += cw; U.searches += ws;
    U.cost += (inp * pr[0] + cw * pr[0] * 1.25 + cr * pr[0] * 0.1 + out * pr[1]) / 1e6 + ws * WEB_SEARCH_PRICE;
    U.lastContext = inp + cr + cw;
  }
}

/** Drop thinking blocks (used once if the API says they no longer match this conversation). */
function stripThinking(messages) {
  for (const m of messages) if (m.role === 'assistant' && Array.isArray(m.content)) m.content = m.content.filter((b) => b.type !== 'thinking' && b.type !== 'redacted_thinking');
}

async function explainError(e) {
  if (e?.code === 'nokey') return e.message;
  let A = null; try { A = await sdk(); } catch { /* offline before the SDK was cached */ }
  if (!navigator.onLine) return 'You are offline. The agent needs an internet connection; everything else in the app keeps working offline.';
  if (A) {
    if (e instanceof A.AuthenticationError) return 'The API key was rejected. Check it in the agent settings (keys start with “sk-ant-”).';
    if (e instanceof A.PermissionDeniedError) return `This key is not allowed to do that: ${e.message}`;
    if (e instanceof A.NotFoundError) return `Model not found or not available to your account (${e.message}). Pick another model in settings.`;
    if (e instanceof A.RateLimitError) return 'Rate limit reached — wait a minute and try again, or pick a different model.';
    if (e instanceof A.APIConnectionError) return 'Could not reach the Anthropic API. Check your connection and try again.';
    if (e instanceof A.InternalServerError) return 'The API is busy or had an error. Try again in a moment.';
    if (e instanceof A.APIError) return `API error ${e.status || ''}: ${e.message}`;
  }
  return 'Agent error: ' + (e?.message || e);
}
