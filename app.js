'use strict';

/* ---------- Sabitler ---------- */
const STATUS = {
  saglar:   { label: 'Uygun' },
  saglamaz: { label: 'Uygun değil' },
  aranmaz:  { label: 'Aranmaz' },
  diger:    { label: 'Diğer' }
};
const ORDER = ['saglar', 'saglamaz', 'aranmaz', 'diger'];

/* ---------- Yardımcılar ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = d => d ? new Date(d + (d.length === 10 ? 'T12:00' : '')).toLocaleDateString('tr-TR') : '';
const slug = s => String(s || 'tesis').toLocaleLowerCase('tr').replace(/[^a-z0-9çğıöşü]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// act: [düğme yazısı, işlev] verilirse bildirimde düğme çıkar (ör. Geri al)
function toast(msg, ms = 2200, act) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  if (act) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = act[0]; b.onclick = () => { t.hidden = true; act[1](); }; t.append(' ', b); }
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- Veritabanı (IndexedDB: veriler yalnızca cihazda saklanır) ---------- */
/* Safari silinen kayıtların yerini telefona geri vermez: veritabanı dosyası hiç küçülmez, boşalan yer yalnız yeni kayıtlarda kullanılır.
   Bu yüzden "yer açma" (DB.yerAc) kalan kayıtları ikinci bir veritabanına kopyalar, doğrular, sonra eskisini bütünüyle siler.
   Etkin veritabanı ADLAR'dan biridir. Kopyada fazladan "durum" deposu bulunur; kopya tamamlanıp doğrulanınca içine hazir işareti yazılır.
   Yarım kalan (işaretsiz) kopya açılışta atılır, eski kayıtlar yerinde durur. */
const DB = (() => {
  const ADLAR = ['tesis-denetim', 'tesis-denetim-b'], DEPOLAR = ['inspections', 'programs', 'cop', 'photos'];
  let dbp, ad, kilitBirak, tutulan = false;
  const ac = (isim, kopya) => new Promise((res, rej) => {
    // Sürüm 2: denetim programları (klasörler), sürüm 3: son silinenler (cop) deposu eklendi; eski kayıtlara dokunulmaz.
    const r = indexedDB.open(isim, 3);
    r.onupgradeneeded = () => {
      const d = r.result, has = n => d.objectStoreNames.contains(n);
      if (!has('inspections')) d.createObjectStore('inspections', { keyPath: 'id' });
      if (!has('photos')) d.createObjectStore('photos', { keyPath: 'id' }).createIndex('insp', 'inspId');
      if (!has('programs')) d.createObjectStore('programs', { keyPath: 'id' });
      if (!has('cop')) d.createObjectStore('cop', { keyPath: 'id' }).createIndex('silindi', 'silindi');
      if (kopya) d.createObjectStore('durum', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); };
    r.onerror = () => rej(r.error);
  });
  const dbSil = isim => new Promise((res, rej) => { const r = indexedDB.deleteDatabase(isim); r.onsuccess = () => res(); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('kayıtlar başka bir sekmede açık')); });
  // Uygulamanın açık her sekmesi ortak kilit tutar; yer açma yalnız tek sekme açıkken çalışır (başka sekmenin yazdığı kayıp olmasın)
  const kilitAl = () => new Promise(res => {
    if (!navigator.locks) return res();
    const t = setTimeout(() => toast('Başka bir sekmede yer açma işlemi sürüyor, bitince devam edilecek…', 60000), 3000);
    navigator.locks.request('td-depo', { mode: 'shared' }, () => { clearTimeout(t); res(); return new Promise(b => (kilitBirak = b)); }).catch(() => { clearTimeout(t); res(); });
  });
  async function etkiniAc() {
    let var_;
    try { var_ = (await indexedDB.databases()).map(x => x.name).filter(x => ADLAR.includes(x)); }
    catch { var_ = [localStorage.getItem('tdDepo')].filter(x => ADLAR.includes(x)); }
    if (var_.length < 2) { ad = var_[0] || ADLAR[0]; return ac(ad); }
    // İkisi de varsa yer açma yarıda kesilmiştir: ya kopya yarımdır ya da eskisi henüz silinmemiştir
    const l = [];
    for (const isim of var_) {
      const d = await ac(isim), kop = d.objectStoreNames.contains('durum');
      const z = kop ? (await istek(d, 'durum', 'readonly', s => s.get('hazir')))?.zaman : 0;
      l.push({ isim, d, z: z ?? -1 });   // -1: yarım kopya
    }
    l.sort((a, b) => b.z - a.z);
    const [iyi, eski] = l; ad = iyi.isim;
    // Kopyadan sonra eskisine bir şey yazılmışsa (ör. eski sürüm açık kaldıysa) silinmez
    const yeni = eski.z >= 0 && (await istek(eski.d, 'inspections', 'readonly', s => s.getAll())).some(i => (i.updated || 0) > iyi.z);
    eski.d.close(); tutulan = yeni;
    if (!yeni) dbSil(eski.isim).catch(e => console.warn('eski kopya silinemedi', e));
    return iyi.d;
  }
  const open = () => dbp || (dbp = kilitAl().then(etkiniAc));
  const istek = (d, store, mode, fn, ek) => new Promise((res, rej) => {
    const t = d.transaction(store, mode, ek);
    let out; const req = fn(t.objectStore(store));
    if (req) req.onsuccess = () => (out = req.result);
    t.oncomplete = () => res(out);
    t.onerror = t.onabort = () => rej(t.error);
  });
  const run = async (store, mode, fn) => istek(await open(), store, mode, fn);
  /* Kalan kayıtları yeni veritabanına kopyalar, her birini geri okuyup karşılaştırır, sonra eskisini siler.
     Bir hata olursa kopya atılır, eski kayıtlara dokunulmaz. Çağıran, bitince sayfayı yeniden yüklemelidir. */
  async function yerAc(ilerleme) {
    const src = await open(), hedef = ADLAR.find(x => x !== ad);
    if (tutulan) throw new Error('Eski kayıt dosyasında sonradan yazılmış denetim var, silinmedi.');
    let bitir, dst;
    if (navigator.locks) {
      kilitBirak?.(); await new Promise(r => setTimeout(r, 50));
      const tek = await new Promise((res, rej) => navigator.locks.request('td-depo', { ifAvailable: true }, k => { res(!!k); return k ? new Promise(b => (bitir = b)) : null; }).catch(rej));
      if (!tek) { await kilitAl(); throw new Error('Uygulama başka bir sekmede de açık. Diğer sekmeyi kapatıp yeniden deneyin.'); }
    }
    let gecti = false;
    try {
      await dbSil(hedef);
      dst = await ac(hedef, true);
      const anahtar = {}; let n = 0, k = 0;
      for (const st of DEPOLAR) n += (anahtar[st] = await istek(src, st, 'readonly', s => s.getAllKeys())).length;
      for (const st of DEPOLAR) for (const id of anahtar[st]) {
        const v = await istek(src, st, 'readonly', s => s.get(id));
        await istek(dst, st, 'readwrite', s => s.put(v));
        if (!ayni(v, await istek(dst, st, 'readonly', s => s.get(id)))) throw new Error('Kopya doğrulanamadı.');
        ilerleme(++k, n);
      }
      for (const st of DEPOLAR) if (!ayni(await istek(src, st, 'readonly', s => s.getAllKeys()), await istek(dst, st, 'readonly', s => s.getAllKeys()))) throw new Error('Kopya doğrulanamadı.');
      await istek(dst, 'durum', 'readwrite', s => s.put({ id: 'hazir', zaman: Date.now() }), { durability: 'strict' });
      gecti = true;
      try { localStorage.setItem('tdDepo', hedef); } catch {}
      dst.close(); src.close();
      await dbSil(ad).catch(e => console.warn('eski kayıtlar açılışta silinecek', e));
    } catch (e) {
      if (!gecti) { try { dst?.close(); await dbSil(hedef); } catch {} bitir?.(); kilitAl(); }
      throw e;
    }
  }
  // İki kaydın içeriği birebir aynı mı (uzun fotoğraf metinleri doğrudan karşılaştırılır, kopyası çıkarılmaz)
  const ayni = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => ayni(a[k], b[k])));
  // Fotoğraf kaydı değişince küçük kopyası da geçersiz olur. Tam resmi olmayan (hafif) kayıt asla yazılmaz: asıl fotoğrafı ezerdi.
  const yaz = async (st, fn, id, v) => {
    if (st === 'photos' && v && (v.hafif || typeof v.data !== 'string')) throw new Error('eksik fotoğraf kaydı');
    const o = await run(st, 'readwrite', fn);
    if (st === 'photos') { await KUCUK.sil(id); await (v ? BOYUT.yaz([fotoBoyut(v)]) : BOYUT.sil(id)); }
    if (st === 'cop') await BOYUT.sil('cop:' + id);
    return o;
  };
  return {
    yerAc,
    get: (st, k) => run(st, 'readonly', s => s.get(k)),
    all: st => run(st, 'readonly', s => s.getAll()),
    put: (st, v) => yaz(st, s => s.put(v), v.id, v),
    del: (st, k) => yaz(st, s => s.delete(k), k),
    keys: st => run(st, 'readonly', s => s.getAllKeys()),
    say: st => run(st, 'readonly', s => s.count()),
    copEski: sinir => run('cop', 'readonly', s => s.index('silindi').getAll(IDBKeyRange.upperBound(sinir))),
    photoIdsOf: id => run('photos', 'readonly', s => s.index('insp').getAllKeys(id))
  };
})();

/* ---------- Fotoğrafların küçük kopyaları ----------
   Bir fotoğraf açılınca bellekte ~20 MB tutar; hepsi birden açılınca çok fotoğraflı denetimde iPhone sayfayı kapatıyordu.
   Bu yüzden listede küçük kopya, raporda 1600 px kopya kullanılır; asıl fotoğraf yalnız gerektiğinde tek tek okunur.
   Kopyalar ayrı bir veritabanındadır: asıl kayıtlara dokunulmaz, silinirse kendiliğinden yeniden üretilir.
   kucuk: { id, inspId, hafif } (hafif = resimsiz fotoğraf kaydı + küçük resim), rapor: { id, blob }. */
const KUCUK = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tesis-denetim-onizleme', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kucuk', { keyPath: 'id' }).createIndex('insp', 'inspId');
      r.result.createObjectStore('rapor', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  // Kopya deposu çalışmasa da uygulama çalışır; yalnız kopyalar her seferinde yeniden üretilir
  const dene = async (depolar, mod, fn) => {
    try {
      const d = await open();
      return await new Promise((res, rej) => {
        const t = d.transaction(depolar, mod), q = fn(t);
        t.oncomplete = () => res(q?.result);
        t.onerror = t.onabort = () => rej(t.error);
      });
    } catch (e) { console.warn('küçük kopya deposu', e); }
  };
  return {
    hepsi: async inspId => await dene('kucuk', 'readonly', t => t.objectStore('kucuk').index('insp').getAll(inspId)) || [],
    al: async id => (await dene('rapor', 'readonly', t => t.objectStore('rapor').get(id)))?.blob,
    yaz: (depo, v) => dene(depo, 'readwrite', t => t.objectStore(depo).put(v)),
    sil: id => dene(['kucuk', 'rapor'], 'readwrite', t => { t.objectStore('kucuk').delete(id); t.objectStore('rapor').delete(id); }),
    // Rapor kopyalarının toplam boyutu ve silinmesi (Depolama sayfası); kopyalar rapor açılınca yeniden üretilir
    raporOlc: async () => {
      let n = 0, b = 0;
      await dene('rapor', 'readonly', t => { t.objectStore('rapor').openCursor().onsuccess = e => { const c = e.target.result; if (c) { n++; b += c.value.blob?.size || 0; c.continue(); } }; });
      return { n, b };
    },
    raporTemizle: () => dene('rapor', 'readwrite', t => t.objectStore('rapor').clear()),
    // Yer açma: Safari silinen kopyaların dosyalarını da bırakmaz; veritabanı silinip yalnız küçük resimler geri yazılır.
    // Rapor kopyaları atılır. Küçük resim çok fazlaysa belleğe alınmaz, denetim açılınca yeniden üretilir.
    yenile: async () => {
      const n = await dene('kucuk', 'readonly', t => t.objectStore('kucuk').count());
      const l = n <= 4000 ? await dene('kucuk', 'readonly', t => t.objectStore('kucuk').getAll()) || [] : [];
      (await open()).close(); dbp = null;
      await new Promise((res, rej) => { const r = indexedDB.deleteDatabase('tesis-denetim-onizleme'); r.onsuccess = res; r.onerror = () => rej(r.error); });
      await dene('kucuk', 'readwrite', t => { for (const x of l) t.objectStore('kucuk').put(x); });
    }
  };
})();

/* ---------- Fotoğraf boyutları (Depolama sayfası için) ----------
   Boyutu öğrenmek için fotoğrafın tamamını okumak gerekir; her fotoğraf bir kez ölçülür, sonucu ayrı bir veritabanında durur.
   Yalnız ölçü tutar: silinirse yeniden ölçülür. Fotoğraf yazılınca/silinince DB.yaz günceller.
   Fotoğraf: { id, inspId, itemId, created, b, ham }. Son silinenler: { id: 'cop:'+id, tur, ad, silindi, inspId, n, b }. */
