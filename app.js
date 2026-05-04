// Auth functions available via window.authModule (loaded by auth.js + Firebase compat CDN)
const state = {
  questionCount: 0,
  showAnswerKey: false,
  themeColor: '#4f46e5',
  themeLight: '#e0e7ff',
  themeDark: '#312e81',
  numbering: 'numeric',
  currentUser: null,
  userData: null,
};

document.addEventListener('DOMContentLoaded', () => {
  updateEmptyState();
  setupEditablePlaceholders();
  setupKeyboardShortcuts();
  loadFromStorage();
  
  // Start Firebase auth listener
  if (window.authModule) {
    window.authModule.onAuthChange((user, userData) => {
      state.currentUser = user;
      state.userData = userData;
      updateAuthUI(user, userData);
      applyPremiumRestrictions(window.authModule.isPremium(userData));
    });
  }
});
setInterval(saveToStorage, 30000);

/* ---- SIDEBAR ---- */
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const mc = document.getElementById('main-content');
  if (window.innerWidth <= 680) { sb.classList.toggle('open'); }
  else { sb.classList.toggle('hidden'); mc.classList.toggle('full'); }
}

/* ---- ADD QUESTION ---- */
function addQuestion(type) {
  if (window.innerWidth <= 680) {
    document.getElementById('sidebar').classList.remove('open');
  }
  const tpl = document.getElementById(`tpl-${type}`);
  if (!tpl) return;
  const clone = tpl.content.cloneNode(true);
  const block = clone.querySelector('.question-block');
  const uid = `q-${Date.now()}`;
  block.dataset.uid = uid;
  state.questionCount++;
  updateNumberBadge(block, state.questionCount);
  document.getElementById('questions-container').appendChild(block);
  renumberAll();
  updateEmptyState();
  saveToStorage();
  const last = document.getElementById('questions-container').lastElementChild;
  setTimeout(() => last?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
}

function removeQuestion(btn) {
  const block = btn.closest('.question-block');
  block.style.transition = 'opacity .18s, transform .18s';
  block.style.opacity = '0';
  block.style.transform = 'scale(0.97)';
  setTimeout(() => { block.remove(); renumberAll(); updateEmptyState(); saveToStorage(); }, 180);
}

function duplicateQuestion(btn) {
  const block = btn.closest('.question-block');
  const clone = block.cloneNode(true);
  clone.dataset.uid = `q-${Date.now()}`;
  block.insertAdjacentElement('afterend', clone);
  state.questionCount++;
  renumberAll(); updateEmptyState(); saveToStorage();
  clone.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function moveQuestion(btn, dir) {
  const block = btn.closest('.question-block');
  const container = document.getElementById('questions-container');
  const blocks = [...container.querySelectorAll('.question-block')];
  const idx = blocks.indexOf(block);
  const target = idx + dir;
  if (target < 0 || target >= blocks.length) return;
  if (dir === -1) container.insertBefore(block, blocks[target]);
  else blocks[target].insertAdjacentElement('afterend', block);
  renumberAll(); saveToStorage();
}

function renumberAll() {
  const blocks = document.getElementById('questions-container').querySelectorAll('.question-block');
  blocks.forEach((b, i) => updateNumberBadge(b, i + 1));
  state.questionCount = blocks.length;
}

function updateNumberBadge(block, num) {
  const badge = block.querySelector('.question-number-badge');
  if (!badge) return;
  if (state.numbering === 'none') { badge.style.display = 'none'; return; }
  badge.style.display = 'flex';
  if (state.numbering === 'alpha-upper') badge.textContent = String.fromCharCode(64 + num);
  else if (state.numbering === 'roman') badge.textContent = toRoman(num);
  else badge.textContent = num;
}

function toRoman(n) {
  const v=[1000,900,500,400,100,90,50,40,10,9,5,4,1],s=['M','CM','D','CD','C','XC','L','XL','X','IX','V','IV','I'];
  let r='';v.forEach((val,i)=>{while(n>=val){r+=s[i];n-=val;}});return r;
}

function updateEmptyState() {
  const has = document.getElementById('questions-container').querySelectorAll('.question-block').length > 0;
  document.getElementById('empty-state').style.display = has ? 'none' : 'flex';
}

/* ---- MARK CORRECT ---- */
function markCorrect(btn) {
  const item = btn.closest('.alternative-item');
  const list = item.closest('.alternatives-list') || item.closest('.alternatives-list-2col');
  list.querySelectorAll('.alternative-item').forEach(el => el.classList.remove('correct'));
  list.querySelectorAll('.alt-correct-btn').forEach(el => el.classList.remove('active'));
  item.classList.add('correct');
  btn.classList.add('active');
  saveToStorage();
}

/* ---- ADD ALTERNATIVE ---- */
function addAlternative(btn) {
  const block = btn.closest('.question-block');
  const col = btn.closest('.mc-col');
  const list = col ? col.querySelector('.alternatives-list-2col') : (block.querySelector('.alternatives-list') || block.querySelector('.alternatives-list-2col'));
  
  const item = document.createElement('div');
  item.className = 'alternative-item';
  item.innerHTML = `<span class="alt-circle">X</span><div class="alt-text editable" contenteditable="true">Alternativa nova</div><div class="alt-actions"><button class="alt-correct-btn" onclick="markCorrect(this)">✓</button><button class="alt-remove-btn" onclick="removeAlternative(this)">✕</button></div>`;
  list.appendChild(item);
  
  block.querySelectorAll('.alternative-item').forEach((el, i) => {
    const letter = String.fromCharCode(65 + i);
    el.querySelector('.alt-circle').textContent = letter;
  });
  saveToStorage();
}

function removeAlternative(btn) {
  const block = btn.closest('.question-block');
  const item = btn.closest('.alternative-item');
  item.remove();
  block.querySelectorAll('.alternative-item').forEach((el, i) => {
    const letter = String.fromCharCode(65 + i);
    el.querySelector('.alt-circle').textContent = letter;
  });
  saveToStorage();
}

/* ---- ALT IMAGE ---- */
function addAltImage(btn) {
  const input = btn.closest('.alt-actions').querySelector('.alt-img-input');
  if (input) input.click();
}

function handleAltImageUpload(event, input) {
  const file = event.target.files[0]; if (!file) return;
  const item = input.closest('.alternative-item');
  const wrap = item.querySelector('.alt-side-img-wrap');
  const img = wrap.querySelector('.alt-side-img');
  const reader = new FileReader();
  reader.onload = e => { img.src = e.target.result; wrap.style.display = 'flex'; };
  reader.readAsDataURL(file);
}

function removeAltImage(btn) {
  const wrap = btn.closest('.alt-side-img-wrap');
  wrap.querySelector('.alt-side-img').src = '';
  wrap.style.display = 'none';
}

/* ---- TF ---- */
function addTfItem(btn) {
  const list = btn.closest('.question-block').querySelector('.tf-list');
  const count = list.querySelectorAll('.tf-item').length + 1;
  const item = document.createElement('div');
  item.className = 'tf-item';
  item.innerHTML = `<div class="tf-bubbles"><span class="tf-bubble v">V</span><span class="tf-bubble f">F</span></div><div class="tf-text editable" contenteditable="true">Item ${count}</div><div class="alt-actions"><select class="tf-answer-select"><option value="">--</option><option value="V">V</option><option value="F">F</option></select><button class="alt-remove-btn" onclick="removeTfItem(this)">✕</button></div>`;
  list.appendChild(item);
}
function removeTfItem(btn) { btn.closest('.tf-item').remove(); }

/* ---- BLANKS / DISC ---- */
function addBlankLine(btn) {
  const lines = btn.closest('.question-block').querySelector('.blank-lines');
  const count = lines.querySelectorAll('.blank-line-row').length + 1;
  const row = document.createElement('div'); row.className = 'blank-line-row';
  row.innerHTML = `<span class="blank-num">${count}.</span><div class="blank-underline"></div>`;
  lines.appendChild(row);
}

function addDiscLine(btn) {
  const lines = btn.closest('.question-block').querySelector('.discursive-lines');
  const d=document.createElement('div');d.className='disc-line';lines.appendChild(d);
}
function removeDiscLine(btn) {
  const lines = btn.closest('.question-block').querySelector('.discursive-lines');
  if (lines.children.length > 1) { lines.lastElementChild.remove(); saveToStorage(); }
}

/* ---- EMPTY DISCURSIVE AREA ---- */
function changeEmptySpace(btn, amount) {
  const area = btn.closest('.question-block').querySelector('.empty-space-area');
  let currentHeight = parseInt(area.style.height || '100', 10);
  currentHeight += amount;
  if (currentHeight < 20) currentHeight = 20; // min height
  area.style.height = currentHeight + 'px';
  saveToStorage();
}

function removeBlankLine(btn) {
  const lines = btn.closest('.question-block').querySelector('.blank-lines');
  const all = lines.querySelectorAll('.blank-line-row');
  if (all.length > 1) all[all.length-1].remove();
}

function addCalcLines(btn) {
  const grid = btn.closest('.question-block').querySelector('.calc-grid');
  const d=document.createElement('div');d.className='calc-line';grid.appendChild(d);
}
function removeCalcLine(btn) {
  const grid = btn.closest('.question-block').querySelector('.calc-grid');
  const all = grid.querySelectorAll('.calc-line');
  if (all.length > 1) all[all.length-1].remove();
}

/* ---- ORDERING ---- */
function addOrderItem(btn) {
  const list = btn.closest('.question-block').querySelector('.ordering-list');
  const count = list.querySelectorAll('.ordering-item').length + 1;
  const item = document.createElement('div'); item.className = 'ordering-item';
  item.innerHTML = `<div class="order-box">( &nbsp; )</div><div class="editable order-text" contenteditable="true">Etapa ${count}</div><button class="alt-remove-btn" onclick="removeOrderItem(this)">✕</button>`;
  list.appendChild(item);
}
function removeOrderItem(btn) { btn.closest('.ordering-item').remove(); }

/* ---- MATCHING ---- */
function addMatchingPair(btn) {
  const block = btn.closest('.question-block');
  const itemsA = block.querySelector('.matching-items-a');
  const itemsB = block.querySelector('.matching-items-b');
  const count = itemsA.querySelectorAll('.matching-item-a').length + 1;
  const a = document.createElement('div'); a.className = 'matching-item-a';
  a.innerHTML = `<span class="match-num">${count}.</span><div class="editable match-text" contenteditable="true">Item ${count}</div>`;
  itemsA.appendChild(a);
  const b = document.createElement('div'); b.className = 'matching-item-b';
  b.innerHTML = `<span class="match-letter">( &nbsp; )</span><div class="editable match-text" contenteditable="true">Correspondência ${count}</div>`;
  itemsB.appendChild(b);
}

/* ---- TABLE ---- */
function addTableRow(btn) {
  const table = btn.closest('.question-block').querySelector('.q-table');
  const cols = table.querySelector('thead tr')?.querySelectorAll('th').length || 3;
  const tbody = table.querySelector('tbody');
  const row = document.createElement('tr');
  for(let i=0;i<cols;i++){const td=document.createElement('td');td.className='editable';td.contentEditable='true';td.textContent='Dado';row.appendChild(td);}
  tbody.appendChild(row);
}
function addTableCol(btn) {
  const table = btn.closest('.question-block').querySelector('.q-table');
  const th = document.createElement('th'); th.className='editable'; th.contentEditable='true'; th.textContent='Col';
  table.querySelector('thead tr').appendChild(th);
  table.querySelectorAll('tbody tr').forEach(row=>{const td=document.createElement('td');td.className='editable';td.contentEditable='true';td.textContent='Dado';row.appendChild(td);});
}

/* ---- LABEL ITEM ---- */
function addLabelItem(btn) {
  const list = btn.closest('.question-block').querySelector('.label-list');
  const count = list.querySelectorAll('.label-item').length + 1;
  const item = document.createElement('div'); item.className = 'label-item';
  item.innerHTML = `<span class="label-num">${count} →</span><div class="blank-underline" style="flex:1"></div>`;
  list.appendChild(item);
}

/* ---- LOGO UPLOAD ---- */
function triggerLogoUpload() { document.getElementById('logo-upload').click(); }
function handleLogoUpload(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = document.getElementById('logo-img');
    img.src = e.target.result; img.style.display = 'block';
    document.getElementById('logo-placeholder').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

/* ---- QUESTION IMAGE ---- */
function addImageToQuestion(btn) {
  const block = btn.closest('.question-block');
  const input = block.querySelector('.q-img-upload');
  if (input) input.click();
}
function handleQuestionImageUpload(event, input) {
  const file = event.target.files[0]; if (!file) return;
  const block = input.closest('.question-block');
  const area = block.querySelector('.question-image-area');
  const img = area.querySelector('.q-img');
  const reader = new FileReader();
  reader.onload = e => {
    img.src = e.target.result;
    img.style.display = 'block';
    // hide placeholder if image-label type
    const ph = area.querySelector('.img-empty-ph');
    if (ph) ph.style.display = 'none';
    const rmBtn = area.querySelector('.q-img-remove');
    if (rmBtn) rmBtn.style.display = 'inline-block';
    area.style.display = 'block';
  };
  reader.readAsDataURL(file);
}
function removeQuestionImage(btn) {
  const block = btn.closest('.question-block');
  const area = block.querySelector('.question-image-area');
  const img = area.querySelector('.q-img');
  img.src = ''; img.style.display = 'none';
  const ph = area.querySelector('.img-empty-ph');
  if (ph) ph.style.display = 'flex';
  btn.style.display = 'none';
  if (block.dataset.type !== 'image-label') area.style.display = 'none';
}

/* ---- ANSWER KEY ---- */
function toggleAnswerKey() {
  state.showAnswerKey = !state.showAnswerKey;
  const section = document.getElementById('answer-key-section');
  const label = document.getElementById('answer-key-label');
  if (state.showAnswerKey) { buildAnswerKey(); section.style.display = 'block'; label.textContent = 'Ocultar Gabarito'; }
  else { section.style.display = 'none'; label.textContent = 'Ver Gabarito'; }
}
function buildAnswerKey() {
  const blocks = document.getElementById('questions-container').querySelectorAll('.question-block');
  const ak = document.getElementById('answer-key-content');
  ak.innerHTML = '';
  blocks.forEach((block, i) => {
    const type = block.dataset.type;
    let answer = '—';
    if (type === 'multiple-choice' || type === 'multiple-choice-2col') {
      const correct = block.querySelector('.alternative-item.correct .alt-circle');
      if (correct) answer = correct.textContent.trim();
    } else if (type === 'true-false') {
      const answers = [];
      block.querySelectorAll('.tf-item').forEach((it, j) => {
        const sel = it.querySelector('.tf-answer-select');
        if (sel && sel.value) answers.push(`${j+1}:${sel.value}`);
      });
      answer = answers.join(' | ') || '—';
    } else if (type === 'fill-blank' || type === 'word-bank') {
      const txt = block.querySelector('.fill-answer-text');
      answer = txt ? txt.textContent.trim() : '—';
    } else if (type === 'ordering') {
      const txt = block.querySelector('.fill-answer-text');
      answer = txt ? txt.textContent.trim() : '—';
    } else if (type === 'discursive' || type === 'essay') {
      const txt = block.querySelector('.discursive-answer-hint');
      answer = txt ? (txt.textContent.trim() || 'Ver critérios') : 'Ver critérios';
    } else if (type === 'matching') answer = 'Ver associação';
    else if (type === 'table') answer = 'Ver tabela';
    else if (type === 'calculation') answer = 'Ver resolução';
    else if (type === 'image-label') answer = 'Ver legenda';

    const item = document.createElement('div');
    item.className = 'ak-item';
    item.innerHTML = `<span class="ak-num">Questão ${i+1}</span><span class="ak-answer">${answer}</span>`;
    ak.appendChild(item);
  });
  if (!blocks.length) ak.innerHTML = '<div style="color:#999;font-size:.8rem">Nenhuma questão.</div>';
}

/* ---- SETTINGS ---- */
function openSettings() { document.getElementById('settings-modal').style.display = 'flex'; }
function closeSettings() { document.getElementById('settings-modal').style.display = 'none'; }
function closeSettingsOutside(e) { if (e.target === document.getElementById('settings-modal')) closeSettings(); }

function setThemeColor(color, light, dark) {
  state.themeColor = color; state.themeLight = light; state.themeDark = dark;
  applyTheme(); document.getElementById('custom-color-picker').value = color;
}
function setThemeColorCustom(color) {
  state.themeColor = color;
  state.themeLight = hexToRgba(color, .14);
  state.themeDark = darkenHex(color);
  applyTheme();
}
function applyTheme() {
  const root = document.documentElement;
  root.style.setProperty('--theme-color', state.themeColor);
  root.style.setProperty('--theme-light', state.themeLight);
  root.style.setProperty('--theme-dark', state.themeDark);
  const r=parseInt(state.themeColor.slice(1,3),16),g=parseInt(state.themeColor.slice(3,5),16),b=parseInt(state.themeColor.slice(5,7),16);
  root.style.setProperty('--theme-rgb',`${r},${g},${b}`);
}
function hexToRgba(hex, a) {
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}
function darkenHex(hex) {
  return '#'+[1,3,5].map(i=>Math.max(0,parseInt(hex.slice(i,i+2),16)-60).toString(16).padStart(2,'0')).join('');
}

function setFont(v) { document.documentElement.style.setProperty('--font-doc',v); }
function setFontSize(v) { 
  document.documentElement.style.setProperty('--font-size-doc',`${v}px`); 
  document.getElementById('font-size-display').textContent=`${v}px`; 
  debounceSave();
}

function setMargin(v) {
  document.getElementById('margin-display').textContent = `${v}cm`;
  document.getElementById('edu-document').style.padding = `${v}cm`;
  debounceSave();
}

function toggleNumberCircles(checked) {
  const doc = document.getElementById('edu-document');
  if (checked) {
    doc.classList.remove('no-number-circles');
  } else {
    doc.classList.add('no-number-circles');
  }
  debounceSave();
}
function setQSpacing(v) { document.documentElement.style.setProperty('--q-spacing',`${v}px`); document.getElementById('spacing-display').textContent=`${v}px`; }
function setNumbering(v) { state.numbering=v; renumberAll(); }

function setStyle(style) {
  document.querySelectorAll('.style-preset-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(`style-${style}`)?.classList.add('active');
  const fs = document.getElementById('font-select');
  const shortcuts = {
    formal: ['#1e3a5f','#dce8f5','#0d1f35',"'Times New Roman', serif"],
    modern: ['#4f46e5','#e0e7ff','#312e81',"'Inter', sans-serif"],
    kids:   ['#f59e0b','#fef3c7','#92400e',"'Outfit', sans-serif"],
    minimal:['#374151','#f3f4f6','#1f2937',"'Inter', sans-serif"],
    dark:   ['#111111','#f3f3f3','#000000',"'Inter', sans-serif"],
  };
  const s = shortcuts[style]; if (!s) return;
  setThemeColor(s[0],s[1],s[2]);
  setFont(s[3]); fs.value = s[3];
  document.getElementById('custom-color-picker').value = s[0];
}

/* ---- CLEAR / EXPORT ---- */
function clearAll() {
  if (!confirm('Limpar todas as questões?')) return;
  document.getElementById('questions-container').innerHTML = '';
  state.questionCount = 0; updateEmptyState();
  state.showAnswerKey = false;
  document.getElementById('answer-key-section').style.display = 'none';
  document.getElementById('answer-key-label').textContent = 'Ver Gabarito';
  localStorage.removeItem('edubuilder-state');
}

const PREMIUM_TYPES = ['multiple-choice-2col','true-false','table'];
function hasPremiumQuestions() {
  return !!document.querySelector(PREMIUM_TYPES.map(t => `[data-type="${t}"]`).join(','));
}

function exportToPDF() {
  const premium = window.authModule ? window.authModule.isPremium(state.userData) : false;
  if (!premium && hasPremiumQuestions()) {
    openUpgradeModal();
    showToast('👑 Assine o Premium para exportar com esses tipos de questão!');
    return;
  }
  if (state.showAnswerKey) buildAnswerKey();
  window.print();
}


/* ---- TITLE SIZE ---- */
function changeTitleSize(delta) {
  const title = document.querySelector('.doc-main-title');
  const current = parseFloat(window.getComputedStyle(title).fontSize);
  const newSize = Math.max(12, Math.min(60, current + delta));
  title.style.fontSize = newSize + 'px';
  saveToStorage();
}

/* ---- TOGGLE SECTIONS ---- */
function toggleStudentInfo() {
  const el = document.getElementById('student-info');
  const label = document.getElementById('student-info-toggle');
  if (el.style.display === 'none') {
    el.style.display = '';
    if (label) label.textContent = 'Ocultar Info Aluno';
  } else {
    el.style.display = 'none';
    if (label) label.textContent = 'Mostrar Info Aluno';
  }
}
function toggleInstructions() {
  const el = document.getElementById('instructions-block');
  const label = document.getElementById('instructions-toggle');
  if (el.style.display === 'none') {
    el.style.display = '';
    if (label) label.textContent = 'Ocultar Instru\u00e7\u00f5es';
  } else {
    el.style.display = 'none';
    if (label) label.textContent = 'Mostrar Instru\u00e7\u00f5es';
  }
}

function toggleCalcAnswer(btn) {
  const block = btn.closest('.question-block');
  const row = block.querySelector('.calc-answer-row');
  if (row.style.display === 'none') {
    row.style.display = '';
  } else {
    row.style.display = 'none';
  }
}

/* ---- MC SIDE IMAGE ---- */
function triggerMCSideUpload(el) {
  const block = el.closest('.question-block');
  block.querySelector('.mc-side-upload').click();
}
function handleMCSideUpload(event, input) {
  const file = event.target.files[0]; if (!file) return;
  const block = input.closest('.question-block');
  const ph = block.querySelector('.mc-side-ph');
  const wrap = block.querySelector('.mc-img-wrap');
  const img = wrap.querySelector('.mc-side-img');
  const rmBtn = block.querySelector('.mc-img-rm');
  const reader = new FileReader();
  reader.onload = e => { img.src = e.target.result; ph.style.display = 'none'; wrap.style.display = 'flex'; rmBtn.style.display = 'inline-block'; };
  reader.readAsDataURL(file);
}
function removeMCSideImage(btn) {
  const block = btn.closest('.question-block');
  block.querySelector('.mc-side-ph').style.display = 'flex';
  block.querySelector('.mc-img-wrap').style.display = 'none';
  block.querySelector('.mc-side-img').src = '';
  btn.style.display = 'none';
}

/* ---- PLACEHOLDERS / KEYBOARD ---- */
function setupEditablePlaceholders() {
  document.addEventListener('focusin', e => {
    const el = e.target; if (!el.classList.contains('editable')) return;
    if (el.textContent.trim() === el.dataset.placeholder) {
      const r = document.createRange(); r.selectNodeContents(el);
      window.getSelection().removeAllRanges(); window.getSelection().addRange(r);
    }
  });
  document.addEventListener('input', e => {
    if (e.target.classList.contains('editable')) debounceSave();
  });
}
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey||e.metaKey)&&e.key==='p'){e.preventDefault();exportToPDF();}
    if ((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();saveToStorage();showToast('💾 Salvo!');}
    if (e.key==='Escape') closeSettings();
  });
}

