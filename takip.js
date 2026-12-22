'use strict';
/* ---------- Denetim takibi ----------
   Görevlendirme PDF'inden (ya da yapıştırılan yazıdan) programdaki tesisler, başlangıç tarihi ve gün sayısı okunur.
   Programda saklanır: pr.takip = { baslangic: 'YYYY-MM-DD', gun, yer, yazi: { tarih, sayi }, kisi, unvan, sira: 'artan' | 'azalan' | 'program',
     tesisler: [{ id, belgeNo, ad, il, ilce, bitti, bittiTarih, sonuc, denetim }] }.
   denetim: elle seçilen denetimin id'si, '-' = eşleştirme; yoksa belge no ve ada göre kendiliğinden bulunur.
   Uygulamada denetimi olan tesiste tarih hep o denetimden okunur (tkTarihOf); bittiTarih yalnız denetimi olmayanlar içindir.
   PDF saklanmaz ve hiçbir yere gönderilmez; T.C. kimlik no gibi diğer bilgiler alınmaz.
   app.js'teki yardımcılar ($, esc, norm, DB, toast…) kullanılır. */

const TK_SONUC = ['Uygun', 'Eksik hususlar var', 'Kapalı', 'Denetlenemedi'];
const TK_IL = new Set(('adana adiyaman afyonkarahisar agri amasya ankara antalya artvin aydin balikesir bilecik bingol bitlis bolu burdur bursa canakkale cankiri corum denizli diyarbakir edirne elazig erzincan erzurum eskisehir gaziantep giresun gumushane hakkari hatay isparta mersin istanbul izmir kars kastamonu kayseri kirklareli kirsehir kocaeli konya kutahya malatya manisa kahramanmaras mardin mugla mus nevsehir nigde ordu rize sakarya samsun siirt sinop sivas tekirdag tokat trabzon tunceli sanliurfa usak van yozgat zonguldak aksaray bayburt karaman kirikkale batman sirnak bartin ardahan igdir yalova karabuk kilis osmaniye duzce').split(' '));
const TK_BELGE = /^(?:[A-ZÇĞİÖŞÜ]{1,3}[_-])?\d{3,6}$/;

let tk = null;          // açık takip sayfası { pr, insps }
let tkKirli = false, tkSayac;
let tkGeri = null;      // takip sayfasından açılan denetim; "Geri" oraya döner
let tkKonum = null;     // takip sayfasında kalınan yer { id, y }

async function takipSakla() {
  clearTimeout(tkSayac);
  if (!tkKirli || !tk) return;
  tkKirli = false; tk.pr.updated = Date.now();
  await DB.put('programs', tk.pr);
}
function takipDegisti() { tkKirli = true; clearTimeout(tkSayac); tkSayac = setTimeout(takipSakla, 300); }

/* ---- Tarih ve gün hesabı (telefonun yerel tarihiyle) ---- */
const tkGunStr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tkBugun = () => tkGunStr(new Date());
const tkGunNo = s => { const [y, a, g] = s.split('-').map(Number); return Math.round(Date.UTC(y, a - 1, g) / 864e5); };
const tkEkle = (s, n) => { const [y, a, g] = s.split('-').map(Number); return tkGunStr(new Date(y, a - 1, g + n, 12)); };
function takipGun(t, bugun = tkBugun()) {
  const gun = Math.max(0, Math.floor(+t.gun || 0));
  if (!t.baslangic || !gun) return { yazi: 'Gün sayısı girilmedi', alt: '“Düzenle” ile yazın' };
  const son = tkEkle(t.baslangic, gun - 1), kacinci = tkGunNo(bugun) - tkGunNo(t.baslangic) + 1, kalan = gun - kacinci;
  if (kacinci < 1) return { son, yazi: `${1 - kacinci} gün sonra başlıyor`, alt: `${gun} gün, son gün ${fmtDate(son)}` };
  if (kalan < 0) return { son, gecti: true, yazi: `Süre ${-kalan} gün önce doldu`, alt: `Son gün ${fmtDate(son)}` };
  return { son, az: kalan < 2, yazi: kalan ? `${kalan} gün kaldı` : 'Bugün son gün', alt: `Bugün ${kacinci}. gün / ${gun} • son gün ${fmtDate(son)}` };
}
const takipSay = t => { const n = t.tesisler.length, b = t.tesisler.filter(x => x.bitti).length; return { n, b, k: n - b }; };

