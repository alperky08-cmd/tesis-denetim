'use strict';
/* ---------- Dosya verme (paylaşım menüsü / indirme) ve yedekleme ----------
   iPhone paylaşım menüsünü açmadan önce dosyanın TAMAMINI belleğe alır. Sığmazsa menü açılmaz ve "AbortError" gelir;
   bu, kullanıcının menüyü kapatmasıyla aynı hata adıdır, yalnız mesajı farklıdır. Bu yüzden:
   - Büyük yedek, her biri tek başına açılabilen parçalara bölünür ve parçalar sırayla hazırlanır (hepsi birden bellekte durmaz).
   - Menüyü her zaman kullanıcının dokunduğu düğme açar; menü açılmazsa ekranda ne yapılacağı yazar.
   share'e title/text verme: iPhone "Dosyalar'a Kaydet"te onu ayrıca "metin" adlı bir dosya olarak kaydediyor. */
const YEDEK_PARCA = 80e6, YEDEK_EN_AZ = 10e6;   // bir parçanın hedef boyutu; menü açılmazsa yarıya iner
const MENU_BEKLE = 10000;
const mb = b => b < 1e6 ? 'yaklaşık 1 MB' : `${Math.round(b / 1e6)} MB`;
const paylasilir = f => { try { return !!navigator.canShare?.({ files: [].concat(f) }); } catch { return false; } };