/* ---- TOAST ---- */
function showToast(msg) {
  let t = document.getElementById('edu-toast');
  if (!t) {
    t = document.createElement('div'); t.id='edu-toast';
    t.style.cssText='position:fixed;bottom:22px;right:22px;z-index:9999;background:#1c1c2e;color:#fff;padding:9px 16px;border-radius:9px;font-size:.8rem;font-weight:600;border:1px solid rgba(255,255,255,.1);box-shadow:0 4px 20px rgba(0,0,0,.4);opacity:0;transition:opacity .2s;font-family:Inter,sans-serif';
    document.body.appendChild(t);
  }
  t.textContent = msg; t.style.opacity = '1';
  clearTimeout(t._t); t._t = setTimeout(()=>t.style.opacity='0', 2200);
}

/* ---- STORAGE & HISTORY ---- */
let undoStack = [];
let redoStack = [];
let isRestoring = false;

let saveTimer = null;
function debounceSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveToStorage, 1400); }

function saveToStorage() {
  try {
    const data = {
      html: document.getElementById('questions-container').innerHTML,
      docTitle: document.getElementById('edu-document').querySelector('.doc-main-title')?.innerHTML,
      footer: document.querySelector('.footer-text')?.innerHTML,
      instructions: document.querySelector('.instructions-text')?.innerHTML,
      logoSrc: document.getElementById('logo-img').src,
      logoVisible: document.getElementById('logo-img').style.display !== 'none',
      themeColor: state.themeColor, themeLight: state.themeLight, themeDark: state.themeDark,
      numbering: state.numbering,
      fontSelect: document.getElementById('font-select').value,
      fontSize: document.getElementById('font-size-range').value,
      spacing: document.getElementById('spacing-range').value,
      circleNumbers: document.getElementById('circle-numbers-check').checked,
      docMargin: document.getElementById('margin-range').value,
      ts: Date.now(),
    };
    
    if (!isRestoring) {
      if (undoStack.length === 0) {
        undoStack.push(data);
      } else {
        const last = undoStack[undoStack.length - 1];
        if (last.html !== data.html || last.docTitle !== data.docTitle || last.footer !== data.footer || last.instructions !== data.instructions || last.logoSrc !== data.logoSrc || last.logoVisible !== data.logoVisible) {
           undoStack.push(data);
           if (undoStack.length > 30) undoStack.shift();
           redoStack = [];
        }
      }
    }

    localStorage.setItem('edubuilder-state', JSON.stringify(data));
  } catch(e) { console.warn('[EduBuilder] Save failed:', e); }
}

