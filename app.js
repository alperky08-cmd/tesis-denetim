'use strict';

/* ---------- Sabitler ---------- */
const STATUS = {
  saglar:   { label: 'Sağlıyor' },
  saglamaz: { label: 'Sağlamıyor' },
  aranmaz:  { label: 'Aranmaz' },
  diger:    { label: 'Diğer' }
};
const ORDER = ['saglar', 'saglamaz', 'aranmaz', 'diger'];
const TESIS_TURLERI = ['Otel', 'Butik otel', 'Apart otel', 'Tatil köyü', 'Pansiyon', 'Kamping', 'Termal tesis',
  'Lokanta / Gastronomi tesisi', 'Eğlence yeri', 'Marina', 'Diğer'];

/* ---------- Yardımcılar ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = d => d ? new Date(d + (d.length === 10 ? 'T12:00' : '')).toLocaleDateString('tr-TR') : '';
const slug = s => String(s || 'tesis').toLocaleLowerCase('tr').replace(/[^a-z0-9çğıöşü]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- Veritabanı (IndexedDB: veriler yalnızca cihazda saklanır) ---------- */
const DB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tesis-denetim', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('inspections', { keyPath: 'id' });
      d.createObjectStore('photos', { keyPath: 'id' }).createIndex('insp', 'inspId');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const run = async (store, mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      let out; const req = fn(t.objectStore(store));
      if (req) req.onsuccess = () => (out = req.result);
      t.oncomplete = () => res(out);
      t.onerror = t.onabort = () => rej(t.error);
    });
  };
  return {
    get: (st, k) => run(st, 'readonly', s => s.get(k)),
    all: st => run(st, 'readonly', s => s.getAll()),
    put: (st, v) => run(st, 'readwrite', s => s.put(v)),
    del: (st, k) => run(st, 'readwrite', s => s.delete(k)),
    photosOf: id => run('photos', 'readonly', s => s.index('insp').getAll(id))
  };
})();

/* ---------- Durum ---------- */
let cur = null;          // açık denetim
let curPhotos = {};      // maddeId -> [{id,data}]
let filter = 'all';
let query = '';          // soru arama metni
const openNotes = new Set();

/* ---------- Arama ---------- */
// Büyük/küçük harf ve Türkçe karakter farkını yok sayar (ör. "saglik" → "sağlık").
// Her karakter tek karaktere eşlendiği için konumlar orijinal metinle aynı kalır.
const TR_MAP = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
const norm = s => Array.from(String(s ?? ''), ch => { const l = ch.toLocaleLowerCase('tr'); return l.length === 1 ? (TR_MAP[l] || l) : ch.toLowerCase(); }).join('');
const queryWords = () => norm(query).split(/\s+/).filter(Boolean);
const matchesQuery = it => { const w = queryWords(); if (!w.length) return true; const h = norm(`${it.no} ${it.text}`); return w.every(x => h.includes(x)); };
function highlight(text) {
  const w = queryWords(); if (!w.length) return esc(text);
  const n = norm(text), mark = new Array(text.length).fill(false);
  for (const x of w) { let i = n.indexOf(x); while (i !== -1) { mark.fill(true, i, i + x.length); i = n.indexOf(x, i + 1); } }
  let out = '', on = false;
  for (let i = 0; i < text.length; i++) {
    if (mark[i] !== on) { out += mark[i] ? '<mark>' : '</mark>'; on = mark[i]; }
    out += esc(text[i]);
  }
  return out + (on ? '</mark>' : '');
}
let saveTimer;

function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
async function saveNow() {
  clearTimeout(saveTimer);
  if (!cur) return;
  cur.updated = Date.now();
  await DB.put('inspections', cur);
}