const fotoBayt = p => (p?.data?.length || 0) + (p?.alt?.length || 0) + (p?.ham?.length || 0);
const fotoBoyut = p => ({ id: p.id, inspId: p.inspId, itemId: p.itemId, created: p.created, b: fotoBayt(p), ham: p.ham?.length || 0 });
const BOYUT = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tesis-denetim-boyut', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('boyut', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const dene = async (mod, fn) => {
    try {
      const d = await open();
      return await new Promise((res, rej) => {
        const t = d.transaction('boyut', mod), q = fn(t.objectStore('boyut'));
        t.oncomplete = () => res(q?.result);
        t.onerror = t.onabort = () => rej(t.error);
      });
    } catch (e) { console.warn('boyut deposu', e); }
  };
  return {
    hepsi: async () => await dene('readonly', s => s.getAll()) || [],
    yaz: l => dene('readwrite', s => { for (const x of l) s.put(x); }),
    sil: id => dene('readwrite', s => s.delete(id))
  };
})();
const KUCUK_PX = 240, RAPOR_PX = 1600;   // listedeki küçük resmin kısa kenarı, rapordaki fotoğrafın uzun kenarı
const BOS_RESIM = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#d5dae2"/><text x="120" y="135" font-size="40" text-anchor="middle" fill="#5b7271">Foto</text></svg>');
// Fotoğrafın küçültülmüş hâlini tuvale çizer; oran: (genişlik, yükseklik) -> ölçek
// createImageBitmap kullanılır çünkü açılmış resmin belleği close() ile hemen boşalır; <img> tarayıcının temizlemesini bekler.
async function kucult(data, oran) {
  // fetch(data) kullanılmaz: tarayıcı resmin tamamını taşıyan adresi istek geçmişinde tutup belleği bırakmıyor
  const v = atob(data.slice(data.indexOf(',') + 1)), u8 = new Uint8Array(v.length);
  for (let i = 0; i < v.length; i++) u8[i] = v.charCodeAt(i);
  const blob = new Blob([u8], { type: 'image/jpeg' });
  let img, url, w, h;
  try {
    try { img = await createImageBitmap(blob); w = img.width; h = img.height; }
    catch { url = URL.createObjectURL(blob); img = await resimYukle(url); w = img.naturalWidth; h = img.naturalHeight; }
    const r = Math.min(1, oran(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * r); c.height = Math.round(h * r);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return { c, w, h };
  } finally { if (img?.close) img.close(); else if (img) img.src = ''; if (url) URL.revokeObjectURL(url); }
}
// Tam kayıttan hafif kayıt üretir (küçük resmiyle) ve saklar
async function hafiflet(p) {
  const { data, alt, ham, ...kalan } = p, h = { ...kalan, alt: !!alt, hafif: true, kucuk: BOS_RESIM };
  try {
    const k = await kucult(data, (w, y) => KUCUK_PX / Math.min(w, y));
    h.kucuk = k.c.toDataURL('image/jpeg', 0.75); h.en = k.w; h.boy = k.h; k.c.width = k.c.height = 0;
    await KUCUK.yaz('kucuk', { id: p.id, inspId: p.inspId, hafif: h });
  } catch (e) { console.warn('küçük kopya yapılamadı', p.id, e); }
  return h;
}

/* ---------- Durum ---------- */
let cur = null;          // açık denetim
let curPhotos = {};      // maddeId -> [hafif kayıt] (tam resim yok: { id, itemId, kucuk, … }; tamı DB.get('photos', id))
let filter = 'all';
let query = '';          // soru arama metni
let searchOpen = false;  // arama kutusu açık mı (yer kazanmak için varsayılan kapalı)
let tab = null;          // açık sekme (kontrol listesi id'si)
const openNotes = new Set();
// Açık bölüm başlıkları ("sekme|madde" ya da "sekme|ilave"); varsayılan hepsi kapalı
const openSecs = new Set();
const secOpenKey = k => `${tab}|${k}`;

/* ---------- Kontrol listeleri (ana başlıklar / sekmeler) ---------- */
// Eski kayıtlarda bölümlerde "liste" alanı yoktur; o bölümler denetimin ilk listesine aittir.
const secListOf = (insp, s) => s.liste || insp.checklistId || CHECKLISTS[0].id;
const secKey = s => s.kod ?? String(s.madde);
const secLabel = s => s.etiket || `Madde ${s.madde}`;
const secTitle = s => isOZ(s.liste) ? s.baslik : `${secLabel(s)} – ${s.baslik}`;
const noLabel = no => /^T/.test(no) ? `Tebliğ Md. ${no.slice(1)}` : /^E\./.test(no) ? `Evrak ${no.slice(2)}` : `Madde ${no}`;
// Eksik husus denetimi: önceki denetim raporundan yüklenen, yalnız o denetime özel sekme
const EH = 'eksik-husus';
const EH_INFO = { id: EH, ad: 'Eksik husus denetimi', kisaAd: 'Eksik hususlar' };
const ehRef = e => `${e?.tarih || '…'} tarihli ve ${e?.sayi || '…'} sayılı denetim raporu`;
/* Bir denetimde birden çok eski rapor olabilir: ilki 'eksik-husus' (bilgisi insp.eksikHusus),
   sonrakiler 'eksik-husus-2', '-3'… (bilgileri insp.ehDiger[liste]). Her biri ayrı sekme. */
const isEH = l => l === EH || String(l).startsWith(EH + '-');
const ehOf = (insp, l) => l === EH ? insp?.eksikHusus : insp?.ehDiger?.[l];
const ehLists = insp => inspLists(insp).filter(isEH);
const ehOnly = insp => ehLists(insp).length > 0 && inspLists(insp).every(isEH);
const ehKod = l => l === EH ? 'eh' : 'eh' + l.slice(EH.length + 1);
const ehYeniListe = insp => { const v = [...inspLists(insp), ...Object.keys(insp.kapali || {})]; if (!v.includes(EH)) return EH; let n = 2; while (v.includes(`${EH}-${n}`)) n++; return `${EH}-${n}`; };
function ehInfo(id) {
  const e = cur && ehOf(cur, id), cok = cur && ehLists(cur).length > 1;
  return { id, ad: e ? `Eksik husus denetimi (${ehRef(e)})` : EH_INFO.ad, kisaAd: cok && e?.tarih ? `Eksik h. ${e.tarih}` : EH_INFO.kisaAd };
}
const listInfo = id => CHECKLISTS.find(c => c.id === id) || (isEH(id) ? ehInfo(id) : isOZ(id) ? ozInfo(id) : { id, ad: id, kisaAd: id });
const listShort = id => { const c = listInfo(id); return c.kisaAd || c.ad; };
function inspLists(insp) {
  const out = [];
  for (const s of insp.sections) { const l = secListOf(insp, s); if (!out.includes(l)) out.push(l); }
  return out;
}
// Ham bölümler (gizli olanlar dahil) — yalnızca liste ekleme/çıkarmada kullanılır
const rawListSections = (insp, id) => insp.sections.filter(s => secListOf(insp, s) === id);

/* Sınıf seçimli listeler (ör. Oteller: kaç yıldız). Şablonda "secim" ve bölümlerde "seviye" bulunur.
   Seçilen değer ve altındaki bölümler görünür; üstündekiler ekranda, sayımda ve raporda yer almaz.
   Gizlenen bölümlerin verisi silinmez; sınıf yükseltilince geri gelir. */
const listSecim = id => listInfo(id).secim;
const levelOf = (insp, id) => insp.secimler?.[id];
function secLevel(insp, s) {
  if (s.seviye != null) return s.seviye;
  const b = listInfo(secListOf(insp, s)).bolumler?.find(x => (x.kod ?? String(x.madde)) === secKey(s));
  return b?.seviye;
}
const needsLevel = (insp, id) => !!listSecim(id) && levelOf(insp, id) == null;
const secVisible = (insp, s) => { const lv = secLevel(insp, s); if (lv == null) return true; const v = levelOf(insp, secListOf(insp, s)); return v != null && lv <= v; };
const levelLabel = (insp, id) => { const c = listSecim(id), v = levelOf(insp, id); return c && v != null ? (c.secenekler.find(o => o[0] === v) || [v, String(v)])[1] : ''; };
const levelShort = (insp, id) => { const c = listSecim(id), v = levelOf(insp, id); const o = c && v != null && c.secenekler.find(x => x[0] === v); return o ? (o[2] || o[1]) : ''; };
const listTitle = (insp, id) => listInfo(id).ad + (levelLabel(insp, id) ? ` (${levelLabel(insp, id)})` : '');
const listSections = (insp, id) => rawListSections(insp, id).filter(s => secVisible(insp, s));
const visibleSections = insp => insp.sections.filter(s => secVisible(insp, s));
// Şablondan denetime anlık kopya: mevzuat listesi sonradan değişse de eski denetimler bozulmaz.
function buildSections(tpl) {
  const cnt = {};
  return tpl.bolumler.map(b => {
    const m = String(b.madde);
    return {
      liste: tpl.id, madde: b.madde, kod: b.kod ?? m, ...(b.etiket ? { etiket: b.etiket } : {}), ...(b.seviye != null ? { seviye: b.seviye } : {}), baslik: b.baslik,
      items: b.sartlar.map(sart => {
        const n = cnt[m] = (cnt[m] || 0) + 1;
        const it = { id: `${tpl.idOnek || ''}${m}-${n}`, no: `${m}.${n}`, text: typeof sart === 'string' ? sart : sart.text };
        if (sart.secenekler) it.secenekler = [...sart.secenekler];
        if (sart.kalemler) it.kalemler = [...sart.kalemler];
        return it;
      })
    };
  });
}
// Denetimdeki listeleri değiştirir. Çıkarılan listenin işaretlemeleri silinmez; liste yeniden eklenirse geri gelir.
function setLists(ids) {
  const have = inspLists(cur);
  const removed = have.filter(l => !ids.includes(l) && CHECKLISTS.some(c => c.id === l));
  const used = removed.filter(l => ilvOf(cur, l).length || rawListSections(cur, l).some(s => s.items.some(i => cur.answers[i.id] || curPhotos[i.id]?.length)));
  if (used.length && !confirm(`“${used.map(l => listInfo(l).ad).join('”, “')}” sekmesinde işaretleme, not, ilave husus veya fotoğraf var. Sekme kapatılsın mı?\n\nVeriler silinmez; sekmeyi yeniden açarsanız hepsi geri gelir. Kapalı sekmeler rapora girmez.`)) return false;
  for (const s of cur.sections) s.liste = secListOf(cur, s);
  const keepUnknown = have.filter(l => !CHECKLISTS.some(c => c.id === l));
  cur.sections = [
    ...keepUnknown.flatMap(l => rawListSections(cur, l)),
    ...CHECKLISTS.filter(c => ids.includes(c.id)).flatMap(c => have.includes(c.id) ? rawListSections(cur, c.id) : buildSections(c))
  ];
  cur.checklistAd = inspLists(cur).map(l => listInfo(l).ad).join(' + ');
  return true;
}

/* ---------- Arama ---------- */
// Büyük/küçük harf ve Türkçe karakter farkını yok sayar (ör. "saglik" → "sağlık").
// Her karakter tek karaktere eşlendiği için konumlar orijinal metinle aynı kalır.
const TR_MAP = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
const norm = s => Array.from(String(s ?? ''), ch => { const l = ch.toLocaleLowerCase('tr'); return l.length === 1 ? (TR_MAP[l] || l) : ch.toLowerCase(); }).join('');
const queryWords = () => norm(query).split(/\s+/).filter(Boolean);
const matchesQuery = it => { const w = queryWords(); if (!w.length) return true; const h = norm(`${it.no} ${it.text} ${(it.secenekler || []).join(' ')} ${(it.kalemler || []).join(' ')}`); return w.every(x => h.includes(x)); };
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

/* ---------- İlave hususlar ----------
   Listedeki sorular dışında denetçinin eklediği tespitler. Sekmeye (liste id'si) bağlı tutulur:
   cur.ilave = { listeId: [{ id, baslik, note, status }] }. Fotoğrafları photos deposunda itemId = ilave id.
   Sekme kapatılınca silinmez; yeniden açılınca geri gelir. Genel madde sayımına girmez. */
const ILV_ORDER = ORDER;
const ilvOf = (insp, l) => insp.ilave?.[l] || [];
const ilvAll = insp => inspLists(insp).flatMap(l => ilvOf(insp, l).map((x, i) => ({ ...x, liste: l, n: i + 1 })));
const isIlv = id => String(id).startsWith('ilv-');
function findIlv(id) {
  for (const [l, arr] of Object.entries(cur.ilave || {})) { const i = arr.findIndex(x => x.id === id); if (i > -1) return { l, i, x: arr[i] }; }
  return null;
}
const ilvMatches = x => { const w = queryWords(); if (!w.length) return true; const h = norm(`ilave ${x.baslik || ''} ${x.note || ''}`); return w.every(y => h.includes(y)); };
const ilvPasses = x => (filter === 'all' || (filter === 'bos' ? !x.status : x.status === filter)) && ilvMatches(x);

// degisti: denetimin içeriği en son ne zaman değişti (updated yalnız bakınca da yenilendiği için yedek hatırlatmasında kullanılmaz)
function scheduleSave() { if (cur) cur.degisti = Date.now(); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
async function saveNow() {
  clearTimeout(saveTimer);
  await takipSakla();
  if (!cur) return;
  cur.updated = Date.now();
  await DB.put('inspections', cur);
}

const allItems = insp => visibleSections(insp).flatMap(s => s.items);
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

// Denetimin fotoğraflarını hafif hâlleriyle hazırlar; küçük kopyası olmayanlar tek tek okunup üretilir (yarıda kalırsa kaldığı yerden sürer).
// gecerli(): kullanıcı bu arada başka sayfaya geçtiyse false; o zaman null döner.
async function loadPhotos(id, gecerli, ilerleme) {
  const ids = await DB.photoIdsOf(id), bilinen = new Map((await KUCUK.hepsi(id)).map(k => [k.id, k.hafif]));
  const eksik = ids.filter(x => !bilinen.has(x)), out = {};
  for (const [k, x] of eksik.entries()) {
    if (!gecerli()) return null;
    ilerleme(k, eksik.length);
    const p = await DB.get('photos', x);
    if (p) bilinen.set(x, await hafiflet(p));
  }
  if (!gecerli()) return null;
  const ps = ids.map(x => bilinen.get(x)).filter(Boolean).sort((a, b) => a.created - b.created);
  for (const p of ps) (out[p.itemId] ||= []).push(p);
  return out;
}

function setHeader(title, back, actions = '', sub = '') {
  ustDar(false);
  $('#title').textContent = title;
  const b = $('#back');
  if (back) { b.hidden = false; b.href = back; } else b.hidden = true;
  $('#hact').innerHTML = actions;
  $('#hsub').innerHTML = sub;
}

/* ---------- Yönlendirme ---------- */
window.addEventListener('hashchange', route);
const SAYFA_BASLIK = document.title;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let listeKonum = null;   // rapora ya da bilgilere gidilince listede kalınan yer { id, tab, y }
let rotaNo = 0;          // her sayfa geçişinde artar; yarım kalan yükleme eski sayfayı geri getirmesin
async function route() {
  if (depTasiniyor) return;   // yer açma sürerken sayfa değişmez, kayıt yazılmaz
  const no = ++rotaNo;
  raporFotoBirak();
  if (cur && $('#progBar')) listeKonum = { id: cur.id, tab, y: window.scrollY };
  await saveNow();
  if (tmTaslak) { tmTaslak = null; AYAR.yenile(); }   // kaydedilmeyen tema önizlemesi kalkar
  document.title = SAYFA_BASLIK;
  const p = (location.hash.slice(1) || '/').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  if (p[0] === 'ayarlar') { cur = null; return viewAyarlar(); }
  if (p[0] === 'temalar') { cur = null; return p[1] ? viewTemaDuzenle(p[1]) : viewTemalar(); }
  if (p[0] === 'depolama') { cur = null; return viewDepolama(p[1], () => no === rotaNo); }
  if (p[0] === 'silinenler') { cur = null; return viewSilinenler(); }
  if (p[0] === 'yeni') { cur = null; progs = await DB.all('programs'); return viewInfo(null, p[1], p[2]); }
  if (p[0] === 'eh') { cur = null; progs = await DB.all('programs'); return viewEksik(p[1]); }
  if (p[0] === 'ehd' && p[1]) { cur = null; progs = await DB.all('programs'); const h = await DB.get('inspections', p[1]); if (!h) { location.hash = '#/'; return; } return viewEksik(h.programId, h); }
  if (p[0] === 'ozel') { cur = null; progs = await DB.all('programs'); return viewOzel(p[1]); }
  if (p[0] === 'ozeld' && p[1]) { cur = null; progs = await DB.all('programs'); const h = await DB.get('inspections', p[1]); if (!h) { location.hash = '#/'; return; } return viewOzel(h.programId, h); }
  if (p[0] === 'p' && p[1]) {
    cur = null; progs = await DB.all('programs');
    if (p[1] === 'yeni') return viewProgForm(null);
    const pr = progById(p[1]);
    if (p[1] !== '-' && !pr) { location.hash = '#/'; return; }
    if (p[2] === 'takip' && pr) return p[3] === 'duzenle' ? viewTakipDuzenle(pr) : viewTakip(pr);
    if (p[2] === 'duzenle') return viewProgForm(pr, !pr);
    return viewProgram(pr);
  }
  if (p[0] === 'd' && p[1]) {
    const insp = await DB.get('inspections', p[1]);
    if (!insp) { location.hash = '#/'; return; }
    progs = await DB.all('programs');
    if (no !== rotaNo) return;
    if (!cur || cur.id !== insp.id) {
      const ph = await loadPhotos(insp.id, () => no === rotaNo, (k, n) => {
        if (!k) { setHeader(insp.tesis.ad, progBack(insp)); $('#app').innerHTML = '<div class="card" id="fotoHazir"><h3>Fotoğraflar hazırlanıyor</h3><p></p><p class="muted small">Yalnız ilk açılışta yapılır. Asıl fotoğraflarınız değişmez.</p></div>'; }
        const el = $('#fotoHazir p'); if (el) el.textContent = `${k} / ${n}`;
      });
      if (!ph) return;
      curPhotos = ph;
      openNotes.clear(); openSecs.clear(); for (const s of insp.sections) if (isEH(s.liste) || isOZ(s.liste) && rawListSections(insp, s.liste).length === 1) openSecs.add(`${s.liste}|${s.kod}`); ozEd = null; filter = 'all'; query = ''; searchOpen = false; tab = null;
    }
    cur = insp;
    if (p[2] === 'bilgi') return viewInfo(cur);
    if (p[2] === 'kapasite') return viewKapasite(cur);
    if (p[2] === 'rapor') return viewReport();
    viewChecklist();
    if (listeKonum?.id === cur.id && listeKonum.tab === tab) window.scrollTo(0, listeKonum.y);
    return;
  }
  cur = null;
  return viewHome();
}

/* ---------- Denetim programları (klasörler) ----------
   programs deposu: { id, ad, baslangic: 'YYYY-MM-DD', created, updated }.
   Denetimde insp.programId; yoksa ya da program bulunamazsa "Programsız denetimler"de görünür. */
let progs = [];          // son yüklenen programlar
let homeQuery = '';      // ana sayfadaki tesis arama metni
const progById = id => progs.find(p => p.id === id) || null;
const progOfInsp = i => progById(i.programId);
const progBack = i => `#/p/${progOfInsp(i)?.id || '-'}${tkGeri === i.id && progOfInsp(i)?.takip ? '/takip' : ''}`;   // takip sayfasından açıldıysa oraya döner
const progYear = p => (p.baslangic || '').slice(0, 4) || '—';
const progSort = (a, b) => (a.baslangic || '').localeCompare(b.baslangic || '') || a.created - b.created;
const inspSort = (a, b) => (b.tarih || '').localeCompare(a.tarih || '') || b.updated - a.updated;
// Yılların açık/kapalı durumu cihazda hatırlanır; ilk açılışta yalnızca en yeni yıl açık gelir.
const yilDurum = () => { try { return JSON.parse(localStorage.getItem('tdYillar')) || {}; } catch { return {}; } };
function progOptions(sel) {
  const list = [...progs].sort(progSort).reverse();
  return `<option value="-"${sel ? '' : ' selected'}>Programsız</option>` +
    list.map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.ad)} (${fmtDate(p.baslangic)})</option>`).join('');
}

function inspCard(i, showProg) {
  const s = stats(i), pct = s.total ? Math.round(s.done / s.total * 100) : 0;
  s.saglamaz += ilvAll(i).filter(x => x.status === 'saglamaz').length;
  const pr = showProg ? progOfInsp(i) : null;
  return `<div class="card insp" data-insp="${i.id}">
    ${showProg ? `<div class="insp-prog">📁 ${esc(pr ? pr.ad : 'Programsız denetimler')}</div>` : ''}
    <h3>${highlightHome(i.tesis.ad)}</h3>
    <div class="meta">${esc([i.tesis.tur, i.tesis.sinif, [i.tesis.ilce, i.tesis.il].filter(Boolean).join(' / ')].filter(Boolean).join(' • '))}<br>
      Denetim: ${fmtDate(i.tarih)} • ${s.done}/${s.total} madde${s.saglamaz ? ` • <b style="color:var(--no-t)">${s.saglamaz} uygun değil</b>` : ''}</div>
    ${ehLists(i).map(l => `<div class="eh-iz">Eksik husus denetimi • ${esc(ehRef(ehOf(i, l)))}</div>`).join('')}
    ${ozLists(i).map(l => `<div class="eh-iz">Özel Denetim • ${esc(ozAd(i, l))}</div>`).join('')}
    <div class="minibar"><span style="width:${pct}%"></span></div>
    <div class="row">
      <a class="btn sm primary" href="#/d/${i.id}">Devam et</a>
      <a class="btn sm" href="#/d/${i.id}/rapor">Rapor</a>
      <a class="btn sm" href="#/d/${i.id}/bilgi">Düzenle</a>
      <div class="kmenu"><button type="button" class="btn sm kmenu-b" data-kmenu aria-expanded="false" aria-label="Diğer işlemler" title="Yedekle, taşı, sil">⋯</button>
        <div class="kmenu-l" hidden>
          <button type="button" data-export="${i.id}">Yedekle / Paylaş</button>
          <button type="button" data-move="${i.id}">Taşı</button>
          <button type="button" class="sil" data-delete="${i.id}">Sil</button>
        </div></div>
    </div>
    ${yedekNotu(i, s)}
    <div class="move" hidden>
      <label class="small muted">Taşınacak program</label>
      <div class="row"><select data-move-sel="${i.id}">${progOptions(i.programId && progOfInsp(i) ? i.programId : '')}</select>
      <button class="btn sm" data-move-cancel>Vazgeç</button></div>
    </div>
  </div>`;
}
/* Yedek hatırlatması: 7 günden eski denetim hiç yedeklenmediyse ya da son yedekten sonra değiştiyse kartta çıkar.
   insp.yedek: son yedek zamanı; insp.yedekSus: hatırlatmanın × ile kapatıldığı zaman. */
const GUN = 864e5, YEDEK_GUN = 7;
function yedekNotu(i, s) {
  if (!s.done && !ilvAll(i).length) return '';
  const son = Math.max(i.yedek || 0, i.yedekSus || 0), degisti = i.degisti || i.created;
  if (Date.now() - (son || i.created) < YEDEK_GUN * GUN || (son && degisti <= son)) return '';
  const metin = i.yedek ? `Son yedek ${Math.floor((Date.now() - i.yedek) / GUN)} gün önce, sonra değişiklik yapıldı.` : 'Yedeği alınmamış görünüyor.';
  return `<div class="yd-not"><span>${metin}</span><button type="button" class="tbtn" data-export="${i.id}">Yedekle</button><button type="button" class="yd-x" data-yd-sus="${i.id}" aria-label="Hatırlatmayı kapat" title="Hatırlatmayı kapat">×</button></div>`;
}
function highlightHome(text) { const q = query; query = homeQuery; const h = highlight(text || ''); query = q; return h; }
const homeMatch = i => { const w = norm(homeQuery).split(/\s+/).filter(Boolean); const h = norm(`${i.tesis.ad} ${i.tesis.il} ${i.tesis.ilce}`); return w.every(x => h.includes(x)); };

/* ---------- Ayarlar (ayar.js) ---------- */
function viewAyarlar() {
  setHeader('Ayarlar', '#/');
  const a = AYAR.get();
  $('#app').innerHTML = `<div class="ayarlar">
    <div class="card">
      <h3 class="ay-b">Görünüm boyutu</h3>
      <p class="small muted" style="margin:0 0 12px">Yazılar, kartlar ve düğmeler birlikte küçülür. Çubuğu sağa çektikçe büyür; en sağ varsayılan boyuttur.</p>
      <div class="ay-olcek">
        <span class="small muted">Küçük</span>
        <input type="range" id="ayOlcek" min="50" max="100" step="5" value="${a.olcek}" aria-label="Görünüm boyutu">
        <span class="small muted">Varsayılan</span>
      </div>
      <div class="ay-deger" id="ayOlcekDeger">%${a.olcek}</div>
    </div>
    <div class="card">
      <h3 class="ay-b">Üst panel</h3>
      <p class="small muted" style="margin:0 0 12px">Denetim ekranında aşağı kaydırınca filtreler ve sekmeler gizlenir, maddelere daha çok yer kalır. Yukarı kaydırınca geri gelir.</p>
      <div class="ay-temalar" id="ayUst"></div>
    </div>
    <div class="card">
      <h3 class="ay-b">Yazı boyutu</h3>
      <p class="small muted" style="margin:0 0 12px">Madde metinleri, numaralar, sekmeler, notlar ve rapor yazıları birlikte değişir. Üst paneldeki başlık ve düğmeler sabit kalır.</p>
      <div class="ay-olcek">
        <span class="ay-a" style="font-size:12px">A</span>
        <input type="range" id="ayYazi" min="6" max="17" step="1" value="${a.yazi}" aria-label="Yazı boyutu">
        <span class="ay-a" style="font-size:20px">A</span>
      </div>
      <div class="ay-deger" id="ayYaziDeger">${yaziEtiket(a.yazi)}</div>
    </div>
    <div class="card">
      <h3 class="ay-b">PDF rapor görünüm boyutu</h3>
      <p class="small muted" style="margin:0 0 12px">Yalnız yazdırılan / PDF'e kaydedilen raporu etkiler: satırların, tabloların ve başlıkların arasındaki boşluklar küçülür, rapor daha az sayfa tutar. Yazının ve fotoğrafların boyutunu aşağıdaki iki çubuk ayarlar.</p>
      <div class="ay-olcek">
        <span class="small muted">Küçük</span>
        <input type="range" id="ayPdf" min="20" max="130" step="5" value="${a.pdfOlcek}" aria-label="PDF rapor boyutu">
        <span class="small muted">Büyük</span>
      </div>
      <div class="ay-deger" id="ayPdfDeger">${pdfEtiket(a.pdfOlcek)}</div>
    </div>
    <div class="card">
      <h3 class="ay-b">PDF fotoğraf boyutu</h3>
      <p class="small muted" style="margin:0 0 12px">Yalnız raporun çıktısındaki fotoğrafları büyütür ya da küçültür. %100'de bir fotoğraf en fazla yaklaşık 11 cm yüksekliğindedir.</p>
      <div class="ay-olcek">
        <span class="small muted">Küçük</span>
        <input type="range" id="ayPdfFoto" min="20" max="300" step="10" value="${a.pdfFoto}" aria-label="PDF fotoğraf boyutu">
        <span class="small muted">Büyük</span>
      </div>
      <div class="ay-deger" id="ayPdfFotoDeger">${fotoEtiket(a.pdfFoto)}</div>
    </div>
    <div class="card">
      <h3 class="ay-b">PDF rapor yazı boyutu</h3>
      <p class="small muted" style="margin:0 0 12px">Yalnız raporun çıktısındaki yazıları küçültür ya da büyütür; tablolar ve fotoğraflar yerinde kalır. Yukarıdaki PDF boyutuyla birlikte kullanılabilir.</p>
      <div class="ay-olcek">
        <span class="ay-a" style="font-size:12px">A</span>
        <input type="range" id="ayPdfYazi" min="5" max="12" step="1" value="${a.pdfYazi}" aria-label="PDF rapor yazı boyutu">
        <span class="ay-a" style="font-size:20px">A</span>
      </div>
      <div class="ay-deger" id="ayPdfYaziDeger">${pdfYaziEtiket(a.pdfYazi)}</div>
    </div>
    <div class="card">
      <h3 class="ay-b">Önizleme</h3>
      <div class="item ay-ornek"><div class="item-head"><span class="no">12.3</span><p>Örnek madde: Odalarda yeterli aydınlatma bulunur.</p></div></div>
    </div>
    <div class="card">
      <h3 class="ay-b">Temalar</h3>
      <p class="small muted" style="margin:0 0 12px">Hazır temalardan seçin ya da kendi renklerinizle tema oluşturun.</p>
      <a class="ay-tema" href="#/temalar">${temaRenk(seciliTema())}<span style="flex:1">${esc(seciliTema().ad)}<br><span class="muted small">Seçili tema</span></span><span class="prog-ok">›</span></a>
    </div>
    <div class="card">
      <h3 class="ay-b">Depolama</h3>
      <p class="small muted" style="margin:0 0 12px">Hangi denetimin ve maddenin ne kadar yer kapladığını görün, istemediklerinizi silin.</p>
      <a class="ay-tema" href="#/depolama"><span style="flex:1">Kaplanan yeri göster</span><span class="prog-ok">›</span></a>
    </div>
    <button type="button" class="btn block" data-ayar-sifirla>Varsayılan görünüme dön</button>
    <p class="small muted" style="margin-top:10px">Ayarlar bu cihazda saklanır. Görünüm ve yazı boyutu PDF'i etkilemez; PDF için yukarıdaki ayrı ayar kullanılır.</p>
  </div>`;
  ayarUstCiz();
}
function ayarUstCiz() {
  const box = $('#ayUst'); if (!box) return;
  const sec = AYAR.get().ustPanel;
  box.innerHTML = [['kucul', 'Kaydırınca küçülsün', ' <span class="muted small">(varsayılan)</span>'], ['sabit', 'Hep açık kalsın', '']]
    .map(([k, l, e]) => `<button type="button" class="ay-tema${k === sec ? ' on' : ''}" data-ust-sec="${k}" aria-pressed="${k === sec}"><span>${l}${e}</span></button>`).join('');
}
const pdfYaziEtiket = v => `${v} punto${+v === AYAR.PDF_YAZI_TABAN ? ' (varsayılan)' : ''}`;
const fotoEtiket = v => `%${v} (yaklaşık ${String(Math.round(v * 1.1) / 10).replace('.', ',')} cm)${+v === 100 ? ' (varsayılan)' : ''}`;
const pdfEtiket = v => `%${v}${+v === 100 ? ' (varsayılan)' : ''}`;
const yaziEtiket = v => `${v} punto${+v === AYAR.YAZI_TABAN ? ' (varsayılan)' : ''}`;

/* ---------- Temalar (Ayarlar > Temalar) ----------
   Hazır temalar ayar.js'te; kendi temaların tdAyar.ozelTema'da. Silinen hazır tema gizliTema'ya yazılır, geri getirilebilir. */
const seciliTema = () => AYAR.temalar()[AYAR.get().tema] || AYAR.TEMALAR.petrol;
function temaRenk(t) {
  const o = t.ozel ? AYAR.turet(t) : t;
  return `<span class="ay-renk" style="background:linear-gradient(90deg,${o.brand} 45%,${o.accent} 45% 72%,${o.zemin} 72%)"></span>`;
}
function viewTemalar() {
  setHeader('Temalar', '#/ayarlar');
  const a = AYAR.get(), hepsi = Object.entries(AYAR.temalar());
  let grup = '';
  $('#app').innerHTML = `<a class="btn primary block" href="#/temalar/yeni" style="margin-bottom:12px">+ Kendi temanı oluştur</a>
    <div class="card ay-temalar">${hepsi.map(([k, t]) => `${t.grup !== grup ? `<div class="ay-grup">${esc(grup = t.grup)}</div>` : ''}<div class="tm-satir">
      <button type="button" class="ay-tema${k === a.tema ? ' on' : ''}" data-tema-sec="${k}" aria-pressed="${k === a.tema}">${temaRenk(t)}<span>${esc(t.ad)}${k === 'petrol' ? ' <span class="muted small">(varsayılan)</span>' : ''}${t.aciklama ? `<br><span class="muted small">${esc(t.aciklama)}</span>` : ''}</span></button>
      ${t.ozel ? `<a class="tm-b" href="#/temalar/${k}" aria-label="${esc(t.ad)} temasını düzenle" title="Düzenle">✎</a>` : ''}
      ${hepsi.length > 1 ? `<button type="button" class="tm-b sil" data-tema-sil="${k}" aria-label="${esc(t.ad)} temasını sil" title="Sil">🗑</button>` : ''}
    </div>`).join('')}</div>
    ${a.gizliTema.length ? `<button type="button" class="btn block" data-tema-getir>Silinen hazır temaları geri getir (${a.gizliTema.length})</button>` : ''}`;
}
function temaSil(k) {
  const a = AYAR.get(), hepsi = AYAR.temalar(), t = hepsi[k]; if (!t) return;
  const kalan = Object.keys(hepsi).filter(x => x !== k); if (!kalan.length) return;
  const eski = { tema: a.tema, ozelTema: a.ozelTema, gizliTema: a.gizliTema };
  AYAR.set({
    ...(t.ozel ? { ozelTema: a.ozelTema.filter(x => x.id !== k) } : { gizliTema: [...a.gizliTema, k] }),
    ...(a.tema === k ? { tema: kalan.includes('petrol') ? 'petrol' : kalan[0] } : {})   // seçili tema silinirse
  });
  const y = window.scrollY; viewTemalar(); window.scrollTo(0, y);
  toast(`“${t.ad}” silindi.`, 6000, ['Geri al', () => { AYAR.set(eski); if (location.hash === '#/temalar') viewTemalar(); }]);
}
let tmTaslak = null;   // düzenlenen tema { id, ad, brand, accent, zemin }
function viewTemaDuzenle(id) {
  const var_ = AYAR.get().ozelTema.find(t => t.id === id), s = seciliTema();
  if (id !== 'yeni' && !var_) { location.hash = '#/temalar'; return; }
  tmTaslak = var_ ? { ...var_ } : { id: 'o-' + uid(), ad: '', brand: s.brand, accent: s.accent, zemin: s.zemin };
  setHeader(var_ ? 'Temayı düzenle' : 'Kendi temanı oluştur', '#/temalar');
  const alan = (k, ad, acik) => `<label class="tm-renk"><input type="color" data-tm="${k}" value="${tmTaslak[k]}"><span><b>${ad}</b><span class="muted small">${acik}</span></span></label>`;
  $('#app').innerHTML = `<form class="card form" id="temaForm" autocomplete="off">
      <label for="tmAd" style="margin-top:0">Tema adı</label>
      <input id="tmAd" name="ad" maxlength="30" placeholder="ör. Benim temam" value="${esc(tmTaslak.ad)}">
      <label>Renkler <span class="muted small">(değiştirmek için renge dokunun)</span></label>
      ${alan('brand', 'Ana renk', 'Üst panel, madde başlıkları, düğmeler')}
      ${alan('accent', 'Vurgu rengi', 'Seçili filtre, ilerleme çubuğu, tamamlanan rozeti')}
      ${alan('zemin', 'Arka fon', 'Koyu bir renk seçerseniz koyu tema olur')}
      <div class="alert" id="tmNot" hidden>Yazılar okunsun diye seçtiğiniz renklerin tonu biraz ayarlandı.</div>
      <button class="btn primary block" style="margin-top:16px">Kaydet ve kullan</button>
    </form>
    <h3 class="ay-b" style="margin:18px 2px 8px">Önizleme</h3>
    <div class="ayarlar" inert>
      <section class="fold closed tamam sec"><h2 class="fold-h"><span class="t">Madde 13 – Tamamlanan başlık</span><span class="c">✓ 10/10</span></h2></section>
      <section class="fold"><h2 class="fold-h" style="position:static"><span class="t">Madde 14 – Açık başlık</span><span class="c">1/2</span></h2><div class="fold-body">
        <article class="item st-saglar"><div class="item-head"><span class="no">14.1</span><p>Odalarda yeterli aydınlatma bulunur.</p></div><div class="seg">${ORDER.map(k => `<button type="button" class="sbtn s-${k}${k === 'saglar' ? ' on' : ''}">${STATUS[k].label}</button>`).join('')}</div></article>
        <article class="item"><div class="item-head"><span class="no">14.2</span><p>Tesislerde devamlı sıcak su bulunur.</p></div><div class="seg">${ORDER.map(k => `<button type="button" class="sbtn s-${k}">${STATUS[k].label}</button>`).join('')}</div></article>
      </div></section>
    </div>`;
  temaOnizle();
}
function temaOnizle() { AYAR.onizle(tmTaslak); $('#tmNot').hidden = !AYAR.turet(tmTaslak).duzeltildi; }
function temaKaydet() {
  const a = AYAR.get(), ozel = [...a.ozelTema], i = ozel.findIndex(t => t.id === tmTaslak.id);
  tmTaslak.ad = $('#tmAd').value.trim() || `Temam ${i < 0 ? ozel.length + 1 : i + 1}`;
  if (i < 0) ozel.push(tmTaslak); else ozel[i] = tmTaslak;
  AYAR.set({ ozelTema: ozel, tema: tmTaslak.id });
  toast(`“${tmTaslak.ad}” kaydedildi.`);
  location.hash = '#/temalar';
}

/* ---------- Ana sayfa ---------- */
let homeInsps = [];
async function viewHome() {
  tkGeri = tkKonum = null;
  setHeader('Tesis Denetim', null, '<a class="hbtn" href="#/ayarlar" aria-label="Ayarlar">⚙ Ayarlar</a>');
  let copN;
  [progs, homeInsps, copN] = await Promise.all([DB.all('programs'), DB.all('inspections'), DB.say('cop')]);
  $('#app').innerHTML = `
    <div class="search home-search"><input type="search" id="homeQ" placeholder="Tesis adıyla ara (tüm programlarda)" value="${esc(homeQuery)}" autocomplete="off" enterkeyhint="search"><button type="button" id="homeQClear" aria-label="Temizle" ${homeQuery ? '' : 'hidden'}>×</button></div>
    <a class="btn primary block" href="#/p/yeni" style="margin:10px 0 12px">+ Yeni denetim programı oluştur</a>
    <div id="homeList"></div>
    <div class="card small muted">
      Kayıtlar ve fotoğraflar yalnızca bu cihazda tutulur, internet olmadan da çalışır.
      Cihaz değiştirmeden önce ya da tarayıcı verilerini silmeden önce “Yedekle” ile dosya alın.
      <div class="row" style="margin-top:10px">
        <label class="btn sm">Yedekten geri yükle<input type="file" accept=".json,application/json" id="importFile" multiple hidden></label>
        <a class="btn sm" href="#/silinenler">🗑 Son silinenler${copN ? ` (${copN})` : ''}</a>
        <a class="btn sm" href="#/depolama">📊 Depolama</a>
      </div>
    </div>`;
  renderHomeList();
}

function renderHomeList() {
  const box = $('#homeList'); if (!box) return;
  if (homeQuery.trim()) {
    const hits = homeInsps.filter(homeMatch).sort(inspSort);
    box.innerHTML = `<div class="small muted" style="margin:0 2px 8px">${hits.length} denetim bulundu</div>` +
      (hits.map(i => inspCard(i, true)).join('') || '<div class="empty">Bu adla bir denetim bulunamadı.</div>');
    return;
  }
  const say = {}; let programsiz = 0;
  for (const i of homeInsps) { if (progOfInsp(i)) say[i.programId] = (say[i.programId] || 0) + 1; else programsiz++; }
  const yillar = {};
  for (const p of [...progs].sort(progSort)) (yillar[progYear(p)] ||= []).push(p);
  const yilList = Object.keys(yillar).sort().reverse(), durum = yilDurum();
  const html = yilList.map((y, n) => {
    const acik = durum[y] ?? n === 0;
    return `<section class="yil${acik ? '' : ' closed'}" data-yil="${esc(y)}">
      <button type="button" class="yil-h" aria-expanded="${acik}"><span class="t">${esc(y)}</span><span class="c">${yillar[y].length} program</span></button>
      <div class="yil-body">${yillar[y].map(p => progCard(p, say[p.id] || 0)).join('')}</div>
    </section>`;
  }).join('');
  const ps = programsiz ? `<div class="card pcard progsiz"><a class="pcard-a" href="#/p/-"><span class="prog-ic">🗂️</span><span class="prog-tx"><b>Programsız denetimler</b><span class="small muted">${programsiz} denetim • bir programa taşıyabilirsiniz</span></span></a><a class="pcard-ed" href="#/p/-/duzenle" aria-label="Adını değiştir" title="Adını değiştir">✎</a></div>` : '';
  box.innerHTML = html + ps || '<div class="empty">Henüz denetim programı yok.<br>“Yeni denetim programı oluştur” ile başlayın,<br>tesis denetimlerini programın içinden başlatın.</div>';
}
const progCard = (p, n) => `<div class="card pcard"><a class="pcard-a" href="#/p/${p.id}"><span class="prog-ic">📁</span><span class="prog-tx"><b>${esc(p.ad)}</b><span class="small muted">Başlangıç: ${fmtDate(p.baslangic)} • ${n} denetim</span></span></a><a class="pcard-ed" href="#/p/${p.id}/duzenle" aria-label="Adını / tarihini değiştir" title="Adını / tarihini değiştir">✎</a></div>`;

/* ---------- Program sayfası ---------- */
async function viewProgram(pr) {
  tkGeri = tkKonum = null;
  const list = (await DB.all('inspections')).filter(i => pr ? i.programId === pr.id : !progOfInsp(i)).sort(inspSort);
  setHeader(pr ? pr.ad : 'Programsız denetimler', '#/', `${pr ? `<a class="hbtn tk-git" href="#/p/${pr.id}/takip">Takip</a>` : ''}<a class="hbtn" href="#/p/${pr ? pr.id : '-'}/duzenle">✎ Düzenle</a>`);
  const hedefler = [...progs].sort(progSort).reverse().filter(p => p.id !== pr?.id);
  const hedefSec = (pr ? '<option value="-">Programsız denetimler</option>' : '') + hedefler.map(p => `<option value="${p.id}">${esc(p.ad)} (${fmtDate(p.baslangic)})</option>`).join('');
  $('#app').innerHTML = `
    <div class="prog-info small muted">${pr ? `Başlangıç: <b>${fmtDate(pr.baslangic)}</b> • ` : 'Bir programa bağlı olmayan denetimler. “Taşı” ile programa alabilirsiniz. • '}${list.length} denetim</div>
    <a class="btn primary block" href="#/yeni/${pr ? pr.id : ''}" style="margin-bottom:8px">+ Yeni denetim başlat</a>
    <a class="btn block eh-btn" href="#/eh/${pr ? pr.id : '-'}" style="margin-bottom:8px">📄 Eksik husus denetimi (Word'den yükle)</a>
    <a class="btn block eh-btn" href="#/ozel/${pr ? pr.id : '-'}" style="margin-bottom:12px">📝 Özel Denetim (kendi listeniz)</a>
    ${list.map(i => inspCard(i, false)).join('') || '<div class="empty">Bu programda henüz denetim yok.<br>“Yeni denetim başlat” ile tesis denetimi ekleyin.</div>'}
    ${pr || list.length ? `<button type="button" class="btn danger block" data-prog-del style="margin-top:20px">${pr ? 'Programı sil' : 'Klasörü sil'}</button>
    <div class="card delpanel" id="delPanel" hidden>
      <b>${pr ? `“${esc(pr.ad)}” programı silinsin.` : '“Programsız denetimler” klasörü kaldırılsın.'}</b>
      ${pr?.takip?.tesisler.length ? `<p class="small muted">Denetim takip listesi ve yazdığınız sonuçlar da kalıcı olarak silinir.</p>` : ''}
      ${list.length ? `<p class="small muted">İçinde ${list.length} denetim var. Ne olsun?</p>
        ${hedefSec ? `<label class="small">Denetimleri şuraya taşı</label>
        <div class="row"><select id="delHedef">${hedefSec}</select></div>
        <button type="button" class="btn primary block" data-pdel="tasi" style="margin-top:8px">Taşı ve ${pr ? 'programı sil' : 'klasörü kaldır'}</button>` : ''}
        <button type="button" class="btn danger block" data-pdel="hepsi" style="margin-top:8px">${pr ? 'Programı ve ' : ''}${list.length} denetimi fotoğraflarıyla sil</button>
        <p class="small muted" style="margin:8px 0 0">Silinen denetimler 30 gün “Son silinenler”de kalır.</p>`
      : `<button type="button" class="btn danger block" data-pdel="tasi" style="margin-top:8px">Programı sil</button>`}
      <button type="button" class="btn block" data-pdel-iptal style="margin-top:8px">Vazgeç</button>
    </div>` : ''}`;
}

async function viewProgForm(pr, progsiz) {
  // Programsız klasörün adı değiştirilince klasör normal bir programa dönüşür, denetimleri ona taşınır.
  let ps = [];
  if (progsiz) {
    ps = (await DB.all('inspections')).filter(i => !progOfInsp(i));
    const ilk = ps.map(i => i.tarih).filter(Boolean).sort()[0];
    pr = null; var tarih0 = ilk || today();
  }
  setHeader(pr ? 'Programı düzenle' : progsiz ? 'Klasörün adını değiştir' : 'Yeni denetim programı', pr ? `#/p/${pr.id}` : progsiz ? '#/p/-' : '#/');
  $('#app').innerHTML = `
  <form class="card form" id="progForm" autocomplete="off">
    ${progsiz ? `<p class="small" style="margin:0 0 4px">“Programsız denetimler” klasörü verdiğiniz ad ve tarihle normal bir denetim programına dönüşür, içindeki ${ps.length} denetim bu programa taşınır. Sonradan adını yine değiştirebilir ya da silebilirsiniz.</p>` : ''}
    <label>Program adı <span class="req">*</span></label>
    <input name="ad" required placeholder="ör. 2027 Antalya kış dönemi denetimleri" value="${esc(pr?.ad)}">
    <label>Başlangıç tarihi <span class="req">*</span> <span class="muted small">(gün, ay, yıl)</span></label>
    <input type="date" name="baslangic" required value="${esc(pr?.baslangic || tarih0 || today())}">
    <p class="small muted" style="margin:10px 0 0">Programlar ana sayfada başlangıç yılına göre klasörlenir ve tarih sırasıyla dizilir.</p>
    <button class="btn primary block" style="margin-top:16px">${pr || progsiz ? 'Kaydet' : 'Programı oluştur'}</button>
  </form>`;
  $('#progForm [name=ad]').focus();
}

async function submitProg(form) {
  const f = Object.fromEntries(new FormData(form));
  const id = location.hash.split('/')[2], progsiz = id === '-';
  const old = id !== 'yeni' ? progById(id) : null;
  const pr = old ? { ...old } : { id: uid(), created: Date.now() };
  Object.assign(pr, { ad: f.ad.trim(), baslangic: f.baslangic, updated: Date.now() });
  if (!pr.ad || !pr.baslangic) { toast('Program adı ve başlangıç tarihini girin.'); return; }
  await DB.put('programs', pr);
  if (progsiz) for (const i of (await DB.all('inspections')).filter(i => !progOfInsp(i))) { i.programId = pr.id; await DB.put('inspections', i); }
  // Yeni programın yılı ana sayfada açık gelsin
  const d = yilDurum(); d[progYear(pr)] = true; localStorage.setItem('tdYillar', JSON.stringify(d));
  if (old) { history.replaceState(null, '', `#/p/${pr.id}`); route(); }
  else location.hash = `#/p/${pr.id}`;
  toast(old || progsiz ? 'Kaydedildi.' : 'Program oluşturuldu.');
}

// Program ya da Programsız klasörü silme. mod 'tasi': denetimler hedefe taşınır; 'hepsi': denetimler fotoğraflarıyla silinir.
async function deleteFolder(mod) {
  const id = location.hash.split('/')[2], pr = progById(id);
  const icinde = (await DB.all('inspections')).filter(i => pr ? i.programId === pr.id : !progOfInsp(i));
  const ad = pr ? `“${pr.ad}” programı` : '“Programsız denetimler” klasörü';
  if (mod === 'hepsi') {
    if (!confirm(`${ad} ve içindeki ${icinde.length} denetim, tüm fotoğraflarıyla birlikte silinecek.\n\nDenetimler 30 gün “Son silinenler”de kalır, oradan geri alabilirsiniz. Devam edilsin mi?`)) return;
    for (const i of icinde) await copDenetim(i);
  } else {
    const h = $('#delHedef')?.value || '-';
    for (const i of icinde) { if (h === '-') delete i.programId; else i.programId = h; await DB.put('inspections', i); }
  }
  if (pr) await DB.del('programs', pr.id);
  location.hash = '#/';
  toast(mod === 'hepsi' ? `${ad} ve ${icinde.length} denetim silindi.` : icinde.length ? `${ad} kaldırıldı, ${icinde.length} denetim taşındı.` : 'Program silindi.', 3500);
}

async function moveInspection(id, pid) {
  const i = await DB.get('inspections', id); if (!i) return;
  if (pid === '-') delete i.programId; else i.programId = pid;
  await DB.put('inspections', i);
  toast(`“${i.tesis.ad}” ${pid === '-' ? '“Programsız denetimler”e' : `“${progById(pid)?.ad}” programına`} taşındı.`, 3000);
  route();
}

/* ---------- Tesis bilgileri formu ---------- */
function viewInfo(insp, yeniProg, takipId) {
  const tkT = !insp && takipId ? progById(yeniProg)?.takip?.tesisler.find(x => x.id === takipId) : null;   // takip listesinden başlatılan denetim
  const t = insp?.tesis || tkT || {};
  const isNew = !insp;
  const pid = isNew ? (progById(yeniProg)?.id || '') : (progOfInsp(insp)?.id || '');
  setHeader(isNew ? 'Yeni denetim' : 'Tesis bilgileri', isNew ? `#/p/${pid || '-'}${tkT ? '/takip' : ''}` : `#/d/${insp.id}`);
  const inc = insp ? inspLists(insp) : [CHECKLISTS[0].id];
  $('#app').innerHTML = `
  <form class="card form" id="infoForm" autocomplete="off">
    <label>Denetim programı</label>
    <select name="programId">${progOptions(pid)}</select>
    ${CHECKLISTS.length > 1 ? `<label>Kontrol listeleri <span class="muted small">(her biri ayrı sekmede açılır; sonradan sekmelerden de açıp kapatabilirsiniz)</span></label>
      <div class="checks">${CHECKLISTS.map(c => `<label class="ck"><input type="checkbox" name="liste" value="${c.id}" ${inc.includes(c.id) ? 'checked' : ''}><span>${esc(c.ad)}</span></label>`).join('')}</div>` : ''}
    ${insp ? ehLists(insp).map((l, n, a) => `<div class="eh-bilgi"><b>Eksik husus denetimi${a.length > 1 ? ` – ${n + 1}. rapor` : ''}</b>
      <div class="two">
        <div><label>Önceki denetimin tarihi <span class="req">*</span></label><input name="ehTarih_${l}" required placeholder="gg.aa.yyyy" value="${esc(ehOf(insp, l)?.tarih)}"></div>
        <div><label>Önceki denetimin sayısı <span class="req">*</span></label><input name="ehSayi_${l}" required value="${esc(ehOf(insp, l)?.sayi)}"></div>
      </div>
      ${inspLists(insp).length > 1 ? `<button type="button" class="tbtn" data-eh-kaldir="${l}">🗑 Bu raporu denetimden çıkar</button>` : ''}</div>`).join('') : ''}
    ${insp ? ozBilgiHTML(insp) : ''}
    ${insp ? `<a class="btn sm" href="#/ehd/${insp.id}" style="margin-top:10px">📄 Eksik husus raporu ekle (Word)</a> <a class="btn sm" href="#/ozeld/${insp.id}" style="margin-top:10px">📝 Özel liste ekle</a>` : ''}
    <label>Tesis adı <span class="req">*</span></label>
    <input name="ad" required value="${esc(t.ad)}">
    <div class="two">
      <div><label>Tesis türü</label><input name="tur" placeholder="ör. Otel" value="${esc(t.tur)}"></div>
      <div><label>Sınıfı</label><input name="sinif" placeholder="ör. 5 yıldızlı" value="${esc(t.sinif)}"></div>
    </div>
    <div class="two">
      <div><label>Belge türü</label><input name="belgeTuru" placeholder="ör. Turizm işletmesi belgesi" value="${esc(t.belgeTuru)}"></div>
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
    <label>İşletme yetkilisi iletişim bilgileri</label><input name="yetkiliIletisim" placeholder="Telefon, e-posta" value="${esc(t.yetkiliIletisim)}">
    <div class="two">
      <div><label>Denetim tarihi</label><input type="date" name="tarih" value="${esc(insp ? insp.tarih || '' : today())}"></div>
      <div><label>Denetim nedeni</label><input name="neden" placeholder="ör. Rutin denetim" value="${esc(insp?.neden)}"></div>
    </div>
    <label>Diğer açıklamalar</label>
    <textarea name="denetciler" rows="3">${esc(insp?.denetciler)}</textarea>
    <button class="btn primary block" style="margin-top:16px">${isNew ? 'Denetime başla' : 'Kaydet'}</button>
  </form>`;
}

async function submitInfo(form) {
  const fd = new FormData(form), f = Object.fromEntries(fd);
  const lists = CHECKLISTS.length > 1 ? fd.getAll('liste') : [CHECKLISTS[0].id];
  if (!lists.length && !(cur && ehLists(cur).length + ozLists(cur).length)) { toast('En az bir kontrol listesi seçin.'); return; }
  const tesis = { ad: f.ad.trim(), tur: f.tur, sinif: f.sinif, belgeTuru: f.belgeTuru, belgeNo: f.belgeNo, oda: f.oda, yatak: f.yatak, il: f.il, ilce: f.ilce, adres: f.adres, yetkili: f.yetkili, yetkiliIletisim: f.yetkiliIletisim };
  const yeni = !cur;
  if (yeni) {
    const tpls = CHECKLISTS.filter(c => lists.includes(c.id));
    cur = {
      id: uid(), created: Date.now(), updated: Date.now(),
      checklistId: tpls[0].id, checklistAd: tpls.map(c => c.ad).join(' + '),
      sections: tpls.flatMap(buildSections),
      answers: {}, genel: ''
    };
    curPhotos = {}; openNotes.clear(); openSecs.clear(); filter = 'all'; query = ''; tab = null;
  } else if (CHECKLISTS.length > 1 && !setLists(lists)) return;
  const onceki = yeni ? null : structuredClone({ id: cur.id, programId: cur.programId, tesis: cur.tesis });
  Object.assign(cur, { tesis, tarih: f.tarih, neden: f.neden, denetciler: f.denetciler });
  for (const l of ehLists(cur)) {
    const e = ehOf(cur, l); if (!e || f['ehTarih_' + l] == null) continue;
    Object.assign(e, { tarih: f['ehTarih_' + l].trim(), sayi: f['ehSayi_' + l].trim() });
    for (const s of cur.sections) if (s.liste === l) s.baslik = ehRef(e);
  }
  ozBilgiKaydet(cur, f);
  if (f.programId && f.programId !== '-') cur.programId = f.programId; else delete cur.programId;
  await saveNow();
  if (onceki) await takipBilgiIsle(cur, onceki);
  // Takip listesinden başlatıldıysa tesis bu denetime bağlanır, "Geri" takip sayfasına döner
  const [, , pid, tid] = location.hash.split('/'), pr = yeni && tid && await DB.get('programs', pid), x = pr?.takip?.tesisler.find(x => x.id === tid);
  if (x && cur.programId === pr.id) { x.denetim = cur.id; await DB.put('programs', pr); tkGeri = cur.id; }
  location.hash = `#/d/${cur.id}`;
}

function setLevel(id, v) {
  const before = listSections(cur, id);
  (cur.secimler ||= {})[id] = v;
  const hidden = before.filter(s => !secVisible(cur, s));
  const hiddenUsed = hidden.some(s => s.items.some(i => cur.answers[i.id] || curPhotos[i.id]?.length));
  scheduleSave();
  viewChecklist(); window.scrollTo(0, 0);
  toast(hiddenUsed ? `${levelLabel(cur, id)} seçildi. Gizlenen bölümlerdeki işaretlemeler silinmedi; sınıfı yükseltirseniz geri gelir.` : `${levelLabel(cur, id)} seçildi.`, hiddenUsed ? 4000 : 2200);
}

/* ---------- Kontrol listesi ---------- */
const itemHead = it => ozEd?.id === it.id ? ozEdHTML() : `<span class="no">${highlight(it.no)}</span><p>${it.ust ? `<span class="ust">${esc(it.ust)};</span> ` : ''}${highlight(it.text)}</p>`;
function itemHTML(it) {
  const a = cur.answers[it.id] || {};
  const st = a.status;
  const photos = curPhotos[it.id] || [];
  const needWhy = st === 'saglamaz' || st === 'diger';
  const showNote = !!a.note || needWhy || openNotes.has(it.id);
  return `<article class="item ${st ? 'st-' + st : ''}" data-id="${it.id}">
    <div class="item-head">${itemHead(it)}</div>
    ${it.secenekler ? `<div class="opts">${it.secenekler.map((o, i) => `<label class="opt ${a.secim?.includes(i) ? 'on' : ''}"><input type="checkbox" data-opt="${i}" ${a.secim?.includes(i) ? 'checked' : ''}><span class="on-no">${i + 1})</span><span>${highlight(o)}</span></label>`).join('')}
      <div class="opt-sum">${a.secim?.length ? `${a.secim.length} nitelik işaretlendi` : 'Henüz nitelik işaretlenmedi (en az biri gerekli)'}</div></div>` : ''}
    ${it.kalemler ? kalemHTML(it, a) : ''}
    <div class="seg">${ORDER.map(k => `<button type="button" class="sbtn s-${k} ${st === k ? 'on' : ''}" data-status="${k}">${STATUS[k].label}</button>`).join('')}</div>
    <div class="note" ${showNote ? '' : 'hidden'}>
      <textarea data-note rows="2" placeholder="${st === 'saglamaz' ? 'Uygun olmama gerekçesi / tespit…' : st === 'diger' ? 'Açıklama…' : 'Not…'}">${esc(a.note)}</textarea>
      <div class="warn" ${needWhy && !a.note?.trim() ? '' : 'hidden'}>Bu madde için gerekçe yazmanız önerilir.</div>
    </div>
    <div class="tools">
      ${showNote ? '' : '<button type="button" class="tbtn" data-act="note">✎ Not ekle</button>'}
      <label class="tbtn">📷 Fotoğraf çek<input type="file" accept="image/*" capture="environment" data-photo hidden></label>
      <label class="tbtn">🖼 Galeriden<input type="file" accept="image/*" multiple data-photo hidden></label>
      ${ozMaddeAraclari(it)}
    </div>
    ${photos.length ? `<div class="thumbs">${photos.map(p => `<img src="${p.kucuk}" data-pid="${p.id}" alt="Fotoğraf">`).join('')}</div>` : ''}
  </article>`;
}

function ilvHTML(x, n) {
  const photos = curPhotos[x.id] || [];
  return `<article class="item ilave ${x.status ? 'st-' + x.status : ''}" data-ilv="${x.id}">
    <div class="item-head"><span class="no">İlave ${n}</span><input class="ilv-baslik" data-ilv-baslik value="${esc(x.baslik)}" placeholder="Kısa başlık (ör. Havuz çevresinde kırık karo)" enterkeyhint="next"></div>
    <div class="seg ilv-seg">${ILV_ORDER.map(k => `<button type="button" class="sbtn s-${k} ${x.status === k ? 'on' : ''}" data-ilv-status="${k}">${STATUS[k].label}</button>`).join('')}</div>
    <div class="note"><textarea data-ilv-note rows="3" placeholder="${x.status === 'saglamaz' ? 'Tespit / uygun olmama gerekçesi…' : 'Açıklama / tespit…'}">${esc(x.note)}</textarea></div>
    <div class="tools">
      <label class="tbtn">📷 Fotoğraf çek<input type="file" accept="image/*" capture="environment" data-ilv-photo hidden></label>
      <label class="tbtn">🖼 Galeriden<input type="file" accept="image/*" multiple data-ilv-photo hidden></label>
      <button type="button" class="tbtn ilv-del" data-ilv-del>🗑 Sil</button>
    </div>
    ${photos.length ? `<div class="thumbs">${photos.map(p => `<img src="${p.kucuk}" data-pid="${p.id}" alt="Fotoğraf">`).join('')}</div>` : ''}
  </article>`;
}
function ilvBlockHTML() {
  const arr = ilvOf(cur, tab);
  return `<section class="fold ilv-sec${openSecs.has(secOpenKey('ilave')) ? '' : ' closed'}" id="ilvSec" data-fold="ilave">
      <h2 class="fold-h" role="button" aria-expanded="${openSecs.has(secOpenKey('ilave'))}"><span class="t">İlave hususlar</span><span class="c">${arr.length}</span></h2>
      <div class="fold-body">
        <div id="ilvList">${arr.map((x, i) => ilvHTML(x, i + 1)).join('')}</div>
        <button type="button" class="btn block ilv-add" data-ilv-add>+ İlave husus ekle</button>
        <p class="muted small ilv-hint">Listede olmayan ama gerekli gördüğünüz durumları not ve fotoğrafla ekleyin; raporda bu sekmenin sonunda yer alır.</p>
      </div>
    </section>`;
}
function rerenderIlvBlock() {
  const el = $('#ilvSec'); if (!el) return;
  el.outerHTML = ilvBlockHTML();
  applyFilter();
}
function rerenderIlv(id) {
  const old = $(`.item[data-ilv="${id}"]`), f = findIlv(id); if (!old || !f) return;
  const wasHidden = old.hidden;
  old.outerHTML = ilvHTML(f.x, f.i + 1);
  const el = $(`.item[data-ilv="${id}"]`); el.hidden = wasHidden;
  return el;
}

/* Var/yok işaretlenen kalemli şartlar (ör. odada bulunacaklar) */
const kalemSay = (it, a) => { const k = a.kalem || {}; const v = Object.values(k); return { var: v.filter(x => x === 'var').length, yok: v.filter(x => x === 'yok').length, bos: it.kalemler.length - v.length }; };
function kalemHTML(it, a) {
  const k = a.kalem || {}, c = kalemSay(it, a);
  return `<div class="kalemler">
    ${it.kalemler.map((n, i) => `<div class="kl ${k[i] ? 'k-' + k[i] : ''}"><span class="kn">${highlight(n)}</span>
      <span class="kb"><button type="button" class="${k[i] === 'var' ? 'on' : ''}" data-kalem="${i}" data-v="var">Var</button><button type="button" class="${k[i] === 'yok' ? 'on' : ''}" data-kalem="${i}" data-v="yok">Yok</button></span></div>`).join('')}
    <div class="kl-foot"><span>${c.var} var • ${c.yok} yok${c.bos ? ` • ${c.bos} işaretlenmedi` : ''}</span>${c.bos ? '<button type="button" class="tbtn" data-kalem-all>Kalanların hepsi var</button>' : ''}</div>
  </div>`;
}
// Kalemlere göre durum: herhangi biri yoksa Sağlamıyor, hepsi varsa Sağlıyor. Elle seçilen durum korunur.
function kalemDurum(it, a) {
  if (a.status && !a.otoDurum) return;
  const c = kalemSay(it, a);
  const st = c.yok ? 'saglamaz' : !c.bos ? 'saglar' : undefined;
  if (st) { a.status = st; a.otoDurum = true; } else { delete a.status; delete a.otoDurum; }
}

function viewChecklist() {
  const lists = inspLists(cur);
  if (!lists.includes(tab)) tab = lists.includes(cur.aktifListe) ? cur.aktifListe : lists[0];
  // Açık sekmeler (her birinde kapatma düğmesi) + kapalı listeleri açmak için "Sekme ekle"
  const closed = CHECKLISTS.filter(c => !lists.includes(c.id));
  const canClose = lists.length > 1;
  const tabsHTML = `<div class="tabs" role="tablist">${lists.map(id => `
    <div class="tab" data-tabw="${id}">
      <button type="button" class="tab-main" role="tab" data-tab="${id}" title="${esc(listInfo(id).ad)}"><span class="tn">${esc(listShort(id))}${levelShort(cur, id) ? ` · ${esc(levelShort(cur, id))}` : ''}</span><span class="tc" data-tc="${id}"></span></button>
      ${canClose ? `<button type="button" class="tab-x" data-close="${id}" aria-label="${esc(listShort(id))} sekmesini kapat" title="Sekmeyi kapat">×</button>` : ''}
    </div>`).join('')}
    <button type="button" class="tab add" data-addmenu aria-expanded="false"><span class="tn">+ Sekme ekle</span></button>
  </div>
  <div class="addmenu" id="addMenu" hidden>${closed.map(c => `<button type="button" data-addlist="${c.id}"><b>+ ${esc(c.kisaAd || c.ad)}</b><span>${esc(c.ad)}</span></button>`).join('')}${ozKapaliHTML(cur)}<a href="#/ehd/${cur.id}"><b>+ Eksik husus raporu</b><span>Önceki bir denetim raporunu Word'den yükleyip ayrı sekme olarak ekleyin</span></a><a href="#/ozeld/${cur.id}"><b>+ Özel liste</b><span>Kendi metninizi Word'den, yapıştırarak ya da elle ekleyin; maddelere bölünsün</span></a></div>`;
  setHeader(cur.tesis.ad, progBack(cur),
    `<button type="button" class="hbtn ico ${query ? 'act' : ''}" id="qToggle" aria-label="Soru ara" aria-expanded="${searchOpen || !!query}" title="Soru ara"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5"/><path d="m12 12 4.5 4.5"/></svg></button><a class="hbtn" href="#/d/${cur.id}/kapasite">Kapasite</a><a class="hbtn" href="#/d/${cur.id}/bilgi">Bilgiler</a><a class="hbtn" href="#/d/${cur.id}/rapor">Rapor</a>`,
    `<div class="prog-wrap">
       <div class="prog"><span id="progBar"></span></div>
       <div class="prog-txt"><span id="progTxt"></span><span id="progSum"></span></div>
       <div class="search" id="searchBox" ${searchOpen || query ? '' : 'hidden'}>
         <input type="search" id="q" placeholder="Tüm sekmelerde ara (kelime ya da madde no)" value="${esc(query)}" autocomplete="off" enterkeyhint="search">
         <button type="button" id="qClear" aria-label="Aramayı temizle" ${query ? '' : 'hidden'}>×</button>
       </div>
       <div class="chips">
         ${[['all', 'Tümü'], ['bos', 'Cevaplanmamış'], ['saglamaz', 'Uygun değil'], ['diger', 'Diğer'], ['saglar', 'Uygun'], ['aranmaz', 'Aranmaz']]
           .map(([k, l]) => `<button type="button" class="chip ${filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}
       </div>
       ${tabsHTML}
     </div>`);
  renderTab();
}

const TOPLU = [['saglar', '✓ Uygun'], ['saglamaz', '✕ Uygun değil'], ['aranmaz', '– Aranmaz']];
const secHTML = s => `
    <section class="sec fold closed" data-list="${esc(secListOf(cur, s))}" data-sec="${esc(secKey(s))}" data-fold="${esc(secKey(s))}">
      <h2 class="fold-h" role="button" aria-expanded="false"><span class="t">${esc(secTitle(s))}</span><span class="c"></span></h2>
      <div class="fold-body">
        <div class="toplu"><span>Boş kalanların hepsi:</span>${TOPLU.map(([k, l]) => `<button type="button" class="tbtn s-${k}" data-toplu="${k}">${l}</button>`).join('')}</div>
        ${s.items.map(itemHTML).join('')}
        ${ozBolumAlti(s)}
      </div>
    </section>`;
const aramaModu = () => !!query.trim();

function renderTab() {
  $$('.tab[data-tabw]').forEach(w => { const on = w.dataset.tabw === tab; w.classList.toggle('on', on); $('.tab-main', w).setAttribute('aria-selected', on); });
  $('.tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const sc = listSecim(tab), lv = levelOf(cur, tab);
  // Arama yazılıyken açık sekmelerin hepsindeki maddeler, sekme adlarının altında birlikte gösterilir
  if (aramaModu()) {
    $('#app').innerHTML = inspLists(cur).filter(l => !needsLevel(cur, l)).map(l => `<div class="ara-lh" data-ara-l="${esc(l)}">${esc(listTitle(cur, l))}</div>` + listSections(cur, l).map(secHTML).join('')).join('') + `
    ${ilvBlockHTML()}
    <div class="empty" id="noMatch" hidden></div>`;
    updateProgress();
    applyFilter();
    return;
  }
  if (sc && lv == null) {
    $('#app').innerHTML = `<div class="card lvl-ask">
      <h3>${esc(sc.soru)}</h3>
      <p class="muted small">Seçiminize göre yalnızca ilgili sınıfların soruları gelir. Seçimi sonradan sekmenin üstündeki kutudan değiştirebilirsiniz.</p>
      <div class="lvl-btns">${sc.secenekler.map(([v, l]) => `<button type="button" class="btn" data-level-pick="${v}">${esc(l)}</button>`).join('')}</div>
    </div>`;
    updateProgress(); applyFilter();
    return;
  }
  $('#app').innerHTML = (sc ? `<div class="lvl-bar"><label for="lvlSel">${esc(sc.etiket || sc.soru)}</label>
      <select id="lvlSel" data-level-sel>${sc.secenekler.map(([v, l]) => `<option value="${v}" ${v === lv ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>` : '') +
    listSections(cur, tab).map(secHTML).join('') + `
    ${ilvBlockHTML()}
    <div class="empty" id="noMatch" hidden></div>
    <a class="btn primary block" href="#/d/${cur.id}/rapor" style="margin-top:8px">Raporu oluştur</a>
    <button type="button" class="git-btn bos-git" data-bos-git hidden></button>`;
  updateProgress();
  applyFilter();
}

function updateProgress() {
  const s = stats(cur);
  const bar = $('#progBar'); if (!bar) return;
  bar.style.width = (s.total ? s.done / s.total * 100 : 0) + '%';
  $('#progTxt').textContent = `${s.done} / ${s.total} madde değerlendirildi`;
  if (!query.trim()) $('#progSum').textContent = `✓${s.saglar}  ✗${s.saglamaz}  –${s.aranmaz}  ?${s.diger}`;
  // Bütün soruları cevaplanan başlık kartı "tamam" olarak işaretlenir (petrol şerit ve ✓ rozet)
  for (const sec of cur.sections) {
    const box = $(`.sec[data-list="${secListOf(cur, sec)}"][data-sec="${secKey(sec)}"]`); if (!box) continue;
    const n = sec.items.filter(i => cur.answers[i.id]?.status).length, tamam = n > 0 && n === sec.items.length;
    box.classList.toggle('tamam', tamam);
    $('.c', box).textContent = `${tamam ? '✓ ' : ''}${n}/${sec.items.length}`;
  }
  const bg = $('.bos-git'); if (bg) { bg.hidden = !s.bos; bg.textContent = `⬇ Sonraki boş (${s.bos})`; }
  updateTabCounts();
}

const passesFilter = it => { const st = cur.answers[it.id]?.status; return filter === 'all' || (filter === 'bos' ? !st : st === filter); };
const tabMatches = id => listSections(cur, id).reduce((n, s) => n + s.items.filter(i => passesFilter(i) && matchesQuery(i)).length, 0);
// Sekme rozetleri: arama/filtre varken uyan madde sayısı, yoksa değerlendirilen/toplam
function updateTabCounts() {
  const searching = query.trim() || filter !== 'all';
  for (const el of $$('[data-tc]')) {
    const id = el.dataset.tc, items = listSections(cur, id).flatMap(s => s.items);
    el.textContent = needsLevel(cur, id) ? 'Sınıf seçin' : searching ? `${tabMatches(id)} madde` : `${items.filter(i => cur.answers[i.id]?.status).length}/${items.length}`;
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
  }
  // İlave hususlar da filtre ve aramaya uyar; ekleme düğmesi yalnızca filtresiz görünümde
  const searching = filter !== 'all' || !!query.trim();
  let ilvVis = 0;
  for (const el of $$('.item[data-ilv]')) { const f = findIlv(el.dataset.ilv); const show = !f || ilvPasses(f.x); el.hidden = !show; if (show) ilvVis++; }
  const isec = $('#ilvSec');
  if (isec) {
    isec.hidden = searching && !ilvVis;
    $$('.ilv-add, .ilv-hint', isec).forEach(b => (b.hidden = searching));
    if (ilvVis) any = true;
    found += searching ? ilvVis : 0;
  }
  // Filtre ya da arama varken uyan başlıklar kendiliğinden açılır; Tümü'ne dönünce kullanıcının açıp kapadığı hâl geri gelir.
  for (const f of $$('.fold')) setFold(f, searching ? !f.hidden : openSecs.has(secOpenKey(f.dataset.fold)));
  for (const h of $$('.ara-lh')) h.hidden = !$$(`.sec[data-list="${h.dataset.araL}"]`).some(x => !x.hidden);
  const others = aramaModu() ? [] : inspLists(cur).filter(l => l !== tab).map(l => [l, tabMatches(l)]).filter(([, n]) => n);
  const nm = $('#noMatch');
  if (nm) {
    nm.hidden = any;
    nm.innerHTML = (query.trim() ? `“${esc(query.trim())}” için açık sekmelerde uyan madde bulunamadı.` : 'Bu sekmede filtreye uyan madde yok.') +
      others.map(([l, n]) => `<br><button type="button" class="btn sm" data-tab="${l}" style="margin-top:10px">“${esc(listShort(l))}” sekmesinde ${n} madde var</button>`).join('');
  }
  const sum = $('#progSum');
  const otherN = others.reduce((a, [, n]) => a + n, 0);
  if (sum && query.trim()) sum.textContent = `${found} madde bulundu` + (otherN ? ` (diğer sekmede ${otherN})` : '') + (inspLists(cur).length > 1 ? ' (tüm sekmeler)' : '');
  updateTabCounts();
}

function setFold(f, open) {
  f.classList.toggle('closed', !open);
  $('.fold-h', f)?.setAttribute('aria-expanded', open);
}

/* Üst panel: aşağı kaydırınca küçülür (başlık satırı ve ilerleme çubuğu kalır), yukarı kaydırınca açılır.
   Küçülen kadar alt boşluk verilir; böylece sayfa zıplamaz. Ayarlar > Üst panel ile kapatılabilir. */
let ustY = 0, ustBirikim = 0, ustKilit = 0;
function ustDar(dar) {
  const u = $('.top'); if (u.classList.contains('dar') === dar) return;
  const h0 = u.offsetHeight;
  u.classList.toggle('dar', dar);
  u.style.marginBottom = dar ? `${h0 - u.offsetHeight}px` : '';
  ustOlc();
}
const ustOlc = () => document.documentElement.style.setProperty('--ust', `${$('.top').offsetHeight - 1}px`);   // sabit madde başlığının yeri
const ustAlt = () => $('.top').getBoundingClientRect().bottom;
const ustKuculur = () => AYAR.get().ustPanel !== 'sabit' && !!$('#progBar');
function kaydir(y) { ustKilit = Date.now() + 250; window.scrollTo(0, y); }   // program kaydırınca panel yön değiştirmesin
new ResizeObserver(ustOlc).observe($('.top'));
window.addEventListener('scroll', () => {
  const y = window.scrollY, d = y - ustY; ustY = y;
  if (y < 160) { ustBirikim = 0; if ($('.top.dar')) ustDar(false); return; }
  if (Date.now() < ustKilit || y + innerHeight > document.documentElement.scrollHeight - 4) { ustBirikim = 0; return; }   // sayfa sonundaki esneme yok sayılır
  ustBirikim = d * ustBirikim < 0 ? d : ustBirikim + d;
  if (ustBirikim > 24 && !$('.top.dar') && $('#addMenu')?.hidden && ustKuculur()) ustDar(true);
  else if (ustBirikim < -40) ustDar(false);
}, { passive: true });
let ustEn = innerWidth;
window.addEventListener('resize', () => { if (innerWidth !== ustEn) { ustEn = innerWidth; ustDar(false); } });   // yalnız ekran döndürülünce; Safari adres çubuğu da resize üretir

// Ekrandaki yerden sonraki ilk cevaplanmamış maddeye gider; sekmede kalmadıysa başa, sonra diğer sekmelere bakar
function sonrakiBos() {
  const bos = l => needsLevel(cur, l) ? [] : listSections(cur, l).flatMap(s => s.items).filter(i => !cur.answers[i.id]?.status);
  if (filter !== 'all' && filter !== 'bos') { filter = 'all'; applyFilter(); }
  const lists = inspLists(cur), sira = [...lists.slice(lists.indexOf(tab)), ...lists.slice(0, lists.indexOf(tab))];
  const hedefL = sira.find(l => bos(l).length); if (!hedefL) return;
  let hedef;
  if (hedefL === tab) {
    // Kapalı başlığın içindeki madde için başlığın yerine bakılır
    const sinir = ustAlt(), yer = i => { const el = $(`.item[data-id="${i.id}"]`), f = el.closest('.fold'); return f.classList.contains('closed') ? f.getBoundingClientRect().top : el.getBoundingClientRect().top - $('.fold-h', f).offsetHeight - 16; };
    hedef = bos(tab).find(i => yer(i) > sinir);
  } else { tab = hedefL; cur.aktifListe = tab; scheduleSave(); renderTab(); }
  hedef ||= bos(tab)[0];
  const el = $(`.item[data-id="${hedef.id}"]`), f = el.closest('.fold');
  openSecs.add(secOpenKey(f.dataset.fold)); setFold(f, true);
  if (ustKuculur() && el.getBoundingClientRect().top + window.scrollY > 600) ustDar(true); else ustDar(false);
  kaydir(el.getBoundingClientRect().top + window.scrollY - ustAlt() - $('.fold-h', f).getBoundingClientRect().height - 10);
  for (const x of $$('.parla')) x.classList.remove('parla');
  void el.offsetWidth; el.classList.add('parla');
}

// Açık olan sekmeye yeniden basılınca: açık başlık varsa hepsi kapanır, hiç yoksa hepsi açılır.
// Filtre varken yalnız ekrandaki başlıklar açılıp kapanır; filtresiz görünümdeki açık/kapalı hâl değişmez.
function sekmeKatla() {
  const folds = $$('#app .fold').filter(f => !f.hidden);
  if (!folds.length) return;
  const open = folds.every(f => f.classList.contains('closed'));
  for (const f of folds) {
    setFold(f, open);
    if (filter !== 'all') continue;
    const k = secOpenKey(f.dataset.fold);
    if (open) openSecs.add(k); else openSecs.delete(k);
  }
  window.scrollTo(0, 0);
}

// Büyüteçle arama kutusunu aç/kapat; kapatınca arama da temizlenir
function toggleSearch(open = $('#searchBox').hidden) {
  searchOpen = open;
  $('#searchBox').hidden = !open;
  $('#qToggle').setAttribute('aria-expanded', open);
  if (open) $('#q').focus();
  else if (query) { $('#q').value = ''; setQuery(''); }
}

function setQuery(v) {
  const onceki = aramaModu();
  query = v;
  $('#qClear').hidden = !v;
  $('#qToggle')?.classList.toggle('act', !!v);
  if (onceki !== aramaModu()) { renderTab(); return; }
  for (const it of allItems(cur)) {
    if (it.secenekler || it.kalemler) { rerenderItem(it.id); continue; }
    const el = $(`.item[data-id="${it.id}"] .item-head`);
    if (el) el.innerHTML = itemHead(it);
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

/* ---------- Fotoğraf ----------
   Fotoğraflar en uzun kenarı 2560 px, en fazla yaklaşık 1 MB JPEG olarak saklanır.
   Sağ alt köşeye tarih-saat ve madde no damgası (p.stamp) ile isteğe bağlı bilgi metni (p.bilgi) yazılır.
   Damganın altında kalan şerit damgasız hâliyle p.alt'ta (p.altY satırından başlar) tutulur; böylece
   bilgi metni istenildiği kadar değiştirilebilir. Eski fotoğraflarda (p.stamp yok) damga zaten resmin
   içindedir; bilgi metni eski damganın üstüne yazılır. */
const FOTO_MAX = 2560, FOTO_HEDEF = 1.1 * 1024 * 1024, BILGI_SATIR = 4;
const fotoOlcu = w => { const fs = Math.max(14, Math.round(w / 45)); return { fs, lh: Math.round(fs * 1.35), pad: fs * 0.6 }; };
const seritY = (w, h) => { const { fs, lh } = fotoOlcu(w); return Math.max(0, h - Math.ceil(fs * 3 + BILGI_SATIR * lh)); };
const veriBoyut = d => Math.round((d.length - d.indexOf(',') - 1) * 0.75);
// Hedef boyutu aşarsa kaliteyi düşürerek yeniden kaydeder (ayrıntısı az fotoğraflar zaten küçük kalır)
function jpegKaydet(c) {
  let d;
  for (const q of [0.86, 0.78, 0.7, 0.6]) { d = c.toDataURL('image/jpeg', q); if (veriBoyut(d) <= FOTO_HEDEF) break; }
  return d;
}
function satirlaraBol(g, text, maxW, maxN) {
  const out = [];
  for (const par of String(text || '').trim().split(/\n+/)) {
    let line = '';
    for (let word of par.trim().split(/\s+/).filter(Boolean)) {
      while (g.measureText(word).width > maxW && word.length > 1) {   // tek başına sığmayan uzun kelime
        let k = word.length; while (k > 1 && g.measureText(word.slice(0, k)).width > maxW) k--;
        if (line) { out.push(line); line = ''; }
        out.push(word.slice(0, k)); word = word.slice(k);
      }
      const t = line ? line + ' ' + word : word;
      if (g.measureText(t).width <= maxW) line = t; else { out.push(line); line = word; }
    }
    if (line) out.push(line);
  }
  if (out.length > maxN) {
    out.length = maxN;
    let l = out[maxN - 1]; while (l && g.measureText(l + '…').width > maxW) l = l.slice(0, -1);
    out[maxN - 1] = l + '…';
  }
  return out;
}
function damgaCiz(g, w, h, stamp, bilgi) {
  const { fs, lh, pad } = fotoOlcu(w);
  g.font = `600 ${fs}px system-ui, sans-serif`;
  const lines = satirlaraBol(g, bilgi, w * 0.72 - 2 * pad, BILGI_SATIR);
  if (!stamp && !lines.length) return;
  const stampH = stamp ? fs * 1.9 : 0, base = stamp ? h : h - fs * 1.9 - fs * 0.25;
  const infoH = lines.length ? lines.length * lh + pad * 0.8 : 0;
  const tw = Math.max(stamp ? g.measureText(stamp).width : 0, ...lines.map(l => g.measureText(l).width));
  const boxW = tw + 2 * pad, top = base - stampH - infoH;
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(w - boxW, top, boxW, base - top);
  g.fillStyle = '#fff';
  lines.forEach((l, i) => g.fillText(l, w - boxW + pad, top + pad * 0.4 + fs + i * lh));
  if (stamp) g.fillText(stamp, w - g.measureText(stamp).width - pad, h - fs * 0.6);
}
function seritAl(c) {
  const y = seritY(c.width, c.height), s = document.createElement('canvas');
  s.width = c.width; s.height = c.height - y;
  s.getContext('2d').drawImage(c, 0, y, c.width, s.height, 0, 0, c.width, s.height);
  return { alt: s.toDataURL('image/jpeg', 0.92), altY: y };
}
const resimYukle = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('resim açılamadı')); i.src = src; });

async function compressPhoto(file, stamp) {
  const url = URL.createObjectURL(file);
  try {
    const img = await resimYukle(url);
    const r = Math.min(1, FOTO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * r), h = Math.round(img.naturalHeight * r);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
    const serit = seritAl(c);
    damgaCiz(g, w, h, stamp, '');
    return { data: jpegKaydet(c), ...serit };
  } finally { URL.revokeObjectURL(url); }
}

// Damga yazısı (tarih-saat • başlık) yalnız damgasız şeridi saklanan fotoğraflarda yeniden yazılabilir.
// p.stampZaman: çekim anının tarih-saati; p.stampElle: denetçi yazıyı elle değiştirdi (başlık değişince ezilmez).
const damgaDegisir = p => !!p.alt && typeof p.stamp === 'string';
const damgaZaman = p => p.stampZaman || String(p.stamp || '').split(' • ')[0];
const ilvEtiket = ilv => `İlave ${ilv.i + 1}${ilv.x.baslik?.trim() ? ' – ' + ilv.x.baslik.trim().slice(0, 40) : ''}`;
function otoDamga(p) {
  const ilv = isIlv(p.itemId) ? findIlv(p.itemId) : null;
  const it = ilv ? null : allItems(cur).find(i => i.id === p.itemId);
  return `${damgaZaman(p)} • ${ilv ? ilvEtiket(ilv) : `Md. ${it?.no}`}`;
}
// Fotoğraftaki yazıları (damga ve bilgi metni) yeniden çizer; boş bilgi metni bilgiyi kaldırır.
// ek: kayda eklenecek alanlar (ör. stampElle). stamp yalnız damgaDegisir(p) ise değişir.
async function fotoYaziYaz(p, bilgi, stamp = p.stamp, ek = {}) {
  if (!damgaDegisir(p)) stamp = p.stamp;
  const img = await resimYukle(p.ham || p.data);   // üstüne çizim yapılan fotoğrafta çizimsiz hâlinden başlanır
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  let { alt, altY } = p;
  if (alt) g.drawImage(await resimYukle(alt), 0, altY);
  else ({ alt, altY } = seritAl(c));   // eski fotoğraf: mevcut hâli (eski damgasıyla) temel alınır
  const cizim = ek.cizim || p.cizim || [];
  cizimCiz(g, c.width, c.height, cizim);
  damgaCiz(g, c.width, c.height, stamp || '', bilgi);
  const yeni = { ...p, ...ek, data: jpegKaydet(c), alt, altY, bilgi: bilgi || undefined, ...(typeof stamp === 'string' ? { stamp } : {}) };
  if (yeni.stampElle === false) delete yeni.stampElle;
  if (cizim.length) yeni.ham = p.ham || p.data; else { delete yeni.ham; delete yeni.cizim; }
  await DB.put('photos', yeni);
  const arr = curPhotos[p.itemId] || [], k = arr.findIndex(x => x.id === p.id);
  if (k >= 0) arr[k] = await hafiflet(yeni);
  return yeni;
}

/* Fotoğrafa çizim ve metin: p.cizim = [{ t: 'daire'|'kare'|'cizgi'|'ok'|'metin', r: renk, x1, y1, x2, y2 }] (0-1 arası, resme göre oran).
   Çizimsiz hâli p.ham'da kalır; çizim sonradan geri alınabilir ya da tümü silinebilir. */
// Anahtarlar kayıtlı çizimlerde durur; değiştirme, yalnız yeni renk ekle
const CIZIM_RENK = { kirmizi: '#e53935', turuncu: '#fb8c00', sari: '#ffd600', yesil: '#43a047', mavi: '#1e88e5', mor: '#8e24aa', beyaz: '#ffffff', siyah: '#111111' };
const CIZIM_RENK_AD = { kirmizi: 'Kırmızı', turuncu: 'Turuncu', sari: 'Sarı', yesil: 'Yeşil', mavi: 'Mavi', mor: 'Mor', beyaz: 'Beyaz', siyah: 'Siyah' };
$('#czPalet').innerHTML = Object.entries(CIZIM_RENK).map(([k, r]) => `<button type="button" class="cz-renk" data-cz-renk="${k}" style="background:${r}" aria-label="${CIZIM_RENK_AD[k]}" title="${CIZIM_RENK_AD[k]}"></button>`).join('');
// Metnin (s.m) resimdeki yeri: x1, y1 sol üst köşe; uzun metin satırlara bölünür, kutu resmin dışına taşmaz
function metinKutu(g, w, h, s) {
  const fs = Math.max(14, Math.round(Math.max(w, h) / 28)), lh = fs * 1.2;
  g.font = `700 ${fs}px system-ui, sans-serif`;
  const satir = satirlaraBol(g, s.m || 'Metin…', w * 0.92, 8);
  const en = Math.max(...satir.map(l => g.measureText(l).width)), boy = satir.length * lh, sinir = (v, m) => Math.max(0, Math.min(v, m));
  return { fs, lh, satir, en, boy, x: sinir(s.x1 * w, w - en - fs * 0.15), y: sinir(s.y1 * h, h - boy) };
}
function cizimCiz(g, w, h, sekiller) {
  const k = Math.max(3, Math.max(w, h) / 160);
  g.save(); g.lineCap = g.lineJoin = 'round';
  for (const s of sekiller) {
    if (s.t === 'metin') {
      const m = metinKutu(g, w, h, s);
      g.globalAlpha = s.m ? 1 : 0.5;   // henüz yazılmamış metnin yeri soluk görünür (kaydedilmez)
      g.lineWidth = m.fs * 0.16; g.strokeStyle = s.r === 'siyah' ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.7)'; g.fillStyle = CIZIM_RENK[s.r] || CIZIM_RENK.kirmizi;
      m.satir.forEach((l, i) => { const y = m.y + m.fs * 0.95 + i * m.lh; g.strokeText(l, m.x, y); g.fillText(l, m.x, y); });
      g.globalAlpha = 1;
      continue;
    }
    const x1 = s.x1 * w, y1 = s.y1 * h, x2 = s.x2 * w, y2 = s.y2 * h;
    g.beginPath();
    if (s.t === 'daire') g.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, 2 * Math.PI);
    else if (s.t === 'kare') g.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    else {
      const a = Math.atan2(y2 - y1, x2 - x1), u = Math.min(k * 6, Math.hypot(x2 - x1, y2 - y1) * 0.5);
      g.moveTo(x1, y1); g.lineTo(x2, y2);
      if (s.t === 'ok') for (const d of [0.5, -0.5]) { g.moveTo(x2, y2); g.lineTo(x2 - u * Math.cos(a + d), y2 - u * Math.sin(a + d)); }
    }
    // İnce kenar: her zeminde görünsün (siyah çizimde açık, diğerlerinde koyu)
    g.strokeStyle = s.r === 'siyah' ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.45)'; g.lineWidth = k * 1.5; g.stroke();
    g.strokeStyle = CIZIM_RENK[s.r] || CIZIM_RENK.kirmizi; g.lineWidth = k; g.stroke();
  }
  g.restore();
}
let cz = null;   // çizim ekranının durumu { img, sekiller, arac, renk, yeni, metin: düzenlenen metin, tut: sürüklenen metin }
async function cizimAc() {
  const p = lbPhoto, img = await resimYukle(p.ham || p.data), c = $('#lb-tuval');
  if (lbPhoto !== p) return;
  const r = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
  cz = { img, sekiller: (p.cizim || []).map(s => ({ ...s })), arac: cz?.arac || 'daire', renk: cz?.renk || 'kirmizi', yeni: null };
  $('#czMetin').value = '';
  $('#lightbox').classList.add('ciziyor');
  cizimTazele();
}
function cizimKapat() { $('#lightbox').classList.remove('ciziyor'); if (cz) cz.img = null; $('#lb-tuval').width = 1; }
function cizimTazele() {
  const c = $('#lb-tuval'), g = c.getContext('2d');
  g.drawImage(cz.img, 0, 0, c.width, c.height);
  cizimCiz(g, c.width, c.height, cz.yeni ? [...cz.sekiller, cz.yeni] : cz.sekiller);
  for (const b of $$('[data-cz-arac]')) b.setAttribute('aria-pressed', b.dataset.czArac === cz.arac);
  for (const b of $$('[data-cz-renk]')) b.setAttribute('aria-pressed', b.dataset.czRenk === cz.renk);
  $('[data-cz="geri"]').disabled = !cz.sekiller.length;
  const metin = cz.arac === 'metin';
  $('#czMetin').hidden = !metin;
  $('#czIpucu').textContent = !metin ? 'Parmağınızı sürükleyerek çizin.' : 'Yazıyı sürükleyin ya da gelmesini istediğiniz yere dokunun. Yeni metin için “T Metin”e yeniden basın.';
}
// Metin düzenlemeyi bitirir; boş bırakılan metin silinir
function metinBirak() {
  if (cz.metin && !cz.metin.m?.trim()) cz.sekiller = cz.sekiller.filter(s => s !== cz.metin);
  cz.metin = null; $('#czMetin').value = '';
}
// Yeni metin: fotoğrafın ortasına konur ve klavye açılır. Düğmeye basınca çağrılır, çünkü iPhone klavyeyi en güvenilir düğme dokunuşunda açar.
function metinYeni() {
  metinBirak();
  cz.sekiller.push(cz.metin = { t: 'metin', r: cz.renk, x1: 0.35, y1: 0.45, m: '' });
  cizimTazele(); $('#czMetin').focus({ preventScroll: true });
}
// Metin aracıyla fotoğrafa dokunma: başka bir metnin üstündeyse onu seçer, boş yerdeyse düzenlenen metni oraya taşır
function metinDokun(x, y) {
  const c = $('#lb-tuval'), g = c.getContext('2d'), pay = Math.max(c.width, c.height) * 0.015;
  const ust = [...cz.sekiller].reverse().filter(s => { if (s.t !== 'metin') return false; const m = metinKutu(g, c.width, c.height, s), px = x * c.width, py = y * c.height; return px > m.x - pay && px < m.x + m.en + pay && py > m.y - pay && py < m.y + m.boy + pay; });
  let s = ust.find(s => s.m) || ust[0];   // yazılmamış metin, altındaki yazılı metnin seçilmesini engellemesin
  if (!s && cz.metin) { s = cz.metin; s.x1 = x; s.y1 = y; }
  if (s !== cz.metin) metinBirak();
  if (!s) cz.sekiller.push(s = { t: 'metin', r: cz.renk, x1: x, y1: y, m: '' });
  const m = metinKutu(g, c.width, c.height, s);
  cz.metin = s; cz.renk = s.r; $('#czMetin').value = s.m;
  cz.tut = { dx: x - m.x / c.width, dy: y - m.y / c.height, x, y };
  cizimTazele();
}
function cizimKonum(e) { const k = $('#lb-tuval').getBoundingClientRect(), o = v => Math.min(1, Math.max(0, v)); return [o((e.clientX - k.left) / k.width), o((e.clientY - k.top) / k.height)]; }
{
  const c = $('#lb-tuval');
  c.addEventListener('pointerdown', e => {
    if (!cz?.img || cz.yeni) return;
    e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch {}
    const [x, y] = cizimKonum(e);
    if (cz.arac === 'metin') { if (!cz.tut) { cz.pid = e.pointerId; metinDokun(x, y); } return; }
    cz.yeni = { t: cz.arac, r: cz.renk, x1: x, y1: y, x2: x, y2: y }; cz.pid = e.pointerId;
  });
  c.addEventListener('pointermove', e => {
    if (cz?.tut && e.pointerId === cz.pid) {
      const [x, y] = cizimKonum(e), t = cz.tut;
      if (!t.oynadi && Math.hypot(x - t.x, y - t.y) < 0.02) return;   // parmak titremesi taşıma sayılmaz
      t.oynadi = true; cz.metin.x1 = Math.max(0, x - t.dx); cz.metin.y1 = Math.max(0, y - t.dy);
      return cizimTazele();
    }
    if (!cz?.yeni || e.pointerId !== cz.pid) return; [cz.yeni.x2, cz.yeni.y2] = cizimKonum(e); cizimTazele(); });
  // iPhone klavyeyi yalnız dokunma bitince (touchend / click) açtırır
  for (const o of ['touchend', 'click']) c.addEventListener(o, () => { if (cz?.img && cz.arac === 'metin' && cz.metin && !cz.metin.m) $('#czMetin').focus({ preventScroll: true }); });
  // Çizerken alttaki sayfa kaymasın: iPhone sabit pencerenin arkasındaki sayfayı da kaydırabiliyor
  $('#lightbox').addEventListener('touchmove', e => { const l = $('#lightbox'); if (e.target === c || (!e.target.matches('input, textarea') && l.scrollHeight <= l.clientHeight)) e.preventDefault(); }, { passive: false });
  $('#czMetin').addEventListener('input', e => { if (!cz?.img) return; if (!cz.metin) cz.sekiller.push(cz.metin = { t: 'metin', r: cz.renk, x1: 0.35, y1: 0.45 }); cz.metin.m = e.target.value; cizimTazele(); });
  $('#czMetin').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  const bitir = e => {
    if (cz?.tut && e.pointerId === cz.pid) { cz.tut = null; return; }
    if (!cz?.yeni || e.pointerId !== cz.pid) return;
    const s = cz.yeni; cz.yeni = null;
    // Yanlışlıkla dokunma çizim sayılmaz
    if (e.type === 'pointerup' && Math.hypot((s.x2 - s.x1) * c.width, (s.y2 - s.y1) * c.height) > Math.max(c.width, c.height) * 0.025) cz.sekiller.push(s);
    cizimTazele();
  };
  c.addEventListener('pointerup', bitir); c.addEventListener('pointercancel', bitir);
}
async function cizimTikla(b) {
  if (b.dataset.czArac) { cz.arac = b.dataset.czArac; if (cz.arac === 'metin') return metinYeni(); metinBirak(); return cizimTazele(); }
  if (b.dataset.czRenk) { cz.renk = b.dataset.czRenk; if (cz.metin) cz.metin.r = cz.renk; return cizimTazele(); }
  if (b.dataset.cz === 'geri') { if (cz.sekiller.pop() === cz.metin) { cz.metin = null; $('#czMetin').value = ''; } return cizimTazele(); }
  if (b.dataset.cz === 'iptal') return cizimKapat();
  if (b.dataset.cz === 'kaydet') {
    metinBirak();
    const p = lbPhoto, yeniC = cz.sekiller;
    if (JSON.stringify(yeniC) === JSON.stringify(p.cizim || [])) return cizimKapat();
    b.disabled = true;
    try {
      const y = await fotoYaziYaz(p, p.bilgi || '', p.stamp, { cizim: yeniC });
      lbPhoto = { ...y }; $('#lightbox img').src = y.data;
      cur.degisti = Date.now(); fotoYenile(y.itemId);
      toast('Fotoğraf güncellendi.');
      cizimKapat();
    } catch (e) { toast('Çizim kaydedilemedi: ' + (e?.message || 'bilinmeyen hata')); }
    b.disabled = false;
  }
}