function applyStateToDOM(d) {
  if (d.html !== undefined) document.getElementById('questions-container').innerHTML = d.html;
  const titleEl = document.getElementById('edu-document').querySelector('.doc-main-title');
  if (d.docTitle !== undefined && titleEl) titleEl.innerHTML = d.docTitle;
  const footerEl = document.querySelector('.footer-text');
  if (d.footer !== undefined && footerEl) footerEl.innerHTML = d.footer;
  const instrEl = document.querySelector('.instructions-text');
  if (d.instructions !== undefined && instrEl) instrEl.innerHTML = d.instructions;
  
  if (d.logoVisible !== false && d.logoSrc) {
    document.getElementById('logo-img').src = d.logoSrc;
    document.getElementById('logo-img').style.display = 'block';
    document.getElementById('logo-placeholder').style.display = 'none';
  } else if (d.logoVisible === false) {
    document.getElementById('logo-img').style.display = 'none';
    document.getElementById('logo-placeholder').style.display = 'flex';
  }
  
  if (d.themeColor) { state.themeColor=d.themeColor; state.themeLight=d.themeLight; state.themeDark=d.themeDark; applyTheme(); document.getElementById('custom-color-picker').value=d.themeColor; }
  if (d.numbering) { state.numbering=d.numbering; document.getElementById('numbering-select').value=d.numbering; }
  if (d.fontSelect) { setFont(d.fontSelect); document.getElementById('font-select').value=d.fontSelect; }
  if (d.fontSize) { setFontSize(d.fontSize); document.getElementById('font-size-range').value=d.fontSize; }
  if (d.spacing) { setQSpacing(d.spacing); document.getElementById('spacing-range').value=d.spacing; }
  if (d.docMargin) { setMargin(d.docMargin); document.getElementById('margin-range').value=d.docMargin; }
  if (d.circleNumbers !== undefined) { 
    document.getElementById('circle-numbers-check').checked = d.circleNumbers; 
    toggleNumberCircles(d.circleNumbers); 
  }
  renumberAll(); updateEmptyState();
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem('edubuilder-state'); if (!raw) return;
    const d = JSON.parse(raw);
    applyStateToDOM(d);
    undoStack = [d];
    const age = Math.round((Date.now()-d.ts)/60000);
    if (age < 90) showToast(`📂 Rascunho restaurado (${age} min atrás)`);
  } catch(e) { console.warn('[EduBuilder] Load failed:', e); }
}

