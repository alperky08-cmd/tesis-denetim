'use strict';
/* ---------- Raporu PDF dosyası olarak üretme ----------
   Tarayıcının yazdırma penceresi tek seferde tek PDF verir ve dosyayı uygulamaya bırakmaz; toplu almada her tesisin PDF'i
   burada yazılır. Rapor belgesi (.report, app.js raporHTML) okunur, style.css'teki baskı düzeninin aynısı elle kurulur:
   ölçüler, renkler ve Ayarlar'daki PDF yazısı, boşluğu ve fotoğraf boyutu aynıdır. style.css'te rapor düzeni değişirse
   burası da değişmeli. Fotoğraflar yeniden sıkıştırılmadan konur. Yazı tipi rapor-yazi.js'ten gömülür. */
(() => {
  const MM = 72 / 25.4, SEN = 595.28, SBOY = 841.89, KENAR = 14 * MM, EN = SEN - 2 * KENAR, BOY = SBOY - 2 * KENAR;
  const PX = 0.75;   // 1 px = 0,75 punto
  const DURUM = { saglar: ['2e7d32', 'e7f4e8'], saglamaz: ['c62828', 'fde7e7'], aranmaz: ['64748b', 'eef1f4'], diger: ['b45f06', 'fff1dd'], bos: ['5b7271', 'ffffff'] };
  const MUREKKEP = '16302f', SOLUK = '5b7271', CIZGI = 'd5dae2';
  const n2 = v => +v.toFixed(2);
  const renk = h => [0, 2, 4].map(i => n2(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');
  const F = k => window.RAPOR_YAZI[k ? 'b' : 'r'];
  // Yazı tipinde olmayan karakter: simge/emoji atılır, harf "?" olur (sessizce kaybolmasın)
  const temiz = s => Array.from(s.normalize('NFC')).map(c => F().harf[c] ? c : /\s/u.test(c) ? ' ' : /[\p{Extended_Pictographic}\p{M}\p{Cf}\p{Cc}]/u.test(c) ? '' : '?').join('');
  const en = (s, k, p) => { let t = 0; for (const c of s) t += F(k).harf[c][1]; return t * p / 1000; };

  // JPEG başlığından en, boy ve renk sayısı
  async function jpegOlcu(blob) {
    for (const son of [65536, blob.size]) {
      const v = new DataView(await blob.slice(0, son).arrayBuffer());
      if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) break;
      for (let i = 2; i + 9 < v.byteLength;) {
        if (v.getUint8(i) !== 0xFF) break;
        const m = v.getUint8(i + 1);
        if (m === 0xFF) { i++; continue; }
        if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: v.getUint16(i + 5), w: v.getUint16(i + 7), renk: v.getUint8(i + 9) };
        i += 2 + v.getUint16(i + 2);
      }
    }
    throw new Error('fotoğraf okunamadı');
  }

  /* ---- Rapor ağacından metin blokları ----
     Biçim: { k: kalın, r: renk, p: punto, z: zemin rengi (durum etiketi), koru: satır sonları ve boşluklar korunur }
     Blok: { parca: [{ s, ...biçim }], ust, alt, lh, orta, yasla } */
  const BLOK = /^(DIV|P|UL|OL|LI|H1|H2|H3|TABLE)$/;
  const gizli = el => el.classList.contains('noprint');
  function bicim(el, b, o) {
    const y = { ...b }, c = el.classList;
    if (/^(B|STRONG|TH)$/.test(el.tagName)) y.k = true;
    if (c.contains('muted') || c.contains('tt-d')) y.r = SOLUK;
    if (c.contains('small') || c.contains('ropts')) { y.p = 13 * PX * o.Y; if (c.contains('ropts')) y.r = SOLUK; }
    if (c.contains('tag')) { const d = DURUM[[...c].find(x => DURUM[x])] || DURUM.bos; y.k = true; y.r = d[0]; y.z = d[1]; y.p = 12 * PX * o.Y; }
    if (c.contains('tt-no')) y.k = true;
    if (/--no/.test(el.getAttribute('style') || '')) y.r = DURUM.saglamaz[0];
    if (el.matches('.rkalem li.yok')) { y.k = true; y.r = DURUM.saglamaz[0]; }
    if (el.matches('.rkalem li.var')) y.r = DURUM.saglar[0];
    if (el.matches('.ropts li.on')) { y.k = true; y.r = MUREKKEP; }
    if (el.matches('.n,.gd-print') || /pre/.test(el.style?.whiteSpace || '')) y.koru = true;
    return y;
  }
  function bloklar(el, b, o, ek = {}) {
    const out = []; let bu = null, ust = 0;
    const kapat = () => { if (bu) { out.push(bu); bu = null; } };
    const metin = (s, y) => {
      s = y.koru ? s : s.replace(/[ \t\r\n]+/g, ' ');
      if (!bu) { s = s.replace(/^[ \t\r\n]+/, ''); if (!s) return; bu = { parca: [], ust, alt: 0, lh: 1.45, ...ek }; ust = 0; }
      bu.parca.push({ ...y, s });
    };
    const gez = (n, y) => {
      if (n.nodeType === 3) return metin(n.data, y);
      if (n.nodeType !== 1 || gizli(n)) return;
      if (n.tagName === 'BR') { if (bu) bu.parca.push({ ...y, s: '\n', koru: true }); return; }
      const z = bicim(n, y, o);
      if (!BLOK.test(n.tagName)) { for (const c of n.childNodes) gez(c, z); return; }
      kapat();
      const v = bloklar(n, z, o, ek), A = o.A * PX;
      const u = n.matches('.ropts') ? 6 * A : n.matches('.ropts li') ? 2 * A : /margin-top/.test(n.getAttribute('style') || '') ? 4 * A : 0, alt = n.matches('.ropts li') ? 2 * A : 0;
      if (v.length) { v[0].ust += u; v[v.length - 1].alt += alt; out.push(...v); }
    };
    for (const n of el.childNodes) gez(n, b);
    kapat();
    return out;
  }

  // Bloğu verilen genişlikte satırlara böler: [{ kos: [{ s, x, w, ...biçim }], w, h, son }]
  function satirla(blok, gen, o) {
    const satirlar = []; let kos = [], x = 0, bosluk = null;
    const boy = blok.parca.reduce((m, p) => Math.max(m, p.p), 0) * blok.lh;
    const bitir = son => { satirlar.push({ kos, w: x, h: boy, son }); kos = []; x = 0; bosluk = null; };
    const koy = (s, p, w) => {
      const e = kos[kos.length - 1];
      if (e && e.p0 === p && !p.z) { e.s += s; e.w += w; } else kos.push({ ...p, p0: p, s, x, w });
      x += w;
    };
    for (const p of blok.parca) {
      const pay = p.z ? 7 * PX * o.A : 0;
      for (const [i, sat] of p.s.split('\n').entries()) {
        if (i) bitir(true);
        for (const k of temiz(sat).split(/( +)/)) {
          if (!k) continue;
          if (k[0] === ' ' && !p.z) { if (x) { bosluk = { s: k, p, w: en(k, p.k, p.p) }; } else if (p.koru) koy(k, p, en(k, p.k, p.p)); continue; }
          const w = en(k, p.k, p.p) + 2 * pay, b = bosluk?.w || 0;
          if (x && bosluk && x + b + w > gen + 0.01) bitir(false);
          else if (bosluk) { koy(bosluk.s, bosluk.p, b); bosluk = null; }
          if (x + w <= gen + 0.01) { koy(k, p, w); continue; }
          // Satıra sığmayan uzun sözcük harfinden bölünür
          let s = '', sw = 0;
          for (const h of k) { const e = en(h, p.k, p.p); if ((s || x) && x + sw + e > gen) { if (s) koy(s, p, sw); bitir(false); s = ''; sw = 0; } s += h; sw += e; }
          if (s) koy(s, p, sw + 2 * pay);
        }
      }
    }
    bitir(true);
    return satirlar;
  }

  // rapor: .report öğesi (sayfada olması gerekmez). fotoAl(id): JPEG Blob. ayar: { yazi, aralik, foto } (1 = temel ölçü)
  async function olustur(rapor, { ad, fotoAl, ilerleme, ayar }) {
    const o = { Y: ayar.yazi, A: ayar.aralik }, P = 11 * o.Y, A = o.A * PX;   // P: rapor metninin puntosu, A: 1 px boşluk
    const taban = { k: false, r: MUREKKEP, p: P };
    const ana = (getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().match(/^#([0-9a-f]{6})$/i)?.[1] || '0f4c5c').toLowerCase();
    const sayfalar = [], resimler = []; let c, y;
    const yeniSayfa = () => { c = { l: [], resim: [] }; sayfalar.push(c); y = 0; };
    const Yy = v => n2(SBOY - KENAR - v);   // sayfa üstünden ölçülen yer
    const dolgu = (x, yy, w, h, r) => c.l.push(`${renk(r)} rg ${n2(KENAR + x)} ${Yy(yy + h)} ${n2(w)} ${n2(h)} re f`);
    const cerceve = (x, yy, w, h, r = CIZGI) => c.l.push(`${renk(r)} RG 0.75 w ${n2(KENAR + x)} ${Yy(yy + h)} ${n2(w)} ${n2(h)} re S`);
    function satirCiz(s, x, yy, gen, blok) {
      const x0 = x + (blok.orta ? (gen - s.w) / 2 : 0);
      const bos = blok.yasla && !s.son ? s.kos.reduce((n, k) => n + (k.s.match(/ /g) || []).length, 0) : 0, ek = bos ? (gen - s.w) / bos : 0;
      let kay = 0;
      for (const k of s.kos) {
        const f = F(k.k), pay = k.z ? 7 * PX * o.A : 0, kx = x0 + k.x + kay;
        const orta = yy + s.h / 2, cizgi = orta + (f.ust + f.alt) / 2000 * k.p;   // yazı tabanı satırın ortasına göre
        if (k.z) dolgu(kx, orta - k.p * 0.6 - A, k.w, k.p * 1.2 + 2 * A, k.z);
        const hex = t => `<${Array.from(t).map(h => f.harf[h][0].toString(16).padStart(4, '0')).join('')}>`;
        const tj = ek && k.s.includes(' ') ? `[${k.s.split(/(?<= )/).map(t => hex(t) + (t.endsWith(' ') ? ` ${n2(-ek * 1000 / k.p)}` : '')).join(' ')}] TJ` : `${hex(k.s)} Tj`;
        c.l.push(`BT /${k.k ? 'B' : 'R'} ${n2(k.p)} Tf ${renk(k.r)} rg ${n2(KENAR + kx + pay)} ${Yy(cizgi)} Td ${tj} ET`);
        kay += ek * (k.s.match(/ /g) || []).length;
      }
    }

    /* Birim: sayfada bölünmeyen en küçük parça { h, ust, tut: sonraki birimden ayrılmaz, ciz(y) } */
    const birim = [];
    const metinBirim = (bl, { x = 0, ust = 0, alt = 0, tut = false, zemin, gen = EN - x, icY = 0, icX = 0, cizgi } = {}) => bl.forEach((b, bi) => {
      const st = satirla(b, gen - 2 * icX, o);
      if (zemin || cizgi || tut) {   // başlık: bütün hâlinde
        const h = st.reduce((t, s) => t + s.h, 0) + 2 * icY + (cizgi ? 1.5 : 0);
        birim.push({ ust, h, alt, tut, ciz: yy => { if (zemin) dolgu(x, yy, gen, h, zemin); if (cizgi) dolgu(x, yy + h - 1.5, gen, 1.5, cizgi); let q = yy + (cizgi ? 0 : icY); for (const s of st) { satirCiz(s, x + icX, q, gen - 2 * icX, b); q += s.h; } } });
      } else st.forEach((s, i) => birim.push({ ust: (i ? 0 : b.ust + (bi ? 0 : ust)), h: s.h, alt: i === st.length - 1 ? b.alt + (bi === bl.length - 1 ? alt : 0) : 0, ciz: yy => satirCiz(s, x, yy, gen, b) }));
    });
    const sutunlar = (t, n) => {
      const k = t.classList;
      if (k.contains('all')) { const a = 42 * o.Y, d = 70 * o.Y; return [a, EN - a - d, d]; }
      const w = k.contains('kv') ? [36, 64] : k.contains('sum') ? [68, 16, 16] : k.contains('lsum') ? [52, 12, 12, 12, 12] : k.contains('kapr') ? [36, 31, 33] : Array(n).fill(100 / n);
      return w.map(v => EN * v / 100);
    };
    function tablo(t, ust) {
      const icX = 8 * A, icY = 6 * A, satir = [...t.rows].filter(r => !gizli(r));
      const w = sutunlar(t, satir[0]?.cells.length || 1), say = t.matches('.sum,.lsum');
      satir.forEach((r, ri) => {
        let x = 0;
        const hucre = [...r.cells].map((h, i) => {
          const th = h.tagName === 'TH', etiket = t.classList.contains('kv') && !i, bas = etiket || (t.classList.contains('all') && !i);
          const bl = bloklar(h, bicim(h, { ...taban, k: bas }, o), o, { orta: say && i > 0 });
          const l = []; let yy = 0;
          for (const b of bl) { yy += b.ust; for (const s of satirla(b, w[i] - 2 * icX, o)) { l.push({ s, b, y: yy }); yy += s.h; } yy += b.alt; }
          const o1 = { x, w: w[i], l, h: Math.max(yy, P * 1.45), zemin: th ? 'f2f4f7' : etiket ? 'f8f9fb' : '' };
          x += w[i]; return o1;
        });
        const tamH = Math.max(...hucre.map(h => h.h)), basSatir = [...r.cells].every(h => h.tagName === 'TH') && ri < satir.length - 1;
        // Bir sayfadan uzun satır, satır aralarından bölünür
        const sinir = BOY - 2 * icY, bol = [0];
        if (tamH > sinir) for (;;) {
          const b0 = bol[bol.length - 1]; if (tamH - b0 <= sinir) break;
          let k = b0 + sinir;
          for (let once; once !== k;) { once = k; for (const h of hucre) for (const l of h.l) if (l.y < k - 0.01 && l.y + l.s.h > k + 0.01 && l.y > b0) k = l.y; }
          bol.push(k);
        }
        bol.forEach((b0, k) => {
          const b1 = bol[k + 1] ?? tamH, h = b1 - b0 + 2 * icY;
          birim.push({ ust: ri || k ? 0 : ust, h, alt: 0, tut: basSatir, ciz: yy => {
            for (const u of hucre) { if (u.zemin) dolgu(u.x, yy, u.w, h, u.zemin); cerceve(u.x, yy, u.w, h); }
            for (const u of hucre) for (const l of u.l) if (l.y >= b0 - 0.01 && l.y < b1 - 0.01) satirCiz(l.s, u.x + icX, yy + icY + l.y - b0, u.w - 2 * icX, l.b);
          } });
        });
      });
    }
    let fotoNo = 0, fotoHata = 0;
    async function fotoSatir(el) {
      const l = [];
      for (const img of el.querySelectorAll('img')) {
        try {
          const veri = await fotoAl(img.dataset.pid), j = await jpegOlcu(veri), oran = j.w / j.h;
          const w = Math.min(EN, (EN - 3 * MM) / 2 * ayar.foto, 110 * MM * ayar.foto * oran, 250 * MM * oran);
          resimler.push({ ...j, veri }); l.push({ no: resimler.length - 1, w, h: w / oran });
        } catch (e) { fotoHata++; console.warn('PDF fotoğrafı', img.dataset.pid, e); l.push({ w: 60 * MM, h: 12 * MM }); }
        await ilerleme?.(++fotoNo);
      }
      if (!l.length) return;
      // Uç oranlı fotoğraflar yan yana sığmazsa satır küçülür
      const ara = 3 * MM * (l.length - 1), top = l.reduce((t, f) => t + f.w, 0), k = Math.min(1, (EN - ara) / top);
      for (const f of l) { f.w *= k; f.h *= k; }
      const hs = Math.max(...l.map(f => f.h));
      birim.push({ ust: 1 * MM, h: hs, alt: 2 * MM, ciz: yy => {
        let x = (EN - top * k - ara) / 2;
        for (const f of l) {
          if (f.no == null) satirCiz(satirla({ parca: [{ ...taban, r: DURUM.saglamaz[0], s: '[Fotoğraf okunamadı]' }], lh: 1.45 }, f.w, o)[0], x, yy + 4 * MM, f.w, {});
          else { c.l.push(`q ${n2(f.w)} 0 0 ${n2(f.h)} ${n2(KENAR + x)} ${Yy(yy + f.h)} cm /I${f.no} Do Q`); c.resim.push(f.no); }
          cerceve(x, yy, f.w, f.h);
          x += f.w + 3 * MM;
        }
      } });
    }

    const bas = (el, px, r = ana) => { const v = bloklar(el, { ...taban, k: true, r, p: px * PX * o.Y }, o); return v; };
    async function gez(kok) {
      for (const el of kok.children) {
        if (gizli(el)) continue;
        const k = el.classList;
        if (el.tagName === 'H1') metinBirim(bas(el, 19, MUREKKEP).map(b => ({ ...b, orta: true })), { alt: 4 * A, tut: true });
        else if (k.contains('sub')) metinBirim(bloklar(el, { ...taban, r: SOLUK }, o, { orta: true }), { alt: 16 * A });
        else if (el.tagName === 'H2') metinBirim(bas(el, 16), { ust: 22 * A, alt: 10 * A, icY: 2 * A, tut: true, cizgi: ana });
        else if (k.contains('lh')) metinBirim(bas(el, 15, 'ffffff'), { ust: 18 * A, alt: 4 * A, icY: 6 * A, icX: 10 * A, tut: true, zemin: ana });
        else if (el.tagName === 'H3') metinBirim(bas(el, 14, MUREKKEP), { ust: 14 * A, alt: 6 * A, icY: 5 * A, icX: 8 * A, tut: true, zemin: 'f2f4f7' });
        else if (el.tagName === 'TABLE') tablo(el, k.contains('lsum') ? 10 * A : 0);
        else if (k.contains('rsatir')) await fotoSatir(el);
        else if (k.contains('tutanak')) for (const li of el.children) metinBirim(bloklar(li, taban, o, { yasla: true, lh: 1.55 }), { ust: 2 * A, alt: 11 * A });
        else if (el.tagName === 'P') metinBirim(bloklar(el, bicim(el, taban, o), o), { ust: P * 0.8, alt: P * 0.8 });
        else if (k.contains('gd-print')) metinBirim(bloklar(el, bicim(el, taban, o), o));
        else if (k.contains('sign')) for (const d of el.children) {
          const s = d.querySelector('span'), t = d.firstChild.textContent.trim(), kp = 12 * PX * o.Y, h = 50 * PX + P * 1.45 + 4 * PX + kp * 1.45;
          birim.push({ ust: 12, h, alt: 0, ciz: yy => {
            const yaz = (m, r, p, q) => { const b = { parca: [{ ...taban, r, p, s: m }], lh: 1.45, orta: true }; satirCiz(satirla(b, EN, o)[0], 0, yy + q, EN, b); };
            yaz(t, MUREKKEP, P, 50 * PX); if (s) yaz(s.textContent, SOLUK, kp, 54 * PX + P * 1.45);
            dolgu(0, yy + h - 0.75, EN, 0.75, '999999');
          } });
        }
        else if (el.children.length) await gez(el);
        else metinBirim(bloklar(el, bicim(el, taban, o), o));
      }
    }
    await gez(rapor);

    // Sayfalara yerleştirme: başlık, kendinden sonraki ilk satırla birlikte durur; boşluklar CSS'teki gibi üst üste binmez
    yeniSayfa();
    let onceki = 0;
    birim.forEach((b, i) => {
      let ihtiyac = 0;
      for (let j = i, a = onceki; j < birim.length; j++) { ihtiyac += (j > i || y ? Math.max(a, birim[j].ust) : 0) + birim[j].h; a = birim[j].alt; if (!birim[j].tut) break; }
      if (y && y + ihtiyac > BOY + 0.5 && (ihtiyac <= BOY || y + Math.max(onceki, b.ust) + b.h > BOY + 0.5)) yeniSayfa();
      if (y) y += Math.max(onceki, b.ust);
      b.ciz(y); y += b.h; onceki = b.alt;
    });
    const blob = CIZELGE.pdfYaz(sayfalar.map(s => ({ akis: s.l.join('\n'), resim: s.resim })), { R: F(false), B: F(true) }, ad, resimler);
    return { file: new File([blob], `${ad}.pdf`, { type: 'application/pdf' }), fotoHata };
  }
  window.RAPOR_PDF = { olustur };
})();
