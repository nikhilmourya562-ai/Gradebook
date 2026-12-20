/* ===== GRADE DATA ===== */
const GRADES = [
  { g: 'O',  p: 10, cls: 'grade-O',    col: '#00C9A7' },
  { g: 'A+', p: 9,  cls: 'grade-Aplus',col: '#4DA8FF' },
  { g: 'A',  p: 8,  cls: 'grade-A',    col: '#7BB8FF' },
  { g: 'B+', p: 7,  cls: 'grade-Bplus',col: '#F0B429' },
  { g: 'B',  p: 6,  cls: 'grade-B',    col: '#C9952A' },
  { g: 'C',  p: 5,  cls: 'grade-C',    col: '#FFA500' },
  { g: 'P',  p: 4,  cls: 'grade-P',    col: '#A0A8B8' },
  { g: 'F',  p: 0,  cls: 'grade-F',    col: '#FF6B6B' },
  { g: 'Ab', p: 0,  cls: 'grade-Ab',   col: '#FF6B6B' }
];

function gradeInfo(g) { return GRADES.find(x => x.g === g) || GRADES[0]; }
function pointsFor(g) { return gradeInfo(g).p; }

/* ===== STATE ===== */
const STORE_KEY = 'gradebook-state-v1';
let state = {
  activeSem: 0,
  semesters: [makeSem('Semester 1')]
};

function makeSem(name) {
  return {
    name,
    rows: [
      { subject: '', credit: 4, grade: 'O'  },
      { subject: '', credit: 4, grade: 'A+' },
      { subject: '', credit: 3, grade: 'A'  }
    ]
  };
}

function applyData(d) {
  if (!d || !Array.isArray(d.semesters) || !d.semesters.length) return false;
  state.semesters = d.semesters.map(s => ({
    name: String(s.name || 'Semester'),
    rows: (Array.isArray(s.rows) && s.rows.length ? s.rows : makeSem('x').rows).map(r => ({
      subject: String(r.subject || ''),
      credit: Math.max(0, parseFloat(r.credit) || 0),
      grade: GRADES.some(g => g.g === r.grade) ? r.grade : 'O'
    }))
  }));
  state.activeSem = Math.min(Math.max(0, d.activeSem | 0), state.semesters.length - 1);
  return true;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) applyData(JSON.parse(raw));
  } catch (e) { /* storage unavailable or corrupt: start fresh */ }
}
function setSaveStatus(ok) {
  const el = document.getElementById('saveStatus');
  if (!el) return;
  if (ok) {
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    el.textContent = '● Auto-saved on this device · ' + t;
    el.className = 'ok';
  } else {
    el.textContent = '● Not saved — storage is blocked (use Export)';
    el.className = 'bad';
  }
}
function saveState() {
  let ok = true;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    if (localStorage.getItem(STORE_KEY) === null) ok = false;
  } catch (e) { ok = false; }
  setSaveStatus(ok);
  return ok;
}

/* ===== BACKUP: export / import / reset ===== */
async function exportData() {
  const json = JSON.stringify({ app: 'gradebook', version: 1, ...state }, null, 2);
  const name = 'gradebook-backup.json';
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Gradebook backup' });
      return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Backup downloaded');
  } catch (e) {
    try { await navigator.clipboard.writeText(json); showToast('Backup copied to clipboard'); }
    catch (e2) { showToast('Export not supported here'); }
  }
}
function importData() { document.getElementById('importFile').click(); }
function onImportFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      if (!applyData(JSON.parse(rd.result))) throw new Error('bad');
      renderAll(true); saveState(); showToast('Data restored');
    } catch (e) { showToast('Invalid backup file'); }
    input.value = '';
  };
  rd.readAsText(f);
}
let resetTimer;
function resetData() {
  const btn = document.getElementById('resetBtn');
  if (btn.dataset.armed !== '1') {
    btn.dataset.armed = '1'; btn.textContent = 'Tap again';
    resetTimer = setTimeout(() => { btn.dataset.armed = ''; btn.textContent = 'Reset'; }, 3000);
    return;
  }
  clearTimeout(resetTimer);
  btn.dataset.armed = ''; btn.textContent = 'Reset';
  state = { activeSem: 0, semesters: [makeSem('Semester 1')] };
  prevCgpa = -1;
  renderAll(true); saveState(); showToast('All data cleared');
}