function undo() {
  if (undoStack.length <= 1) { showToast('Nada para desfazer'); return; }
  const current = undoStack.pop();
  redoStack.push(current);
  const previous = undoStack[undoStack.length - 1];
  
  isRestoring = true;
  applyStateToDOM(previous);
  localStorage.setItem('edubuilder-state', JSON.stringify(previous));
  isRestoring = false;
  showToast('Desfeito');
}

function redo() {
  if (redoStack.length === 0) { showToast('Nada para refazer'); return; }
  const next = redoStack.pop();
  undoStack.push(next);
  
  isRestoring = true;
  applyStateToDOM(next);
  localStorage.setItem('edubuilder-state', JSON.stringify(next));
  isRestoring = false;
  showToast('Refeito');
}

/* ---- EXPORT / IMPORT JSON ---- */
function exportSheet() {
  saveToStorage(); // ensure latest changes
  const raw = localStorage.getItem('edubuilder-state');
  if (!raw) return showToast('Nada para salvar');
  
  const blob = new Blob([raw], {type: 'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  
  const titleEl = document.getElementById('edu-document').querySelector('.doc-main-title');
  let filename = 'atividade.json';
  if (titleEl && titleEl.textContent.trim() && titleEl.textContent.trim() !== 'AVALIAÇÃO DE MATEMÁTICA') {
    filename = titleEl.textContent.trim().replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.json';
  }
  
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
  showToast('Arquivo salvo!');
}

function importSheet(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.html !== undefined) {
        localStorage.setItem('edubuilder-state', JSON.stringify(data));
        isRestoring = true;
        applyStateToDOM(data);
        undoStack = [data];
        redoStack = [];
        isRestoring = false;
        showToast('Arquivo carregado com sucesso!');
      } else {
        showToast('Arquivo JSON inválido.');
      }
    } catch (err) {
      console.error(err);
      showToast('Erro ao ler arquivo.');
    }
    event.target.value = '';
  };
  reader.readAsText(file);
}