const allItems = insp => insp.sections.flatMap(s => s.items);
function stats(insp) {
  const c = { saglar: 0, saglamaz: 0, aranmaz: 0, diger: 0, bos: 0, total: 0 };
  for (const it of allItems(insp)) {
    c.total++;
    const st = insp.answers[it.id]?.status;
    st ? c[st]++ : c.bos++;
  }
  c.done = c.total - c.bos;
  return c;
}

async function loadPhotos(id) {
  curPhotos = {};
  const ps = await DB.photosOf(id);
  ps.sort((a, b) => a.created - b.created);
  for (const p of ps) (curPhotos[p.itemId] ||= []).push(p);
}

function setHeader(title, back, actions = '', sub = '') {
  $('#title').textContent = title;
  const b = $('#back');
  if (back) { b.hidden = false; b.href = back; } else b.hidden = true;
  $('#hact').innerHTML = actions;
  $('#hsub').innerHTML = sub;
}

/* ---------- Yönlendirme ---------- */
window.addEventListener('hashchange', route);
async function route() {
  await saveNow();
  const p = (location.hash.slice(1) || '/').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  if (p[0] === 'yeni') { cur = null; return viewInfo(null); }
  if (p[0] === 'd' && p[1]) {
    const insp = await DB.get('inspections', p[1]);
    if (!insp) { location.hash = '#/'; return; }
    if (!cur || cur.id !== insp.id) { openNotes.clear(); filter = 'all'; query = ''; await loadPhotos(insp.id); }
    cur = insp;
    if (p[2] === 'bilgi') return viewInfo(cur);
    if (p[2] === 'rapor') return viewReport();
    return viewChecklist();
  }
  cur = null;
  return viewHome();
}

/* ---------- Ana sayfa ---------- */
async function viewHome() {
  setHeader('Tesis Denetim', null);
  const list = (await DB.all('inspections')).sort((a, b) => b.updated - a.updated);
  const cards = list.map(i => {
    const s = stats(i), pct = Math.round(s.done / s.total * 100);
    return `<div class="card insp">
      <h3>${esc(i.tesis.ad)}</h3>
      <div class="meta">${esc([i.tesis.tur, i.tesis.sinif, [i.tesis.ilce, i.tesis.il].filter(Boolean).join(' / ')].filter(Boolean).join(' • '))}<br>
        Denetim: ${fmtDate(i.tarih)} • ${s.done}/${s.total} madde${s.saglamaz ? ` • <b style="color:var(--no)">${s.saglamaz} sağlamıyor</b>` : ''}</div>
      <div class="minibar"><span style="width:${pct}%"></span></div>
      <div class="row">
        <a class="btn sm primary" href="#/d/${i.id}">Devam et</a>
        <a class="btn sm" href="#/d/${i.id}/rapor">Rapor</a>
        <button class="btn sm" data-export="${i.id}">Yedekle / Paylaş</button>
        <button class="btn sm danger" data-delete="${i.id}">Sil</button>
      </div>
    </div>`;
  }).join('');
  $('#app').innerHTML = `
    <a class="btn primary block" href="#/yeni" style="margin-bottom:12px">+ Yeni denetim başlat</a>
    ${cards || '<div class="empty">Henüz kayıtlı denetim yok.<br>“Yeni denetim başlat” ile başlayın.</div>'}
    <div class="card small muted">
      Kayıtlar ve fotoğraflar yalnızca bu cihazda tutulur, internet olmadan da çalışır.
      Cihaz değiştirmeden önce ya da tarayıcı verilerini silmeden önce “Yedekle” ile dosya alın.
      <div class="row" style="margin-top:10px">
        <label class="btn sm">Yedekten geri yükle<input type="file" accept=".json,application/json" id="importFile" hidden></label>
      </div>
    </div>`;
}

