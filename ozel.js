'use strict';
/* ---------- Özel Denetim ----------
   Denetçinin getirdiği herhangi bir metni (belgelendirmeye esas rapor, başka bir tesis türünün mevzuatı…)
   maddelere böler ve yalnız o denetime özel bir sekme yapar. Metin Word'den, yapıştırarak ya da elle girilir.
   Bir denetimde birden çok ozel liste olabilir: 'ozel', 'ozel-2'… Adları insp.ozel[liste].ad'da durur.
   Maddeler denetim sürerken de eklenir, düzenlenir, çıkarılır; kimlikleri (oz-1, oz2-1…) yeniden kullanılmaz.
   Ekran yardımcıları ($, esc, DB, toast, cur…) app.js'tedir; buradaki işlevler çalışırken onlara başvurur. */

/* ---------- Metni maddelere bölme ----------
   Tanınan işaretler: "MADDE 19 –", "(1)", "1)", "1-", "1.", "1.2", "a)", "a-", "•", "-". İç içe olabilirler;
   numara yoldan kurulur ("19.1-a"). İşaretsiz satır önceki maddenin devamıdır (PDF'ten kopyalanan bölünmüş satırlar).
   Hiçbir satır atılmaz. Dönüş: [{ baslik: true, text } | { no, text, ust? }] */