function dosyaEkrani(baslik) {
  const el = document.createElement('div'); el.className = 'dep-ekran noprint';
  el.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${esc(baslik)}"><h3 class="dep-h"></h3><p class="dep-top"></p><p class="small dv-not"></p><p class="small dv-uyari" role="status" hidden></p><div class="dv-dugme"></div></div>`;
  document.body.append(el);
  const e = {
    el, iptal: false,
    yaz(b, ust = '', not = '') { $('.dep-h', el).textContent = b; $('.dep-top', el).textContent = ust; $('.dv-not', el).textContent = not; },
    uyar(m = '') { const u = $('.dv-uyari', el); u.textContent = m; u.hidden = !m; },
    dugmeler(l) {   // [yazı, işlev, birincil mi]
      const k = $('.dv-dugme', el); k.textContent = '';
      for (const [ad, fn, ana] of l) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn block' + (ana ? ' primary' : ''); b.textContent = ad; b.onclick = fn; k.append(b); }
    },
    hazirlaniyor(b, not) { e.uyar(); e.yaz(b, '%0', not); e.dugmeler([['Vazgeç', () => { e.iptal = true; e.yaz('Durduruluyor…'); e.dugmeler([]); }]]); },
    yuzde(o) { if (!e.iptal) $('.dep-top', el).textContent = `%${Math.min(100, Math.floor(o * 100))}`; },
    kapat() { el.remove(); }
  };
  e.yaz(baslik);
  return e;
}
function dosyaIndir(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 300000);
}
// Hazır dosyayı verir. Sonuç: 'paylasildi' | 'indirildi' | 'iptal' | 'bol' (dosya bu telefona büyük geldi, daha küçüğü istenir).
// file: tek dosya ya da dosya dizisi (toplu alma); dizide bolYazi, menü açılmayınca çıkan bölme düğmesinin yazısıdır.
// devam: menü bir kez açıldıktan sonra "Kaydettim, devam et" düğmesi çıkar (iPhone kaydın bittiğini bildirmezse iş takılmasın).
// hemen: menü dokunma beklemeden denenir (küçük dosyada fazladan dokunuş olmasın); olmazsa "Kaydet" düğmesi çıkar.
function dosyaVer(ekran, file, { baslik, not = '', hemen = false, bolunur = false, bolYazi = 'Daha küçük parçalara böl', menusuz = false, devam = false, kapatYazi = 'Kapat' }) {
  const files = [].concat(file), indir = async () => { for (const [i, f] of files.entries()) { if (i) await new Promise(r => setTimeout(r, 700)); dosyaIndir(f); } };
  if (menusuz || !paylasilir(files)) return indir().then(() => 'indirildi');
  return new Promise(res => {
    let sayac, tur = 0, bitti = false;
    const son = s => { if (bitti) return; bitti = true; clearTimeout(sayac); res(s); };
    const ciz = sorun => ekran.dugmeler([
      ['Kaydet / Paylaş', () => ac(false), true],
      ...(devam && tur ? [['Kaydettim, devam et', () => son('paylasildi')]] : []),
      ...(sorun && bolunur ? [[bolYazi, () => son('bol')]] : []),
      ...(sorun ? [['Menüsüz indir', () => { indir(); son('indirildi'); }]] : []),
      [kapatYazi, () => son('iptal')]
    ]);
    async function ac(oto) {
      const bu = ++tur;
      ekran.uyar(); clearTimeout(sayac);
      sayac = setTimeout(() => { if (bitti) return; ciz(true); ekran.uyar(devam ? 'Dosyaları kaydettiyseniz “Kaydettim, devam et”e basın. Kaydetme menüsü açılmadıysa diğer yolları deneyin.' : 'Kaydetme menüsü açılmadıysa aşağıdaki diğer yolları deneyin.'); }, MENU_BEKLE);
      try { await navigator.share({ files }); son('paylasildi'); }
      catch (e) {
        if (bitti || bu !== tur) return;
        clearTimeout(sayac);
        const m = String(e?.message || '');
        if (e?.name === 'NotAllowedError' && oto) return;   // hazırlık uzun sürdü: iPhone menüyü ancak yeni dokunuşla açar
        if (e?.name === 'AbortError' && /cancel/i.test(m)) { if (oto) return son('iptal'); if (devam) ciz(false); return ekran.uyar(devam ? 'Menü kapandı. Kaydetmediyseniz yeniden deneyin, kaydettiyseniz “Kaydettim, devam et”e basın.' : 'Kaydedilmedi. Yeniden deneyebilirsiniz.'); }
        if (e?.name === 'AbortError' && /read/i.test(m) && bolunur) return son('bol');
        ciz(true);
        ekran.uyar(e?.name === 'InvalidStateError' ? 'Önceki kaydetme menüsü hâlâ açık görünüyor. “Menüsüz indir”i deneyin ya da uygulamayı kapatıp açın.'
          : `Kaydetme menüsü açılamadı${m ? ` (${m})` : ''}. Aşağıdaki diğer yolları deneyin.`);
      }
    }
    ekran.yaz(baslik, mb(files.reduce((a, f) => a + f.size, 0)), not); ekran.uyar(); ciz(false);
    if (hemen) ac(true);
  });
}
// Tek dosya (Word) verme
async function tekDosyaVer(file, baslik) {
  const ekran = dosyaEkrani(baslik);
  try { return await dosyaVer(ekran, file, { baslik, hemen: true }); } finally { ekran.kapat(); }
}