// İlave husus başlığı değişince o maddedeki fotoğrafların damgasındaki başlık da güncellenir.
// Elle düzenlenmiş damgalara dokunulmaz.
let damgaSirasi = Promise.resolve();
function ilvDamgaGuncelle(ilvId) {
  damgaSirasi = damgaSirasi.then(async () => {
    if (!cur) return;
    for (const p of [...(curPhotos[ilvId] || [])]) {
      if (!damgaDegisir(p) || p.stampElle) continue;
      const yeni = otoDamga(p);
      if (yeni === p.stamp) continue;
      try {
        const tam = await DB.get('photos', p.id); if (!tam) continue;
        await fotoYaziYaz(tam, p.bilgi || '', yeni);
        const h = (curPhotos[ilvId] || []).find(x => x.id === p.id);
        if (h) $$(`.thumbs img[data-pid="${p.id}"]`).forEach(img => { img.src = h.kucuk; });
      } catch (e) { console.warn('damga yazılamadı', e); }
    }
  });
  return damgaSirasi;
}

async function addPhotos(itemId, files) {
  const it = allItems(cur).find(i => i.id === itemId);
  const ilv = isIlv(itemId) ? findIlv(itemId) : null;
  const etiket = ilv ? ilvEtiket(ilv) : `Md. ${it?.no}`;
  for (const f of files) {
    try {
      const stampZaman = new Date().toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
      const stamp = `${stampZaman} • ${etiket}`;
      const ph = await compressPhoto(f, stamp);
      const p = { id: uid(), inspId: cur.id, itemId, ...ph, stamp, stampZaman, created: Date.now() };
      await DB.put('photos', p);
      (curPhotos[itemId] ||= []).push(await hafiflet(p));
    } catch (e) { toast('Fotoğraf eklenemedi: ' + (e?.message || 'bilinmeyen hata')); }
  }
  cur.degisti = Date.now();
  await saveNow();
  if (ilv) rerenderIlv(itemId); else rerenderItem(itemId);
}