/* ---- Tesisi programdaki denetimiyle eşleştirme ---- */
function takipEsle(tesisler, insps) {
  const es = {}, alindi = new Set();
  const bagla = (x, i) => { es[x.id] = i; alindi.add(i.id); };
  for (const x of tesisler) { const i = x.denetim && insps.find(i => i.id === x.denetim); if (i) bagla(x, i); }
  const duz = s => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const kural = [
    (x, i) => x.belgeNo && String(i.tesis.belgeNo || '').toUpperCase().split(/[^A-ZÇĞİÖŞÜ0-9_-]+/).includes(x.belgeNo.toUpperCase()),
    (x, i) => duz(x.ad) === duz(i.tesis.ad) || (ehSozcuk(x.ad).length && [...ehSozcuk(x.ad)].sort().join(' ') === [...ehSozcuk(i.tesis.ad)].sort().join(' ')),
    // Kısa adın bütün sözcükleri uzun adda geçiyorsa; tek sözcükse ilk sözcük de aynı olmalı
    (x, i) => { let a = ehSozcuk(x.ad), b = ehSozcuk(i.tesis.ad); if (a.length > b.length) [a, b] = [b, a]; return a.length > 0 && a.every(w => b.includes(w)) && (a.length > 1 || a[0] === b[0]); }
  ];
  for (const k of kural) for (const x of tesisler) {
    if (es[x.id] || x.denetim === '-') continue;
    const i = insps.find(i => !alindi.has(i.id) && k(x, i)); if (i) bagla(x, i);
  }
  return es;
}

// Denetim tarihi tek yerde durur: varsa denetimin kendi tarihi, yoksa takipte yazılan
const tkTarihOf = x => tk.es[x.id]?.tarih || x.bittiTarih || '';
// Seçilen sıra: bitenler denetim tarihine göre, bitmeyenler programdaki sırayla sonda. Çizelge de bu sırayla çıkar.
function takipSirali(t) {
  if (t.sira === 'program') return t.tesisler;
  const yon = t.sira === 'azalan' ? -1 : 1, son = x => x.bitti ? tkTarihOf(x) ? 0 : 1 : 2;
  return [...t.tesisler].sort((a, b) => son(a) - son(b) || (son(a) ? 0 : yon * tkTarihOf(a).localeCompare(tkTarihOf(b))));
}
// Tesis bilgileri formunda değişen alanlar takip listesine de yazılır. Değişmeyen alanlarda programdaki resmî yazım kalır.
async function takipBilgiIsle(insp, onceki) {
  const pr = insp.programId && await DB.get('programs', insp.programId), l = pr?.takip?.tesisler;
  if (!l || onceki.programId !== insp.programId) return;
  const insps = (await DB.all('inspections')).filter(i => i.programId === pr.id).sort(inspSort).map(i => i.id === insp.id ? { ...i, tesis: onceki.tesis } : i);
  const es = takipEsle(l, insps), x = l.find(x => es[x.id]?.id === insp.id); if (!x) return;
  x.denetim = insp.id;   // ad değişse de eşleşme kopmasın
  for (const a of ['ad', 'belgeNo', 'il', 'ilce']) { const v = String(insp.tesis[a] || '').trim(); if (v && v !== String(onceki.tesis[a] || '').trim()) x[a] = v; }
  await DB.put('programs', pr);
}