/* ---- Yedek alma ---- */
let yedekSuruyor = false;
// Fotoğrafları boyutlarına göre parçalara ayırır. Ölçüsü bilinmeyen fotoğraf bir kez okunur.
async function yedekBoyutlari(id, ekran) {
  const ids = await DB.photoIdsOf(id), b = new Map((await BOYUT.hepsi()).filter(x => x.inspId === id).map(x => [x.id, x.b])), yeni = [];
  for (const [i, k] of ids.entries()) {
    if (ekran.iptal) break;
    if (b.has(k)) continue;
    const p = await DB.get('photos', k);
    if (p) { const o = fotoBoyut(p); yeni.push(o); b.set(k, o.b); }
    ekran.yuzde(i / ids.length);
  }
  if (yeni.length) await BOYUT.yaz(yeni);
  return ids.map(k => ({ id: k, b: b.get(k) || 0 }));
}
// Parçalar birbirine yakın boyda olur (80 + 80 + 17 yerine 59 + 59 + 59)
function yedekBol(l, sinir) {
  const toplam = l.reduce((a, f) => a + f.b, 0), n = Math.max(1, Math.ceil(toplam / sinir)), out = Array.from({ length: n }, () => []);
  let t = 0;
  for (const f of l) { out[Math.min(n - 1, Math.floor((t + f.b / 2) / (toplam / n)) || 0)].push(f); t += f.b; }
  return n > 1 ? out.filter(x => x.length) : out;
}
// Yedek dosyasını kurar: fotoğraflar tek tek okunup Blob'a eklenir, aynı anda bellekte tek dev metne dönüşmez.
// Her parça denetimin kendisini ve bütün fotoğrafların listesini (fotolar) taşır; geri yüklerken eksik kalan buradan anlaşılır.
async function yedekDosyasi(bas, fotolar, ad, ekran) {
  const parca = [JSON.stringify(bas).slice(0, -1) + ',"photos":['];
  let n = 0;
  for (const [i, f] of fotolar.entries()) {
    if (ekran.iptal) return null;
    const p = await DB.get('photos', f.id);
    if (p) parca.push(new Blob([(n++ ? ',' : '') + JSON.stringify(p)]));
    ekran.yuzde((i + 1) / fotolar.length);
  }
  parca.push(']}');
  return new File(parca, ad, { type: 'application/json' });
}
function kartNotuKaldir(id) { $(`.insp[data-insp="${id}"] .yd-not`)?.remove(); }
// Yedeğin fotoğraf dışındaki içeriği. yukleme ve alindi (toplu.js) bu telefona ait işaretlerdir, yedeğe girmez.
async function yedekBasi(id, fotolar) {
  const { yukleme, alindi, ...insp } = await DB.get('inspections', id);
  return { format: 'tesis-denetim', version: 1, inspection: insp, program: insp.programId ? await DB.get('programs', insp.programId) : undefined, fotolar: fotolar.map(f => f.id) };
}
const yedekAdi = insp => `denetim-${slug(insp.tesis.ad)}-${insp.tarih || today()}`;
async function exportInspection(id) {
  if (yedekSuruyor) return;
  yedekSuruyor = true;
  const ekran = dosyaEkrani('Yedek hazırlanıyor');
  let uyanik;
  try {
    ekran.hazirlaniyor('Yedek hazırlanıyor', '');
    navigator.wakeLock?.request('screen').then(k => (uyanik = k)).catch(() => {});
    await saveNow();
    const alindi = Date.now(), boyutlar = await yedekBoyutlari(id, ekran);
    const bas = await yedekBasi(id, boyutlar), ad = yedekAdi(bas.inspection), set = uid();
    // Paylaşım menüsü olmayan yerde (bilgisayar) dosya doğrudan diske iner, bölmeye gerek yoktur
    const bolunecek = paylasilir(new File(['{}'], 'a.json', { type: 'application/json' }));
    let sinir = YEDEK_PARCA, kalan = yedekBol(boyutlar, bolunecek ? sinir : Infinity), no = 1, sonuc;
    while (kalan.length) {
      const toplam = no - 1 + kalan.length, cok = toplam > 1;
      const aciklama = cok ? `Denetim büyük olduğu için yedek ${toplam} ayrı dosya olarak kaydediliyor. Hepsini kaydedin; geri yüklerken hepsini birlikte seçin.` : '';
      ekran.hazirlaniyor(cok ? `${no}. dosya hazırlanıyor (toplam ${toplam})` : 'Yedek hazırlanıyor', aciklama);
      const file = await yedekDosyasi(cok ? { ...bas, parca: { set, no } } : bas, kalan[0], ad + (cok ? `-parca${no}` : '') + '.json', ekran);
      if (!file) return toast(no > 1 ? 'Yedek yarım kaldı: bütün dosyalar kaydedilmedi.' : 'Yedekleme durduruldu.', 4000);
      sonuc = await dosyaVer(ekran, file, { baslik: cok ? `${no}. dosya hazır (toplam ${toplam})` : 'Yedek hazır', not: aciklama, hemen: !cok, bolunur: kalan[0].length > 1 && sinir > YEDEK_EN_AZ });
      if (sonuc === 'iptal') { if (cok) toast(`Yedek yarım kaldı: ${toplam} dosyadan ${no - 1} tanesi kaydedildi.`, 5000); return; }
      if (sonuc === 'bol') {
        const t = kalan[0].reduce((a, f) => a + f.b, 0);
        sinir = Math.max(YEDEK_EN_AZ, Math.min(sinir, t) / 2);
        kalan = yedekBol(kalan.flat(), sinir); continue;
      }
      kalan.shift(); no++;
    }
    toast(no > 2 ? `Yedek tamam: ${no - 1} dosya. Geri yüklerken hepsini birlikte seçin.` : sonuc === 'indirildi' ? 'Yedek dosyası indirildi.' : 'Yedek alındı.', no > 2 ? 6000 : 2200);
    if (cur?.id === id) { cur.yedek = alindi; await saveNow(); return; }
    const i = await DB.get('inspections', id); if (!i) return;
    i.yedek = alindi; await DB.put('inspections', i);
    if (!cur) kartNotuKaldir(id);
  } catch (e) { alert('Yedek alınamadı: ' + (e?.message || 'bilinmeyen hata')); }
  finally { yedekSuruyor = false; ekran.kapat(); uyanik?.release?.().catch(() => {}); }
}