let lbPhoto = null;
async function openLightbox(pid) {
  const no = rotaNo, p = await DB.get('photos', pid);
  if (!p || no !== rotaNo || !cur) return;
  lbPhoto = p; $('#lightbox img').src = p.data;
  cizimKapat(); lbBilgiModu(false); $('#lightbox').hidden = false;
}

function lbBilgiModu(acik) {
  const lb = $('#lightbox');
  lb.classList.toggle('editing', acik);
  $('.lb-bilgi', lb).hidden = !acik; $('.lb-actions.ana', lb).hidden = acik;
  if (acik) {
    const p = lbPhoto || {}, d = $('#lb-damga-metin'), ok = damgaDegisir(p);
    d.value = ok ? p.stamp : ''; d.disabled = !ok;
    d.placeholder = ok ? 'Boş bırakırsanız fotoğrafta tarih yazısı olmaz' : '';
    $('.lb-damga-not', lb).textContent = !ok ? 'Bu fotoğraf eski sürümde çekildiği için tarih yazısı değiştirilemez.'
      : p.stampElle ? 'Elle düzenlendi. İlave husus başlığı değişse de bu yazı korunur.' : 'Otomatik yazıldı. İstediğiniz gibi değiştirebilirsiniz.';
    $('[data-lb="damga-oto"]', lb).hidden = !(ok && p.stampElle);
    const ta = $('.lb-bilgi textarea', lb); ta.value = p.bilgi || ''; ta.focus();
  }
}
function fotoYenile(itemId) {
  if (location.hash.endsWith('/rapor')) { const y = window.scrollY; viewReport(); window.scrollTo(0, y); }
  else if (isIlv(itemId)) rerenderIlv(itemId);
  else rerenderItem(itemId);
}