/* ---- ERASER MODE ---- */
let eraserMode = false;
let hoveredElement = null;

function toggleEraserMode() {
  eraserMode = !eraserMode;
  const btn = document.getElementById('btn-eraser');
  if (eraserMode) {
    document.body.classList.add('eraser-mode');
    btn.classList.add('eraser-active-btn');
    showToast('Modo Borracha: Clique em qualquer elemento para apagar');
  } else {
    document.body.classList.remove('eraser-mode');
    btn.classList.remove('eraser-active-btn');
    if (hoveredElement) { hoveredElement.classList.remove('eraser-hover'); hoveredElement = null; }
    showToast('Modo Borracha desativado');
  }
}

const nonPrintableSelector = '.question-toolbar, .q-toolbar-actions, .q-img-upload, .add-alt-btn, .question-footer-bar, .q-img-remove, .mc-side-ph, .mc-side-upload, .alt-actions, .logo-placeholder, .controls-hint, .btn, button';

function isPrintable(el) {
  if (el.closest(nonPrintableSelector)) return false;
  return true;
}

document.addEventListener('mouseover', (e) => {
  if (!eraserMode) return;
  const doc = document.getElementById('edu-document');
  if (!doc.contains(e.target) && e.target !== doc) return;
  if (!isPrintable(e.target)) return;
  
  if (hoveredElement) hoveredElement.classList.remove('eraser-hover');
  hoveredElement = e.target;
  hoveredElement.classList.add('eraser-hover');
});