/* ---- Geri yükleme ----
   Dosya bütün olarak belleğe alınmaz: 4 MB'lık dilimlerle okunur, fotoğraflar tek tek verilir. Önce { bas }, sonra { foto }'lar gelir. */
async function* yedekOku(file, ilerleme = () => {}) {
  const DILIM = 4e6, IS = ',"photos":[', dec = new TextDecoder();   // IS metin içinde geçemez: JSON'da tırnaklar \" yazılır
  let buf = '', yer = 0;
  const oku = async () => {
    if (yer >= file.size) return false;
    const d = await file.slice(yer, yer + DILIM).arrayBuffer(); yer += DILIM;
    buf += dec.decode(d, { stream: yer < file.size });
    ilerleme(Math.min(1, yer / file.size));
    return true;
  };
  const degil = () => new Error('Bu dosya bir denetim yedeği değil.'), yarim = () => new Error('Dosya eksik, sonu yok. Yarım kopyalanmış olabilir.');
  await oku();
  if (!/^\uFEFF?\s*\{/.test(buf)) throw degil();
  let j;
  while ((j = buf.indexOf(IS)) < 0) if (!(await oku())) {
    let d; try { d = JSON.parse(buf); } catch { throw degil(); }
    const { photos = [], ...bas } = d;
    yield { bas }; for (const foto of photos) yield { foto };
    return;
  }
  if (!/\}\s*$/.test(await file.slice(-16).text())) throw yarim();
  yield { bas: JSON.parse(buf.slice(0, j) + '}') };
  buf = buf.slice(j + IS.length);
  for (;;) {
    buf = buf.replace(/^[\s,]+/, '');
    if (!buf) { if (!(await oku())) throw yarim(); continue; }
    if (buf[0] === ']') return;
    let i = 0, derin = 0, metin = false;
    do {
      if (i >= buf.length) { if (!(await oku())) throw yarim(); continue; }
      if (metin) {
        const q = buf.indexOf('"', i);
        if (q < 0) { i = buf.length; continue; }
        let k = q - 1; while (buf[k] === '\\') k--;
        if ((q - k) % 2) metin = false;   // tırnaktan önce çift sayıda \ varsa metin biter
        i = q + 1; continue;
      }
      const c = buf[i++];
      if (c === '"') metin = true; else if (c === '{' || c === '[') derin++; else if (c === '}' || c === ']') derin--;
    } while (derin || metin || !i);
    yield { foto: JSON.parse(buf.slice(0, i)) };
    buf = buf.slice(i);
  }
}
// Birden çok yedek dosyası aynı anda seçilebilir (ayrı denetimler ya da bir yedeğin parçaları)
async function importFiles(files) {
  const ekran = dosyaEkrani('Yedek geri yükleniyor'), red = new Set(), yuklenen = new Set();
  try {
    for (const [i, f] of files.entries()) {
      ekran.yaz(files.length > 1 ? `Geri yükleniyor (${i + 1} / ${files.length})` : 'Yedek geri yükleniyor', '%0', 'Bitene kadar uygulamadan çıkmayın.');
      const id = await importFile(f, files.length > 1, red, o => ekran.yuzde(o));
      if (id) yuklenen.add(id);
    }
  } finally { ekran.kapat(); }
  if (yuklenen.size) {
    let eksik = 0; for (const id of yuklenen) eksik += (await DB.get('inspections', id))?.yukleme?.kalan.length || 0;
    toast(eksik ? `${eksik} fotoğraf henüz gelmedi. Yedeğin diğer dosyalarını da yükleyin.` : yuklenen.size > 1 ? `${yuklenen.size} denetim geri yüklendi.` : 'Denetim geri yüklendi.', eksik ? 6000 : 3500);
  }
  route();
}
// Fotoğraflar önce yazılır, yedekte olmayan eski fotoğraflar en son silinir: yarıda kalan yükleme eldekini eksiltmez.
async function importFile(file, coklu, red = new Set(), ilerleme) {
  try {
    let insp, set, tum, copte; const gelen = new Set();
    for await (const { bas, foto } of yedekOku(file, ilerleme)) {
      if (bas) {
        if (bas.format !== 'tesis-denetim' || !bas.inspection?.id) throw new Error('Bu dosya bir denetim yedeği değil.');
        insp = bas.inspection; set = bas.parca?.set; tum = bas.fotolar;
        if (set && red.has(set)) return;
        const eski = await DB.get('inspections', insp.id);
        copte = await DB.get('cop', 'd-' + insp.id);   // silinmiş hâli bekliyorsa yerini yedek alır
        if (set && eski?.yukleme?.set === set) continue;   // aynı yedeğin sonraki parçası: yalnız fotoğrafları eklenir
        if (eski && !confirm(`“${eski.tesis.ad}” denetimi bu cihazda zaten var. Yedekteki haliyle değiştirilsin mi?`)) { if (set) red.add(set); return; }
        insp.yedek = Date.now();   // elde yedek dosyası var
        if (set) insp.yukleme = { set, kalan: tum };
        // Yedekte programı varsa ve bu cihazda yoksa program da eklenir
        if (bas.program?.id && !(await DB.get('programs', bas.program.id))) await DB.put('programs', bas.program);
        await DB.put('inspections', insp);
      } else { await DB.put('photos', foto); gelen.add(foto.id); }
    }
    if (set) {
      const i = await DB.get('inspections', insp.id), kalan = (i.yukleme?.kalan || []).filter(k => !gelen.has(k));
      if (kalan.length) i.yukleme = { set, kalan }; else delete i.yukleme;
      await DB.put('inspections', i);
      if (kalan.length) return insp.id;
    }
    const olan = set ? new Set(tum) : gelen;
    for (const k of await DB.photoIdsOf(insp.id)) if (!olan.has(k)) await DB.del('photos', k);
    if (copte) await copSil(copte);
    return insp.id;
  } catch (e) { alert(`Yedek yüklenemedi${coklu ? ` (${file.name})` : ''}: ` + e.message); }
}