// Fotoğrafı telefona kaydet: paylaşım menüsü varsa (iOS/Android "Resmi kaydet"), yoksa indir
async function savePhoto(p) {
  const it = allItems(cur).find(i => i.id === p.itemId), ilv = isIlv(p.itemId) && findIlv(p.itemId);
  const name = `foto-${slug(cur.tesis.ad)}-${ilv ? 'ilave' + (ilv.i + 1) : 'md' + (it?.no || '').replace(/[^0-9a-zA-Z.]/g, '')}-${new Date(p.created).toISOString().slice(0, 10)}.jpg`;
  const blob = await (await fetch(p.data)).blob();
  const file = new File([blob], name, { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Fotoğraf indirildi.');
}

/* ---------- Tutanak: tespit edilen eksiklikler ---------- */
const ilkBuyuk = x => x ? x[0].toLocaleUpperCase('tr') + x.slice(1) : x;
const ilkKucuk = x => !x || /^(Bakanlık|Yönetmeli|Tebliğ|Türkiye|[A-ZÇĞİÖŞÜ]{2,})/.test(x) ? x : x[0].toLocaleLowerCase('tr') + x.slice(1);
const dayanakOf = sec => sec.liste === 'evraklar' ? '' : /^T/.test(String(sec.madde)) ? `Tebliğ Md. ${String(sec.madde).slice(1)}` : `Yönetmelik Md. ${sec.madde}`;
// Uygun bulunmayan her madde ve ilave husus için rapor satırı. Hiçbir yerde cümle kurulmaz: "not / madde metni";
// not yoksa yalnız madde metni. tur: 'oto' ya da 'elle' (denetçi raporda düzenledi)
const sonsuz = x => String(x || '').trim().replace(/[.\s]+$/, '');
const raporSatiri = (not, metin) => [sonsuz(not), sonsuz(metin)].filter(Boolean).map(ilkBuyuk).join(' / ') + '.';
function eksiklikler(insp) {
  const out = [];
  for (const l of inspLists(insp)) {
    if (needsLevel(insp, l)) continue;
    for (const sec of listSections(insp, l)) for (const i of sec.items) {
      const a = insp.answers[i.id] || {};
      if (a.status !== 'saglamaz') continue;
      const yok = i.kalemler ? i.kalemler.filter((_, x) => (a.kalem || {})[x] === 'yok') : [];
      const metin = `${i.ust ? i.ust + '; ' : ''}${sonsuz(i.text)}${yok.length ? ': ' + yok.map(ilkKucuk).join(', ') : ''}`;
      const e = isEH(l) && ehOf(insp, l);
      const dayanak = isEH(l) ? (ehLists(insp).length > 1 && e?.tarih ? `${e.tarih} tarihli rapor Md. ${i.no}` : `Önceki rapor Md. ${i.no}`)
        : isOZ(l) ? `${inspLists(insp).length > 1 ? listShort(l) + ' ' : ''}Md. ${i.no}` : dayanakOf(sec);
      out.push({ key: i.id, oto: raporSatiri(a.note, metin), tur: 'oto', dayanak });
    }
    for (const x of ilvOf(insp, l)) if (x.status === 'saglamaz') out.push({ key: x.id, oto: raporSatiri(x.note, x.baslik || (x.note?.trim() ? '' : 'İlave husus')), tur: 'oto', dayanak: '' });
  }
  const el = insp.tutanak || {};
  return out.map((e, n) => el[e.key]?.trim() ? { ...e, n: n + 1, metin: el[e.key].trim(), tur: 'elle' } : { ...e, n: n + 1, metin: e.oto });
}
const tutanakSatir = e => `${e.n}. ${e.metin}${e.dayanak ? ` (${e.dayanak})` : ''}`;
function tutanakHTML() {
  const ek = eksiklikler(cur);
  if (!ek.length) return `<p class="muted">Yok</p>`;
  return `<div class="tt-bar noprint">
      <button type="button" class="btn sm" data-act="tt-copy">Tutanağa kopyala</button>
      <span class="muted small">Satırlar “notunuz / madde metni” biçimindedir. İstediğinizi “Düzenle” ile değiştirebilirsiniz.</span>
    </div>
    <ol class="tutanak">${ek.map(e => `<li class="tt-${e.tur}" data-tt="${e.key}">
      <span class="tt-no">${e.n}.</span><span class="tt-m">${esc(e.metin)}</span>${e.dayanak ? ` <span class="tt-d">(${esc(e.dayanak)})</span>` : ''}
      <span class="tt-act noprint"><button type="button" class="tbtn" data-act="tt-ed">✎ Düzenle</button>${e.tur === 'elle' ? '<span class="muted small"> elle düzenlendi</span>' : ''}</span>
    </li>`).join('')}</ol>`;
}
function tutanakDuzenle(li) {
  const key = li.dataset.tt, e = eksiklikler(cur).find(x => x.key === key); if (!e) return;
  li.classList.add('tt-edit');
  li.innerHTML = `<textarea class="tt-ta" rows="4">${esc(e.metin)}</textarea>
    <div class="tt-btns"><button type="button" class="btn sm primary" data-act="tt-save">Kaydet</button>
    ${e.tur === 'elle' ? '<button type="button" class="btn sm" data-act="tt-auto">Düzenlemeyi geri al</button>' : ''}
    <button type="button" class="btn sm" data-act="tt-cancel">Vazgeç</button></div>`;
  const ta = $('textarea', li); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
}
function tutanakYenile() { const b = $('#tutanak'); if (b) b.innerHTML = tutanakHTML(); }
async function tutanakKopyala() {
  const metin = eksiklikler(cur).map(tutanakSatir).join('\n');
  try { await navigator.clipboard.writeText(metin); }
  catch {
    const ta = document.createElement('textarea'); ta.value = metin; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  toast('Eksiklik listesi kopyalandı. Tutanağa yapıştırabilirsiniz.');
}

/* ---------- Rapor ---------- */
function viewReport() {
  const s = stats(cur);
  const t = cur.tesis;
  const items = allItems(cur);
  const ans = id => cur.answers[id] || {};
  const tag = st => `<span class="tag ${st || 'bos'}">${st ? STATUS[st].label : 'Değerlendirilmedi'}</span>`;
  // Fotoğraflar raporda tam genişlikte; dokununca büyük açılır, oradan kaydedilebilir
  /* Fotoğraflar tablo hücresinde değil, tablonun arasında ayrı blokta: yazdırırken tablo satırı bölünemediği için
     fotoğraf sayfa sonunda ikiye ayrılıyordu. Blok içindeki her fotoğraf sığmazsa bütün hâlinde alt sayfaya geçer. */
  const fotoTablo = (bas, satirlar) => {
    // Tüm tablolarda aynı sütun genişlikleri (sabit düzen): Durum sütunu tablodan tabloya kaymasın
    const cg = '<colgroup><col class="c-no"><col><col class="c-dr"></colgroup>';
    let h = `<table class="all">${cg}${bas}`, acik = true;
    satirlar.forEach(([tr, id], k) => {
      if (!acik) { h += `<table class="all devam">${cg}`; acik = true; }
      h += tr;
      if ((curPhotos[id] || []).length) { h += `</table><div class="rph-out${k === satirlar.length - 1 ? ' son' : ''}">${photosHTML(id)}</div>`; acik = false; }
    });
    return acik ? h + '</table>' : h;
  };
  const photosHTML = id => (curPhotos[id] || []).length ? `<div class="rphotos">${curPhotos[id].map(p => `<div class="rfoto"><img src="${raporUrl.get(p.id) || p.kucuk}"${p.en ? ` width="${p.en}" height="${p.boy}"` : ''} data-pid="${p.id}" alt="Madde fotoğrafı"></div>`).join('')}</div>` : '';
  const kalemRap = i => { const k = ans(i.id).kalem || {}; return `<ul class="ropts rkalem">${i.kalemler.map((n, x) => `<li class="${k[x] || 'bos'}">${k[x] === 'var' ? '✓ Var' : k[x] === 'yok' ? '✗ Yok' : '○ İşaretlenmedi'} – ${esc(n)}</li>`).join('')}</ul>`; };
  const optsHTML = i => i.kalemler ? kalemRap(i) : i.secenekler ? `<ul class="ropts">${i.secenekler.map((o, k) => `<li class="${ans(i.id).secim?.includes(k) ? 'on' : ''}">${ans(i.id).secim?.includes(k) ? '☑' : '☐'} ${k + 1}) ${esc(o)}</li>`).join('')}</ul>` : '';
  // Değerlendirilmemiş maddeler raporda yer almaz; sayımlar ve oranlar yalnız değerlendirilenler üzerinden
  const pct = n => s.done ? '%' + Math.round(n / s.done * 100) : '';
  const deg = i => !!ans(i.id).status;
  const gizliIz = items.filter(i => !deg(i) && ((curPhotos[i.id] || []).length || ans(i.id).note?.trim())).length;
  const degerlendirilen = s.saglar + s.saglamaz;
  const uyum = degerlendirilen ? Math.round(s.saglar / degerlendirilen * 100) : null;

  const ilvTum = ilvAll(cur);
  const lists = inspLists(cur).filter(l => !needsLevel(cur, l) && listSections(cur, l).some(sec => sec.items.some(deg)));
  const multi = lists.length > 1;
  const eksikGerekce = items.filter(i => ['saglamaz', 'diger'].includes(ans(i.id).status) && !ans(i.id).note?.trim()).length;
  const ilv = ilvTum.filter(x => x.status);
  const ilvNo = ilv.filter(x => x.status === 'saglamaz');
  const ilvBos = ilvTum.filter(x => !x.status).length;
  const ilvEksik = ilvNo.filter(x => !x.note?.trim()).length;
  // İlave hususlar: denetçinin kendi soruları; tüm sekmelerdekiler tek başlık altında, soru gibi
  const ilvSekmeli = inspLists(cur).length > 1;
  const ilvTablo = () => fotoTablo('<tr><th>No</th><th>Husus</th><th>Durum</th></tr>',
    ilv.map((x, k) => [`<tr><td>İ.${k + 1}</td><td><b>${esc(x.baslik?.trim() || 'Başlıksız')}</b>${ilvSekmeli ? `<div class="muted small">${esc(listShort(x.liste))} sekmesi</div>` : ''}${x.note?.trim() ? `<div class="n muted small" style="margin-top:calc(4px*var(--aralik,1))"><b>Not:</b> ${esc(x.note)}</div>` : ''}</td><td>${tag(x.status)}</td></tr>`, x.id]));

  const listStats = l => { const c = { saglar: 0, saglamaz: 0, aranmaz: 0, diger: 0, bos: 0, total: 0 };
    for (const i of listSections(cur, l).flatMap(x => x.items)) { c.total++; const st = ans(i.id).status; st ? c[st]++ : c.bos++; } return c; };
  setHeader('Denetim raporu', `#/d/${cur.id}`);
  // PDF kaydederken önerilen dosya adı (ve Word dosyasının adı) sayfa başlığından gelir: tesis adı + tarih
  document.title = `${(t.ad || 'Tesis').replace(/[\\/:*?"<>|]+/g, ' ').trim()} - Denetim raporu${cur.tarih ? ' ' + fmtDate(cur.tarih) : ''}`;
  $('#app').innerHTML = `
  <div class="rep-actions noprint">
    <button class="btn primary" data-act="print">Yazdır / PDF kaydet</button>
    <button type="button" class="btn" data-act="word">Word olarak al</button>
    <button class="btn" data-export="${cur.id}">Yedekle / Paylaş</button>
    <a class="btn" href="#/d/${cur.id}">Listeye dön</a>
  </div>
  ${s.bos || eksikGerekce || ilvBos || ilvEksik ? `<div class="alert noprint">
    ${s.bos ? `${s.bos} madde henüz değerlendirilmedi; bunlar raporda yer almaz.${gizliIz ? ` (${gizliIz} tanesinde not veya fotoğraf var.)` : ''} ` : ''}${eksikGerekce ? `${eksikGerekce} “Uygun değil/Diğer” maddesinde gerekçe eksik. ` : ''}${ilvBos ? `${ilvBos} ilave hususta durum seçilmedi. ` : ''}${ilvEksik ? `${ilvEksik} “Uygun değil” ilave hususta açıklama eksik.` : ''}</div>` : ''}
  <div class="report">
    <h1>${ehOnly(cur) ? 'EKSİK HUSUS DENETİM RAPORU' : 'TURİZM TESİSİ DENETİM RAPORU'}</h1>
    <div class="sub">${ehLists(cur).length ? ehLists(cur).map(l => `${esc(ehRef(ehOf(cur, l)))}nda tespit edilen eksikliklerin kontrolü`).join('<br>') + (lists.some(l => !isEH(l)) ? '<br>' + esc(lists.filter(l => !isEH(l)).map(l => listTitle(cur, l)).join(' • ')) : '') : esc(lists.map(l => listTitle(cur, l)).join(' • '))}</div>

    <h2>1. Tesis ve denetim bilgileri</h2>
    <table class="kv">
      ${[['Tesis adı', t.ad], ['Türü / Sınıfı', [t.tur, t.sinif].filter(Boolean).join(' – ')], ['Belge', [t.belgeTuru, t.belgeNo].filter(Boolean).join(' – ')],
         ['Kapasite', [t.oda && t.oda + ' oda', t.yatak && t.yatak + ' yatak'].filter(Boolean).join(' / ')], ['İl / İlçe', [t.il, t.ilce].filter(Boolean).join(' / ')],
         ['Adres', t.adres], ['İşletme yetkilisi', t.yetkili], ['Yetkili iletişim bilgileri', t.yetkiliIletisim], ['Denetim tarihi', fmtDate(cur.tarih)], ['Denetim nedeni', cur.neden], [ehLists(cur).length > 1 ? 'Önceki denetim raporları' : 'Önceki denetim raporu', ehLists(cur).map(l => { const e = ehOf(cur, l) || {}; return `${e.tarih} tarihli ve ${e.sayi} sayılı`; }).join('\n')], ['Diğer açıklamalar', (cur.denetciler || '').trim()]]
        .filter(([, v]) => v).map(([k, v]) => `<tr><td>${k}</td><td style="white-space:pre-line">${esc(v)}</td></tr>`).join('')}
    </table>
    ${kapRaporHTML(cur)}

    <h2>2. ${ehOnly(cur) ? 'Giderilmediği tespit edilen eksiklikler' : 'Tespit edilen eksiklikler'}</h2>
    <div id="tutanak">${tutanakHTML()}</div>

    <h2>3. Özet</h2>
    <table class="sum">
      <tr><th>Durum</th><th>Madde</th><th>Oran</th></tr>
      ${ORDER.map(k => `<tr><td>${tag(k)}</td><td>${s[k]}</td><td>${pct(s[k])}</td></tr>`).join('')}
      <tr><th>Toplam</th><th>${s.done}</th><th></th></tr>
    </table>
    ${multi ? `<table class="lsum" style="margin-top:calc(10px*var(--aralik,1))">
      <tr><th>Ana başlık</th>${ORDER.map(k => `<th>${STATUS[k].label}</th>`).join('')}</tr>
      ${lists.map(l => { const c = listStats(l); return `<tr><td>${esc(listTitle(cur, l))}</td>${ORDER.map(k => `<td data-l="${STATUS[k].label}">${c[k]}</td>`).join('')}</tr>`; }).join('')}
    </table>` : ''}
    ${ilv.length ? `<p>İlave hususlar: <b>${ilv.length}</b> (${ORDER.map(k => [k, ilv.filter(x => x.status === k).length]).filter(([, n]) => n).map(([k, n]) => k === 'saglamaz' ? `<b style="color:var(--no-t)">${n} uygun değil</b>` : `${n} ${STATUS[k].label.toLocaleLowerCase('tr')}`).join(', ')}).</p>` : ''}
    ${uyum !== null ? `<p>Aranan şartlar içinde uygunluk oranı: <b>%${uyum}</b> (${s.saglar} / ${degerlendirilen}; “Aranmaz” ve “Diğer” hariç).</p>` : ''}

    <h2>4. Madde madde değerlendirme</h2>
    ${lists.map(l => (multi ? `<div class="lh">${esc(listTitle(cur, l))}</div>` : '') + listSections(cur, l).filter(sec => sec.items.some(deg)).map(sec => `
      ${multi && (isEH(l) || sec.ana) ? '' : `<h3>${esc(secTitle(sec))}</h3>`}
      ${fotoTablo(`<tr><th>No</th><th>${isEH(l) || isOZ(l) ? 'Husus' : 'Şart'}</th><th>Durum</th></tr>`,
        sec.items.filter(deg).map(i => [`<tr><td>${esc(i.no)}</td><td>${i.ust ? `<span class="muted">${esc(i.ust)};</span> ` : ''}${esc(i.text)}${optsHTML(i)}${ans(i.id).note?.trim() ? `<div class="n muted small" style="margin-top:calc(4px*var(--aralik,1))"><b>Not:</b> ${esc(ans(i.id).note)}</div>` : ''}</td><td>${tag(ans(i.id).status)}</td></tr>`, i.id]))}`).join('')).join('')}

    ${ilv.length ? `<h2>5. İlave hususlar</h2>${ilvTablo()}` : ''}

    <h2 id="gdBaslik">Genel değerlendirme ve sonuç</h2>
    <div class="gd-edit noprint"><textarea id="genel" placeholder="Denetim sonucuna ilişkin genel değerlendirmenizi yazın…">${esc(cur.genel)}</textarea></div>
    <div class="gd-print" id="genelPrint" style="display:none">${esc(cur.genel) || '—'}</div>

    <div class="sign">
      <div>Denetim elemanı<span>İmza</span></div>
    </div>
  </div>
  <div class="git-btns noprint">
    <button type="button" class="git-btn" data-git="bas" aria-label="Rapor başına çık">⬆</button>
    <button type="button" class="git-btn sonuc" data-git="sonuc">⬇ Sonuç</button>
  </div>`;
  raporFotoYukle();
}

/* Rapor fotoğrafları: sayfa önce küçük kopyalarla açılır, 1600 px kopyalar arkadan tek tek gelir.
   Yazdırma ve Word, hepsi gelene kadar bekler. Rapordan çıkınca bellek boşaltılır. */
const raporUrl = new Map();   // fotoğraf id -> blob adresi
let raporIs = null;           // { no, bitti, sonuc: Promise<tamamlandı mı> }
function raporFotoBirak() { raporIs = null; for (const u of raporUrl.values()) URL.revokeObjectURL(u); raporUrl.clear(); }
const raporHazir = () => !!raporIs?.bitti;
function raporFotoYukle() {
  const is = raporIs = { bitti: false, k: 0, n: 0 };
  is.sonuc = (async () => {
    const imgs = $$('.report .rfoto img').filter(i => !raporUrl.has(i.dataset.pid));
    is.n = imgs.length;
    for (const img of imgs) {
      const id = img.dataset.pid;
      try {
        let blob = await KUCUK.al(id);
        if (!blob) {
          const p = await DB.get('photos', id); if (raporIs !== is) return false;
          if (!p) throw new Error('kayıt yok');
          const { c } = await kucult(p.data, (w, h) => RAPOR_PX / Math.max(w, h));
          blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); c.width = c.height = 0;
          if (!blob) throw new Error('kopya yapılamadı');
          await KUCUK.yaz('rapor', { id, blob });
        }
        if (raporIs !== is) return false;
        const u = URL.createObjectURL(blob); raporUrl.set(id, u);
        await new Promise(r => { img.onload = img.onerror = r; img.src = u; });
      } catch (e) { is.hata = (is.hata || 0) + 1; console.warn('rapor fotoğrafı', id, e); }
      if (raporIs !== is) return false;
      is.k++;
    }
    return is.bitti = true;
  })();
}
// Rapor fotoğrafları hazır olunca true döner; beklerken ilerlemeyi gösterir. Rapordan çıkılırsa false.
async function raporBekle() {
  const is = raporIs; if (!is) return false;
  if (!is.bitti) {
    const yaz = () => { if (raporIs === is) toast(`Fotoğraflar hazırlanıyor… ${is.k} / ${is.n}`, 60000); };
    yaz(); const t = setInterval(yaz, 500);
    await is.sonuc; clearInterval(t); $('#toast').hidden = true;
  }
  if (raporIs !== is) return false;
  return !is.hata || confirm(`${is.hata} fotoğraf tam boyutuyla hazırlanamadı, raporda bulanık çıkabilir. Devam edilsin mi?`);
}
async function raporYazdir() {
  const bekledi = !raporHazir();
  await saveNow();
  if (!(await raporBekle())) return;
  // Uzun beklemeden sonra iPhone yazdırma ekranını kendiliğinden açtırmayabilir; düğmeyle açılır
  if (bekledi) toast('Rapor yazdırmaya hazır.', 120000, ['Yazdır', () => window.print()]); else window.print();
}

// Rapor sayfasını Word dosyasına çevirir (word.js)
let wordSuruyor = false;
async function raporWord() {
  if (wordSuruyor) return;
  wordSuruyor = true;
  try {
    await saveNow(); tutanakYenile();
    if (!(await raporBekle())) return;
    const n = $$('.report .rfoto img').length;
    toast('Word dosyası hazırlanıyor…', 60000);
    const file = await WORD.olustur($('.report'), { ad: document.title + '.docx', fotoOran: Math.min(300, Math.max(20, +AYAR.get().pdfFoto || 100)) / 100, ilerleme: k => { $('#toast').textContent = `Word dosyası hazırlanıyor… ${k} / ${n} fotoğraf`; } });
    $('#toast').hidden = true;
    await dosyalariVer([file], sonuc => { if (sonuc === 'indirildi') toast('Word dosyası indirildi.'); });
  } catch (e) { $('#toast').hidden = true; alert('Word dosyası hazırlanamadı: ' + (e?.message || 'bilinmeyen hata')); }
  finally { wordSuruyor = false; }
}

/* ---------- Eksik husus denetimi: Word'den yükleme ----------
   Her dosya için önizleme kartı: tesis adı/sınıfı, önceki denetimin tarihi ve sayısı, maddeler.
   Denetçi düzeltir, birleştirir ya da siler; "Denetimleri oluştur" ile her kart ayrı denetim olur.
   Maddeler yalnız o denetime özel "Eksik hususlar" sekmesine yazılır; genel listelere dokunulmaz. */
let ehTaslak = [];       // önizlemedeki taslaklar (kaydedilmez)
let ehProg = '';
let ehHedef = null;      // var olan denetime rapor ekleniyorsa o denetim
const ehBosMadde = () => ({ no: '', text: '' });
function viewEksik(pid, hedef) {
  if ((ehHedef?.id || null) !== (hedef?.id || null)) ehTaslak = [];
  ehHedef = hedef || null;
  ehProg = progById(pid)?.id || '';
  setHeader(hedef ? 'Eksik husus raporu ekle' : 'Eksik husus denetimi', hedef ? `#/d/${hedef.id}` : `#/p/${ehProg || '-'}`);
  $('#app').innerHTML = `
    <div class="card eh-yukle" id="ehDrop">
      <b>${hedef ? `“${esc(hedef.tesis.ad)}” denetimine önceki rapor ekleyin` : 'Önceki denetim raporlarını yükleyin'}</b>
      <p class="small muted">${hedef ? 'Her rapor bu denetimde ayrı bir “Eksik husus” sekmesi olur.' : 'Birden çok dosya seçebilirsiniz. Her dosya ayrı bir denetim olur; aynı tesisin birden çok raporu varsa tek denetimde ayrı sekmeler olarak açılır.'} Word (.docx) dosyasını seçin ya da buraya sürükleyip bırakın. Dosyalar telefonda okunur, hiçbir yere gönderilmez.</p>
      <label class="btn primary block">📄 Word dosyası seç<input type="file" accept=".docx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" multiple data-eh-file hidden></label>
      <div class="row" style="margin-top:8px">
        <button type="button" class="btn sm" data-eh="yapistir">📋 Metni yapıştır</button>
        <button type="button" class="btn sm" data-eh="elle">✎ Dosyasız, elle oluştur</button>
      </div>
      <div id="ehYapistir" class="eh-yap" hidden>
        <textarea id="ehMetin" rows="8" placeholder="Rapor metnini buraya yapıştırın (tesis adı, “… tarihli ve … sayılı denetim raporu” satırı ve 1-, 2-, a), b) maddeleri)"></textarea>
        <button type="button" class="btn sm primary" data-eh="yapistir-al">Maddelere ayır</button>
      </div>
    </div>
    <div id="ehListe"></div>`;
  ehCiz();
}
function ehKart(d, k) {
  return `<div class="card eh-kart form" data-k="${k}">
    <div class="eh-baslik"><b>${esc(d.dosya || 'Elle oluşturulan denetim')}</b><button type="button" class="tbtn" data-eh="cikar">✕ Çıkar</button></div>
    ${d.hata ? `<div class="alert">${esc(d.hata)}</div>` : ''}
    ${d.uyarilar?.length ? `<div class="alert">${d.uyarilar.map(esc).join('<br>')}</div>` : ''}
    ${ehHedef ? '' : `<div class="two">
      <div><label>Tesis adı <span class="req">*</span></label><input data-eh-f="ad" value="${esc(d.ad)}"></div>
      <div><label>Sınıfı</label><input data-eh-f="sinif" value="${esc(d.sinif)}"></div>
    </div>
    <div class="eh-grup" data-eh-grup></div>`}
    <div class="two">
      <div><label>Önceki denetimin tarihi <span class="req">*</span></label><input data-eh-f="tarih" placeholder="gg.aa.yyyy" inputmode="numeric" value="${esc(d.tarih)}"></div>
      <div><label>Önceki denetimin sayısı <span class="req">*</span></label><input data-eh-f="sayi" placeholder="ör. E-71490862-KKB-…" value="${esc(d.sayi)}"></div>
    </div>
    <div class="eh-ref small muted">Denetimde ve raporda şöyle geçecek: “<span data-eh-ref>${esc(ehRef(d))}</span>nda tespit edilen eksiklikler”</div>
    <label>Maddeler <span class="muted small">(${d.items.length})</span></label>
    ${OZ_IPUCU}
    <div class="eh-maddeler">${d.items.map((it, i) => ozSatir(it, i, 'eh')).join('')}</div>
    <button type="button" class="btn sm" data-eh="ekle">+ Madde ekle</button>
  </div>`;
}
// Aynı tesis adına sahip kartlar tek denetimde toplanır (kart "Ayrı denetim" seçilmediyse)
// Tesis adları benzer mi? ("Fatma Hanım Otel" ~ "Fatma Hanım Konağı"; otel/konak gibi tür sözcükleri sayılmaz)
const EH_TUR = new Set(['otel', 'oteli', 'hotel', 'konak', 'konagi', 'pansiyon', 'pansiyonu', 'tesis', 'tesisi', 'tesisleri', 'apart', 'butik', 'motel', 'moteli', 'termal', 'resort', 'spa', 've']);
const ehSozcuk = a => norm(a || '').replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length > 1 && !EH_TUR.has(w) && !/^\d+$/.test(w));
function ehBenzer(a, b) {
  const x = ehSozcuk(a), y = ehSozcuk(b);
  if (!x.length || !y.length) return false;
  const k = Math.min(x.length, y.length, 2);
  return x.slice(0, k).join(' ') === y.slice(0, k).join(' ');
}
// Kartın gideceği denetim: d.birlestir elle seçildiyse o (-1 = yeni denetim), yoksa adı benzeyen ilk karta katılır
function ehGruplar() {
  const g = [];
  ehTaslak.forEach((d, k) => {
    if (d.birlestir != null) { g[k] = d.birlestir < 0 || d.birlestir >= k ? k : g[d.birlestir]; return; }
    const j = ehTaslak.findIndex((x, i) => i < k && g[i] === i && ehBenzer(x.ad, d.ad));
    g[k] = j < 0 ? k : j;
  });
  return g;
}
function ehGrupNotlari() {
  const g = ehGruplar();
  for (const el of $$('[data-eh-grup]')) {
    const k = +el.closest('.eh-kart').dataset.k;
    const basl = ehTaslak.map((x, i) => i).filter(i => i < k && g[i] === i);
    el.innerHTML = !basl.length ? '' : `<label>Bu rapor hangi denetime girsin?</label>
      <select data-eh-birlestir>
        <option value="-1" ${g[k] === k ? 'selected' : ''}>Yeni, ayrı denetim</option>
        ${basl.map(i => `<option value="${i}" ${g[k] === i ? 'selected' : ''}>“${esc(ehTaslak[i].ad || ehTaslak[i].dosya || (i + 1) + '. rapor')}” ile aynı denetim</option>`).join('')}
      </select>`;
  }
  const say = new Set(g).size, b = $('[data-eh="olustur"]');
  if (b) b.textContent = ehHedef ? (ehTaslak.length > 1 ? `${ehTaslak.length} raporu sekme olarak ekle` : 'Raporu sekme olarak ekle') : say > 1 ? `${say} denetimi oluştur` : ehTaslak.length > 1 ? `Tek denetim oluştur (${ehTaslak.length} sekme)` : 'Denetimi oluştur';
}
function ehCiz() {
  const box = $('#ehListe'); if (!box) return;
  const n = ehTaslak.length;
  box.innerHTML = ehTaslak.map(ehKart).join('') + (n ? `<div class="card form eh-son">
      ${ehHedef ? '' : `<label>Bu denetimlerin tarihi <span class="muted small">(isteğe bağlı, sonradan “Düzenle”den de girilebilir)</span></label><input type="date" id="ehTarih" value="">`}
      <button type="button" class="btn primary block" data-eh="olustur" style="margin-top:12px"></button>
      <p class="small muted">${ehHedef ? 'Var olan işaretlemeler, notlar ve fotoğraflar korunur.' : 'Her denetimde yalnız bu maddelerden oluşan “Eksik hususlar” sekmesi açılır. İsterseniz sonradan “Bilgiler”den başka kontrol listeleri de ekleyebilirsiniz.'}</p>
    </div>` : '');
  ehGrupNotlari();
}
async function ehDosyalar(files) {
  for (const f of files) {
    try {
      const r = EKSIK.ayikla(await EKSIK.docxSatirlar(f));
      ehTaslak.push({ dosya: f.name, ...r, items: r.items.length ? r.items : [ehBosMadde()] });
    } catch (err) {
      ehTaslak.push({ dosya: f.name, hata: `Dosya okunamadı: ${err.message}`, ad: '', sinif: '', tarih: '', sayi: '', items: [ehBosMadde()] });
    }
  }
  ehCiz();
  $$('.eh-kart').at(-files.length)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function ehAlan(t) {
  const kart = t.closest('.eh-kart'), d = ehTaslak[+kart.dataset.k], f = t.dataset.ehF;
  const m = t.closest('.oz-m');
  if (m) d.items[+m.dataset.i][f] = t.value;
  else d[f] = t.value;
  if (f === 'tarih' || f === 'sayi') $('[data-eh-ref]', kart).textContent = ehRef(d);
  if (f === 'ad') ehGrupNotlari();
}
async function ehTikla(b) {
  const act = b.dataset.eh, kart = b.closest('.eh-kart'), d = kart && ehTaslak[+kart.dataset.k];
  const m = b.closest('.oz-m'), i = m ? +m.dataset.i : -1;
  if (act === 'yapistir') { const y = $('#ehYapistir'); y.hidden = !y.hidden; if (!y.hidden) $('#ehMetin').focus(); return; }
  if (act === 'yapistir-al') {
    const v = $('#ehMetin').value.trim(); if (!v) return toast('Önce metni yapıştırın.');
    const r = EKSIK.ayikla(v.split(/\r?\n/));
    ehTaslak.push({ dosya: 'Yapıştırılan metin', ...r, items: r.items.length ? r.items : [ehBosMadde()] });
    $('#ehMetin').value = ''; $('#ehYapistir').hidden = true; ehCiz(); return;
  }
  if (act === 'elle') { ehTaslak.push({ dosya: '', ad: '', sinif: '', tarih: '', sayi: '', items: [{ no: '1', text: '' }] }); ehCiz(); $$('.eh-kart').at(-1)?.scrollIntoView({ behavior: 'smooth' }); return; }
  if (act === 'olustur') return ehOlustur();
  if (!d) return;
  let odak = -1;
  if (act === 'cikar') { if (!confirm(`“${d.ad || d.dosya || 'Bu denetim'}” listeden çıkarılsın mı?`)) return; ehTaslak.splice(+kart.dataset.k, 1); ehTaslak.forEach(x => delete x.birlestir); }
  else if (act === 'ekle') { const s = d.items.at(-1); d.items.push({ no: s && /^\d+$/.test(s.no) ? String(+s.no + 1) : '', text: '' }); }
  else { odak = ozMaddeIslem(d.items, act, i, m); if (odak === false) return; }
  const y = window.scrollY; ehCiz(); window.scrollTo(0, y);
  if (act === 'ekle') $$('textarea', $(`.eh-kart[data-k="${kart.dataset.k}"]`)).at(-1)?.focus();
  else if (odak >= 0) $(`.eh-kart[data-k="${kart.dataset.k}"] .oz-m[data-i="${odak}"] textarea`)?.focus();
}
// Taslaktan sekme (bölüm) üretir; madde kimlikleri sekmeye göre ayrı (eh-1, eh2-1…)
function ehSekme(insp, d) {
  const l = ehYeniListe(insp), kod = ehKod(l);
  const e = { tarih: d.tarih.trim(), sayi: d.sayi.trim(), ...(d.dosya ? { dosya: d.dosya } : {}) };
  const items = d.items.filter(x => x.text.trim()).map((x, n) => ({ id: `${kod}-${n + 1}`, no: x.no.trim() || String(n + 1), text: x.text.trim(), ...(x.ust?.trim() ? { ust: x.ust.trim().replace(/[;:,]$/, '') } : {}) }));
  if (l === EH) insp.eksikHusus = e; else (insp.ehDiger ||= {})[l] = e;
  insp.sections.push({ liste: l, madde: 'EH', kod, etiket: 'Eksik hususlar', baslik: ehRef(e), items });
  return l;
}
async function ehOlustur() {
  for (const [k, d] of ehTaslak.entries()) {
    const eksik = !ehHedef && !d.ad?.trim() ? 'tesis adını' : !d.tarih?.trim() ? 'önceki denetimin tarihini' : !d.sayi?.trim() ? 'önceki denetimin sayısını' : !d.items.some(x => x.text.trim()) ? 'en az bir maddeyi' : '';
    if (eksik) { const el = $(`.eh-kart[data-k="${k}"]`); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); toast(`“${d.ad || d.dosya || 'Elle oluşturulan'}” için ${eksik} yazın.`, 3500); return; }
  }
  if (ehHedef) {
    const insp = await DB.get('inspections', ehHedef.id); if (!insp) return;
    for (const s of insp.sections) s.liste = secListOf(insp, s);
    let son;
    for (const d of ehTaslak) son = ehSekme(insp, d);
    insp.aktifListe = son; insp.updated = Date.now();
    await DB.put('inspections', insp);
    const n = ehTaslak.length; ehTaslak = []; ehHedef = null;
    toast(n > 1 ? `${n} eksik husus sekmesi eklendi.` : 'Eksik husus sekmesi eklendi.');
    location.hash = `#/d/${insp.id}`;
    return;
  }
  const tarih = $('#ehTarih').value || '';
  const g = ehGruplar(), insps = {};
  ehTaslak.forEach((d, k) => {
    let insp = insps[g[k]];
    if (!insp) {
      insp = insps[g[k]] = {
        id: uid(), created: Date.now(), updated: Date.now(),
        checklistId: EH, checklistAd: EH_INFO.ad, sections: [], answers: {}, genel: '',
        tesis: { ad: d.ad.trim(), tur: '', sinif: d.sinif.trim() },
        tarih, neden: ''
      };
      if (ehProg) insp.programId = ehProg;
    }
    ehSekme(insp, d);
  });
  const ids = [];
  for (const insp of Object.values(insps)) { insp.aktifListe = EH; await DB.put('inspections', insp); ids.push(insp.id); }
  ehTaslak = [];
  toast(ids.length > 1 ? `${ids.length} eksik husus denetimi oluşturuldu.` : 'Eksik husus denetimi oluşturuldu.');
  location.hash = ids.length === 1 ? `#/d/${ids[0]}` : `#/p/${ehProg || '-'}`;
}
// Dosya sürükle-bırak (yükleme kartının üstüne)
document.addEventListener('dragover', e => { const z = e.target.closest?.('#ehDrop'); if (z) { e.preventDefault(); z.classList.add('drag'); } });
document.addEventListener('dragleave', e => { e.target.closest?.('#ehDrop')?.classList.remove('drag'); });
document.addEventListener('drop', e => {
  const z = e.target.closest?.('#ehDrop'); if (!z) return;
  e.preventDefault(); z.classList.remove('drag');
  if (e.dataTransfer?.files?.length) ehDosyalar(Array.from(e.dataTransfer.files));
});

