// PCB & RF design course: modules → lessons (with live tools), quizzes and "build it" PCB projects.
import { icon } from './icons.js';
import { mountCalc, openTools, calcName } from './tools.js';
import { buildStarter, STARTER_BOARDS, STARTER_NAMES } from './course/starters.js';
import { newPcb, pcbModel, legalize, onPcb } from './pcb.js';
import { openPcb, closePcb } from './pcbView.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let MODS = null, REF = new Map();
let root = null, appRef = null;
const S = { view: 'home', mid: null, page: 'overview' };

async function load() {
  if (MODS) return MODS;
  const [a, b] = await Promise.all([import('./course/modules-a.js'), import('./course/modules-b.js')]);
  MODS = [...a.COURSE_A, ...b.COURSE_B].sort((x, y) => x.num - y.num);
  try { const { referenceData } = await import('./refView.js'); for (const e of await referenceData()) REF.set(e.id, e.title); } catch { /* offline without reference: links still work by id */ }
  return MODS;
}
function prog() {
  const s = appRef.settings;
  s.course ||= {};
  const c = s.course;
  c.done ||= {}; c.quiz ||= {}; c.proj ||= {}; c.steps ||= {};
  return c;
}
const save = () => appRef.saveSession?.();
function modStats(m) {
  const p = prog();
  const lessons = m.lessons.filter((l) => p.done[l.id]).length;
  const q = p.quiz[m.id];
  const quizOk = q != null && q >= Math.ceil(m.quiz.length * 0.6);
  const proj = !!p.proj[m.id];
  const parts = m.lessons.length + 2, done = lessons + (quizOk ? 1 : 0) + (proj ? 1 : 0);
  return { lessons, q, quizOk, proj, pct: Math.round((done / parts) * 100), complete: done === parts };
}

export function isCourseOpen() { return !!root && !root.hidden; }
export function closeCourse() { if (root) root.hidden = true; document.body.classList.remove('ref-open'); }
export async function openCourse(app, mid, page) {
  appRef = app;
  await load();
  if (!root) build();
  if (mid && MODS.some((m) => m.id === mid)) { S.view = 'module'; S.mid = mid; S.page = page || 'overview'; }
  root.hidden = false;
  document.body.classList.add('ref-open');
  render();
}

function build() {
  root = document.createElement('div');
  root.id = 'courseView';
  root.innerHTML = `<div class="cv-head"><button class="ib cv-back" data-cv="home" title="All modules" aria-label="All modules">${icon('undo')}</button><h2>${icon('cap')}<span>PCB &amp; RF course</span></h2>
    <div class="seg cv-switch"><button data-cv="ref">${icon('book')}Reference</button><button class="on">${icon('cap')}Course</button></div>
    <button class="ib" data-cv="close" title="Close" aria-label="Close">${icon('x')}</button></div><div class="cv-body"></div>`;
  document.body.appendChild(root);
  root.addEventListener('click', onClick);
}

function render() {
  const body = root.querySelector('.cv-body');
  root.querySelector('.cv-back').style.visibility = S.view === 'home' ? 'hidden' : 'visible';
  body.innerHTML = S.view === 'home' ? homeHtml() : moduleHtml();
  bindBody(body);
}

// ---------------------------------------------------------------- home
function homeHtml() {
  const all = MODS.map(modStats), total = Math.round(all.reduce((s, x) => s + x.pct, 0) / MODS.length);
  const next = MODS.find((m, i) => !all[i].complete);
  let h = `<div class="cv-hero"><div><h1>Design printed circuit boards — radios and antennas included</h1>
    <p>Fourteen short modules take you from “what is a PCB made of?” to a complete wireless sensor tag ready for the factory. Lessons come with live tools to play with, each module has a quick quiz and a <b>Build it</b> project you lay out in the PCB designer, with goals that tick off as you meet them.</p>
    <div class="cv-prog"><div style="width:${total}%"></div></div><div class="hint">${total}% complete</div>
    ${next ? `<div class="actions"><button class="btn pri" data-mod="${next.id}">${icon('cap')}${total ? 'Continue' : 'Start'}: ${esc(next.num + '. ' + next.title)}</button></div>` : '<div class="note">🎓 Every module complete. Well done!</div>'}</div></div>`;
  const levels = [...new Set(MODS.map((m) => m.level))];
  for (const lv of levels) {
    h += `<h3 class="cv-level">${esc(lv)}</h3><div class="cv-grid">`;
    for (const m of MODS.filter((x) => x.level === lv)) {
      const st = modStats(m);
      h += `<button class="cv-card ${st.complete ? 'done' : ''}" data-mod="${m.id}"><div class="cv-num">${st.complete ? '✓' : m.num}</div><div class="grow"><div class="t1">${esc(m.title)}</div><div class="t2">${esc(m.summary)}</div>
        <div class="cv-meta"><span>${m.minutes} min</span><span>${st.lessons}/${m.lessons.length} lessons</span><span>${st.q != null ? `quiz ${st.q}/${m.quiz.length}` : 'quiz'}</span><span>${st.proj ? '✓ project' : 'project'}</span></div>
        <div class="cv-prog sm"><div style="width:${st.pct}%"></div></div></div></button>`;
    }
    h += '</div>';
  }
  h += `<div class="hint" style="margin:18px 0 30px">The course works offline. Progress is saved on this device. Tools used in the lessons are also in <b>Tools → PCB &amp; RF</b>; the theory pages are in <b>Reference → PCB &amp; RF</b>.</div>`;
  return h;
}