document.addEventListener('mouseout', (e) => {
  if (!eraserMode) return;
  if (hoveredElement === e.target) {
    hoveredElement.classList.remove('eraser-hover');
    hoveredElement = null;
  }
});

document.addEventListener('click', (e) => {
  if (!eraserMode) return;
  const doc = document.getElementById('edu-document');
  if (!doc.contains(e.target)) return;
  
  e.preventDefault();
  e.stopPropagation();
  
  const el = e.target;
  if (el.id === 'edu-document') { showToast('Não apague o documento base!'); return; }
  if (!isPrintable(el)) { showToast('Este é um controle do sistema, não sai no PDF!'); return; }
  
  el.remove();
  hoveredElement = null;
  saveToStorage();
  showToast('Apagado! (Desfazer: 🔙)');
}, true);

/* =============================================
   AUTH UI
   ============================================= */

function updateAuthUI(user, userData) {
  const btn = document.getElementById('auth-topbar-btn');
  const avatarEl = document.getElementById('auth-btn-avatar');
  const labelEl = document.getElementById('auth-btn-label');
  if (!btn) return;
  const am = window.authModule;

  if (user) {
    const premium = am ? am.isPremium(userData) : false;
    const name = user.displayName || user.email || 'Usuário';
    avatarEl.textContent = name.charAt(0).toUpperCase();
    avatarEl.style.display = 'flex';
    labelEl.textContent = premium ? '👑 ' + name.split(' ')[0] : name.split(' ')[0];
    btn.onclick = openProfileModal;
    btn.classList.toggle('premium-user', premium);
  } else {
    avatarEl.style.display = 'none';
    labelEl.textContent = 'Entrar';
    btn.onclick = openAuthModal;
    btn.classList.remove('premium-user');
  }
}