// Bir eksik husus raporunu (sekmesini) işaretleme, not ve fotoğraflarıyla denetimden çıkarır
async function ehKaldir(l) {
  const e = ehOf(cur, l);
  if (!confirm(`“${ehRef(e)}” sekmesi bu denetimden çıkarılsın mı?\n\nBu sekmedeki işaretlemeler, notlar ve fotoğraflar kalıcı olarak silinir.`)) return;
  const ids = rawListSections(cur, l).flatMap(s => s.items.map(i => i.id));
  for (const id of ids) { delete cur.answers[id]; for (const p of curPhotos[id] || []) await DB.del('photos', p.id); delete curPhotos[id]; }
  for (const x of ilvOf(cur, l)) for (const p of curPhotos[x.id] || []) await DB.del('photos', p.id);
  if (cur.ilave) delete cur.ilave[l];
  for (const s of cur.sections) s.liste = secListOf(cur, s);
  cur.sections = cur.sections.filter(s => s.liste !== l);
  if (l === EH) delete cur.eksikHusus; else delete cur.ehDiger?.[l];
  if (cur.aktifListe === l) delete cur.aktifListe;
  await saveNow(); viewInfo(cur); toast('Rapor sekmesi çıkarıldı.');
}

/* ---------- Yedekleme ---------- */
let yedekSuruyor = false;
// Bir denetimin yedek dosyasını kurar. Dosya parça parça kurulur: fotoğraflar tek tek okunup Blob'a eklenir.
// Böylece tüm fotoğraflar aynı anda bellekte tek dev metne dönüşmez (çok fotoğraflı denetimde iPhone'da sayfa çöküyordu).
async function yedekDosyasi(id, adlar) {
  const insp = await DB.get('inspections', id);
  let name = `denetim-${slug(insp.tesis.ad)}-${insp.tarih || today()}`;
  if (adlar) { let n = name, k = 2; while (adlar.has(n)) n = `${name}-${k++}`; adlar.add(n); name = n; }   // aynı adlı iki dosya olmasın
  name += '.json';
  const bas = JSON.stringify({ format: 'tesis-denetim', version: 1, inspection: insp, program: insp.programId ? await DB.get('programs', insp.programId) : undefined });
  let blob = new Blob([bas.slice(0, -1) + ',"photos":[']);
  const ids = await DB.photoIdsOf(id);
  for (let i = 0; i < ids.length; i++) {
    const p = await DB.get('photos', ids[i]);
    if (p) blob = new Blob([blob, (i ? ',' : '') + JSON.stringify(p)]);
  }
  return new File([blob, ']}'], name, { type: 'application/json' });
}
// Dosyaları paylaşım menüsüyle (iPhone: "Dosyalar'a Kaydet") verir; olmazsa ayrı ayrı indirir.
// bitti('paylasildi' | 'iptal' | 'indirildi'). Hazırlık uzun sürünce iPhone paylaşım menüsünü kendiliğinden açtırmaz;
// o zaman "Kaydet" düğmeli bildirim çıkar, menü düğmeyle açılır.
async function dosyalariVer(files, bitti = () => {}) {
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files, ...(files.length === 1 ? { title: files[0].name } : {}) }); return bitti('paylasildi'); }
    catch (e) {
      if (e.name === 'AbortError') return bitti('iptal');
      if (e.name === 'NotAllowedError') return toast('Dosya hazır.', 120000, ['Kaydet', () => dosyalariVer(files, bitti)]);
    }
  }
  for (let i = 0; i < files.length; i++) {
    if (i) await new Promise(r => setTimeout(r, 700));   // tarayıcı art arda indirmeleri engellemesin
    const a = document.createElement('a');
    a.href = URL.createObjectURL(files[i]); a.download = files[i].name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  return bitti('indirildi');
}
function kartNotuKaldir(id) { $(`.insp[data-insp="${id}"] .yd-not`)?.remove(); }
async function exportInspection(id) {
  if (yedekSuruyor) return;
  yedekSuruyor = true;
  try {
    await saveNow();
    toast('Yedek hazırlanıyor…');
    const alindi = Date.now(), file = await yedekDosyasi(id);
    await dosyalariVer([file], async sonuc => {
      if (sonuc === 'iptal') return;
      if (sonuc === 'indirildi') toast('Yedek dosyası indirildi.');
      if (cur?.id === id) { cur.yedek = alindi; await saveNow(); return; }
      const i = await DB.get('inspections', id); if (!i) return;
      i.yedek = alindi; await DB.put('inspections', i);
      if (!cur) kartNotuKaldir(id);
    });
  } catch (e) { alert('Yedek alınamadı: ' + (e?.message || 'bilinmeyen hata')); }
  finally { yedekSuruyor = false; }
}