// ---------------------------------------------------------------- module
const mod = () => MODS.find((m) => m.id === S.mid);
function pages(m) { return ['overview', ...m.lessons.map((l) => l.id), 'quiz', 'project']; }
function moduleHtml() {
  const m = mod(), st = modStats(m), p = prog();
  const nav = pages(m).map((pg) => {
    const l = m.lessons.find((x) => x.id === pg);
    const label = pg === 'overview' ? 'Overview' : pg === 'quiz' ? `Quiz${st.q != null ? ` · ${st.q}/${m.quiz.length}` : ''}` : pg === 'project' ? '🛠 Build it' : `${m.lessons.indexOf(l) + 1}. ${l.title}`;
    const done = pg === 'quiz' ? st.quizOk : pg === 'project' ? st.proj : l ? p.done[l.id] : false;
    return `<button class="cv-nav ${S.page === pg ? 'on' : ''} ${done ? 'done' : ''}" data-page="${pg}"><span class="cv-dot">${done ? '✓' : ''}</span>${esc(label)}</button>`;
  }).join('');
  let main = '';
  if (S.page === 'overview') main = overviewHtml(m);
  else if (S.page === 'quiz') main = quizHtml(m);
  else if (S.page === 'project') main = projectHtml(m);
  else main = lessonHtml(m, m.lessons.find((l) => l.id === S.page));
  return `<div class="cv-mod"><aside class="cv-side"><div class="cv-mtitle"><small>Module ${m.num} · ${esc(m.level)}</small><b>${esc(m.title)}</b><div class="cv-prog sm"><div style="width:${st.pct}%"></div></div></div><div class="cv-navs">${nav}</div></aside><article class="cv-main">${main}</article></div>`;
}
const refChips = (ids) => (ids || []).length ? `<div class="cv-chips">${ids.map((id) => `<button class="chip" data-ref="${esc(id)}">📖 ${esc(REF.get(id) || id)}</button>`).join('')}</div>` : '';
const para = (t) => String(t || '').split(/\n\s*\n/).map((x) => `<p>${esc(x)}</p>`).join('');
function navFoot(m) {
  const ps = pages(m), i = ps.indexOf(S.page);
  const prev = ps[i - 1], next = ps[i + 1];
  const name = (pg) => (pg === 'overview' ? 'Overview' : pg === 'quiz' ? 'Quiz' : pg === 'project' ? 'Build it' : m.lessons.find((l) => l.id === pg)?.title);
  const nm = MODS[MODS.indexOf(m) + 1];
  return `<div class="cv-foot">${prev ? `<button class="btn" data-page="${prev}">← ${esc(name(prev))}</button>` : '<span></span>'}${next ? `<button class="btn pri" data-next="${next}">${esc(name(next))} →</button>` : nm ? `<button class="btn pri" data-mod="${nm.id}">Next module: ${esc(nm.title)} →</button>` : `<button class="btn pri" data-cv="home">All modules</button>`}</div>`;
}
function overviewHtml(m) {
  return `<div class="cv-kicker">Module ${m.num} · about ${m.minutes} minutes</div><h1>${esc(m.title)}</h1>${para(m.summary)}
    <h3>You will be able to</h3><ul class="cv-obj">${m.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
    <h3>In this module</h3><ol class="cv-ol">${m.lessons.map((l) => `<li><button class="lnk" data-page="${l.id}">${esc(l.title)}</button>${l.widget ? ` <span class="cv-tag">${esc(calcName(l.widget))}</span>` : ''}</li>`).join('')}<li><button class="lnk" data-page="quiz">Quiz</button> — ${m.quiz.length} questions</li><li><button class="lnk" data-page="project">${esc(m.project.title)}</button></li></ol>
    ${m.reference?.length ? `<h3>Reference pages</h3>${refChips(m.reference)}` : ''}${navFoot(m)}`;
}
function lessonHtml(m, l) {
  let h = `<div class="cv-kicker">Module ${m.num} · lesson ${m.lessons.indexOf(l) + 1} of ${m.lessons.length}</div><h1>${esc(l.title)}</h1>`;
  for (const s of l.sections || []) h += `${s.h ? `<h3>${esc(s.h)}</h3>` : ''}${para(s.p)}`;
  if (l.keyIdeas?.length) h += `<div class="cv-key"><b>Key ideas</b><ul>${l.keyIdeas.map((k) => `<li>${esc(k)}</li>`).join('')}</ul></div>`;
  if (l.widget) h += `<div class="cv-try"><div class="cv-try-h">${icon('calc')}<b>Try it: ${esc(calcName(l.widget))}</b><button class="btn small" data-tool="${esc(l.widget)}">Open in Tools</button></div>${l.widgetIntro ? `<p class="cv-try-p">${esc(l.widgetIntro)}</p>` : ''}<div class="cv-widget" data-widget="${esc(l.widget)}"></div></div>`;
  return h + navFoot(m);
}
const QS = {};   // answers in progress: { [mid]: { [qi]: optionIndex } }
function quizHtml(m) {
  const a = QS[m.id] || (QS[m.id] = {}), n = Object.keys(a).length;
  const score = m.quiz.reduce((s, q, i) => s + (a[i] === q.answer ? 1 : 0), 0);
  let h = `<div class="cv-kicker">Module ${m.num} · quiz</div><h1>Check your understanding</h1><p class="hint">Pick an answer for each question — you will see why straight away. ${Math.ceil(m.quiz.length * 0.6)} of ${m.quiz.length} passes.</p>`;
  m.quiz.forEach((q, i) => {
    const pick = a[i];
    h += `<div class="cv-q"><div class="cv-qq"><b>${i + 1}.</b> ${esc(q.q)}</div><div class="cv-opts">${q.options.map((o, k) => {
      const cls = pick == null ? '' : k === q.answer ? 'right' : k === pick ? 'wrong' : 'dim';
      return `<button class="cv-opt ${cls}" data-q="${i}" data-o="${k}" ${pick != null ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('')}</div>${pick != null ? `<div class="cv-exp ${pick === q.answer ? 'ok' : 'bad'}">${pick === q.answer ? '✓ Right. ' : '✗ Not quite. '}${esc(q.explain)}</div>` : ''}</div>`;
  });
  if (n === m.quiz.length) {
    const pass = score >= Math.ceil(m.quiz.length * 0.6);
    h += `<div class="note ${pass ? 'cv-pass' : ''}"><b>${score} / ${m.quiz.length}</b> — ${pass ? 'passed. On to the project!' : 'have another look at the lessons and try again.'}</div><div class="actions"><button class="btn" data-retry="1">Try again</button></div>`;
  }
  return h + navFoot(m);
}
function projectPcb(m) { return (appRef.doc.pcbs || []).find((p) => p.project?.module === m.id); }
function projectHtml(m) {
  const P = m.project, p = prog(), steps = p.steps[m.id] || [];
  const [w, hh] = STARTER_BOARDS[P.starter] || [30, 30];
  const pcb = projectPcb(m), st = modStats(m);
  let h = `<div class="cv-kicker">Module ${m.num} · project</div><h1>${esc(P.title)}</h1>${para(P.brief)}
    <div class="cv-start"><div class="grow"><b>Starter: ${esc(STARTER_NAMES[P.starter] || P.starter)}</b><div class="t2">${w} × ${hh} mm board · schematic ready, parts dropped on the board for you to place</div></div>
    ${pcb ? `<button class="btn pri" data-proj="continue">${icon('pcb')}Continue in the PCB designer</button><button class="btn" data-proj="start">Start over</button>` : `<button class="btn pri" data-proj="start">${icon('pcb')}Start the project</button>`}</div>
    ${st.proj ? '<div class="note cv-pass">✓ Project complete — every goal met.</div>' : ''}`;
  h += `<h3>Steps</h3><ol class="cv-steps">${P.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${i}" ${steps[i] ? 'checked' : ''}><span>${esc(s)}</span></label></li>`).join('')}</ol>`;
  h += `<h3>Goals</h3><ul class="cv-goals">${P.goals.map((g) => `<li>🎯 ${esc(g.label || g.type)}</li>`).join('')}</ul><div class="hint">The PCB designer checks these live (Goals tab) while you work.</div>`;
  if (P.hints?.length) h += `<h3>Hints</h3>${P.hints.map((x, i) => `<details class="cv-hint"><summary>Hint ${i + 1}</summary><p>${esc(x)}</p></details>`).join('')}`;
  if (P.reflection) h += `<div class="cv-key"><b>Afterwards, think about</b>${para(P.reflection)}</div>`;
  return h + navFoot(m);
}

// ---------------------------------------------------------------- events
function bindBody(body) {
  body.querySelectorAll('.cv-widget').forEach((el) => mountCalc(el, el.dataset.widget, appRef, (id) => openTools(appRef, id)));
  body.querySelectorAll('[data-step]').forEach((cb) => cb.addEventListener('change', () => { const p = prog(); const a = p.steps[S.mid] || (p.steps[S.mid] = []); a[+cb.dataset.step] = cb.checked; save(); }));
  const main = body.querySelector('.cv-main'); if (main) main.scrollTop = 0;
  body.scrollTop = 0;
}
function markLesson() { const m = mod(); if (m && m.lessons.some((l) => l.id === S.page)) { prog().done[S.page] = true; save(); } }
async function onClick(e) {
  const b = e.target.closest('button,[data-ref]');
  if (!b || !root.contains(b)) return;
  if (b.closest('.cv-widget') && !b.dataset.ref) return;   // tool internals handle their own clicks
  const d = b.dataset;
  if (d.cv === 'close') return closeCourse();
  if (d.cv === 'home') { S.view = 'home'; return render(); }
  if (d.cv === 'ref') { closeCourse(); appRef.openReference?.(); return; }
  if (d.mod) { S.view = 'module'; S.mid = d.mod; S.page = 'overview'; prog().last = d.mod; save(); return render(); }
  if (d.page) { markLesson(); S.page = d.page; return render(); }
  if (d.next) { markLesson(); S.page = d.next; return render(); }
  if (d.ref) { closeCourse(); appRef.openReference?.(d.ref); return; }
  if (d.tool) { openTools(appRef, d.tool); return; }
  if (d.q != null) {
    const m = mod(), a = QS[m.id] || (QS[m.id] = {});
    a[+d.q] = +d.o;
    if (Object.keys(a).length === m.quiz.length) { const sc = m.quiz.reduce((s, q, i) => s + (a[i] === q.answer ? 1 : 0), 0); const p = prog(); p.quiz[m.id] = Math.max(p.quiz[m.id] ?? 0, sc); save(); }
    const y = root.querySelector('.cv-main')?.scrollTop ?? 0, yb = root.querySelector('.cv-body').scrollTop;
    render();
    const mm = root.querySelector('.cv-main'); if (mm) mm.scrollTop = y; root.querySelector('.cv-body').scrollTop = yb;
    return;
  }
  if (d.retry) { QS[S.mid] = {}; return render(); }
  if (d.proj) return d.proj === 'continue' ? continueProject(mod()) : startProject(mod());
}

async function startProject(m) {
  const app = appRef, P = m.project;
  if (app.dirty && app.doc.comps.length && !projectPcb(m) && !confirm('Start the project? It opens its own design; unsaved changes to the current design will be lost (save it first from Files if you want to keep it).')) return;
  if (projectPcb(m) && !confirm('Start the project over from the starter? Your layout for this project will be replaced.')) return;
  let d;
  try { d = await buildStarter(P.starter); } catch (err) { console.warn(err); app.toast?.('Could not load the starter (offline and not cached yet?)'); return; }
  d.name = `Course ${m.num} — ${P.title.replace(/^Build it:\s*/i, '')}`;
  d.created = d.updated = Date.now();
  app._setDoc(d);
  const [w, h] = STARTER_BOARDS[P.starter] || [30, 30];
  const ids = d.comps.filter(onPcb).map((c) => c.id);
  const pcb = newPcb(d, ids, { name: STARTER_NAMES[P.starter] || 'Project board', w, h });
  pcb.project = { module: m.id, title: P.title, goals: P.goals, hints: P.hints || [] };
  d.pcbs = [pcb];
  legalize(pcbModel(d, pcb), pcb);
  app.dirty = true;
  app.changed('pcb');
  closeCourse();
  openPcb(app, pcb.id);
  app.toast?.('Project started — the Goals tab tracks your progress. Back to the course from there when you are done.');
}
function continueProject(m) { const p = projectPcb(m); if (!p) return; closeCourse(); openPcb(appRef, p.id); }

/** Called by the PCB designer when every goal of a course project is met. */
export function projectComplete(app, moduleId) {
  app.settings.course ||= {}; app.settings.course.proj ||= {};
  if (app.settings.course.proj[moduleId]) return false;
  app.settings.course.proj[moduleId] = true; app.saveSession?.();
  return true;
}