/* ---------- Tesis bilgileri formu ---------- */
function viewInfo(insp) {
  const t = insp?.tesis || {};
  const isNew = !insp;
  setHeader(isNew ? 'Yeni denetim' : 'Tesis bilgileri', isNew ? '#/' : `#/d/${insp.id}`);
  const opt = (arr, v) => arr.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  $('#app').innerHTML = `
  <form class="card form" id="infoForm" autocomplete="off">
    ${isNew && CHECKLISTS.length > 1 ? `<label>Kontrol listesi</label>
      <select name="checklist">${CHECKLISTS.map(c => `<option value="${c.id}">${esc(c.ad)}</option>`).join('')}</select>` : ''}
    <label>Tesis adı <span class="req">*</span></label>
    <input name="ad" required value="${esc(t.ad)}">
    <div class="two">
      <div><label>Tesis türü</label><select name="tur"><option value=""></option>${opt(TESIS_TURLERI, t.tur)}</select></div>
      <div><label>Sınıfı</label><input name="sinif" placeholder="ör. 5 yıldızlı" value="${esc(t.sinif)}"></div>
    </div>
    <div class="two">
      <div><label>Belge türü</label><select name="belgeTuru"><option value=""></option>${opt(['Turizm işletmesi belgesi', 'Turizm yatırımı belgesi', 'Diğer'], t.belgeTuru)}</select></div>
      <div><label>Belge no / tarihi</label><input name="belgeNo" value="${esc(t.belgeNo)}"></div>
    </div>
    <div class="two">
      <div><label>Oda sayısı</label><input name="oda" inputmode="numeric" value="${esc(t.oda)}"></div>
      <div><label>Yatak sayısı</label><input name="yatak" inputmode="numeric" value="${esc(t.yatak)}"></div>
    </div>
    <div class="two">
      <div><label>İl</label><input name="il" value="${esc(t.il)}"></div>
      <div><label>İlçe</label><input name="ilce" value="${esc(t.ilce)}"></div>
    </div>
    <label>Adres</label><textarea name="adres" rows="2">${esc(t.adres)}</textarea>
    <label>İşletme yetkilisi</label><input name="yetkili" value="${esc(t.yetkili)}">
    <div class="two">
      <div><label>Denetim tarihi</label><input type="date" name="tarih" value="${esc(insp?.tarih || today())}"></div>
      <div><label>Denetim nedeni</label><select name="neden"><option value=""></option>${opt(['Rutin denetim', 'Şikâyet', 'Belge değişikliği', 'Sınıf tespiti', 'Diğer'], insp?.neden)}</select></div>
    </div>
    <label>Denetim elemanları <span class="muted small">(her satıra bir isim — unvan)</span></label>
    <textarea name="denetciler" rows="3">${esc(insp?.denetciler)}</textarea>
    <button class="btn primary block" style="margin-top:16px">${isNew ? 'Denetime başla' : 'Kaydet'}</button>
  </form>`;
}

async function submitInfo(form) {
  const f = Object.fromEntries(new FormData(form));
  const tesis = { ad: f.ad.trim(), tur: f.tur, sinif: f.sinif, belgeTuru: f.belgeTuru, belgeNo: f.belgeNo, oda: f.oda, yatak: f.yatak, il: f.il, ilce: f.ilce, adres: f.adres, yetkili: f.yetkili };
  if (!cur) {
    const tpl = CHECKLISTS.find(c => c.id === f.checklist) || CHECKLISTS[0];
    cur = {
      id: uid(), created: Date.now(), updated: Date.now(),
      checklistId: tpl.id, checklistAd: tpl.ad,
      // Şablonun anlık kopyası: mevzuat listesi sonradan değişse de eski denetimler bozulmaz.
      sections: tpl.bolumler.map(b => ({
        madde: b.madde, baslik: b.baslik,
        items: b.sartlar.map((text, i) => ({ id: `${b.madde}-${i + 1}`, no: `${b.madde}.${i + 1}`, text }))
      })),
      answers: {}, genel: ''
    };
    curPhotos = {}; openNotes.clear(); filter = 'all'; query = '';
  }
  Object.assign(cur, { tesis, tarih: f.tarih, neden: f.neden, denetciler: f.denetciler });
  await saveNow();
  location.hash = `#/d/${cur.id}`;
}