/* ===== HELPERS ===== */
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function gradeOpts(selected) {
  return GRADES.map(x =>
    `<option value="${x.g}"${x.g === selected ? ' selected' : ''}>${x.g} — ${x.p} pts</option>`
  ).join('');
}

let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

const NAV_MAP = [
  ['sheetCard', 'btn-sheet'],
  ['summaryGrid', 'btn-summary'],
  ['historySection', 'btn-history'],
  ['grade-ref', 'btn-ref']
];
function setActiveNav(btnId) {
  document.querySelectorAll('.bnav-btn').forEach(b => b.classList.toggle('active', b.id === btnId));
}
function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const m = NAV_MAP.find(x => x[0] === id);
  if (m) setActiveNav(m[1]);
  spyPausedUntil = Date.now() + 900;   /* keep the tapped button highlighted while the smooth scroll runs */
}
let spyLock, spyPausedUntil = 0;
function scrollSpy() {
  if (Date.now() < spyPausedUntil) return;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  let current = NAV_MAP[0];
  if (atBottom) current = NAV_MAP[NAV_MAP.length - 1];
  else {
    const line = window.innerHeight * 0.4;
    NAV_MAP.forEach(m => {
      const el = document.getElementById(m[0]);
      if (el && el.getBoundingClientRect().top <= line) current = m;
    });
  }
  setActiveNav(current[1]);
}
window.addEventListener('scroll', () => {
  clearTimeout(spyLock);
  spyLock = setTimeout(scrollSpy, 120);
}, { passive: true });

/* ===== COMPUTE ===== */
function computeSGPA(sem) {
  let tc = 0, tp = 0;
  sem.rows.forEach(r => {
    const c = parseFloat(r.credit) || 0;
    tc += c;
    tp += c * pointsFor(r.grade);
  });
  return { sgpa: tc > 0 ? tp / tc : 0, totalCredits: tc, totalPoints: tp };
}