function applyPremiumRestrictions(premium) {
  document.querySelectorAll('.premium-only-setting').forEach(el => {
    el.classList.toggle('premium-locked', !premium);
  });
  const colorPicker = document.getElementById('custom-color-picker');
  if (colorPicker) colorPicker.disabled = !premium;
  const marginRange = document.getElementById('margin-range');
  if (marginRange) marginRange.disabled = !premium;
}

/* -- Auth Modal -- */
function openAuthModal() {
  if (state.currentUser) { openProfileModal(); return; }
  document.getElementById('auth-modal').style.display = 'flex';
}
function closeAuthModal() { document.getElementById('auth-modal').style.display = 'none'; }
function closeAuthOutside(e) { if (e.target.id === 'auth-modal') closeAuthModal(); }

function switchAuthTab(tab) {
  document.getElementById('auth-panel-login').style.display = tab === 'login' ? '' : 'none';
  document.getElementById('auth-panel-signup').style.display = tab === 'signup' ? '' : 'none';
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-signup').classList.toggle('active', tab === 'signup');
  hideAuthError();
}

function showAuthError(msg) {
  const el = document.getElementById('auth-error');
  el.textContent = msg; el.style.display = 'block';
}
function hideAuthError() {
  const el = document.getElementById('auth-error');
  if (el) el.style.display = 'none';
}

async function handleGoogleAuth() {
  const am = window.authModule;
  if (!am) { showAuthError('Firebase não carregado.'); return; }
  try {
    hideAuthError();
    await am.signInWithGoogle();
    closeAuthModal();
    showToast('✅ Logado com Google!');
  } catch(e) {
    showAuthError('Erro ao entrar com Google: ' + (e.message || e));
  }
}