/* ---------- Kontrol listesi ---------- */
function itemHTML(it) {
  const a = cur.answers[it.id] || {};
  const st = a.status;
  const photos = curPhotos[it.id] || [];
  const needWhy = st === 'saglamaz' || st === 'diger';
  const showNote = !!a.note || needWhy || openNotes.has(it.id);
  return `<article class="item ${st ? 'st-' + st : ''}" data-id="${it.id}">
    <div class="item-head"><span class="no">${highlight(it.no)}</span><p>${highlight(it.text)}</p></div>
    <div class="seg">${ORDER.map(k => `<button type="button" class="sbtn s-${k} ${st === k ? 'on' : ''}" data-status="${k}">${STATUS[k].label}</button>`).join('')}</div>
    <div class="note" ${showNote ? '' : 'hidden'}>
      <textarea data-note rows="2" placeholder="${st === 'saglamaz' ? 'Sağlamama gerekçesi / tespit…' : st === 'diger' ? 'Açıklama…' : 'Not…'}">${esc(a.note)}</textarea>
      <div class="warn" ${needWhy && !a.note?.trim() ? '' : 'hidden'}>Bu madde için gerekçe yazmanız önerilir.</div>
    </div>
    <div class="tools">
      ${showNote ? '' : '<button type="button" class="tbtn" data-act="note">✎ Not ekle</button>'}
      <label class="tbtn">📷 Fotoğraf çek<input type="file" accept="image/*" capture="environment" data-photo hidden></label>
      <label class="tbtn">🖼 Galeriden<input type="file" accept="image/*" multiple data-photo hidden></label>
    </div>
    ${photos.length ? `<div class="thumbs">${photos.map(p => `<img src="${p.data}" data-pid="${p.id}" alt="Fotoğraf">`).join('')}</div>` : ''}
  </article>`;
}