/* ===== RENDER TABS ===== */
function renderTabs(reveal) {
  const bar = document.getElementById('tabsBar');
  const left = bar.scrollLeft;
  let h = state.semesters.map((s, i) => `
    <div class="tab${i === state.activeSem ? ' active' : ''}" role="button" tabindex="0"
         onclick="selectTab(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selectTab(${i})}">
      ${esc(s.name)}
      ${state.semesters.length > 1
        ? `<span class="close-btn" role="button" aria-label="Remove semester" onclick="event.stopPropagation();removeSem(${i})">×</span>`
        : ''}
    </div>`).join('');
  h += `<button class="add-tab-btn" onclick="addSem()">+ Add</button>`;
  bar.innerHTML = h;
  bar.scrollLeft = left;
  if (reveal) {
    const act = bar.querySelector('.tab.active');
    if (act && act.scrollIntoView) act.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
}

function selectTab(i) { state.activeSem = i; renderAll(true); saveState(); }

function addSem() {
  state.semesters.push(makeSem('Semester ' + (state.semesters.length + 1)));
  state.activeSem = state.semesters.length - 1;
  renderAll(true);
  saveState();
  showToast('New semester added');
}

function removeSem(i) {
  if (state.semesters.length <= 1) return;
  state.semesters.splice(i, 1);
  if (state.activeSem > i) state.activeSem--;
  if (state.activeSem >= state.semesters.length) state.activeSem = state.semesters.length - 1;
  renderAll(true);
  saveState();
}

/* ===== RENDER SHEET ===== */
function renderSheet() {
  const sem = state.semesters[state.activeSem];
  const { sgpa, totalCredits } = computeSGPA(sem);

  /* Mobile cards */
  const mobileCards = sem.rows.map((r, i) => {
    const info = gradeInfo(r.grade);
    return `
    <div class="subject-card">
      <div class="sc-top">
        <span class="sc-num">${String(i+1).padStart(2,'0')}</span>
        <input class="inp-subject" type="text" placeholder="Subject name"
          data-r="${i}" data-f="subject" enterkeyhint="next" autocomplete="off"
          value="${esc(r.subject)}"
          oninput="updateRow(${i},'subject',this.value,this)">
        <button class="del-btn" onclick="removeRow(${i})" title="Remove">✕</button>
      </div>
      <div class="sc-bottom">
        <div class="sc-field">
          <span class="sc-field-label">Credits</span>
          <input class="inp-credit" type="number" inputmode="decimal"
            data-r="${i}" data-f="credit" enterkeyhint="done"
            min="0" max="30" value="${r.credit}"
            oninput="updateRow(${i},'credit',this.value,this)">
        </div>
        <div class="sc-field">
          <span class="sc-field-label">Grade</span>
          <select class="sel-grade" data-r="${i}" data-f="grade" onchange="updateRow(${i},'grade',this.value,this)">
            ${gradeOpts(r.grade)}
          </select>
        </div>
        <div class="sc-field" style="margin-left:auto;align-items:flex-end">
          <span class="sc-field-label">Badge</span>
          <span class="grade-badge ${info.cls}" data-r="${i}" data-f="badge">${r.grade}</span>
        </div>
        <div class="sc-field" style="align-items:flex-end">
          <span class="sc-field-label">Points</span>
          <span data-r="${i}" data-f="pts" style="font-family:'JetBrains Mono',monospace;font-size:1rem;color:var(--muted);font-weight:600">${info.p}</span>
        </div>
      </div>
    </div>`;
  }).join('');

  /* Desktop table */
  const tableRows = sem.rows.map((r, i) => {
    const info = gradeInfo(r.grade);
    return `<tr>
      <td><input class="inp-subject" type="text" placeholder="Subject name"
        data-r="${i}" data-f="subject" autocomplete="off"
        value="${esc(r.subject)}" oninput="updateRow(${i},'subject',this.value,this)"></td>
      <td style="text-align:center">
        <input class="inp-credit" type="number" inputmode="decimal"
          data-r="${i}" data-f="credit"
          min="0" max="30" value="${r.credit}"
          oninput="updateRow(${i},'credit',this.value,this)">
      </td>
      <td style="text-align:center">
        <select class="sel-grade" data-r="${i}" data-f="grade" onchange="updateRow(${i},'grade',this.value,this)">
          ${gradeOpts(r.grade)}
        </select>
      </td>
      <td style="text-align:center"><span class="grade-badge ${info.cls}" data-r="${i}" data-f="badge">${r.grade}</span></td>
      <td class="pts-cell" data-r="${i}" data-f="pts">${info.p}</td>
      <td><button class="table-del-btn" onclick="removeRow(${i})" title="Remove">✕</button></td>
    </tr>`;
  }).join('');

  document.getElementById('sheetCard').innerHTML = `
    <div class="sem-header">
      <div class="sem-name-wrap">
        <span class="sem-label">Sem</span>
        <input class="sem-name-input" type="text"
          value="${esc(sem.name)}" oninput="renameSem(this.value)" enterkeyhint="done" autocomplete="off">
      </div>
      <div class="sgpa-inline">SGPA <span class="val" id="sgpaInline">${sgpa.toFixed(2)}</span></div>
    </div>

    <!-- Mobile cards -->
    <div class="subject-list">${mobileCards}</div>

    <!-- Desktop table -->
    <table class="subjects-table">
      <thead><tr>
        <th>Subject</th>
        <th class="c">Credits</th>
        <th class="c">Grade</th>
        <th class="c">Badge</th>
        <th class="c">Points</th>
        <th></th>
      </tr></thead>
      <tbody>${tableRows}</tbody>
    </table>

    <div class="row-footer">
      <button class="add-row-btn" onclick="addRow()">＋ Add subject</button>
      <span id="totalCr" style="font-family:'JetBrains Mono',monospace;font-size:0.72rem;color:var(--muted)">${totalCredits} cr</span>
    </div>`;
}

function renameSem(v) {
  state.semesters[state.activeSem].name = v;
  renderTabs();
  renderSGPAList();
  saveState();
}

/* Update a row in place (never re-render while typing, so the keyboard and
   focus stay put on mobile). Both layouts (cards + table) are kept in sync. */
function updateRow(i, field, value, srcEl) {
  const sem = state.semesters[state.activeSem];
  if (!sem.rows[i]) return;
  if (field === 'credit') sem.rows[i].credit = Math.max(0, parseFloat(value) || 0);
  else sem.rows[i][field] = value;

  const r = sem.rows[i];
  const info = gradeInfo(r.grade);
  document.querySelectorAll(`#sheetCard [data-r="${i}"]`).forEach(el => {
    const f = el.dataset.f;
    if (f === 'badge') { el.className = 'grade-badge ' + info.cls; el.textContent = r.grade; }
    else if (f === 'pts') el.textContent = info.p;
    else if (el !== srcEl) {
      if (f === 'subject' && field === 'subject') el.value = r.subject;
      else if (f === 'credit' && field === 'credit') el.value = r.credit;
      else if (f === 'grade' && field === 'grade') el.value = r.grade;
    }
  });
  refreshSheetTotals();
  renderSummary();
  saveState();
}

function refreshSheetTotals() {
  const { sgpa, totalCredits } = computeSGPA(state.semesters[state.activeSem]);
  const a = document.getElementById('sgpaInline');
  const b = document.getElementById('totalCr');
  if (a) a.textContent = sgpa.toFixed(2);
  if (b) b.textContent = totalCredits + ' cr';
}

function addRow() {
  state.semesters[state.activeSem].rows.push({ subject: '', credit: 3, grade: 'O' });
  renderSheet();
  renderSummary();
  saveState();
  setTimeout(() => {
    const cards = document.querySelectorAll('.subject-card');
    if (cards.length) cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 50);
}

function removeRow(i) {
  const rows = state.semesters[state.activeSem].rows;
  if (rows.length <= 1) return;
  rows.splice(i, 1);
  renderSheet();
  renderSummary();
  saveState();
}

/* ===== RENDER SUMMARY ===== */
let prevCgpa = -1;

function renderSummary() {
  let tc = 0, tp = 0;
  state.semesters.forEach(s => {
    const r = computeSGPA(s);
    tc += r.totalCredits;
    tp += r.totalPoints;
  });
  const cgpa = tc > 0 ? tp / tc : 0;

  const el = document.getElementById('cgpaVal');
  if (el) animateNum(el, prevCgpa < 0 ? 0 : prevCgpa, cgpa, 700);
  prevCgpa = cgpa;

  /* Ring — circumference of r=50 is ~314 */
  const ring = document.getElementById('ringFill');
  if (ring) {
    const circ = 2 * Math.PI * 50;
    ring.style.strokeDasharray = circ;
    ring.style.strokeDashoffset = circ - circ * (cgpa / 10);
  }

  document.getElementById('cgpaMeta').textContent =
    `${tc} credits · ${state.semesters.length} semester${state.semesters.length !== 1 ? 's' : ''}`;

  renderSGPAList();
}

function renderSGPAList() {
  const el = document.getElementById('sgpaList');
  el.innerHTML = state.semesters.map(s => {
    const { sgpa } = computeSGPA(s);
    const pct = (sgpa / 10) * 100;
    const col = sgpa >= 9 ? '#00C9A7' : sgpa >= 7 ? '#4DA8FF' : sgpa >= 5 ? '#F0B429' : '#FF6B6B';
    return `<div class="sgpa-row">
      <span class="sgpa-row-name">${esc(s.name)}</span>
      <div class="sgpa-bar-wrap">
        <div class="sgpa-bar" style="width:${pct}%;background:linear-gradient(90deg,${col},${col}88)"></div>
      </div>
      <span class="sgpa-row-val" style="color:${col}">${sgpa.toFixed(2)}</span>
    </div>`;
  }).join('');
}


/* ===== HISTORY (separate saved records) ===== */
const HISTORY_KEY = 'gradebook-history-v1';
let historyList = [];
let histOpen = {};
let pending = null, pendingTimer;

function cloneSems(sems) { return JSON.parse(JSON.stringify(sems)); }

function sanitizeSems(arr) {
  return arr.map(s => ({
    name: String(s.name || 'Semester'),
    rows: (Array.isArray(s.rows) && s.rows.length ? s.rows : makeSem('x').rows).map(r => ({
      subject: String(r.subject || ''),
      credit: Math.max(0, parseFloat(r.credit) || 0),
      grade: GRADES.some(g => g.g === r.grade) ? r.grade : 'O'
    }))
  }));
}

function loadHistory() {
  try {
    const a = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (Array.isArray(a)) {
      historyList = a.filter(e => e && Array.isArray(e.semesters) && e.semesters.length)
        .map(e => ({ id: String(e.id), ts: +e.ts || Date.now(), name: String(e.name || 'Saved'),
                     activeSem: e.activeSem | 0, semesters: sanitizeSems(e.semesters) }));
    }
  } catch (e) {}
}
function persistHistory() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyList)); return true; }
  catch (e) { showToast('Could not save — storage full'); return false; }
}
function fmtDate(ts) {
  try { return new Date(ts).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  catch (e) { return new Date(ts).toISOString().slice(0, 16).replace('T', ' '); }
}
function histTotals(sems) {
  let tc = 0, tp = 0;
  sems.forEach(s => { const r = computeSGPA(s); tc += r.totalCredits; tp += r.totalPoints; });
  return { cgpa: tc > 0 ? tp / tc : 0, credits: tc };
}

function saveToHistory() {
  const input = document.getElementById('historyName');
  const now = Date.now();
  const entry = {
    id: now.toString(36) + Math.random().toString(36).slice(2, 6),
    ts: now,
    name: input.value.trim() || ('Saved ' + fmtDate(now)),
    activeSem: state.activeSem,
    semesters: cloneSems(state.semesters)
  };
  historyList.unshift(entry);
  if (!persistHistory()) { historyList.shift(); return; }
  input.value = '';
  input.blur();
  histOpen = {};
  renderHistory();
  showToast('Saved to history');
}

function toggleHist(id) { histOpen[id] = !histOpen[id]; renderHistory(); }

/* two-step confirm (works without browser dialogs) */
function arm(key) {
  clearTimeout(pendingTimer);
  if (pending === key) { pending = null; return true; }
  pending = key;
  pendingTimer = setTimeout(() => { pending = null; renderHistory(); }, 3000);
  renderHistory();
  return false;
}
function restoreHistory(id) {
  if (!arm('restore:' + id)) return;
  const e = historyList.find(x => x.id === id);
  if (!e) return;
  state.semesters = cloneSems(e.semesters);
  state.activeSem = Math.min(Math.max(0, e.activeSem), state.semesters.length - 1);
  renderAll(true);
  saveState();
  scrollToSection('sheetCard');
  showToast('Restored from history');
}
function deleteHistory(id) {
  if (!arm('del:' + id)) return;
  historyList = historyList.filter(x => x.id !== id);
  persistHistory();
  renderHistory();
  showToast('Deleted');
}
function askClearHistory() {
  if (!arm('clear')) return;
  historyList = [];
  persistHistory();
  renderHistory();
  showToast('History cleared');
}

function renderHistory() {
  const list = document.getElementById('historyList');
  if (!list) return;
  document.getElementById('historyCount').textContent = historyList.length + ' saved';
  const clr = document.getElementById('histClearBtn');
  clr.hidden = historyList.length === 0;
  clr.classList.toggle('confirm', pending === 'clear');
  clr.textContent = pending === 'clear' ? 'Tap again to confirm' : 'Clear all';

  if (!historyList.length) {
    list.innerHTML = '<div class="hist-empty">No saved records yet.<br>Tap <b>Save</b> to keep a copy of all your semesters, subjects and grades here.</div>';
    return;
  }
  list.innerHTML = historyList.map(e => {
    const t = histTotals(e.semesters);
    const open = !!histOpen[e.id];
    const detail = open ? `<div class="hist-detail">${e.semesters.map(s => {
      const r = computeSGPA(s);
      return `<div class="hist-sem">
        <div class="hist-sem-head"><span>${esc(s.name)}</span><span>SGPA ${r.sgpa.toFixed(2)} · ${r.totalCredits} cr</span></div>
        ${s.rows.map(x => `<div class="hist-sub"><span class="n">${esc(x.subject) || '<i>Untitled</i>'}</span><span class="g">${x.credit} cr · ${esc(x.grade)}</span></div>`).join('')}
      </div>`;
    }).join('')}</div>` : '';
    const rc = pending === 'restore:' + e.id, dc = pending === 'del:' + e.id;
    return `<div class="hist-item">
      <div class="hist-top" onclick="toggleHist('${e.id}')">
        <div class="hist-info">
          <div class="hist-name">${esc(e.name)}</div>
          <div class="hist-meta">${esc(fmtDate(e.ts))} · ${t.credits} cr · ${e.semesters.length} sem</div>
        </div>
        <div class="hist-cgpa">${t.cgpa.toFixed(2)}<span>CGPA</span></div>
      </div>
      ${detail}
      <div class="hist-actions">
        <button class="hist-btn restore${rc ? ' confirm' : ''}" onclick="restoreHistory('${e.id}')">${rc ? 'Replace current? Tap again' : '↩ Restore'}</button>
        <button class="hist-btn${dc ? ' confirm' : ''}" onclick="deleteHistory('${e.id}')">${dc ? 'Tap again to delete' : '🗑 Delete'}</button>
      </div>
    </div>`;
  }).join('');
}

/* ===== GRADE PILLS ===== */
function renderGradePills() {
  document.getElementById('gradePills').innerHTML = GRADES.map(g => `
    <div class="gp grade-badge ${g.cls}">
      <div class="gp-dot" style="background:${g.col}"></div>
      ${g.g} = ${g.p}
    </div>`).join('');
}

/* ===== ANIMATE NUMBER ===== */
function animateNum(el, from, to, dur) {
  const start = performance.now();
  const token = (el._anim = (el._anim || 0) + 1);
  function step(now) {
    if (el._anim !== token) return;
    const t = Math.min((now - start) / dur, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = (from + (to - from) * ease).toFixed(2);
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ===== INIT ===== */
function renderAll(reveal) {
  renderTabs(reveal);
  renderSheet();
  renderSummary();
}

/* Pressing Enter / "Done" on the mobile keyboard closes it */
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('input')) {
    e.preventDefault();
    e.target.blur();
  }
});

loadState();
loadHistory();
renderHistory();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.hidden) saveState(); });
window.addEventListener('pagehide', saveState);
renderGradePills();
renderAll(true);
scrollSpy();
(function () {
  let has = false;
  try { has = localStorage.getItem(STORE_KEY) !== null; } catch (e) {}
  if (has) saveState(); else setSaveStatus(saveState());
})();

/* Delay ring animation for initial load */
setTimeout(() => renderSummary(), 150);

/* Both layouts (cards / table) are always in the DOM and switched purely with
   CSS media queries, so no re-render is needed on resize. Re-rendering on resize
   used to fire whenever the on-screen keyboard opened and would dismiss it. */

/* Offline support / installable app */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