// Birden çok yedek dosyası aynı anda seçilebilir
async function importFiles(files) {
  let n = 0;
  for (const f of files) if (await importFile(f, files.length > 1)) n++;
  if (files.length > 1) toast(`${n} / ${files.length} denetim geri yüklendi.`, 3500);
  route();
}
async function importFile(file, coklu) {
  try {
    const d = JSON.parse(await file.text());
    if (d.format !== 'tesis-denetim' || !d.inspection?.id) throw new Error('Bu dosya bir denetim yedeği değil.');
    const exists = await DB.get('inspections', d.inspection.id);
    const copte = await DB.get('cop', 'd-' + d.inspection.id);   // silinmiş hâli bekliyorsa yerini yedek alır
    if (exists && !confirm(`“${exists.tesis.ad}” denetimi bu cihazda zaten var. Yedekteki haliyle değiştirilsin mi?`)) return;
    if (exists) for (const pid of await DB.photoIdsOf(exists.id)) await DB.del('photos', pid);
    else if (copte) await copSil(copte);
    d.inspection.yedek = Date.now();   // elde yedek dosyası var
    // Yedekte programı varsa ve bu cihazda yoksa program da eklenir
    if (d.program?.id && !(await DB.get('programs', d.program.id))) await DB.put('programs', d.program);
    await DB.put('inspections', d.inspection);
    for (const p of d.photos || []) await DB.put('photos', p);
    if (!coklu) toast('Denetim geri yüklendi.');
    return true;
  } catch (e) { alert(`Yedek yüklenemedi${coklu ? ` (${file.name})` : ''}: ` + e.message); return false; }
}

async function deleteInspection(id) {
  const insp = await DB.get('inspections', id);
  if (!insp || !confirm(`“${insp.tesis.ad}” denetimi ve tüm fotoğrafları silinsin mi?\n\n30 gün “Son silinenler”de kalır, oradan geri alabilirsiniz.`)) return;
  await copDenetim(insp);
  await route();
  toast(`“${insp.tesis.ad}” silindi.`, 6000, ['Geri al', async () => { await copGeriAl('d-' + id); route(); }]);
}

/* ---------- Son silinenler (30 gün) ----------
   cop deposu: { id, tur, silindi, ad, kayit, … }. Önce buraya yazılır, sonra asıl yerinden silinir.
   denetim: kayit = denetim, program = programının kopyası; fotoğrafları photos deposunda kalır, süre dolunca silinir.
   foto: kayit = fotoğraf. ilave: kayit = ilave husus, liste, inspId, fotolar.
   madde: ozel listeden çıkarılan madde; kayit = madde, cevap, tutanak, liste, kod, sira, inspId, fotolar. */