const OZ_BOL = (() => {
  const HARF_TR = 'abcçdefgğhıiozlmnoöprsştuüvyz', HARF_EN = 'abcdefghiozlmnopqrstuvwxyz';
  const temiz = s => s.replace(/[\s\u00a0]+/g, ' ').trim();
  const son = s => s.replace(/[\s,;]+$/, '');
  function isaret(s) {
    let m;
    if ((m = s.match(/^(?:ge[çÇ][iİ]c[iİ]\s+|ek\s+)?madde\s+(\d{1,3}(?:\/[A-ZÇĞİÖŞÜ])?)\s*(?:[-–—:.]+\s*|$|(?=\())(.*)$/i))) return { tur: 'M', no: (/^ge/i.test(s) ? 'Geçici ' : /^ek/i.test(s) ? 'Ek ' : '') + m[1], text: m[2] };
    if ((m = s.match(/^\((\d{1,3})\)\s*(.*)$/))) return { tur: '(1)', no: m[1], text: m[2] };
    if ((m = s.match(/^(\d{1,3}(?:\.\d{1,3})+)\s*[.)-]?\s+(?=[A-ZÇĞİÖŞÜ“"])(.*)$/))) return { tur: '1.1', no: m[1], text: m[2] };
    if ((m = s.match(/^(\d{1,3})(\s*\)|\.(?!\d|\s*(?:madde|fıkra|ben[dt]|kat|sınıf|derece|yıl|gün))|\s*[-–—](?!\s*\d)|[-–—](?=\s))\s*(.*)$/))) return { tur: '1' + m[2].trim().replace(/[–—]/, '-'), no: m[1], text: m[3] };
    if ((m = s.match(/^\(?([a-zçğıöşü])\)\s*(.*)$/i)) || (m = s.match(/^([a-zçğıöşü])\s*[-–.]\s+(.*)$/))) return { tur: 'a', no: m[1].toLocaleLowerCase('tr'), text: m[2] };
    if ((m = s.match(/^(?:[•·▪◦●○■□➢➤✓✔*\uf000-\uf0ff]\s*|[-–—]\s+)(.*)$/))) return { tur: '•', no: '', text: m[1] };
    return null;
  }
  const ilkMi = i => i.no === '1' || i.no === 'a' || i.tur === '•';
  function ardisik(tur, a, b) {
    if (tur === 'a') return [HARF_TR, HARF_EN].some(h => h.includes(a) && h.indexOf(b) === h.indexOf(a) + 1);
    return +b === +a + 1;
  }
  function bol(metin, paragrafParagraf) {
    let satirlar = (Array.isArray(metin) ? metin : String(metin).split(/\r?\n/)).map(temiz).filter(Boolean);
    if (paragrafParagraf) return satirlar.map((s, n) => ({ no: String(n + 1), text: s }));
    // Tek paragrafa sıkışmış bentler: "…: a) …; b) …" ve "… . (2) …" ayrı satıra alınır
    satirlar = satirlar.flatMap(s => s.replace(/([;:,.])\s+(?=(?:[a-zçğıöşü]|\d{1,2})\)\s*\S)/g, '$1\n').replace(/([;:.])\s+(?=\(\d{1,2}\)\s*[A-ZÇĞİÖŞÜ])/g, '$1\n').replace(/^((?:ge[çÇ][iİ]c[iİ]\s+|ek\s+)?madde\s+\d{1,3}\s*[-–—:.]*)\s*(?=\(\d{1,2}\))/i, '$1\n').split('\n')).map(temiz).filter(Boolean);
    const isr = satirlar.map(isaret);
    if (!isr.some(Boolean)) return satirlar.map((s, n) => ({ no: String(n + 1), text: s }));

    const kok = [];           // { baslik } ya da düğüm { tur, no, text, alt }
    let yigin = [], acik = null, bekleyen = null;   // bekleyen: "MADDE"nin üstündeki başlık satırı
    satirlar.forEach((s, k) => {
      const i = isr[k], sonraki = isr[k + 1];
      if (!i) {
        const bitti = !acik || !acik.text || acik.text.length < 45 || /[.:;!?)”"]$/.test(acik.text), yeniGrup = sonraki && (sonraki.tur === 'M' || ilkMi(sonraki));
        if (bitti && acik?.tur !== 'M' && yeniGrup && s.length <= 90 && !/[.,;:]$/.test(s) && /^[^a-zçğıöşü]/.test(s)) {
          yigin = []; acik = null;
          if (sonraki.tur === 'M') bekleyen = s; else kok.push({ baslik: s });
        } else if (bitti && yeniGrup && sonraki.tur !== 'M' && /[:;]$/.test(s) && (!acik || acik.tur !== 'M' || acik.text)) {
          yigin = [acik = { tur: '', no: '', text: s, alt: [] }]; kok.push(acik);   // "Tesiste;" gibi numarasız giriş
        } else if (acik) acik.text += (acik.text ? ' ' : '') + s;
        else { kok.push(acik = { tur: '', no: '', text: s, alt: [] }); yigin = [acik]; }
        return;
      }
      const d = { ...i, alt: [] };
      if (i.tur === 'M') { d.ad = bekleyen; bekleyen = null; yigin = []; }
      else if (i.tur === '1.1') {   // "1.2", "1." başlığının altına girer; üstü yoksa yalnız MADDE korunur
        const j = yigin.map(x => /^1/.test(x.tur) && i.no.startsWith(x.no + '.')).lastIndexOf(true);
        yigin.length = j >= 0 ? j + 1 : yigin[0]?.tur === 'M' ? 1 : 0;
      }
      else if (i.tur === '•') { const j = yigin.findIndex(x => x.tur === '•'); if (j >= 0) yigin.length = j; }
      else {
        let j = -1;
        // Sıradaki numara aranır; önce aynı yazılış ("2-" sonrası "3-"), yoksa karışık yazılış ("2-" sonrası "3.")
        const sayi = t => /^1.$/.test(t), ayni = [t => t === i.tur, t => sayi(t) && sayi(i.tur)];
        for (const u of ayni) for (let n = yigin.length - 1; n >= 0 && j < 0; n--) if (u(yigin[n].tur) && ardisik(i.tur, yigin[n].no, i.no)) j = n;
        if (j < 0 && ilkMi(i)) { if (yigin.at(-1)?.tur === i.tur) j = yigin.length - 1; }   // aynı düzeyde baştan başlayan sayım
        else if (j < 0) for (let n = yigin.length - 1; n >= 0; n--) if (yigin[n].tur === i.tur) { j = n; break; }
        if (j >= 0) yigin.length = j;
        else if (yigin.length === 1 && !yigin[0].tur && !/[:;]$/.test(yigin[0].text)) yigin = [];   // numarasız düz paragraf üst madde sayılmaz
      }
      const ust = yigin.at(-1);
      (ust ? ust.alt : kok).push(d);
      if (i.tur === '•') d.no = String((ust ? ust.alt : kok).filter(x => x.tur === '•').length);
      yigin.push(acik = d);
    });

    const out = []; let gorulen = {};
    const ekle = (no, text, ust) => {
      text = son(text); if (!text) return;
      let n = no; if (no && gorulen[no]) n = `${no} (${++gorulen[no]})`; else if (no) gorulen[no] = 1;
      out.push({ no: n, text, ...(ust ? { ust } : {}) });
    };
    const yol = (on, d) => !d.no ? on : !on || d.tur === '1.1' ? d.no : d.tur === '(1)' ? `${on}.${d.no}` : `${on}-${d.no}`;
    const gez = (d, on, ust) => {
      const no = yol(on, d);
      if (!d.alt.length) return ekle(no, d.text, ust);
      const giris = son(d.text).replace(/[;:]$/, '');
      // Kısa giriş ("Odalarda;") alt maddelerin önünde görünür; uzunsa ayrı madde olarak da korunur
      const kisa = giris.length <= 60;
      if (!kisa) ekle(no, giris, ust);
      for (const a of d.alt) gez(a, no, kisa ? [ust, giris].filter(Boolean).join('; ') : ust);
    };
    const baslik = t => { gorulen = {}; out.push({ baslik: true, text: t }); };
    let grupta = false;
    for (const d of kok) {
      if (d.baslik) { baslik(d.baslik); grupta = false; continue; }
      if (d.tur === 'M' && (d.ad || d.alt.length)) { baslik(`${/^\d/.test(d.no) ? 'Madde ' : ''}${/^\d/.test(d.no) ? d.no : d.no.replace(/(\S+)$/, 'Madde $1')}${d.ad ? ' – ' + d.ad : ''}`); grupta = true; }
      else if (d.tur === 'M' && grupta) { baslik(`Madde ${d.no}`); }
      gez(d, '', '');
    }
    return out;
  }
  return bol;
})();

/* ---------- Yardımcılar ---------- */
const OZ = 'ozel';
const isOZ = l => l === OZ || String(l).startsWith(OZ + '-');
const ozLists = insp => inspLists(insp).filter(isOZ);
const ozAd = (insp, l) => insp?.ozel?.[l]?.ad || 'Özel Denetim';
const ozInfo = id => { const ad = ozAd(cur, id); return { id, ad, kisaAd: ad.length > 26 ? ad.slice(0, 25).trim() + '…' : ad }; };
const isOzMadde = id => /^(oz|eh)\d*-\d+$/.test(id);   // denetim sürerken değiştirilebilen maddeler (eksik hususlar dahil)
const kapaliBolumler = insp => Object.values(insp.kapali || {}).flat();   // × ile kapatılan özel / eksik husus sekmelerinin bölümleri
const ozSonrakiNo = no => { const m = String(no || '').match(/^(.*?)(\d+)$/); return m ? m[1] + (+m[2] + 1) : ''; };
const ozSatirSay = t => Math.min(9, Math.max(2, Math.ceil((t || '').length / 27)));

// Önizleme satırlarından sekme (bölümler) üretir. Başlık satırları açılır başlık olur.
function ozSekme(insp, d) {
  let n = 1; const v = Object.keys(insp.ozel || {}).concat(inspLists(insp));
  while (v.includes(n === 1 ? OZ : `${OZ}-${n}`)) n++;
  const l = n === 1 ? OZ : `${OZ}-${n}`, kod = n === 1 ? 'oz' : 'oz' + n, ad = d.ad.trim();
  const bolumler = []; let sayac = 0, b = null;
  const ac = (baslik, ana) => bolumler.push(b = { liste: l, madde: 'J', kod: `${kod}b${bolumler.length + 1}`, baslik, ...(ana ? { ana: true } : {}), items: [] });
  for (const x of d.items) {
    const text = x.text.trim(); if (!text) continue;
    if (x.baslik) { ac(text); continue; }
    if (!b) ac(ad, true);
    sayac++;
    b.items.push({ id: `${kod}-${sayac}`, no: x.no?.trim() || String(sayac), text, ...(x.ust?.trim() ? { ust: x.ust.trim().replace(/[;:,]$/, '') } : {}) });
  }
  (insp.ozel ||= {})[l] = { ad, sayac, ...(d.dosya ? { dosya: d.dosya } : {}) };
  insp.sections.push(...bolumler.filter(x => x.items.length));
  return l;
}

/* ---------- Oluşturma ekranı ---------- */
let ozTaslak = [];       // { dosya, ad, items, hata }
let ozForm = { ad: '', sinif: '', tarih: '' };
let ozProg = '', ozHedef = null;
const ozBos = () => ({ no: '', text: '' });
function viewOzel(pid, hedef) {
  if ((ozHedef?.id || null) !== (hedef?.id || null)) ozTaslak = [];
  ozHedef = hedef || null;
  ozProg = progById(pid)?.id || '';
  setHeader(hedef ? 'Özel liste ekle' : 'Özel Denetim', hedef ? `#/d/${hedef.id}` : `#/p/${ozProg || '-'}`);
  $('#app').innerHTML = `
    <div class="card eh-yukle" id="ozDrop">
      <b>${hedef ? `“${esc(hedef.tesis.ad)}” denetimine liste ekleyin` : 'Kontrol listenizi kendiniz oluşturun'}</b>
      <p class="small muted">Belgelendirmeye esas rapor, bir tesis türünün mevzuat maddeleri ya da istediğiniz başka bir metin. Uygulama metni maddelere böler; her maddeyi “Uygun / Uygun değil / Aranmaz / Diğer” olarak işaretler, not ve fotoğraf eklersiniz. Metin telefonda okunur, hiçbir yere gönderilmez.</p>
      <label class="btn primary block">📄 Word dosyası seç<input type="file" accept=".docx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" multiple data-oz-file hidden></label>
      <div class="row" style="margin-top:8px">
        <button type="button" class="btn sm" data-oz="yapistir">📋 Metni yapıştır</button>
        <button type="button" class="btn sm" data-oz="elle">✎ Elle yaz</button>
      </div>
      <div id="ozYapistir" class="eh-yap" hidden>
        <textarea id="ozMetin" rows="9" placeholder="Metni buraya yapıştırın. “MADDE 19 – (1)”, “1-”, “a)”, “•” gibi işaretlerden maddelere bölünür."></textarea>
        <div class="row">
          <button type="button" class="btn sm primary" data-oz="bol">Maddelere böl</button>
          <button type="button" class="btn sm" data-oz="bol-satir">Her satır ayrı madde</button>
        </div>
      </div>
    </div>
    <div id="ozListe"></div>`;
  ozCiz();
}
const ozMaddeSay = d => d.items.filter(x => !x.baslik).length;
// Önizlemedeki bir madde satırı; eksik husus ekranı da (p: 'eh') aynı satırı kullanır
function ozSatir(it, i, p = 'oz') {
  const dg = `<div class="oz-b">${i ? `<button type="button" class="tbtn" data-${p}="birlestir">⤒ Birleştir</button>` : ''}${it.baslik ? '' : `<button type="button" class="tbtn" data-${p}="ayir">✂ Böl</button>`}<button type="button" class="tbtn" data-${p}="altina">+ Ekle</button><button type="button" class="tbtn" data-${p}="sil">🗑 Çıkar</button></div>`;
  return it.baslik
    ? `<div class="oz-m oz-bas" data-i="${i}"><input data-${p}-f="text" value="${esc(it.text)}" placeholder="Başlık" aria-label="Başlık">${dg}</div>`
    : `<div class="oz-m" data-i="${i}"><div class="oz-s"><input class="eh-no" data-${p}-f="no" value="${esc(it.no)}" aria-label="Madde no" placeholder="No"><div class="eh-tx">${it.ust != null ? `<input class="eh-ust" data-${p}-f="ust" value="${esc(it.ust)}" placeholder="Giriş (ör. Odalarda)" aria-label="Giriş">` : ''}<textarea data-${p}-f="text" rows="${ozSatirSay(it.text)}" placeholder="Madde metni">${esc(it.text)}</textarea></div></div>${dg}</div>`;
}
const OZ_IPUCU = '<p class="small muted oz-ip">“Böl”, metni imlecin olduğu yerden ikiye ayırır. “Birleştir”, maddeyi üsttekine katar. “Ekle”, altına boş madde açar.</p>';
// Madde düğmelerinin ortak işi. Dönüş: odaklanacak satır, -1 (odak yok) ya da false (yapılamadı)
function ozMaddeIslem(items, act, i, m) {
  if (act === 'altina') { items.splice(i + 1, 0, ozBos()); return i + 1; }
  if (act === 'sil') { items.splice(i, 1); if (!items.length) items.push(ozBos()); return -1; }
  if (act === 'birlestir') { const u = items[i - 1]; u.text = [u.text, items[i].text].filter(x => x.trim()).join(' '); items.splice(i, 1); return -1; }
  if (act === 'ayir') {
    const x = items[i], p = $('textarea', m).selectionStart, on = x.text.slice(0, p).trim(), arka = x.text.slice(p).trim();
    if (!on || !arka) { toast('Önce metnin içinde, bölmek istediğiniz yere dokunun; sonra “Böl”e basın.', 3500); return false; }
    x.text = on; items.splice(i + 1, 0, { no: '', text: arka, ...(x.ust ? { ust: x.ust } : {}) });
  }
  return -1;
}
function ozKart(d, k) {
  return `<div class="card eh-kart oz-kart form" data-k="${k}">
    <div class="eh-baslik"><b>${esc(d.dosya || 'Elle yazılan liste')}</b><button type="button" class="tbtn" data-oz="cikar">✕ Listeyi kaldır</button></div>
    ${d.hata ? `<div class="alert">${esc(d.hata)}</div>` : ''}
    <label>Listenin adı <span class="req">*</span> <span class="muted small">(sekmede ve raporda görünür)</span></label>
    <input data-oz-f="ad" value="${esc(d.ad)}" placeholder="ör. Belgelendirmeye esas rapor">
    <label>Maddeler <span class="muted small">(${ozMaddeSay(d)})</span></label>
    ${OZ_IPUCU}
    <div class="eh-maddeler">${d.items.map((it, i) => ozSatir(it, i)).join('')}</div>
    <div class="row"><button type="button" class="btn sm" data-oz="ekle">+ Madde ekle</button><button type="button" class="btn sm" data-oz="ekle-bas">+ Başlık ekle</button></div>
  </div>`;
}
function ozCiz() {
  const box = $('#ozListe'); if (!box) return;
  const n = ozTaslak.length;
  box.innerHTML = ozTaslak.map(ozKart).join('') + (n ? `<div class="card form eh-son">
      ${ozHedef ? '' : `<label>Tesis adı <span class="req">*</span></label><input data-oz-t="ad" value="${esc(ozForm.ad)}">
      <div class="two"><div><label>Sınıfı</label><input data-oz-t="sinif" value="${esc(ozForm.sinif)}" placeholder="ör. 4 yıldızlı"></div>
      <div><label>Denetim tarihi</label><input type="date" data-oz-t="tarih" value="${esc(ozForm.tarih)}"></div></div>`}
      <button type="button" class="btn primary block" data-oz="olustur" style="margin-top:12px">${ozHedef ? (n > 1 ? `${n} listeyi sekme olarak ekle` : 'Listeyi sekme olarak ekle') : `Denetimi başlat${n > 1 ? ` (${n} sekme)` : ''}`}</button>
      <p class="small muted">${ozHedef ? 'Var olan işaretlemeler, notlar ve fotoğraflar korunur. ' : 'Diğer kontrol listelerini sonradan “+ Sekme ekle” ile aynı denetime katabilirsiniz. '}Maddeleri denetim sırasında da ekleyip çıkarabilirsiniz.</p>
    </div>` : '');
}
function ozEkle(d) { ozTaslak.push(d); ozCiz(); $$('.oz-kart').at(-1)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
async function ozDosyalar(files) {
  for (const f of files) {
    const ad = f.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim();
    try { const items = OZ_BOL(await EKSIK.docxSatirlar(f)); if (!items.length) throw new Error('içinde metin bulunamadı.'); ozTaslak.push({ dosya: f.name, ad, items }); }
    catch (e) { ozTaslak.push({ dosya: f.name, ad, items: [ozBos()], hata: `Dosya okunamadı: ${e.message}` }); }
  }
  ozCiz();
  $$('.oz-kart').at(-files.length)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function ozAlan(t) {
  if (t.dataset.ozT) { ozForm[t.dataset.ozT] = t.value; return; }
  const d = ozTaslak[+t.closest('.oz-kart').dataset.k], m = t.closest('.oz-m');
  if (m) d.items[+m.dataset.i][t.dataset.ozF] = t.value; else d[t.dataset.ozF] = t.value;
}
async function ozTikla(b) {
  const act = b.dataset.oz, kart = b.closest('.oz-kart'), d = kart && ozTaslak[+kart.dataset.k];
  const m = b.closest('.oz-m'), i = m ? +m.dataset.i : -1;
  if (act === 'yapistir') { const y = $('#ozYapistir'); y.hidden = !y.hidden; if (!y.hidden) $('#ozMetin').focus(); return; }
  if (act === 'bol' || act === 'bol-satir') {
    const v = $('#ozMetin').value.trim(); if (!v) return toast('Önce metni yapıştırın.');
    const items = OZ_BOL(v, act === 'bol-satir');
    $('#ozMetin').value = ''; $('#ozYapistir').hidden = true;
    ozEkle({ dosya: 'Yapıştırılan metin', ad: '', items });
    toast(`${ozMaddeSay(ozTaslak.at(-1))} maddeye bölündü.`); return;
  }
  if (act === 'elle') return ozEkle({ dosya: '', ad: '', items: [{ no: '1', text: '' }] });
  if (act === 'olustur') return ozOlustur();
  if (!d) return;
  let odak = -1;
  if (act === 'cikar') { if (!confirm(`“${d.ad || d.dosya || 'Bu liste'}” kaldırılsın mı?`)) return; ozTaslak.splice(+kart.dataset.k, 1); }
  else if (act === 'ekle') { odak = d.items.push({ no: ozSonrakiNo(d.items.at(-1)?.no), text: '' }) - 1; }
  else if (act === 'ekle-bas') { odak = d.items.push({ baslik: true, text: '' }) - 1; }
  else { odak = ozMaddeIslem(d.items, act, i, m); if (odak === false) return; }
  const y = window.scrollY; ozCiz(); window.scrollTo(0, y);
  if (odak >= 0) $(`.oz-kart[data-k="${kart.dataset.k}"] .oz-m[data-i="${odak}"] [data-oz-f="text"]`)?.focus();
}
async function ozOlustur() {
  for (const [k, d] of ozTaslak.entries()) {
    const eksik = !d.ad.trim() ? 'Listenin adını yazın.' : !d.items.some(x => !x.baslik && x.text.trim()) ? `“${d.ad}” için en az bir madde yazın.` : '';
    if (!eksik) continue;
    const el = $(`.oz-kart[data-k="${k}"]`); el.scrollIntoView({ block: 'start' }); kaydir(window.scrollY - ustAlt() - 8);
    if (!d.ad.trim()) $('[data-oz-f="ad"]', el).focus({ preventScroll: true });
    return toast(eksik, 3500);
  }
  if (!ozHedef && !ozForm.ad.trim()) { $('[data-oz-t="ad"]').focus(); return toast('Tesis adını yazın.'); }
  const n = ozTaslak.length; let insp, ilk;
  if (ozHedef) {
    insp = await DB.get('inspections', ozHedef.id); if (!insp) return;
    for (const s of insp.sections) s.liste = secListOf(insp, s);
  } else {
    insp = { id: uid(), created: Date.now(), checklistId: OZ, checklistAd: ozTaslak.map(d => d.ad.trim()).join(' + '), sections: [], answers: {}, genel: '',
      tesis: { ad: ozForm.ad.trim(), tur: '', sinif: ozForm.sinif.trim() }, tarih: ozForm.tarih, neden: '' };
    if (ozProg) insp.programId = ozProg;
  }
  for (const d of ozTaslak) { const l = ozSekme(insp, d); ilk ||= l; }
  insp.aktifListe = ilk; insp.updated = insp.degisti = Date.now();
  await DB.put('inspections', insp);
  toast(ozHedef ? (n > 1 ? `${n} özel liste eklendi.` : 'Özel liste eklendi.') : 'Özel Denetim oluşturuldu.');
  ozTaslak = []; ozHedef = null; ozForm = { ad: '', sinif: '', tarih: '' };
  location.hash = `#/d/${insp.id}`;
}
document.addEventListener('dragover', e => { const z = e.target.closest?.('#ozDrop'); if (z) { e.preventDefault(); z.classList.add('drag'); } });
document.addEventListener('dragleave', e => { e.target.closest?.('#ozDrop')?.classList.remove('drag'); });
document.addEventListener('drop', e => {
  const z = e.target.closest?.('#ozDrop'); if (!z) return;
  e.preventDefault(); z.classList.remove('drag');
  if (e.dataTransfer?.files?.length) ozDosyalar(Array.from(e.dataTransfer.files));
});

/* ---------- Denetim sürerken madde ekleme, düzenleme, çıkarma ---------- */
let ozEd = null;         // açık düzenleyici: { id | yeni: bölüm kodu, no, ust, text }
const ozEdHTML = () => `<div class="oz-ed form">
    <div class="oz-s"><input class="eh-no" data-oz-ed="no" value="${esc(ozEd.no)}" placeholder="No" aria-label="Madde no"><div class="eh-tx">${ozEd.ust != null ? `<input class="eh-ust" data-oz-ed="ust" value="${esc(ozEd.ust)}" placeholder="Giriş" aria-label="Giriş">` : ''}<textarea data-oz-ed="text" rows="${ozSatirSay(ozEd.text) + 1}" placeholder="Madde metni">${esc(ozEd.text)}</textarea></div></div>
    <div class="row"><button type="button" class="btn sm primary" data-ozm="kaydet">Kaydet</button><button type="button" class="btn sm" data-ozm="vazgec">Vazgeç</button></div>
  </div>`;
const ozMaddeAraclari = it => isOzMadde(it.id) ? '<button type="button" class="tbtn" data-ozm="duzenle">✎ Maddeyi düzenle</button><button type="button" class="tbtn" data-ozm="cikar">🗑 Çıkar</button>' : '';
const ozBolumAlti = s => !isOZ(s.liste) && !isEH(s.liste) ? '' : ozEd?.yeni === s.kod ? `<div class="item">${ozEdHTML()}</div>` : `<button type="button" class="btn block oz-ekle" data-ozm="ekle" data-kod="${esc(s.kod)}">+ Madde ekle</button>`;
function ozYenile() { const y = window.scrollY; renderTab(); window.scrollTo(0, y); }
const ozBul = (insp, id) => { for (const s of [...insp.sections, ...kapaliBolumler(insp)]) { const i = s.items.findIndex(x => x.id === id); if (i > -1) return { s, i, x: s.items[i] }; } return null; };
// Listenin bilgisi ve son madde numarası; eski eksik husus denetimlerinde sayaç yoktur, maddelerden kurulur
function ozSayac(insp, l) {
  const j = isEH(l) ? ehOf(insp, l) : insp.ozel[l];
  j.sayac ??= Math.max(0, ...rawListSections(insp, l).flatMap(s => s.items).map(x => +x.id.split('-').pop() || 0));
  return j;
}
async function ozMaddeTikla(b) {
  const act = b.dataset.ozm, id = b.closest('.item')?.dataset.id;
  if (act === 'duzenle') {
    const f = ozBul(cur, id); ozEd = { id, no: f.x.no, text: f.x.text, ...(f.x.ust ? { ust: f.x.ust } : {}) };
    ozYenile(); $('[data-oz-ed="text"]')?.focus({ preventScroll: true }); return;
  }
  if (act === 'ekle') {
    const s = cur.sections.find(x => x.kod === b.dataset.kod);
    ozEd = { yeni: s.kod, no: ozSonrakiNo(s.items.at(-1)?.no), text: '' };
    ozYenile(); $('[data-oz-ed="text"]')?.focus(); return;
  }
  if (act === 'vazgec') { ozEd = null; return ozYenile(); }
  if (act === 'kaydet') {
    const text = ozEd.text.trim(), no = ozEd.no.trim(); if (!text) return toast('Madde metnini yazın.');
    if (ozEd.yeni) {
      const s = cur.sections.find(x => x.kod === ozEd.yeni), j = ozSayac(cur, s.liste);
      const n = ++j.sayac;
      s.items.push({ id: `${s.kod.replace(/b\d+$/, '')}-${n}`, no: no || `Ek-${n}`, text });
    } else {
      const f = ozBul(cur, ozEd.id); f.x.text = text; f.x.no = no || f.x.no;
      if (ozEd.ust?.trim()) f.x.ust = ozEd.ust.trim().replace(/[;:,]$/, ''); else delete f.x.ust;
    }
    const yeni = ozEd.yeni; ozEd = null; scheduleSave(); ozYenile();
    toast(yeni ? 'Madde eklendi.' : 'Madde güncellendi.'); return;
  }
  if (act === 'cikar') {
    const f = ozBul(cur, id), a = cur.answers[id], hafif = curPhotos[id] || [];
    if ((a || hafif.length) && !confirm(`${f.x.no} numaralı madde${a ? ', işaretlemesi ve notu' : ''}${hafif.length ? `${a ? ',' : ' ve'} ${hafif.length} fotoğrafı` : ''} denetimden çıkarılsın mı?\n\n30 gün “Son silinenler”de kalır.`)) return;
    const c = { id: 'm-' + cur.id + '-' + id, tur: 'madde', silindi: Date.now(), ad: `${cur.tesis.ad} • Md. ${f.x.no}`, inspId: cur.id, liste: f.s.liste, kod: f.s.kod, sira: f.i,
      kayit: f.x, cevap: a, tutanak: cur.tutanak?.[id], fotolar: (await Promise.all(hafif.map(p => DB.get('photos', p.id)))).filter(Boolean) };
    await DB.put('cop', c);
    for (const p of hafif) await DB.del('photos', p.id);
    ozSayac(cur, f.s.liste);
    f.s.items.splice(f.i, 1); delete cur.answers[id]; delete curPhotos[id]; if (cur.tutanak) delete cur.tutanak[id];
    if (ozEd?.id === id) ozEd = null;
    cur.degisti = Date.now(); await saveNow(); ozYenile();
    toast(`${f.x.no} numaralı madde çıkarıldı.`, 6000, ['Geri al', async () => {
      if (cur?.id !== c.inspId) { const s = await copGeriAl(c.id); await route(); return toast(s === true ? 'Geri alındı.' : s, 3000); }
      if (!(await DB.get('cop', c.id))) return;
      if (!ozGeriKoy(cur, c)) return toast('Bu maddenin listesi artık yok.');
      for (const p of c.fotolar) await DB.put('photos', p);
      if (hafif.length) curPhotos[id] = hafif;
      await saveNow(); await DB.del('cop', c.id);
      if ($('#progBar')) ozYenile(); else await route();
      toast('Geri alındı.');
    }]);
  }
}
// Çıkarılan maddeyi cevabıyla eski yerine koyar (fotoğrafları çağıran yazar)
function ozGeriKoy(insp, c) {
  const s = [...insp.sections, ...kapaliBolumler(insp)].find(x => x.liste === c.liste && x.kod === c.kod); if (!s) return false;
  s.items.splice(Math.min(c.sira, s.items.length), 0, c.kayit);
  if (c.cevap) insp.answers[c.kayit.id] = c.cevap;
  if (c.tutanak) (insp.tutanak ||= {})[c.kayit.id] = c.tutanak;
  return true;
}
/* Özel ve eksik husus sekmelerini × ile kapatma: bölümler insp.kapali[liste]'ye taşınır, veri silinmez.
   "+ Sekme ekle"den geri açılır. Kapalı sekme sayıma ve rapora girmez. */
async function ozSekmeKapat(l) {
  const ad = isEH(l) ? `Eksik husus: ${ehRef(ehOf(cur, l))}` : ozAd(cur, l);
  if (!confirm(`“${ad}” sekmesi kapansın mı?\n\nMaddeler, işaretlemeler, notlar ve fotoğraflar silinmez; “+ Sekme ekle”den yeniden açabilirsiniz. Kapalı sekmeler rapora girmez.`)) return;
  for (const s of cur.sections) s.liste = secListOf(cur, s);
  (cur.kapali ||= {})[l] = rawListSections(cur, l);
  cur.sections = cur.sections.filter(s => s.liste !== l);
  ozEd = null; if (tab === l) tab = null;
  cur.degisti = Date.now(); await saveNow(); viewChecklist();
  toast('Sekme kapatıldı. “+ Sekme ekle” ile yeniden açabilirsiniz.', 3200);
}
async function ozSekmeAc(l) {
  if (!cur.kapali?.[l]) return;
  cur.sections.push(...cur.kapali[l]); delete cur.kapali[l];
  for (const s of rawListSections(cur, l)) openSecs.add(`${l}|${s.kod}`);
  tab = cur.aktifListe = l;
  cur.degisti = Date.now(); await saveNow(); viewChecklist(); window.scrollTo(0, 0);
  toast('Sekme yeniden açıldı.');
}
const ozKapaliHTML = insp => Object.keys(insp.kapali || {}).map(l => `<button type="button" data-oz-ac="${l}"><b>↺ ${esc(isEH(l) ? 'Eksik hususlar' : ozAd(insp, l))}</b><span>${esc(isEH(l) ? ehRef(ehOf(insp, l)) : 'Özel liste')} • kapattığınız sekme, işaretlemeleriyle geri gelir</span></button>`).join('');

// Özel listeyi bütünüyle denetimden çıkarır (Bilgiler sayfasından)
async function ozKaldir(l) {
  if (!confirm(`“${ozAd(cur, l)}” sekmesi bu denetimden çıkarılsın mı?\n\nBu sekmedeki maddeler, işaretlemeler, notlar ve fotoğraflar kalıcı olarak silinir.`)) return;
  const ids = rawListSections(cur, l).flatMap(s => s.items.map(i => i.id));
  for (const id of ids) { delete cur.answers[id]; if (cur.tutanak) delete cur.tutanak[id]; for (const p of curPhotos[id] || []) await DB.del('photos', p.id); delete curPhotos[id]; }
  for (const x of ilvOf(cur, l)) { for (const p of curPhotos[x.id] || []) await DB.del('photos', p.id); delete curPhotos[x.id]; }
  if (cur.ilave) delete cur.ilave[l];
  for (const s of cur.sections) s.liste = secListOf(cur, s);
  cur.sections = cur.sections.filter(s => s.liste !== l);
  delete cur.ozel[l];
  if (cur.aktifListe === l) delete cur.aktifListe;
  cur.degisti = Date.now();
  await saveNow(); viewInfo(cur); toast('Liste çıkarıldı.');
}
const ozBilgiHTML = insp => ozLists(insp).map(l => `<div class="eh-bilgi"><b>Özel liste</b>
      <label>Listenin adı <span class="req">*</span></label><input name="ozAd_${l}" required value="${esc(ozAd(insp, l))}">
      ${inspLists(insp).length > 1 ? `<button type="button" class="tbtn" data-oz-kaldir="${l}">🗑 Bu listeyi denetimden çıkar</button>` : ''}</div>`).join('');
function ozBilgiKaydet(insp, f) {
  for (const l of ozLists(insp)) {
    const ad = f['ozAd_' + l]?.trim(); if (!ad || !insp.ozel?.[l]) continue;
    insp.ozel[l].ad = ad;
    for (const s of insp.sections) if (s.liste === l && s.ana) s.baslik = ad;
  }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-oz]'); if (b) return ozTikla(b);
  const m = e.target.closest('[data-ozm]'); if (m && cur) return ozMaddeTikla(m);
  const ac = e.target.closest('[data-oz-ac]'); if (ac && cur) return ozSekmeAc(ac.dataset.ozAc);
  const k = e.target.closest('[data-oz-kaldir]'); if (k && cur) return ozKaldir(k.dataset.ozKaldir);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-oz-f], [data-oz-t]')) ozAlan(t);
  else if (t.matches('[data-oz-ed]') && ozEd) ozEd[t.dataset.ozEd] = t.value;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-oz-file]') && t.files.length) { ozDosyalar(Array.from(t.files)); t.value = ''; }
});
