'use strict';
/* ---------- Denetim sonuç çizelgesi: PDF dosyası üretme ----------
   PDF doğrudan burada yazılır (tarayıcının yazdırma penceresi kullanılmaz); böylece her telefonda aynı görünür.
   Yazı tipi cizelge-yazi.js'den gömülür. İnternet gerekmez, dosya hiçbir yere gönderilmez. */
(() => {
  const EN = 595.28, BOY = 841.89, KENAR = 42, ALT = 48;         // A4, punto
  const SUTUN = [['Sıra', 28], ['Belge no', 54], ['Tesis adı', 146], ['İlçe / İl', 86], ['Denetim tarihi', 72], ['Sonuç', EN - 2 * KENAR - 386]];
  const YESIL = '0.86 0.94 0.86', GRI = '0.91 0.93 0.94', CIZGI = '0.6 0.65 0.67';
  const n2 = v => +v.toFixed(2);
  const temiz = (s, f) => Array.from(String(s ?? '').normalize('NFC').replace(/[\t\u00a0]/g, ' ')).filter(c => c === '\n' || f.harf[c]).join('');
  const en = (s, f, p) => Array.from(s).reduce((t, c) => t + (f.harf[c]?.[1] || 0), 0) * p / 1000;

  // Metni sütun genişliğine göre satırlara böler; sığmayan uzun sözcük harfinden bölünür
  function bol(metin, f, p, w) {
    const out = [];
    for (const parca of temiz(metin, f).split('\n')) {
      let s = '';
      for (let k of parca.split(/ +/).filter(Boolean)) {
        const dene = s ? s + ' ' + k : k;
        if (en(dene, f, p) <= w) { s = dene; continue; }
        if (s) out.push(s);
        while (en(k, f, p) > w) { let i = 1; const h = Array.from(k); while (i < h.length && en(h.slice(0, i + 1).join(''), f, p) <= w) i++; out.push(h.slice(0, i).join('')); k = h.slice(i).join(''); }
        s = k;
      }
      if (s) out.push(s);
    }
    return out;
  }

  /* veri: { bilgi: [[etiket, değer]], satirlar: [{ belgeNo, ad, yer, tarih, sonuc, bitti }], imza: [satır…], ad: dosya adı } */
  // İmza son sayfada tek başına kalmasın: önce satırlar biraz sıkıştırılır, yine sığmazsa son üç satır imzayla birlikte alt sayfaya alınır
  function olustur(veri) {
    let s;
    for (const duzen of [{ ic: 4 }, { ic: 2.6 }, { ic: 4, tasi: 3 }]) { s = ciz(veri, duzen); if (!s.yalniz) break; }
    return new File([pdfYaz(s.sayfalar.map(c => c.join('\n')), { R: window.CIZELGE_YAZI.r, B: window.CIZELGE_YAZI.b }, veri.ad)], `${veri.ad}.pdf`, { type: 'application/pdf' });
  }
  function ciz(veri, duzen) {
    const Y = window.CIZELGE_YAZI, R = Y.r, B = Y.b;
    const sayfalar = []; let c, y, satirSayfa = 0;
    const yeni = () => { c = []; sayfalar.push(c); y = BOY - KENAR; };
    const yaz = (s, x, yy, f, p, renk = '0 0 0') => {
      const h = Array.from(temiz(s, f)).map(k => f.harf[k][0].toString(16).padStart(4, '0')).join('');
      if (h) c.push(`BT /${f === B ? 'B' : 'R'} ${p} Tf ${renk} rg ${n2(x)} ${n2(yy)} Td <${h}> Tj ET`);
    };
    const kutu = (x, yy, w, h, dolgu) => c.push(`${dolgu ? `${dolgu} rg ` : ''}${CIZGI} RG 0.6 w ${n2(x)} ${n2(yy)} ${n2(w)} ${n2(h)} re ${dolgu ? 'B' : 'S'}`);
    const orta = (s, f, p) => (EN - en(temiz(s, f), f, p)) / 2;
    const P = 10, SA = 12.4, IC = duzen.ic;
    const satir = (hucre, f, dolgu) => {
      const m = hucre.map((h, i) => bol(h, f, P, SUTUN[i][1] - 2 * IC));
      let k = 0; const adet = Math.max(1, ...m.map(x => x.length));
      while (k < adet) {
        // Bir sayfaya sığmayacak kadar uzun satır parçalara bölünür, diğerleri bütün hâlinde alt sayfaya geçer
        let sig = Math.floor((y - ALT - 2 * IC) / SA);
        const tamSayfa = Math.floor((BOY - KENAR - ALT - 2 * SA - 4 * IC) / SA);
        if (sig < Math.min(adet - k, tamSayfa)) { yeni(); if (f !== B) baslik(); sig = Math.floor((y - ALT - 2 * IC) / SA); }
        const bu = Math.min(sig, adet - k), h = bu * SA + 2 * IC;
        let x = KENAR;
        m.forEach((l, i) => {
          kutu(x, y - h, SUTUN[i][1], h, dolgu);
          l.slice(k, k + bu).forEach((s, j) => yaz(s, i ? x + IC : x + (SUTUN[0][1] - en(s, f, P)) / 2, y - IC - 9.2 - j * SA, f, P));
          x += SUTUN[i][1];
        });
        y -= h; k += bu; satirSayfa = sayfalar.length;
      }
    };
    const baslik = () => satir(SUTUN.map(s => s[0]), B, GRI);

    yeni();
    y -= 14; yaz('DENETİM SONUÇ ÇİZELGESİ', orta('DENETİM SONUÇ ÇİZELGESİ', B, 14), y, B, 14); y -= 24;
    for (const [e, d] of veri.bilgi) {
      if (!String(d || '').trim()) continue;
      yaz(e, KENAR, y, B, 11);
      for (const s of bol(d, R, 11, EN - 2 * KENAR - 128)) { yaz(s, KENAR + 128, y, R, 11); y -= 14.5; }
    }
    y -= 6; baslik();
    veri.satirlar.forEach((s, i) => {
      if (duzen.tasi && i && i === veri.satirlar.length - duzen.tasi) { yeni(); baslik(); }
      satir([String(i + 1), s.belgeNo, s.ad, s.yer, s.bitti ? s.tarih : 'Denetlenmedi', s.sonuc], R, s.bitti ? YESIL : '');
    });
    if (veri.satirlar.some(s => s.bitti)) {
      if (y - 18 < ALT) yeni();
      y -= 15; c.push(`${YESIL} rg ${CIZGI} RG 0.6 w ${KENAR} ${n2(y - 1.5)} 14 9 re B`);
      yaz('Denetimi biten tesisler', KENAR + 19, y, R, 9);
    }
    const imza = veri.imza.filter(s => String(s || '').trim());
    if (y - 70 - imza.length * 14 < ALT) yeni();
    y -= 40;
    const ix = EN - KENAR - 90;   // imza bloğunun ortası
    imza.forEach((s, i) => { const f = i ? R : B; yaz(s, Math.min(ix - en(temiz(s, f), f, 11) / 2, EN - KENAR - en(temiz(s, f), f, 11)), y, f, 11); y -= 14; });
    yaz('İmza', ix - en('İmza', R, 11) / 2, y, R, 11, '0.4 0.4 0.4');
    sayfalar.forEach((s, i) => { c = s; const t = `${i + 1} / ${sayfalar.length}`; yaz(t, orta(t, R, 9), 26, R, 9, '0.4 0.4 0.4'); });
    return { sayfalar, yalniz: satirSayfa < sayfalar.length };
  }

  /* ---- PDF dosya yapısı ----
     sayfalar: sayfa içeriği (metin) ya da { akis, resim: [resim sırası] }; içerikte resim /I<sıra> adıyla çizilir.
     yazi: { kısa ad: yazı tipi }; resimler: [{ w, h, renk: 1|3, veri: JPEG Blob }]. JPEG olduğu gibi konur, yeniden sıkıştırılmaz. */
  function pdfYaz(sayfalar, yazi, ad, resimler = []) {
    const enc = new TextEncoder(), parca = [], yer = []; let konum = 0;
    const ekle = v => { const u = typeof v === 'string' ? enc.encode(v) : v; parca.push(u); konum += u.size ?? u.length; };
    const nesne = (n, ...ic) => { yer[n] = konum; ekle(`${n} 0 obj\n`); ic.forEach(ekle); ekle('\nendobj\n'); };
    const akis = (n, v, ek = '') => { const u = typeof v === 'string' ? enc.encode(v) : v; nesne(n, `<< /Length ${u.size ?? u.length}${ek} >>\nstream\n`, u, '\nendstream'); };
    const utf16 = s => 'FEFF' + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('');
    ekle('%PDF-1.5\n'); ekle(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 10]));
    const tipler = Object.keys(yazi), ILK = 4 + 5 * tipler.length, RES = ILK + 2 * sayfalar.length;   // 1 katalog, 2 sayfalar, 3 bilgi, sonra yazı tipleri (5'er nesne), sayfalar, resimler
    nesne(1, '<< /Type /Catalog /Pages 2 0 R /Lang (tr-TR) >>');
    nesne(2, `<< /Type /Pages /Count ${sayfalar.length} /Kids [${sayfalar.map((_, i) => `${ILK + 2 * i} 0 R`).join(' ')}] >>`);
    nesne(3, `<< /Title <${utf16(ad)}> >>`);
    Object.entries(yazi).forEach(([k, f], i) => {
      const a = 4 + i * 5, isim = `AAAAA${k}+${f.ad || 'LiberationSerif'}${k === 'B' ? '-Bold' : ''}`;
      const g = Object.entries(f.harf).map(([h, [id, w]]) => [id, w, h]).sort((p, q) => p[0] - q[0]);
      const v = Uint8Array.from(atob(f.veri), h => h.charCodeAt(0));
      nesne(a, `<< /Type /Font /Subtype /Type0 /BaseFont /${isim} /Encoding /Identity-H /DescendantFonts [${a + 1} 0 R] /ToUnicode ${a + 4} 0 R >>`);
      nesne(a + 1, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${isim} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /CIDToGIDMap /Identity /FontDescriptor ${a + 2} 0 R /W [${g.map(([id, w]) => `${id} [${w}]`).join(' ')}] >>`);
      nesne(a + 2, `<< /Type /FontDescriptor /FontName /${isim} /Flags 6 /FontBBox [${f.kutu.join(' ')}] /ItalicAngle 0 /Ascent ${f.ust} /Descent ${f.alt} /CapHeight 660 /StemV ${k === 'B' ? 140 : 80} /FontFile2 ${a + 3} 0 R >>`);
      akis(a + 3, v, ` /Length1 ${v.length}`);
      let cm = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
      const h4 = x => x.toString(16).padStart(4, '0');
      for (let j = 0; j < g.length; j += 100) { const d = g.slice(j, j + 100); cm += `${d.length} beginbfchar\n${d.map(([id, , h]) => `<${h4(id)}> <${h4(h.charCodeAt(0))}>`).join('\n')}\nendbfchar\n`; }
      akis(a + 4, cm + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend');
    });
    sayfalar.forEach((s, i) => {
      const r = s.resim?.length ? ` /XObject << ${s.resim.map(j => `/I${j} ${RES + j} 0 R`).join(' ')} >>` : '';
      nesne(ILK + 2 * i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${EN} ${BOY}] /Resources << /Font << ${tipler.map((k, j) => `/${k} ${4 + 5 * j} 0 R`).join(' ')} >>${r} >> /Contents ${ILK + 2 * i + 1} 0 R >>`);
      akis(ILK + 2 * i + 1, s.akis ?? s);
    });
    resimler.forEach((r, j) => akis(RES + j, r.veri, ` /Type /XObject /Subtype /Image /Width ${r.w} /Height ${r.h} /ColorSpace /Device${r.renk === 1 ? 'Gray' : 'RGB'} /BitsPerComponent 8 /Filter /DCTDecode`));
    const bas = konum, N = yer.length;
    ekle(`xref\n0 ${N}\n0000000000 65535 f \n${Array.from({ length: N - 1 }, (_, i) => String(yer[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${N} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${bas}\n%%EOF\n`);
    return new Blob(parca);
  }
  window.CIZELGE = { olustur, pdfYaz };
})();