const COP_GUN = 30;
async function copDenetim(insp) {
  await DB.put('cop', { id: 'd-' + insp.id, tur: 'denetim', silindi: Date.now(), ad: insp.tesis.ad, kayit: insp, program: insp.programId ? await DB.get('programs', insp.programId) : undefined });
  await DB.del('inspections', insp.id);
}
async function copFoto(p) {   // p: tam kayıt
  const ilv = isIlv(p.itemId) ? findIlv(p.itemId) : null, it = ilv ? null : allItems(cur).find(i => i.id === p.itemId);
  await DB.put('cop', { id: 'f-' + p.id, tur: 'foto', silindi: Date.now(), ad: `${cur.tesis.ad} • ${ilv ? ilvEtiket(ilv) : it ? 'Md. ' + it.no : 'Fotoğraf'}`, kayit: p });
  await DB.del('photos', p.id);
}
// Dönüş: true ya da neden geri alınamadığı
async function copGeriAl(id) {
  const c = await DB.get('cop', id); if (!c) return 'Kayıt bulunamadı.';
  if (c.tur === 'denetim') {
    if (c.program?.id && !(await DB.get('programs', c.program.id))) await DB.put('programs', c.program);
    await DB.put('inspections', c.kayit);
  } else {
    const inspId = c.tur === 'foto' ? c.kayit.inspId : c.inspId, insp = await DB.get('inspections', inspId);
    if (!insp) return (await DB.get('cop', 'd-' + inspId)) ? 'Önce bu kaydın denetimini geri alın.' : 'Bu kaydın denetimi artık yok.';
    if (c.tur === 'foto') {
      if (isIlv(c.kayit.itemId) && !Object.values(insp.ilave || {}).flat().some(x => x.id === c.kayit.itemId)) return 'Önce bu fotoğrafın ilave hususunu geri alın.';
      if (isOzMadde(c.kayit.itemId) && !ozBul(insp, c.kayit.itemId)) return 'Önce bu fotoğrafın maddesini geri alın.';
      await DB.put('photos', c.kayit);
    } else if (c.tur === 'madde') {
      if (!ozGeriKoy(insp, c)) return 'Bu maddenin listesi artık denetimde yok.';
      for (const p of c.fotolar) await DB.put('photos', p);
      await DB.put('inspections', insp);
    } else {
      ((insp.ilave ||= {})[c.liste] ||= []).push(c.kayit);
      for (const p of c.fotolar) await DB.put('photos', p);
      await DB.put('inspections', insp);
    }
  }
  await DB.del('cop', id);
  return true;
}
async function copSil(c) {
  if (c.tur === 'denetim' && !(await DB.get('inspections', c.kayit.id))) for (const pid of await DB.photoIdsOf(c.kayit.id)) await DB.del('photos', pid);
  await DB.del('cop', c.id);
}
async function copTemizle() { for (const c of await DB.copEski(Date.now() - COP_GUN * GUN)) await copSil(c); }
let copListe = [];
async function viewSilinenler() {
  setHeader('Son silinenler', '#/');
  copListe = (await DB.all('cop')).sort((a, b) => b.silindi - a.silindi);
  const TUR = { denetim: 'Denetim', foto: 'Fotoğraf', ilave: 'İlave husus', madde: 'Madde' };
  $('#app').innerHTML = `<p class="small muted" style="margin:2px 2px 12px">Silinen denetim, fotoğraf, ilave husus ve ozel maddeler burada 30 gün bekler, sonra kendiliğinden kalıcı olarak silinir.</p>
    ${copListe.map(c => { const kalan = Math.max(1, Math.ceil(COP_GUN - (Date.now() - c.silindi) / GUN));
      return `<div class="card cop">${c.tur === 'foto' ? `<img src="${c.kayit.data}" alt="Silinen fotoğraf">` : ''}
      <div class="cop-t"><b>${esc(c.ad)}</b><span class="small muted">${TUR[c.tur]}${c.tur === 'denetim' && c.kayit.tarih ? ` • ${fmtDate(c.kayit.tarih)}` : ''}${c.fotolar?.length ? ` • ${c.fotolar.length} fotoğraf` : ''} • ${kalan} gün kaldı</span>
      <div class="row"><button type="button" class="btn sm primary" data-cop-al="${c.id}">Geri al</button><button type="button" class="btn sm danger" data-cop-sil="${c.id}">Kalıcı sil</button></div></div></div>`; }).join('') || '<div class="empty">Son 30 günde silinen kayıt yok.</div>'}
    ${copListe.length > 1 ? '<button type="button" class="btn danger block" data-cop-sil="hepsi" style="margin-top:16px">Hepsini kalıcı sil</button>' : ''}`;
}

/* ---------- Olaylar ---------- */
document.addEventListener('click', async e => {
  const t = e.target;
  const ehb = t.closest('[data-eh]');
  if (ehb) return ehTikla(ehb);
  const ehk = t.closest('[data-eh-kaldir]');
  if (ehk && cur) return ehKaldir(ehk.dataset.ehKaldir);
  const item = t.closest('.item');
  const km = t.closest('[data-kmenu]');
  for (const m of $$('.kmenu-l:not([hidden])')) if (m !== km?.nextElementSibling) { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', false); }
  if (km) { const m = km.nextElementSibling; m.hidden = !m.hidden; km.setAttribute('aria-expanded', !m.hidden); return; }
  const ys = t.closest('[data-yd-sus]');
  if (ys) { const i = await DB.get('inspections', ys.dataset.ydSus); if (i) { i.yedekSus = Date.now(); await DB.put('inspections', i); } kartNotuKaldir(ys.dataset.ydSus); return; }
  const ca = t.closest('[data-cop-al]');
  if (ca) { const c = copListe.find(x => x.id === ca.dataset.copAl), s = await copGeriAl(ca.dataset.copAl); await viewSilinenler(); toast(s === true ? `“${c.ad}” geri alındı.` : s, 3500); return; }
  const cs = t.closest('[data-cop-sil]');
  if (cs) {
    const hepsi = cs.dataset.copSil === 'hepsi', l = hepsi ? copListe : copListe.filter(x => x.id === cs.dataset.copSil);
    if (!l.length || !confirm(`${hepsi ? `${l.length} kayıt` : `“${l[0].ad}”`} KALICI olarak silinecek, geri alınamaz. Emin misiniz?`)) return;
    for (const c of l) await copSil(c);
    await viewSilinenler(); toast('Kalıcı olarak silindi.'); return;
  }
  if (t.closest('[data-bos-git]') && cur) return sonrakiBos();

  const tp = t.closest('[data-toplu]');
  if (tp && cur) {
    // Yalnız hiç işaretlenmemiş (ve ekranda görünen) maddelere uygulanır; işaretli olanlara dokunulmaz
    const k = tp.dataset.toplu, ids = $$('.item[data-id]', tp.closest('.sec')).filter(el => !el.hidden && !cur.answers[el.dataset.id]?.status).map(el => el.dataset.id);
    if (!ids.length) { toast('Bu başlıkta boş madde kalmadı.'); return; }
    for (const id of ids) { const a = cur.answers[id] ||= {}; a.status = k; delete a.otoDurum; }
    scheduleSave(); updateProgress();
    for (const id of ids) rerenderItem(id);
    applyFilter();
    toast(`${ids.length} madde “${STATUS[k].label}” olarak işaretlendi.`, 6000, ['Geri al', () => {
      for (const id of ids) { const a = cur.answers[id]; if (a?.status !== k) continue; delete a.status; if (!a.note && !a.kalem && !a.secim) delete cur.answers[id]; }
      scheduleSave(); updateProgress(); for (const id of ids) rerenderItem(id); applyFilter();
      toast('Geri alındı.');
    }]);
    return;
  }
  const sb = t.closest('[data-status]');
  if (sb && item) {
    const id = item.dataset.id, k = sb.dataset.status;
    const a = cur.answers[id] ||= {};
    a.status = a.status === k ? undefined : k;
    delete a.otoDurum;
    if (!a.status && !a.note && !a.kalem && !a.secim) delete cur.answers[id];   // Var/Yok ve nitelik işaretleri korunur
    scheduleSave(); updateProgress();
    const el = rerenderItem(id);
    if ((k === 'saglamaz' || k === 'diger') && a.status && !a.note) $('.note textarea', el)?.focus({ preventScroll: true });
    return;
  }
  const ilvEl = t.closest('.item[data-ilv]');
  if (t.closest('[data-ilv-add]') && cur) {
    const x = { id: 'ilv-' + uid() };
    ((cur.ilave ||= {})[tab] ||= []).push(x);
    openSecs.add(secOpenKey('ilave'));
    scheduleSave(); rerenderIlvBlock();
    $(`.item[data-ilv="${x.id}"] [data-ilv-baslik]`)?.focus();
    return;
  }
  const isb = t.closest('[data-ilv-status]');
  if (isb && ilvEl) {
    const f = findIlv(ilvEl.dataset.ilv); if (!f) return;
    const k = isb.dataset.ilvStatus;
    f.x.status = f.x.status === k ? undefined : k;
    if (!f.x.status) delete f.x.status;
    scheduleSave();
    const el = rerenderIlv(f.x.id);
    if (k === 'saglamaz' && f.x.status && !f.x.note) $('textarea', el)?.focus({ preventScroll: true });
    return;
  }
  if (t.closest('[data-ilv-del]') && ilvEl) {
    const f = findIlv(ilvEl.dataset.ilv); if (!f) return;
    const ph = [...(curPhotos[f.x.id] || [])];
    const bos = !f.x.baslik?.trim() && !f.x.note?.trim() && !f.x.status && !ph.length;
    if (!bos && !confirm(`İlave husus ${f.i + 1}${ph.length ? ` ve ${ph.length} fotoğrafı` : ''} silinsin mi?\n\n30 gün “Son silinenler”de kalır.`)) return;
    if (!bos) await DB.put('cop', { id: 'i-' + f.x.id, tur: 'ilave', silindi: Date.now(), ad: `${cur.tesis.ad} • ${ilvEtiket(f)}`, kayit: f.x, liste: f.l, inspId: cur.id, fotolar: (await Promise.all(ph.map(p => DB.get('photos', p.id)))).filter(Boolean) });
    for (const p of ph) await DB.del('photos', p.id);
    delete curPhotos[f.x.id];
    cur.ilave[f.l].splice(f.i, 1);
    const sonrakiler = (cur.ilave[f.l] || []).slice(f.i).map(x => x.id);   // numaraları kaydı, damgaları güncellenir
    if (!cur.ilave[f.l].length) delete cur.ilave[f.l];
    cur.degisti = Date.now();
    await saveNow(); rerenderIlvBlock();
    for (const id of sonrakiler) ilvDamgaGuncelle(id);
    return;
  }
  const kb = t.closest('[data-kalem], [data-kalem-all]');
  if (kb && item) {
    const id = item.dataset.id, it = allItems(cur).find(i => i.id === id);
    const a = cur.answers[id] ||= {};
    const k = a.kalem ||= {};
    if (kb.matches('[data-kalem-all]')) it.kalemler.forEach((_, i) => { if (!k[i]) k[i] = 'var'; });
    else { const i = kb.dataset.kalem, v = kb.dataset.v; if (k[i] === v) delete k[i]; else k[i] = v; }
    if (!Object.keys(k).length) delete a.kalem;
    kalemDurum(it, a);
    if (!a.status && !a.note && !a.kalem && !a.secim) delete cur.answers[id];
    scheduleSave(); updateProgress(); rerenderItem(id);
    return;
  }
  if (t.closest('[data-act="note"]') && item) {
    openNotes.add(item.dataset.id);
    $('textarea', rerenderItem(item.dataset.id))?.focus();
    return;
  }
  if (t.matches('.thumbs img, .rphotos img')) return openLightbox(t.dataset.pid);
  const tb = t.closest('[data-tab]');
  if (tb && cur) {
    if (tb.dataset.tab === tab && tb.closest('.tab') && !aramaModu()) { sekmeKatla(); return; }
    tab = tb.dataset.tab; cur.aktifListe = tab; scheduleSave();
    renderTab(); window.scrollTo(0, 0);
    if (aramaModu()) $(`.ara-lh[data-ara-l="${tab}"]:not([hidden])`)?.scrollIntoView({ block: 'start' });
    return;
  }
  const xb = t.closest('[data-close]');
  if (xb && cur) {
    const id = xb.dataset.close, lists = inspLists(cur);
    if (lists.length < 2) return;
    if (isEH(id) || isOZ(id)) return ozSekmeKapat(id);
    if (!setLists(lists.filter(l => l !== id))) return;
    if (tab === id) tab = null;
    await saveNow(); viewChecklist();
    toast(`“${listShort(id)}” sekmesi kapatıldı. “+ Sekme ekle” ile yeniden açabilirsiniz.`, 3200);
    return;
  }
  if (t.closest('[data-addmenu]')) {
    const m = $('#addMenu'); m.hidden = !m.hidden;
    t.closest('[data-addmenu]').setAttribute('aria-expanded', !m.hidden);
    return;
  }
  const al = t.closest('[data-addlist]');
  if (al && cur) {
    const id = al.dataset.addlist;
    setLists([...inspLists(cur), id]);
    tab = id; cur.aktifListe = id;
    await saveNow(); viewChecklist(); window.scrollTo(0, 0);
    toast(`“${listShort(id)}” sekmesi açıldı.`);
    return;
  }
  const lp = t.closest('[data-level-pick]');
  if (lp && cur) { setLevel(tab, +lp.dataset.levelPick); return; }
  const ch = t.closest('[data-filter]');
  if (ch) { filter = ch.dataset.filter; applyFilter(); window.scrollTo(0, 0); return; }
  if (t.closest('#qToggle')) { toggleSearch(); return; }
  if (t.closest('#qClear')) { $('#q').value = ''; setQuery(''); $('#q').focus(); return; }
  const sh = t.closest('.fold-h');
  if (sh) {
    const f = sh.parentElement, open = f.classList.contains('closed'), k = secOpenKey(f.dataset.fold);
    setFold(f, open);
    if (open) openSecs.add(k); else openSecs.delete(k);
    // Üstte sabit duran başlık kapatılınca ekran o başlıkta kalsın
    if (!open) { const fark = f.getBoundingClientRect().top - ustAlt(); if (fark < 0) kaydir(window.scrollY + fark - 8); }
    return;
  }

  const czb = t.closest('[data-cz], [data-cz-arac], [data-cz-renk]');
  if (czb) return cizimTikla(czb);
  const lb = t.closest('[data-lb]');
  if (lb?.dataset.lb === 'ciz') return cizimAc();
  if (lb?.dataset.lb === 'save') { if (lbPhoto) savePhoto(lbPhoto); return; }
  if (lb?.dataset.lb === 'bilgi') { lbBilgiModu(true); return; }
  if (lb?.dataset.lb === 'bilgi-iptal') { lbBilgiModu(false); return; }
  if (lb?.dataset.lb === 'bilgi-kaydet' || lb?.dataset.lb === 'damga-oto') {
    if (!lbPhoto || lb.disabled) return;
    const metin = $('.lb-bilgi textarea').value.trim(), p = lbPhoto, ok = damgaDegisir(p);
    const oto = lb.dataset.lb === 'damga-oto';
    let stamp = p.stamp, ek = {};
    if (ok && oto) { stamp = otoDamga(p); ek = { stampElle: false }; }
    else if (ok) {
      const d = $('#lb-damga-metin').value.trim();
      if (d !== p.stamp) { stamp = d; ek = { stampElle: true }; }
    }
    if (metin === (p.bilgi || '') && stamp === p.stamp && !oto) { lbBilgiModu(false); return; }
    lb.disabled = true; const yazi = lb.textContent; lb.textContent = 'Yazılıyor…';
    try {
      const yeni = await fotoYaziYaz(p, metin, stamp, ek);
      lbPhoto = { ...yeni }; $('#lightbox img').src = yeni.data;
      fotoYenile(yeni.itemId);
      toast('Fotoğraftaki yazı güncellendi.');
    } catch (e) { toast('Yazı güncellenemedi: ' + (e?.message || 'bilinmeyen hata')); }
    lb.disabled = false; lb.textContent = yazi;
    lbBilgiModu(false);
    return;
  }
  if (t.id === 'lightbox' && $('#lightbox').matches('.editing, .ciziyor')) return;
  if (lb || t.id === 'lightbox') {
    if (lb?.dataset.lb === 'del' && lbPhoto && confirm('Bu fotoğraf silinsin mi?\n\n30 gün “Son silinenler”de kalır.')) {
      await copFoto(await DB.get('photos', lbPhoto.id));
      cur.degisti = Date.now();
      curPhotos[lbPhoto.itemId] = curPhotos[lbPhoto.itemId].filter(p => p.id !== lbPhoto.id);
      fotoYenile(lbPhoto.itemId);
    }
    $('#lightbox').hidden = true; lbPhoto = null; $('#lightbox img').removeAttribute('src');
    return;
  }

  const yh = t.closest('.yil-h');
  if (yh) {
    const sec = yh.parentElement, acik = sec.classList.toggle('closed') === false;
    yh.setAttribute('aria-expanded', acik);
    const d = yilDurum(); d[sec.dataset.yil] = acik; localStorage.setItem('tdYillar', JSON.stringify(d));
    return;
  }
  if (t.closest('#homeQClear')) { homeQuery = ''; $('#homeQ').value = ''; $('#homeQClear').hidden = true; renderHomeList(); $('#homeQ').focus(); return; }
  const mv = t.closest('[data-move]');
  if (mv) { const c = mv.closest('.insp'); $('.move', c).hidden = false; $('select', c).focus(); return; }
  if (t.closest('[data-move-cancel]')) { t.closest('.move').hidden = true; return; }
  if (t.closest('[data-prog-del]')) { const d = $('#delPanel'); d.hidden = false; d.scrollIntoView({ block: 'center' }); return; }
  if (t.closest('[data-pdel-iptal]')) { $('#delPanel').hidden = true; return; }
  const pdl = t.closest('[data-pdel]');
  if (pdl) return deleteFolder(pdl.dataset.pdel);
  const git = t.closest('[data-git]');
  if (git) {
    // Uzun raporda (150 sayfaya kadar) kaydırma anında yapılır; yumuşak kaydırma telefonda yarıda kalabiliyor
    const h = $('#gdBaslik');
    if (git.dataset.git === 'bas' || !h) window.scrollTo(0, 0);
    else window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - $('.top').getBoundingClientRect().height - 10);
    return;
  }
  const us = t.closest('[data-ust-sec]');
  if (us) { AYAR.set({ ustPanel: us.dataset.ustSec }); ayarUstCiz(); return; }
  const tm = t.closest('[data-tema-sec]');
  if (tm) { AYAR.set({ tema: tm.dataset.temaSec }); const y = window.scrollY; viewTemalar(); window.scrollTo(0, y); return; }
  const ts = t.closest('[data-tema-sil]');
  if (ts) return temaSil(ts.dataset.temaSil);
  if (t.closest('[data-tema-getir]')) { AYAR.set({ gizliTema: [] }); viewTemalar(); toast('Hazır temalar geri geldi.'); return; }
  if (t.closest('[data-ayar-sifirla]')) { AYAR.sifirla(); viewAyarlar(); toast('Varsayılan görünüme dönüldü.'); return; }
  const ex = t.closest('[data-export]');
  if (ex) return exportInspection(ex.dataset.export);
  const del = t.closest('[data-delete]');
  if (del) return deleteInspection(del.dataset.delete);
  if (t.closest('[data-act="word"]')) return raporWord();
  if (t.closest('[data-act="print"]')) return raporYazdir();
  const tli = t.closest('.tutanak li');
  if (t.closest('[data-act="tt-copy"]')) return tutanakKopyala();
  if (tli && t.closest('[data-act="tt-ed"]')) return tutanakDuzenle(tli);
  if (tli && t.closest('[data-act="tt-save"], [data-act="tt-auto"]')) {
    const v = t.closest('[data-act="tt-auto"]') ? '' : $('textarea', tli).value.trim();
    cur.tutanak ||= {};
    if (v) cur.tutanak[tli.dataset.tt] = v; else delete cur.tutanak[tli.dataset.tt];
    scheduleSave(); tutanakYenile(); return;
  }
  if (tli && t.closest('[data-act="tt-cancel"]')) return tutanakYenile();
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-eh-f]')) return ehAlan(t);
  if (t.matches('[data-tm]')) { tmTaslak[t.dataset.tm] = t.value; temaOnizle(); return; }
  if (t.id === 'q') { setQuery(t.value); return; }
  if (t.id === 'ayPdfYazi') { AYAR.set({ pdfYazi: +t.value }); $('#ayPdfYaziDeger').textContent = pdfYaziEtiket(t.value); return; }
  if (t.id === 'ayPdfFoto') { AYAR.set({ pdfFoto: +t.value }); $('#ayPdfFotoDeger').textContent = fotoEtiket(t.value); return; }
  if (t.id === 'ayPdf') { AYAR.set({ pdfOlcek: +t.value }); $('#ayPdfDeger').textContent = pdfEtiket(t.value); return; }
  if (t.id === 'ayYazi') { AYAR.set({ yazi: +t.value }); $('#ayYaziDeger').textContent = yaziEtiket(t.value); return; }
  if (t.id === 'ayOlcek') { AYAR.set({ olcek: +t.value }); $('#ayOlcekDeger').textContent = '%' + t.value; return; }
  if (t.id === 'homeQ') { homeQuery = t.value; $('#homeQClear').hidden = !t.value; renderHomeList(); return; }
  if (t.matches('[data-ilv-baslik], [data-ilv-note]')) {
    const f = findIlv(t.closest('.item').dataset.ilv); if (!f) return;
    f.x[t.matches('[data-ilv-note]') ? 'note' : 'baslik'] = t.value;
    scheduleSave();
    return;
  }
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
  if (t.matches('[data-ilv-baslik]')) {
    ilvDamgaGuncelle(t.closest('.item').dataset.ilv);
  } else if (t.matches('[data-ilv-photo]') && t.files.length) {
    addPhotos(t.closest('.item').dataset.ilv, Array.from(t.files));
  } else if (t.matches('[data-photo]') && t.files.length) {
    const id = t.closest('.item').dataset.id;
    addPhotos(id, Array.from(t.files));
  } else if (t.matches('[data-level-sel]')) {
    setLevel(tab, +t.value);
  } else if (t.matches('[data-opt]')) {
    const id = t.closest('.item').dataset.id, i = +t.dataset.opt;
    const a = cur.answers[id] ||= {};
    const set = new Set(a.secim || []);
    t.checked ? set.add(i) : set.delete(i);
    a.secim = [...set].sort((x, y) => x - y);
    if (!a.secim.length) delete a.secim;
    // En az bir nitelik işaretlenince madde kendiliğinden "Sağlıyor" olur (elle değiştirilebilir)
    if (a.secim && !a.status) a.status = 'saglar';
    if (!a.status && !a.note && !a.secim) delete cur.answers[id];
    scheduleSave(); updateProgress(); rerenderItem(id);
  } else if (t.matches('[data-move-sel]')) {
    moveInspection(t.dataset.moveSel, t.value);
  } else if (t.id === 'importFile' && t.files.length) importFiles(Array.from(t.files));
  else if (t.matches('[data-eh-birlestir]')) { ehTaslak[+t.closest('.eh-kart').dataset.k].birlestir = +t.value; ehGrupNotlari(); }
  else if (t.matches('[data-eh-file]') && t.files.length) { ehDosyalar(Array.from(t.files)); t.value = ''; }
});

// Arama kutusunda Enter klavyeyi kapatır (sonuçlar görünsün), Esc aramayı temizler
document.addEventListener('keydown', e => {
  if (e.target.id === 'homeQ' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); return; }
  if (e.target.id !== 'q') return;
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); window.scrollTo(0, 0); }
  else if (e.key === 'Escape') { e.target.blur(); toggleSearch(false); }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'infoForm') { e.preventDefault(); submitInfo(e.target); }
  if (e.target.id === 'temaForm') { e.preventDefault(); temaKaydet(); }
  if (e.target.id === 'progForm') { e.preventDefault(); submitProg(e.target); }
});

// Uygulama arka plana alındığında (telefon kilitlenirken vb.) kaydet
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', saveNow);

/* ---------- Başlat ---------- */
if (navigator.storage?.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // Yeni sürüm gelince: ana sayfa/program sayfasındaysa hemen yenile, denetim içindeyse haber ver
  const ilkKurulum = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (ilkKurulum) return;
    if (!cur && !/^#\/(eh|ehd|yeni|ozel|ozeld|depolama)|\/takip/.test(location.hash)) location.reload();
    else toast('Uygulamanın yeni sürümü indirildi. Kapatıp açınca devreye girer.', 4000);
  });
  navigator.serviceWorker.register('sw.js');
}
route();
copTemizle().catch(e => console.warn('son silinenler temizlenemedi', e));