/* ---- PDF okuma (pdfjs/ klasörü; yalnız ilk kullanımda yüklenir) ---- */
async function takipPdfSatir(file) {
  const lib = await import(new URL('pdfjs/pdf.min.mjs', document.baseURI).href);
  lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', document.baseURI).href;
  const is = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try {
    const pdf = await is.promise, sayfalar = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const ic = await (await pdf.getPage(n)).getTextContent(), satirlar = [];
      const parca = ic.items.filter(i => i.str?.trim()).map(i => ({ m: i.str.normalize('NFC'), x: i.transform[4], y: i.transform[5], w: i.width, h: i.height || 10 })).sort((a, b) => b.y - a.y || a.x - b.x);
      for (const p of parca) { const s = satirlar.at(-1); if (s && Math.abs(s.y - p.y) < 3) s.p.push(p); else satirlar.push({ y: p.y, p: [p] }); }
      for (const s of satirlar) {
        s.k = [];   // sütun kümeleri: aralarında belirgin boşluk olan yazı grupları
        for (const p of s.p.sort((a, b) => a.x - b.x)) {
          const o = s.k.at(-1), ara = o ? p.x - o.x2 : 99;
          if (o && ara < p.h * 0.9) { o.m += (ara > p.h * 0.12 ? ' ' : '') + p.m; o.x2 = p.x + p.w; } else s.k.push({ m: p.m, x: p.x, x2: p.x + p.w });
        }
        for (const k of s.k) k.m = k.m.replace(/\s+/g, ' ').trim();
      }
      sayfalar.push(satirlar);
    }
    return sayfalar;
  } finally { is.destroy(); }
}
const tkBasHarf = s => String(s || '').toLocaleLowerCase('tr').replace(/(^|[\s/(-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr'));
const tkTarih = s => { const m = /(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s || ''); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };

function takipPdfCoz(sayfalar) {
  const t = { tesisler: [] }, hepsi = sayfalar.flat(), satirM = s => s.k.map(k => k.m).join(' ');
  for (const [i, s] of hepsi.entries()) {
    const m = satirM(s); let e;
    if (!t.yazi && (e = /^Sayı\s*:\s*(\S+)/.exec(m))) t.yazi = { sayi: e[1], tarih: tkTarih(m.slice(e[0].length)) };
    if (!t.kisi && (e = /^Konu\s*:.*\(([^()\d]+)\)/.exec(m))) t.kisi = e[1].trim();
    if (!t.unvan && s.k.length > 1) { const u = s.k.findIndex(k => /^UNVANI$/.test(k.m)); if (u > -1 && s.k[u + 1]) t.unvan = s.k[u + 1].m; }
    if (!t.gun && (e = /(\d{1,2}[./]\d{1,2}[./]\d{4})\s*tarihinden\s+itibaren\s+(\d{1,3})\s*gün/.exec(m))) {
      t.baslangic = tkTarih(e[1]); t.gun = +e[2];
      // Görev yeri: aynı sütunda, cümle bitene kadar
      const k = s.k.find(k => /tarihinden/.test(k.m)) || s.k.at(-1); let yer = k.m.split(/\d\s*gün\s*,?/)[1] || '';
      for (const a of hepsi.slice(i + 1, i + 6)) { if (/\.\s*$/.test(yer) || a.y > s.y) break; const d = a.k.find(z => Math.abs(z.x - k.x) < 6); if (d) yer += ' ' + d.m; }
      t.yer = yer.replace(/\s+/g, ' ').trim().replace(/\.$/, '');
    }
  }
  // Tablo: "Belge No | Tesis Adı | İl | İlçe" başlığının sütun ortalarına göre
  let orta = null;
  for (const sf of sayfalar) {
    const sat = [], devam = [];
    for (const s of sf) {
      const ad = s.k.map(k => norm(k.m));
      const b = ['belge no', 'tesis adi', 'il', 'ilce'].map(a => ad.indexOf(a));
      if (b.every(x => x > -1)) { orta = b.map(x => (s.k[x].x + s.k[x].x2) / 2); sat.length = devam.length = 0; continue; }
      if (!orta) continue;
      const h = ['', '', '', ''];
      for (const k of s.k) { const o = (k.x + k.x2) / 2, n = orta.reduce((e, v, i) => Math.abs(v - o) < Math.abs(orta[e] - o) ? i : e, 0); h[n] += (h[n] ? ' ' : '') + k.m; }
      if (TK_BELGE.test(h[0].replace(/\s/g, ''))) sat.push({ y: s.y, h, ek: [] });
      else if (!h[0] && h.some(Boolean)) devam.push({ y: s.y, h });
    }
    // Hücrede alt satıra taşan yazı, en yakın tesisin satırına eklenir (sayfa altı ve imza yazıları uzakta kalır)
    for (const d of devam) { const s = [...sat].sort((a, b) => Math.abs(a.y - d.y) - Math.abs(b.y - d.y))[0]; if (s && Math.abs(s.y - d.y) < 11) s.ek.push(d); }
    for (const s of sat) {
      const sira = [...s.ek, s].sort((a, b) => b.y - a.y), al = n => sira.map(x => x.h[n]).filter(Boolean).join(' ');
      t.tesisler.push({ belgeNo: s.h[0].replace(/\s/g, ''), ad: al(1), il: tkBasHarf(al(2)), ilce: tkBasHarf(al(3)) });
    }
  }
  return t;
}

/* ---- Yapıştırılan yazıyı okuma ----
   Satır satır ya da her hücre ayrı satırda olabilir. Yeni tesis, il bulunduktan sonra gelen belge numarasıyla başlar. */
function takipYaziCoz(metin) {
  const t = { tesisler: [] }, duz = metin.normalize('NFC');
  const g = /(\d{1,2}[./]\d{1,2}[./]\d{4})\s*tarihinden\s+itibaren\s+(\d{1,3})\s*gün/.exec(duz);
  if (g) { t.baslangic = tkTarih(g[1]); t.gun = +g[2]; }
  const kayit = []; let k = null;
  const ilMi = w => TK_IL.has(norm(w));
  for (const satir of duz.split(/\r?\n/)) {
    const w = satir.trim().split(/\s+/).filter(Boolean); if (!w.length || /5070 Sayılı/.test(satir)) continue;   // e-imza dipnotu
    w.forEach((s, i) => {
      if (TK_BELGE.test(s) && (!k || k.w.some(ilMi) || (!i && k.w.length && w.length > 1 && !ilMi(w[1])))) kayit.push(k = { no: s, w: [], son: 0 });
      else if (k && !k.bitti) k.w.push(s);
    });
    // İlden sonra ilçe de geldiyse kayıt tamamdır; sonraki başka yazılar (imza vb.) eklenmez
    if (k) { const i = k.w.findLastIndex(ilMi); if (i > 0 && i < k.w.length - 1) k.bitti = true; }
  }
  for (const r of kayit) {
    let i = r.w.findLastIndex((x, n) => n > 0 && n < r.w.length - 1 && ilMi(x));
    if (i < 0) i = r.w.findLastIndex((x, n) => n > 0 && ilMi(x));
    const ad = (i < 0 ? r.w : r.w.slice(0, i)).join(' ');
    if (ad) t.tesisler.push({ belgeNo: r.no, ad, il: i < 0 ? '' : tkBasHarf(r.w[i]), ilce: i < 0 ? '' : tkBasHarf(r.w.slice(i + 1).join(' ')) });
  }
  // Belge numarası hiç yoksa her satır bir tesis adı sayılır
  if (!kayit.length) for (const s of duz.split(/\r?\n/)) if (s.trim()) t.tesisler.push({ belgeNo: '', ad: s.trim(), il: '', ilce: '' });
  return t;
}

// Okunanı programa işler. Var olan listede işaret, tarih ve sonuçlar korunur; yalnız yeni tesisler eklenir.
function takipUygula(pr, o) {
  const t = pr.takip ||= { tesisler: [] };
  for (const a of ['baslangic', 'gun', 'yer', 'yazi', 'kisi', 'unvan']) if (o[a]) t[a] = o[a];
  t.baslangic ||= pr.baslangic;
  let yeni = 0;
  for (const x of o.tesisler) {
    const v = t.tesisler.find(y => x.belgeNo && y.belgeNo ? y.belgeNo === x.belgeNo : norm(y.ad) === norm(x.ad));
    if (v) { for (const a of ['belgeNo', 'ad', 'il', 'ilce']) if (x[a]) v[a] = x[a]; }
    else { t.tesisler.push({ id: uid(), ...x }); yeni++; }
  }
  return yeni;
}
async function takipYukle(oku) {
  const { pr } = tk, vardi = !!pr.takip?.tesisler.length;
  let o;
  try { toast('Liste okunuyor…', 60000); o = await oku(); }
  catch (e) {
    $('#toast').hidden = true; console.warn(e);
    alert(e?.name === 'PasswordException' ? 'Bu PDF şifreli, açılamadı.' : /import|fetch|load/i.test(e?.message || '') ? 'PDF okuyucu yüklenemedi. İnternete bağlıyken bir kez deneyin; sonra internetsiz de çalışır.' : 'PDF okunamadı. Listeyi kopyalayıp aşağıdaki kutuya yapıştırabilirsiniz.');
    return;
  }
  if (!tk || tk.pr !== pr) { $('#toast').hidden = true; return; }   // okunurken sayfadan çıkıldı
  if (!o.tesisler.length) { $('#toast').hidden = true; alert('Tesis listesi bulunamadı. PDF taranmış bir resim olabilir. Listeyi yapıştırarak ya da tesisleri tek tek ekleyebilirsiniz.'); return; }
  const yeni = takipUygula(pr, o);
  tkKirli = true; await takipSakla();
  toast(vardi ? `${yeni} yeni tesis eklendi, ${o.tesisler.length - yeni} tesis zaten listedeydi. İşaretler korundu.` : `${yeni} tesis eklendi.${o.gun ? '' : ' Gün sayısı bulunamadı, “Düzenle” ile yazın.'}`, 4500);
  if (location.hash !== `#/p/${pr.id}/takip`) location.hash = `#/p/${pr.id}/takip`; else viewTakip(pr);
}

/* ---- Takip sayfası ---- */
const takipYukleHTML = () => `
  <label class="btn primary block">📄 Görevlendirme PDF'ini yükle<input type="file" accept="application/pdf,.pdf" data-tk-pdf hidden></label>
  <details class="tk-yap"><summary>PDF okunmazsa: listeyi yapıştır</summary>
    <textarea id="tkMetin" rows="5" placeholder="Belge no, tesis adı, il ve ilçe satırlarını buraya yapıştırın"></textarea>
    <button type="button" class="btn sm" data-tk="yapistir">Listeyi ekle</button></details>`;
async function takipAc(pr) { tk = { pr, insps: (await DB.all('inspections')).filter(i => i.programId === pr.id).sort(inspSort) }; }

function takipUst() {
  const t = tk.pr.takip, s = takipSay(t), g = takipGun(t);
  return `<div class="tk-ust"><div class="tk-kutu"><b>${s.b} / ${s.n} bitti</b><div class="prog"><span style="width:${s.n ? s.b / s.n * 100 : 0}%"></span></div><span>${s.n} tesis, ${s.k ? `${s.k} tesis kaldı` : 'hepsi bitti'}</span></div>
    <a class="tk-kutu${g.gecti || g.az ? ' tk-az' : ''}" href="#/p/${tk.pr.id}/takip/duzenle"><b>${esc(g.yazi)}</b><span>${esc(g.alt)}</span></a></div>`;
}
function takipSatir(x, i) {
  const d = tk.es[x.id], s = d && stats(d), no = d ? s.saglamaz + ilvAll(d).filter(z => z.status === 'saglamaz').length : 0;
  return `<div class="tk-s${x.bitti ? ' bitti' : ''}" data-tk-id="${x.id}">
    <label class="tk-b"><input type="checkbox" data-tk-bitti ${x.bitti ? 'checked' : ''} aria-label="${esc(x.ad)} bitti"></label>
    <div class="tk-t">
      <a class="tk-ad" data-tk-ac href="${d ? `#/d/${d.id}` : `#/yeni/${tk.pr.id}/${x.id}`}">${i + 1}. ${esc(x.ad || 'Adsız tesis')}</a>
      <div class="tk-m">${esc([x.belgeNo, [x.ilce, x.il].filter(Boolean).join(' / ')].filter(Boolean).join(' • '))}</div>
      <a class="tk-l" data-tk-ac href="${d ? `#/d/${d.id}` : `#/yeni/${tk.pr.id}/${x.id}`}">${d ? `${s.done}/${s.total} madde${no ? `, <b>${no} uygun değil</b>` : ''} ›` : '+ Denetim başlat'}</a>
      ${x.bitti || d ? `<label class="tk-m tk-tar">Denetim <input type="date" data-tk-tarih value="${esc(tkTarihOf(x))}"></label>` : ''}
    </div>
    <div class="tk-r"><textarea rows="2" data-tk-sonuc placeholder="Sonuç yazın" aria-label="${esc(x.ad)} sonucu">${esc(x.sonuc)}</textarea>
      <select data-tk-hazir aria-label="Hazır sonuç seç"><option value="">Hazır seç</option>${TK_SONUC.map(h => `<option>${h}</option>`).join('')}</select></div>
  </div>`;
}
const tkBoy = a => { a.style.height = 'auto'; a.style.height = `${a.scrollHeight + 2}px`; };   // sonuç kutusu yazdıkça uzar
function takipBosNot() {
  const n = tk.pr.takip.tesisler.filter(x => !x.sonuc?.trim()).length, el = $('#tkBosNot'); if (!el) return;
  el.hidden = !n; el.textContent = `${n} tesisin Sonuç alanı boş. Yapılmayanların gerekçesini de oraya yazabilirsiniz.`;
}

function takipListe() {
  $('#tkListe').innerHTML = `<div class="tk-s tk-h"><span>Bitti</span><span>Tesis</span><span>Sonuç</span></div>${takipSirali(tk.pr.takip).map(takipSatir).join('')}`;
  $$('[data-tk-sonuc]').forEach(tkBoy);
}
async function viewTakip(pr) {
  await takipAc(pr);
  const t = pr.takip;
  if (!t?.tesisler.length) {
    setHeader('Denetim takibi', `#/p/${pr.id}`);
    $('#app').innerHTML = `<div class="card"><p style="margin:0 0 12px">Görevlendirme yazısını yükleyin. Tesis listesi, başlangıç tarihi ve gün sayısı yazıdan okunur.</p>
      ${takipYukleHTML()}
      <a class="btn block" href="#/p/${pr.id}/takip/duzenle" style="margin-top:10px">Tesisleri elle ekle</a>
      <p class="small muted" style="margin:12px 0 0">PDF telefonunuzdan çıkmaz ve saklanmaz. T.C. kimlik numaranız alınmaz.</p></div>`;
    return;
  }
  tk.es = takipEsle(t.tesisler, tk.insps);
  for (const x of t.tesisler) if (x.sonuc === 'Eksiklik var') { x.sonuc = 'Eksik hususlar var'; tkKirli = true; }   // v44'teki hazır yanıtın yeni adı
  await takipSakla();
  setHeader('Denetim takibi', `#/p/${pr.id}`, `<a class="hbtn" href="#/p/${pr.id}/takip/duzenle">✎ Düzenle</a>`, takipUst());
  $('#app').innerHTML = `
    <div class="prog-info small muted">${esc(pr.ad)}${t.yazi?.sayi ? `<br>Görevlendirme: ${esc(fmtDate(t.yazi.tarih))} tarihli, ${esc(t.yazi.sayi)} sayılı yazı` : ''}</div>
    <label class="tk-sira small">Sıralama <select data-tk-sira>${[['artan', 'Denetim tarihi (eskiden yeniye)'], ['azalan', 'Denetim tarihi (yeniden eskiye)'], ['program', 'Programdaki sıra']].map(([k, a]) => `<option value="${k}"${(t.sira || 'artan') === k ? ' selected' : ''}>${a}</option>`).join('')}</select></label>
    <div class="tk-liste" id="tkListe"></div>
    <p class="small muted" id="tkBosNot" style="margin:12px 2px 8px" hidden></p>
    <button type="button" class="btn primary block" data-tk="cizelge">Sonuç çizelgesi oluştur (PDF)</button>
    <details class="tk-yap tk-alt"><summary>Yeni görevlendirme PDF'i yükle</summary><p class="small muted">Yeni tesisler listeye eklenir. İşaretler ve sonuçlar silinmez.</p>${takipYukleHTML()}</details>`;
  takipListe(); takipBosNot();
  if (tkKonum?.id === pr.id) { const y = tkKonum.y; tkKonum = null; window.scrollTo(0, y); }
}

/* ---- Listeyi ve süreyi elle düzenleme ---- */
const takipDuzSatir = (x, i) => `<div class="card tk-d" data-tk-id="${x.id}"><div class="eh-baslik"><b>${i + 1}. tesis</b><button type="button" class="btn sm danger" data-tk="sil">Sil</button></div>
  <label>Tesis adı</label><input data-tk-a="ad" value="${esc(x.ad)}">
  <label>Belge no</label><input data-tk-a="belgeNo" value="${esc(x.belgeNo)}" autocapitalize="characters">
  <div class="two"><div><label>İl</label><input data-tk-a="il" value="${esc(x.il)}"></div><div><label>İlçe</label><input data-tk-a="ilce" value="${esc(x.ilce)}"></div></div>
  <label>Uygulamadaki denetimi</label><select data-tk-a="denetim"><option value="">Otomatik${tk.oto[x.id] ? ` (${esc(tk.oto[x.id].tesis.ad)})` : ' (henüz yok)'}</option><option value="-"${x.denetim === '-' ? ' selected' : ''}>Eşleştirme</option>
    ${tk.insps.map(d => `<option value="${d.id}"${x.denetim === d.id ? ' selected' : ''}>${esc(d.tesis.ad)}${d.tarih ? ` (${fmtDate(d.tarih)})` : ''}</option>`).join('')}</select></div>`;
function takipDuzListe() {
  const l = tk.pr.takip.tesisler;
  tk.oto = takipEsle(l.map(x => ({ ...x, denetim: '' })), tk.insps);
  $('#tkDuzListe').innerHTML = l.map(takipDuzSatir).join('') || '<div class="empty">Listede tesis yok.</div>';
}
async function viewTakipDuzenle(pr) {
  await takipAc(pr);
  const t = pr.takip ||= { baslangic: pr.baslangic, tesisler: [] };
  setHeader('Takibi düzenle', `#/p/${pr.id}/takip`);
  $('#app').innerHTML = `<div class="form">
    <div class="card"><b>Denetim süresi</b>
      <div class="two"><div><label>Başlangıç tarihi</label><input type="date" data-tk-g="baslangic" value="${esc(t.baslangic)}"></div>
      <div><label>Gün sayısı</label><input type="number" inputmode="numeric" min="1" max="365" data-tk-g="gun" value="${esc(t.gun)}"></div></div>
      <p class="small muted" id="tkGunNot" style="margin:8px 0 0"></p></div>
    <div class="card"><b>Çizelgede yazacak bilgiler</b>
      <div class="two"><div><label>Yazının tarihi</label><input type="date" data-tk-g="yaziTarih" value="${esc(t.yazi?.tarih)}"></div>
      <div><label>Yazının sayısı</label><input data-tk-g="yaziSayi" value="${esc(t.yazi?.sayi)}"></div></div>
      <label>Görev yeri</label><input data-tk-g="yer" value="${esc(t.yer)}">
      <div class="two"><div><label>Adınız</label><input data-tk-g="kisi" value="${esc(t.kisi)}"></div>
      <div><label>Unvanınız</label><input data-tk-g="unvan" value="${esc(t.unvan)}"></div></div></div>
    <div id="tkDuzListe"></div>
    <button type="button" class="btn block" data-tk="ekle">+ Tesis ekle</button>
    <a class="btn primary block" href="#/p/${pr.id}/takip" style="margin-top:10px">Tamam</a>
    <p class="small muted" style="text-align:center">Değişiklikler kendiliğinden kaydedilir.</p>
    <button type="button" class="btn danger block" data-tk="hepsini-sil" style="margin-top:20px">Takip listesini sil</button></div>`;
  takipDuzListe(); takipGunNot();
}
function takipGunNot() { const g = takipGun(tk.pr.takip); $('#tkGunNot').textContent = `${g.yazi}. ${g.alt}`; }

/* ---- Sonuç çizelgesi (cizelge.js) ---- */
async function takipCizelge() {
  const { pr } = tk, t = pr.takip, s = takipSay(t), g = takipGun(t);
  try {
    await takipSakla();
    const file = CIZELGE.olustur({
      ad: `${pr.ad.replace(/[\\/:*?"<>|]+/g, ' ').trim()} - Denetim sonuç çizelgesi`,
      bilgi: [
        ['Denetim programı', t.yazi?.sayi ? '' : pr.ad],
        ['Görevlendirme yazısı', [t.yazi?.tarih && `${fmtDate(t.yazi.tarih)} tarihli`, t.yazi?.sayi && `${t.yazi.sayi} sayılı`].filter(Boolean).join(', ')],
        ['Görev yeri', t.yer],
        ['Görev süresi', g.son ? `${fmtDate(t.baslangic)} – ${fmtDate(g.son)} (${t.gun} gün)` : ''],
        ['Özet', `Programda ${s.n} tesis var. ${s.b} tesis denetlendi, ${s.k} tesis denetlenmedi.`]
      ],
      satirlar: takipSirali(t).map(x => ({ belgeNo: x.belgeNo, ad: x.ad, yer: [x.ilce, x.il].filter(Boolean).join(' / '), tarih: fmtDate(tkTarihOf(x)), sonuc: x.sonuc, bitti: x.bitti })),
      imza: [t.kisi || 'Denetim elemanı', t.unvan]
    });
    await dosyalariVer([file], sonuc => { if (sonuc === 'indirildi') toast('Çizelge indirildi.'); });
  } catch (e) { alert('Çizelge hazırlanamadı: ' + (e?.message || 'bilinmeyen hata')); }
}

/* ---- Olaylar ---- */
const tkBul = el => tk?.pr.takip?.tesisler.find(x => x.id === el.closest('[data-tk-id]')?.dataset.tkId);
function takipYenile(x) {
  const l = takipSirali(tk.pr.takip), el = $(`.tk-s[data-tk-id="${x.id}"]`); if (!el) return;
  // Sırası değiştiyse liste yeniden dizilir, değişmediyse yalnız bu satır yenilenir
  if ($$('.tk-s[data-tk-id]').some((s, i) => s.dataset.tkId !== l[i].id)) { const y = window.scrollY; takipListe(); window.scrollTo(0, y); }
  else { el.outerHTML = takipSatir(x, l.indexOf(x)); tkBoy($(`.tk-s[data-tk-id="${x.id}"] textarea`)); }
  $('#hsub').innerHTML = takipUst();
}
document.addEventListener('click', e => {
  const ac = e.target.closest('[data-tk-ac]');
  if (ac && tk) { tkKonum = { id: tk.pr.id, y: window.scrollY }; tkGeri = tk.es[tkBul(ac)?.id]?.id || null; return; }
  const b = e.target.closest('[data-tk]'); if (!b || !tk) return;
  const is = b.dataset.tk, l = tk.pr.takip?.tesisler;
  if (is === 'cizelge') return takipCizelge();
  if (is === 'yapistir') { const m = b.closest('.tk-yap').querySelector('textarea').value; if (m.trim()) takipYukle(async () => takipYaziCoz(m)); return; }
  if (is === 'ekle') { l.push({ id: uid(), belgeNo: '', ad: '', il: '', ilce: '' }); takipDegisti(); takipDuzListe(); $$('[data-tk-a="ad"]').at(-1).focus(); return; }
  if (is === 'sil') {
    const x = tkBul(b), i = l.indexOf(x), pr = tk.pr; if (i < 0) return;
    l.splice(i, 1); takipDegisti(); takipDuzListe();
    toast(`“${x.ad || 'Adsız tesis'}” listeden silindi.`, 6000, ['Geri al', async () => {
      l.splice(i, 0, x);
      if (tk?.pr === pr) { takipDegisti(); await takipSakla(); route(); return; }
      const g = await DB.get('programs', pr.id); if (g?.takip) { g.takip.tesisler.splice(i, 0, x); await DB.put('programs', g); route(); }
    }]);
    return;
  }
  if (is === 'hepsini-sil') {
    if (!confirm('Takip listesi, “Bitti” işaretleri ve yazdığınız sonuçlar KALICI olarak silinecek. Programdaki denetimlere dokunulmaz.\n\nDevam edilsin mi?')) return;
    delete tk.pr.takip; tkKirli = true; location.hash = `#/p/${tk.pr.id}`;
  }
});
document.addEventListener('input', e => {
  const el = e.target; if (!tk?.pr.takip) return;
  if (el.matches('[data-tk-sonuc]')) { tkBul(el).sonuc = el.value; tkBoy(el); takipBosNot(); takipDegisti(); }
  else if (el.matches('input[data-tk-a]')) { tkBul(el)[el.dataset.tkA] = el.value.trim(); takipDegisti(); }
  else if (el.matches('[data-tk-g]')) {
    const t = tk.pr.takip, a = el.dataset.tkG, v = el.value.trim();
    if (a === 'yaziTarih' || a === 'yaziSayi') (t.yazi ||= {})[a === 'yaziTarih' ? 'tarih' : 'sayi'] = v;
    else t[a] = a === 'gun' ? Math.max(0, Math.floor(+v || 0)) : v;
    takipGunNot(); takipDegisti();
  }
});
document.addEventListener('change', e => {
  const el = e.target; if (!tk) return;
  if (el.matches('[data-tk-pdf]') && el.files.length) { const f = el.files[0]; el.value = ''; takipYukle(async () => takipPdfCoz(await takipPdfSatir(f))); return; }
  if (!tk.pr.takip) return;
  if (el.matches('[data-tk-bitti]')) {
    const x = tkBul(el);
    x.bitti = el.checked;
    // Denetim tarihi: uygulamadaki denetiminde yazan tarih, yoksa bugün
    if (x.bitti) x.bittiTarih = tkTarihOf(x) || tkBugun(); else delete x.bittiTarih;
    takipDegisti(); takipYenile(x);
  } else if (el.matches('[data-tk-tarih]')) {
    // Uygulamada denetimi varsa tarih onda da değişir
    const x = tkBul(el), d = tk.es[x.id];
    x.bittiTarih = el.value; takipDegisti();
    if (d) { d.tarih = el.value; DB.get('inspections', d.id).then(i => { if (i) { i.tarih = el.value; i.degisti = Date.now(); return DB.put('inspections', i); } }); }
  } else if (el.matches('[data-tk-sira]')) { tk.pr.takip.sira = el.value; takipDegisti(); takipListe(); }
  else if (el.matches('[data-tk-hazir]') && el.value) {
    // Elle yazılmış sonuç silinmez, seçilen onun başına gelir
    const x = tkBul(el), eski = (x.sonuc || '').trim();
    x.sonuc = !eski || TK_SONUC.includes(eski) ? el.value : `${el.value}. ${eski}`;
    takipDegisti(); takipYenile(x); takipBosNot();
  } else if (el.matches('select[data-tk-a]')) { const x = tkBul(el); if (el.value) x.denetim = el.value; else delete x.denetim; takipDegisti(); }
});
// Tarih seçici açıkken satır yer değiştirmesin; sıralama seçici kapanınca yapılır
document.addEventListener('focusout', e => {
  if (!e.target.matches?.('[data-tk-tarih]') || !tk?.pr.takip) return;
  const x = tkBul(e.target); if (x) setTimeout(() => { if ($('#tkListe')) takipYenile(x); });
});
