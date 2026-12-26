// Görünüm ayarları (boyut ve tema). Sayfa çizilmeden önce head'de uygulanır, böylece renk/boyut sıçraması olmaz.
// localStorage 'tdAyar' = { olcek: 50..100 (yüzde), yazi: 6..17 (madde metninin puntosu; varsayılan 15), pdfOlcek: 20..130 (yüzde, yalnız çıktı; %100 = eski ölçeğin %25'i, PDF_TABAN), pdfYazi: 5..12 (rapor metninin puntosu, yalnız çıktı; varsayılan 8), pdfFoto: 20..300 (yüzde; 100 = ~11 cm, sayfaya 4 fotoğraf), raporDuzen: 2 (yeni rapor varsayılanları uygulandı), tema: 'petrol' | ..., ustPanel: 'kucul' (kaydırınca küçülür) | 'sabit',
//   ozelTema: [{ id: 'o-…', ad, brand, accent, zemin }] (kullanıcının kendi temaları), gizliTema: [silinen hazır temaların anahtarları] }
(function () {
  const ANAHTAR = 'tdAyar';
  // brand/accent/zemin: Ayarlar'daki küçük önizleme ve telefonun üst çubuğu için (asıl renkler style.css'te html[data-tema])
  const TEMALAR = {
    petrol:   { ad: 'Petrol & kehribar', grup: 'Klasik', brand: '#0f4c5c', accent: '#f2a541', zemin: '#e9f0f0' },
    lacivert: { ad: 'Lacivert & mercan', grup: 'Klasik', brand: '#1e3a5f', accent: '#ff8a65', zemin: '#eceff4' },
    antrasit: { ad: 'Antrasit & turkuaz', grup: 'Klasik', brand: '#2d333b', accent: '#3cc1b4', zemin: '#eef0f2' },
    murdum:   { ad: 'Mürdüm & altın', grup: 'Klasik', brand: '#4a2c4f', accent: '#e0b44c', zemin: '#f1edf1' },
    orman:    { ad: 'Orman yeşili & bal', grup: 'Klasik', brand: '#24543a', accent: '#f0b84a', zemin: '#ecf1ec' },
    bordo:    { ad: 'Bordo & hardal', grup: 'Klasik', brand: '#6b1f2a', accent: '#e3b341', zemin: '#f3eeee' },
    adacayi:  { ad: 'Adaçayı & krem', grup: 'Yumuşak', brand: '#56705f', accent: '#eccf97', zemin: '#f3f3ea' },
    lavanta:  { ad: 'Lavanta & şeftali', grup: 'Yumuşak', brand: '#6b6391', accent: '#f4c3a5', zemin: '#f3f1f8' },
    pus:      { ad: 'Pus mavisi & buğday', grup: 'Yumuşak', brand: '#4d7087', accent: '#edd190', zemin: '#eef3f6' },
    gul:      { ad: 'Gül kurusu & pudra', grup: 'Yumuşak', brand: '#93606a', accent: '#f4cfb6', zemin: '#f8f1ef' },
    ege:      { ad: 'Ege avlusu', grup: 'Claude’un seçtikleri', aciklama: 'Kireç beyazı duvar, kobalt kapı, begonvil', brand: '#234b8c', accent: '#f79abf', zemin: '#f7f4ec' },
    kutup:    { ad: 'Kutup ışıkları', grup: 'Claude’un seçtikleri', aciklama: 'Koyu tema: gece gökyüzü ve yeşil ışık', brand: '#38418a', accent: '#7eecc0', zemin: '#0f1424' }
  };
  const VARSAYILAN = { olcek: 100, yazi: 15, pdfOlcek: 100, pdfYazi: 8, pdfFoto: 100, tema: 'petrol', ustPanel: 'kucul', ozelTema: [], gizliTema: [], raporDuzen: 2 };
  const PDF_TABAN = 0.25;   // kullanıcı isteği (sw v32): eski PDF ölçeğinin %25'i yeni %100 (varsayılan)
  const PDF_YAZI_TABAN = 11;   // baskıda rapor metni 11pt
  const YAZI_TABAN = 15;   // style.css'te madde metni 15px; diğer yazılar aynı oranda değişir
  const oku = () => { try { return { ...VARSAYILAN, ...JSON.parse(localStorage.getItem(ANAHTAR)) }; } catch (e) { return { ...VARSAYILAN }; } };
  /* Kendi temaların: kullanıcı üç renk seçer (başlık, vurgu, arka fon), kalan renkler bunlardan üretilir.
     Yazı okunmayacak kadar yakın seçilen renk, okunur olana kadar azar azar koyulaştırılır ya da açılır. */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const karis = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const isik = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const karsitlik = (a, b) => { const x = isik(a), y = isik(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const cek = (renk, hedef, tamam) => { for (let i = 0; i < 80 && !tamam(renk); i++) renk = karis(renk, hedef, 0.06); return renk; };
  const RENK = /^#[0-9a-f]{6}$/i, SIYAH = '#000000', BEYAZ = '#ffffff';
  function turet(t) {
    const [b0, v0, z0] = [[t.brand, '#0f4c5c'], [t.accent, '#f2a541'], [t.zemin, '#e9f0f0']].map(([r, y]) => (RENK.test(r) ? r : y).toLowerCase());
    const koyu = isik(z0) < 0.18;
    const zemin = koyu ? cek(z0, SIYAH, r => karsitlik(r, BEYAZ) >= 14) : cek(z0, BEYAZ, r => karsitlik(r, SIYAH) >= 15);
    let brand = cek(b0, SIYAH, r => karsitlik(r, BEYAZ) >= 4.8);
    if (koyu) brand = cek(brand, BEYAZ, r => karsitlik(r, zemin) >= 1.6);
    const accent = cek(v0, BEYAZ, r => karsitlik(r, '#1d1300') >= 4.8 && karsitlik(r, brand) >= 1.8);
    const kart = koyu ? karis(zemin, BEYAZ, 0.08) : BEYAZ;
    const ink = koyu ? karis(BEYAZ, brand, 0.1) : karis('#14181c', brand, 0.15), yumusak = koyu ? karis(zemin, BEYAZ, 0.13) : zemin;
    const v = {
      '--bg': zemin, '--card': kart, '--ink': ink, '--muted': cek(karis(ink, zemin, 0.42), ink, r => karsitlik(r, yumusak) >= 4.8),
      '--line': koyu ? karis(zemin, BEYAZ, 0.22) : karis(zemin, ink, 0.14), '--brand': brand, '--brand2': karis(brand, SIYAH, 0.2), '--accent': accent
    };
    if (koyu) Object.assign(v, { '--brand-t': cek(brand, BEYAZ, r => karsitlik(r, yumusak) >= 5.5), '--soft': yumusak, '--line2': karis(zemin, BEYAZ, 0.3) });
    return { koyu, brand, accent, zemin, vars: v, duzeltildi: brand !== b0 || accent !== v0 || zemin !== z0 };
  }
  const OZEL_VAR = ['--bg', '--card', '--ink', '--muted', '--line', '--brand', '--brand2', '--accent', '--brand-t', '--soft', '--line2'];
  // Ayarlar'da görünen temalar: kendi temaların + silinmemiş hazır temalar
  const temalar = a => ({
    ...Object.fromEntries((a.ozelTema || []).map(t => [t.id, { ...t, ozel: true, grup: 'Kendi temalarım' }])),
    ...Object.fromEntries(Object.entries(TEMALAR).filter(([k]) => !(a.gizliTema || []).includes(k)))
  });
  function temaUygula(k, t) {
    const kok = document.documentElement, o = t.ozel ? turet(t) : null, brand = o ? o.brand : t.brand;
    for (const v of OZEL_VAR) kok.style.removeProperty(v);
    if (o) for (const [v, d] of Object.entries(o.vars)) kok.style.setProperty(v, d);
    if (k === 'petrol' || o) delete kok.dataset.tema; else kok.dataset.tema = k;
    kok.toggleAttribute('data-koyu', o ? o.koyu : k === 'kutup');                // koyu zeminli temalar
    kok.toggleAttribute('data-orta', karsitlik(brand, BEYAZ) < 6.5);              // orta ton başlık: düğmeler koyulaşır
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.content = brand;
  }

  function uygula(a) {
    const kok = document.documentElement;
    const olcek = Math.min(100, Math.max(50, +a.olcek || 100));
    kok.style.setProperty('--olcek', olcek / 100);
    const yazi = Math.min(17, Math.max(6, Math.round(+a.yazi) || YAZI_TABAN));
    kok.style.setProperty('--yazi', yazi / YAZI_TABAN);
    kok.style.setProperty('--pdfyazi', Math.min(12, Math.max(5, Math.round(+a.pdfYazi) || VARSAYILAN.pdfYazi)) / PDF_YAZI_TABAN);
    kok.style.setProperty('--pdffoto', Math.min(300, Math.max(20, +a.pdfFoto || 100)) / 100);
    kok.style.setProperty('--pdf', PDF_TABAN * Math.min(130, Math.max(20, +a.pdfOlcek || 100)) / 100);
    const tema = temalar(a)[a.tema] ? a.tema : 'petrol';
    temaUygula(tema, temalar(a)[tema] || TEMALAR.petrol);
    // Küçük boyutta iPhone, yazı alanına dokununca sayfayı kendiliğinden büyütmesin
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp) vp.content = 'width=device-width, initial-scale=1, viewport-fit=cover' + (olcek < 100 || yazi < YAZI_TABAN ? ', maximum-scale=1' : '');
  }
  // v36'da %25'e kadar inilebiliyordu; kayıtlı değer %50'nin altındaysa %50 olarak kaydedilir (çubuk ve etiket doğru görünsün)
  try { const k = JSON.parse(localStorage.getItem(ANAHTAR)); if (k && +k.olcek < 50) { k.olcek = 50; localStorage.setItem(ANAHTAR, JSON.stringify(k)); } } catch (e) {}
  // sw v56: rapor varsayılanları değişti (sayfaya 4 fotoğraf); kayıtlı eski PDF ayarları bir kez yenileriyle değişir, diğer ayarlara dokunulmaz
  try {
    const k = JSON.parse(localStorage.getItem(ANAHTAR));
    if (k && !k.raporDuzen) { for (const x of ['pdfOlcek', 'pdfYazi', 'pdfFoto']) k[x] = VARSAYILAN[x]; k.raporDuzen = 2; localStorage.setItem(ANAHTAR, JSON.stringify(k)); }
  } catch (e) {}
  window.AYAR = {
    TEMALAR, VARSAYILAN, YAZI_TABAN, PDF_YAZI_TABAN, PDF_TABAN,
    get: oku,
    set(degisen) { const a = { ...oku(), ...degisen }; try { localStorage.setItem(ANAHTAR, JSON.stringify(a)); } catch (e) {} uygula(a); return a; },
    // Kendi temaların silinmez; petrol silinmişse geri gelir
    sifirla() { const a = oku(); this.set({ ...VARSAYILAN, ozelTema: a.ozelTema, gizliTema: a.gizliTema.filter(k => k !== 'petrol') }); },
    temalar: () => temalar(oku()), turet,
    onizle: t => temaUygula('', { ...t, ozel: true }),   // tema düzenlenirken; kaydedilmez
    yenile: () => uygula(oku())
  };
  uygula(oku());
})();