function viewChecklist() {
  setHeader(cur.tesis.ad, '#/',
    `<a class="hbtn" href="#/d/${cur.id}/bilgi">Bilgiler</a><a class="hbtn" href="#/d/${cur.id}/rapor">Rapor</a>`,
    `<div class="prog-wrap">
       <div class="prog"><span id="progBar"></span></div>
       <div class="prog-txt"><span id="progTxt"></span><span id="progSum"></span></div>
       <div class="search">
         <input type="search" id="q" placeholder="Soru ara (kelime ya da madde no)" value="${esc(query)}" autocomplete="off" enterkeyhint="search">
         <button type="button" id="qClear" aria-label="Aramayı temizle" ${query ? '' : 'hidden'}>×</button>
       </div>
       <div class="chips">
         ${[['all', 'Tümü'], ['bos', 'Cevaplanmamış'], ['saglamaz', 'Sağlamıyor'], ['diger', 'Diğer'], ['saglar', 'Sağlıyor'], ['aranmaz', 'Aranmaz']]
           .map(([k, l]) => `<button type="button" class="chip ${filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}
       </div>
     </div>`);
  $('#app').innerHTML = cur.sections.map(s => `
    <section class="sec" data-madde="${s.madde}">
      <h2 class="sec-h"><span class="t">Madde ${s.madde} – ${esc(s.baslik)}</span><span class="c"></span></h2>
      <div class="sec-body">${s.items.map(itemHTML).join('')}</div>
    </section>`).join('') + `
    <div class="empty" id="noMatch" hidden></div>
    <a class="btn primary block" href="#/d/${cur.id}/rapor" style="margin-top:8px">Raporu oluştur</a>`;
  updateProgress();
  applyFilter();
}

function updateProgress() {
  const s = stats(cur);
  const bar = $('#progBar'); if (!bar) return;
  bar.style.width = (s.done / s.total * 100) + '%';
  $('#progTxt').textContent = `${s.done} / ${s.total} madde değerlendirildi`;
  if (!query.trim()) $('#progSum').textContent = `✓${s.saglar}  ✗${s.saglamaz}  –${s.aranmaz}  ?${s.diger}`;
  for (const sec of cur.sections) {
    const el = $(`.sec[data-madde="${sec.madde}"] .c`);
    if (el) el.textContent = `${sec.items.filter(i => cur.answers[i.id]?.status).length}/${sec.items.length}`;
  }
}

function applyFilter() {
  $$('.chip').forEach(c => c.classList.toggle('on', c.dataset.filter === filter));
  let any = false, found = 0;
  const items = new Map(allItems(cur).map(i => [i.id, i]));
  for (const sec of $$('.sec')) {
    let vis = 0;
    for (const el of $$('.item', sec)) {
      const st = cur.answers[el.dataset.id]?.status;
      const show = (filter === 'all' || (filter === 'bos' ? !st : st === filter)) && matchesQuery(items.get(el.dataset.id));
      el.hidden = !show; if (show) vis++;
    }
    sec.hidden = vis === 0; if (vis) any = true;
    found += vis;
    // Arama yapılırken kapalı bölümler de açılır, böylece bulunan sorular görünür.
    if (query.trim() && vis) sec.classList.remove('closed');
  }
  const nm = $('#noMatch');
  if (nm) { nm.hidden = any; nm.textContent = query.trim() ? `“${query.trim()}” için uyan madde bulunamadı.` : 'Bu filtreye uyan madde yok.'; }
  const sum = $('#progSum');
  if (sum && query.trim()) sum.textContent = `${found} madde bulundu`;
}

function setQuery(v) {
  query = v;
  $('#qClear').hidden = !v;
  for (const it of allItems(cur)) {
    const el = $(`.item[data-id="${it.id}"] .item-head`);
    if (el) el.innerHTML = `<span class="no">${highlight(it.no)}</span><p>${highlight(it.text)}</p>`;
  }
  updateProgress();
  applyFilter();
}

function rerenderItem(id) {
  const old = $(`.item[data-id="${id}"]`); if (!old) return;
  const it = allItems(cur).find(i => i.id === id);
  const wasHidden = old.hidden;
  old.outerHTML = itemHTML(it);
  const el = $(`.item[data-id="${id}"]`); el.hidden = wasHidden;
  return el;
}

/* ---------- Fotoğraf ---------- */
async function compressPhoto(file, stamp, max = 1600, q = 0.72) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * r), h = Math.round(img.naturalHeight * r);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    // Fotoğrafa tarih-saat ve madde numarası damgası
    const fs = Math.max(14, Math.round(w / 45));
    g.font = `600 ${fs}px system-ui, sans-serif`;
    const tw = g.measureText(stamp).width;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(w - tw - fs * 1.2, h - fs * 1.9, tw + fs * 1.2, fs * 1.9);
    g.fillStyle = '#fff'; g.fillText(stamp, w - tw - fs * 0.6, h - fs * 0.6);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}

async function addPhotos(itemId, files) {
  const it = allItems(cur).find(i => i.id === itemId);
  for (const f of files) {
    try {
      const stamp = `${new Date().toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} • Md. ${it.no}`;
      const data = await compressPhoto(f, stamp);
      const p = { id: uid(), inspId: cur.id, itemId, data, created: Date.now() };
      await DB.put('photos', p);
      (curPhotos[itemId] ||= []).push(p);
    } catch (e) { toast('Fotoğraf eklenemedi: ' + (e?.message || 'bilinmeyen hata')); }
  }
  await saveNow();
  rerenderItem(itemId);
}

let lbPhoto = null;
function openLightbox(pid) {
  for (const [itemId, arr] of Object.entries(curPhotos)) {
    const p = arr.find(x => x.id === pid);
    if (p) { lbPhoto = { ...p, itemId }; $('#lightbox img').src = p.data; $('#lightbox').hidden = false; return; }
  }
}

/* ---------- Rapor ---------- */
function viewReport() {
  const s = stats(cur);
  const t = cur.tesis;
  const items = allItems(cur);
  const ans = id => cur.answers[id] || {};
  const tag = st => `<span class="tag ${st || 'bos'}">${st ? STATUS[st].label : 'Değerlendirilmedi'}</span>`;
  const photosHTML = id => (curPhotos[id] || []).length ? `<div class="rphotos">${curPhotos[id].map(p => `<img src="${p.data}" alt="">`).join('')}</div>` : '';
  const pct = n => s.total ? '%' + Math.round(n / s.total * 100) : '';
  const degerlendirilen = s.saglar + s.saglamaz;
  const uyum = degerlendirilen ? Math.round(s.saglar / degerlendirilen * 100) : null;

  const findings = (st) => items.filter(i => ans(i.id).status === st).map(i => `
    <div class="finding ${st}">
      <b>Madde ${i.no}</b> ${tag(st)}
      <div class="q">${esc(i.text)}</div>
      <div class="why ${ans(i.id).note?.trim() ? '' : 'missing'}">${ans(i.id).note?.trim() ? esc(ans(i.id).note) : 'Gerekçe yazılmamış.'}</div>
      ${photosHTML(i.id)}
    </div>`).join('');

  const otherPhotos = items.filter(i => !['saglamaz', 'diger'].includes(ans(i.id).status) && (curPhotos[i.id] || []).length);
  const denetciler = (cur.denetciler || '').split('\n').map(x => x.trim()).filter(Boolean);
  const eksikGerekce = items.filter(i => ['saglamaz', 'diger'].includes(ans(i.id).status) && !ans(i.id).note?.trim()).length;

  setHeader('Denetim raporu', `#/d/${cur.id}`);
  $('#app').innerHTML = `
  <div class="rep-actions noprint">
    <button class="btn primary" data-act="print">Yazdır / PDF kaydet</button>
    <button class="btn" data-export="${cur.id}">Yedekle / Paylaş</button>
    <a class="btn" href="#/d/${cur.id}">Listeye dön</a>
  </div>
  ${s.bos || eksikGerekce ? `<div class="alert noprint">
    ${s.bos ? `${s.bos} madde henüz değerlendirilmedi. ` : ''}${eksikGerekce ? `${eksikGerekce} “Sağlamıyor/Diğer” maddesinde gerekçe eksik.` : ''}</div>` : ''}
  <div class="report">
    <h1>TURİZM TESİSİ DENETİM RAPORU</h1>
    <div class="sub">${esc(cur.checklistAd)}</div>

    <h2>1. Tesis ve denetim bilgileri</h2>
    <table class="kv">
      ${[['Tesis adı', t.ad], ['Türü / Sınıfı', [t.tur, t.sinif].filter(Boolean).join(' – ')], ['Belge', [t.belgeTuru, t.belgeNo].filter(Boolean).join(' – ')],
         ['Kapasite', [t.oda && t.oda + ' oda', t.yatak && t.yatak + ' yatak'].filter(Boolean).join(' / ')], ['İl / İlçe', [t.il, t.ilce].filter(Boolean).join(' / ')],
         ['Adres', t.adres], ['İşletme yetkilisi', t.yetkili], ['Denetim tarihi', fmtDate(cur.tarih)], ['Denetim nedeni', cur.neden], ['Denetim elemanları', denetciler.join(', ')]]
        .filter(([, v]) => v).map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}
    </table>

    <h2>2. Özet</h2>
    <table class="sum">
      <tr><th>Durum</th><th>Madde</th><th>Oran</th></tr>
      ${ORDER.map(k => `<tr><td>${tag(k)}</td><td>${s[k]}</td><td>${pct(s[k])}</td></tr>`).join('')}
      ${s.bos ? `<tr><td>${tag()}</td><td>${s.bos}</td><td>${pct(s.bos)}</td></tr>` : ''}
      <tr><th>Toplam</th><th>${s.total}</th><th></th></tr>
    </table>
    ${uyum !== null ? `<p>Aranan şartlar içinde uygunluk oranı: <b>%${uyum}</b> (${s.saglar} / ${degerlendirilen}; “Aranmaz” ve “Diğer” hariç).</p>` : ''}

    <h2>3. Sağlanmayan şartlar ve gerekçeleri</h2>
    ${findings('saglamaz') || '<p class="muted">Sağlanmayan şart tespit edilmemiştir.</p>'}

    ${s.diger ? `<h2>4. “Diğer” olarak değerlendirilen maddeler</h2>${findings('diger')}` : ''}

    <h2>${s.diger ? 5 : 4}. Madde madde değerlendirme</h2>
    ${cur.sections.map(sec => `
      <h3>Madde ${sec.madde} – ${esc(sec.baslik)}</h3>
      <table class="all">
        <tr><th>No</th><th>Şart</th><th>Durum</th></tr>
        ${sec.items.map(i => `<tr><td>${i.no}</td><td>${esc(i.text)}${ans(i.id).note?.trim() ? `<div class="n muted small" style="margin-top:4px"><b>Not:</b> ${esc(ans(i.id).note)}</div>` : ''}</td><td>${tag(ans(i.id).status)}</td></tr>`).join('')}
      </table>`).join('')}

    ${otherPhotos.length ? `<h2>${s.diger ? 6 : 5}. Diğer fotoğraflar</h2>
      ${otherPhotos.map(i => `<div style="break-inside:avoid"><b>Madde ${i.no}</b> ${tag(ans(i.id).status)}${photosHTML(i.id)}</div>`).join('<br>')}` : ''}

    <h2>Genel değerlendirme ve sonuç</h2>
    <div class="gd-edit noprint"><textarea id="genel" placeholder="Denetim sonucuna ilişkin genel değerlendirmenizi yazın…">${esc(cur.genel)}</textarea></div>
    <div class="gd-print" id="genelPrint" style="display:none">${esc(cur.genel) || '—'}</div>

    <div class="sign">
      ${(denetciler.length ? denetciler : ['Denetim elemanı']).map(d => `<div>${esc(d)}<span>İmza</span></div>`).join('')}
      ${t.yetkili ? `<div>${esc(t.yetkili)}<span>İşletme yetkilisi – İmza</span></div>` : ''}
    </div>
  </div>`;
}

/* ---------- Yedekleme ---------- */
async function exportInspection(id) {
  await saveNow();
  const insp = await DB.get('inspections', id);
  const photos = await DB.photosOf(id);
  const name = `denetim-${slug(insp.tesis.ad)}-${insp.tarih || today()}.json`;
  const file = new File([JSON.stringify({ format: 'tesis-denetim', version: 1, inspection: insp, photos })], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Yedek dosyası indirildi.');
}

async function importFile(file) {
  try {
    const d = JSON.parse(await file.text());
    if (d.format !== 'tesis-denetim' || !d.inspection?.id) throw new Error('Bu dosya bir denetim yedeği değil.');
    const exists = await DB.get('inspections', d.inspection.id);
    if (exists && !confirm(`“${exists.tesis.ad}” denetimi bu cihazda zaten var. Yedekteki haliyle değiştirilsin mi?`)) return;
    if (exists) for (const p of await DB.photosOf(exists.id)) await DB.del('photos', p.id);
    await DB.put('inspections', d.inspection);
    for (const p of d.photos || []) await DB.put('photos', p);
    toast('Denetim geri yüklendi.');
    viewHome();
  } catch (e) { alert('Yedek yüklenemedi: ' + e.message); }
}

async function deleteInspection(id) {
  const insp = await DB.get('inspections', id);
  if (!insp || !confirm(`“${insp.tesis.ad}” denetimi ve tüm fotoğrafları bu cihazdan kalıcı olarak silinecek. Emin misiniz?`)) return;
  for (const p of await DB.photosOf(id)) await DB.del('photos', p.id);
  await DB.del('inspections', id);
  viewHome();
}

/* ---------- Olaylar ---------- */
document.addEventListener('click', async e => {
  const t = e.target;
  const item = t.closest('.item');

  const sb = t.closest('[data-status]');
  if (sb && item) {
    const id = item.dataset.id, k = sb.dataset.status;
    const a = cur.answers[id] ||= {};
    a.status = a.status === k ? undefined : k;
    if (!a.status && !a.note) delete cur.answers[id];
    scheduleSave(); updateProgress();
    const el = rerenderItem(id);
    if ((k === 'saglamaz' || k === 'diger') && a.status && !a.note) $('textarea', el)?.focus({ preventScroll: true });
    return;
  }
  if (t.closest('[data-act="note"]') && item) {
    openNotes.add(item.dataset.id);
    $('textarea', rerenderItem(item.dataset.id))?.focus();
    return;
  }
  if (t.matches('.thumbs img')) return openLightbox(t.dataset.pid);
  const ch = t.closest('[data-filter]');
  if (ch) { filter = ch.dataset.filter; applyFilter(); window.scrollTo(0, 0); return; }
  if (t.closest('#qClear')) { $('#q').value = ''; setQuery(''); $('#q').focus(); return; }
  const sh = t.closest('.sec-h');
  if (sh) { sh.parentElement.classList.toggle('closed'); return; }

  const lb = t.closest('[data-lb]');
  if (lb || t.id === 'lightbox') {
    if (lb?.dataset.lb === 'del' && lbPhoto && confirm('Bu fotoğraf silinsin mi?')) {
      await DB.del('photos', lbPhoto.id);
      curPhotos[lbPhoto.itemId] = curPhotos[lbPhoto.itemId].filter(p => p.id !== lbPhoto.id);
      rerenderItem(lbPhoto.itemId);
    }
    $('#lightbox').hidden = true; lbPhoto = null;
    return;
  }

  const ex = t.closest('[data-export]');
  if (ex) return exportInspection(ex.dataset.export);
  const del = t.closest('[data-delete]');
  if (del) return deleteInspection(del.dataset.delete);
  if (t.closest('[data-act="print"]')) { await saveNow(); window.print(); }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { setQuery(t.value); return; }
  if (t.matches('[data-note]')) {
    const item = t.closest('.item'), id = item.dataset.id;
    const a = cur.answers[id] ||= {};
    a.note = t.value;
    const w = $('.warn', item);
    if (w) w.hidden = !((a.status === 'saglamaz' || a.status === 'diger') && !t.value.trim());
    scheduleSave();
  } else if (t.id === 'genel') {
    cur.genel = t.value;
    $('#genelPrint').textContent = t.value || '—';
    scheduleSave();
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-photo]') && t.files.length) {
    const id = t.closest('.item').dataset.id;
    addPhotos(id, Array.from(t.files));
  } else if (t.id === 'importFile' && t.files[0]) importFile(t.files[0]);
});

// Arama kutusunda Enter klavyeyi kapatır (sonuçlar görünsün), Esc aramayı temizler
document.addEventListener('keydown', e => {
  if (e.target.id !== 'q') return;
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); window.scrollTo(0, 0); }
  else if (e.key === 'Escape') { e.target.value = ''; setQuery(''); }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'infoForm') { e.preventDefault(); submitInfo(e.target); }
});

// Uygulama arka plana alındığında (telefon kilitlenirken vb.) kaydet
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', saveNow);

/* ---------- Başlat ---------- */
if (navigator.storage?.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
route();