async function handleEmailLogin() {
  const am = window.authModule;
  if (!am) { showAuthError('Firebase não carregado.'); return; }
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-password').value;
  if (!email || !pass) { showAuthError('Preencha e-mail e senha.'); return; }
  try {
    hideAuthError();
    await am.signInWithEmail(email, pass);
    closeAuthModal();
    showToast('✅ Login realizado!');
  } catch(e) {
    showAuthError('Erro: ' + (e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password' ? 'E-mail ou senha incorretos.' : e.message));
  }
}

async function handleEmailSignup() {
  const am = window.authModule;
  if (!am) { showAuthError('Firebase não carregado.'); return; }
  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const pass = document.getElementById('signup-password').value;
  if (!name || !email || !pass) { showAuthError('Preencha todos os campos.'); return; }
  if (pass.length < 6) { showAuthError('Senha deve ter pelo menos 6 caracteres.'); return; }
  try {
    hideAuthError();
    await am.signUpWithEmail(name, email, pass);
    closeAuthModal();
    showToast('🎉 Conta criada com sucesso!');
  } catch(e) {
    showAuthError('Erro: ' + (e.code === 'auth/email-already-in-use' ? 'Este e-mail já está em uso.' : e.message));
  }
}

async function handleSignOut() {
  const am = window.authModule;
  if (am) await am.signOut();
  closeProfileModal();
  showToast('👋 Desconectado.');
}

/* -- Profile Modal -- */
function openProfileModal() {
  const user = state.currentUser;
  const userData = state.userData;
  if (!user) { openAuthModal(); return; }
  const am = window.authModule;
  const premium = am ? am.isPremium(userData) : false;

  document.getElementById('profile-name').textContent = user.displayName || 'Usuário';
  document.getElementById('profile-email').textContent = user.email || '';
  document.getElementById('profile-avatar-lg').textContent = (user.displayName || user.email || 'U').charAt(0).toUpperCase();
  document.getElementById('profile-avatar-lg').style.background = premium
    ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#4f46e5,#7c3aed)';

  const badge = document.getElementById('plan-badge');
  const desc = document.getElementById('plan-desc');
  const expiry = document.getElementById('plan-expiry');
  badge.textContent = premium ? '👑 PREMIUM' : 'FREE';
  badge.className = 'plan-badge ' + (premium ? 'plan-badge-premium' : '');
  desc.textContent = premium ? 'Acesso completo' : 'Acesso básico — faça upgrade para exportar com questões premium!';

  if (premium && userData && userData.subscriptionEnd) {
    const d = userData.subscriptionEnd.toDate ? userData.subscriptionEnd.toDate() : new Date(userData.subscriptionEnd);
    expiry.textContent = 'Expira em: ' + d.toLocaleDateString('pt-BR');
    expiry.style.display = 'block';
  } else {
    expiry.style.display = 'none';
  }

  document.getElementById('profile-modal').style.display = 'flex';
}
function closeProfileModal() { document.getElementById('profile-modal').style.display = 'none'; }
function closeProfileOutside(e) { if (e.target.id === 'profile-modal') closeProfileModal(); }

/* -- Upgrade Modal -- */
function openUpgradeModal() {
  if (document.getElementById('profile-modal')) closeProfileModal();
  document.getElementById('upgrade-modal').style.display = 'flex';
  document.querySelectorAll('.upgrade-plan-card').forEach(c => {
    c.onclick = () => {
      document.querySelectorAll('.upgrade-plan-card').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
    };
  });
}
function closeUpgradeModal() { document.getElementById('upgrade-modal').style.display = 'none'; }
function closeUpgradeOutside(e) { if (e.target.id === 'upgrade-modal') closeUpgradeModal(); }

async function handleUpgradeClick() {
  if (!state.currentUser) {
    closeUpgradeModal();
    openAuthModal();
    showToast('Faça login para assinar o Premium!');
    return;
  }
  
  const btn = document.querySelector('.upgrade-cta-btn');
  const originalText = btn.textContent;
  
  try {
    btn.textContent = 'Gerando pagamento... ⏳';
    btn.disabled = true;

    const selectedCard = document.querySelector('.upgrade-plan-card.selected');
    const plan = selectedCard ? selectedCard.dataset.plan : 'mensal';

    // Rota configurada no seu backend local
    const response = await fetch('http://localhost:3000/create-preference', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userId: state.currentUser.uid,
        plan: plan
      })
    });

    if (!response.ok) {
      throw new Error('Falha na comunicação com o servidor');
    }

    const data = await response.json();
    
    if (data.init_point) {
      // Redireciona o usuário para o Mercado Pago
      window.location.href = data.init_point;
    } else {
      throw new Error('Link de pagamento não recebido');
    }
    
  } catch (err) {
    console.error('Erro no checkout:', err);
    showToast('❌ Erro ao gerar pagamento. Tente novamente mais tarde.');
    btn.textContent = originalText;
    btn.disabled = false;
  }
}



