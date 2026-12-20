// Görünüm ayarları (boyut ve tema). Sayfa çizilmeden önce head'de uygulanır, böylece renk/boyut sıçraması olmaz.
// localStorage 'tdAyar' = { olcek: 25..100 (yüzde), yazi: 6..17 (madde metninin puntosu; varsayılan 15), pdfOlcek: 20..130 (yüzde, yalnız çıktı; %100 = eski ölçeğin %25'i, PDF_TABAN), pdfYazi: 5..12 (rapor metninin puntosu, yalnız çıktı; varsayılan 11), pdfFoto: 20..300 (yüzde; 100 = ~11 cm), tema: 'petrol' | ... }
(function () {
  const ANAHTAR = 'tdAyar';
  const TEMALAR = {
    petrol:   { ad: 'Petrol & kehribar', brand: '#0f4c5c' },
    lacivert: { ad: 'Lacivert & mercan', brand: '#1e3a5f' },
    antrasit: { ad: 'Antrasit & turkuaz', brand: '#2d333b' },
    murdum:   { ad: 'Mürdüm & altın', brand: '#4a2c4f' },
    orman:    { ad: 'Orman yeşili & bal', brand: '#24543a' },
    bordo:    { ad: 'Bordo & hardal', brand: '#6b1f2a' }
  };
  const VARSAYILAN = { olcek: 100, yazi: 15, pdfOlcek: 100, pdfYazi: 11, pdfFoto: 100, tema: 'petrol' };
  const PDF_TABAN = 0.25;   // kullanıcı isteği (sw v32): eski PDF ölçeğinin %25'i yeni %100 (varsayılan)
  const PDF_YAZI_TABAN = 11;   // baskıda rapor metni 11pt
  const YAZI_TABAN = 15;   // style.css'te madde metni 15px; diğer yazılar aynı oranda değişir
  const oku = () => { try { return { ...VARSAYILAN, ...JSON.parse(localStorage.getItem(ANAHTAR)) }; } catch (e) { return { ...VARSAYILAN }; } };
  function uygula(a) {
    const kok = document.documentElement;
    const olcek = Math.min(100, Math.max(25, +a.olcek || 100));
    kok.style.setProperty('--olcek', olcek / 100);
    const yazi = Math.min(17, Math.max(6, Math.round(+a.yazi) || YAZI_TABAN));
    kok.style.setProperty('--yazi', yazi / YAZI_TABAN);
    kok.style.setProperty('--pdfyazi', Math.min(12, Math.max(5, Math.round(+a.pdfYazi) || PDF_YAZI_TABAN)) / PDF_YAZI_TABAN);
    kok.style.setProperty('--pdffoto', Math.min(300, Math.max(20, +a.pdfFoto || 100)) / 100);
    kok.style.setProperty('--pdf', PDF_TABAN * Math.min(130, Math.max(20, +a.pdfOlcek || 100)) / 100);
    const tema = TEMALAR[a.tema] ? a.tema : 'petrol';
    if (tema === 'petrol') delete kok.dataset.tema; else kok.dataset.tema = tema;
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.content = TEMALAR[tema].brand;
    // Küçük boyutta iPhone, yazı alanına dokununca sayfayı kendiliğinden büyütmesin
    // Telefonda (dokunmatik) küçültme Safari'nin sayfa yakınlaştırması gibi viewport ile yapılır: sayfa daha geniş
    // dizilir ve ekrana sığacak şekilde ölçeklenir; yazılar da küçülür. (iPhone'da CSS zoom yazıları küçültmüyordu.)
    // Bilgisayarda viewport yok sayıldığı için orada CSS zoom kullanılır (--zoom).
    const s = olcek / 100, dokunmatik = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    kok.style.setProperty('--zoom', dokunmatik ? 1 : s);
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp) {
      if (dokunmatik && s < 1) {
        const en = Math.min(screen.width, screen.height) || 390;
        vp.content = `width=${Math.round(en / s)}, initial-scale=${s}, minimum-scale=${s}, maximum-scale=${s}, viewport-fit=cover`;
      } else vp.content = 'width=device-width, initial-scale=1, viewport-fit=cover' + (yazi < YAZI_TABAN ? ', maximum-scale=1' : '');
    }
  }
  window.AYAR = {
    TEMALAR, VARSAYILAN, YAZI_TABAN, PDF_YAZI_TABAN,
    get: oku,
    set(degisen) { const a = { ...oku(), ...degisen }; try { localStorage.setItem(ANAHTAR, JSON.stringify(a)); } catch (e) {} uygula(a); return a; },
    sifirla() { try { localStorage.removeItem(ANAHTAR); } catch (e) {} uygula(VARSAYILAN); }
  };
  uygula(oku());
})();
