'use strict';
/* ---------- Raporu Word (.docx) olarak üretme ----------
   Ekrandaki rapor (.report) okunup Word paragraflarına, tablolarına ve resimlerine çevrilir; böylece
   raporda yapılan her değişiklik Word'e de kendiliğinden yansır. Yalnız ekranda görünen düğmeler (.noprint)
   alınmaz. Her şey telefonda, internetsiz çalışır; ek kütüphane gerekmez. */
(() => {
  const GENISLIK = 9638;                    // A4, 2 cm kenar boşluğu (twip)
  const HUCRE_PAY = 90;                     // hücrenin sağ ve sol iç boşluğu (twip)
  const EMU = 360000;                       // 1 cm
  const RENK = { saglar: '2E7D32', saglamaz: 'C62828', aranmaz: '64748B', diger: 'B45F06' };
  const x = s => String(s).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- ZIP (sıkıştırmasız; fotoğraflar zaten sıkışık) ---- */
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  class Zip {
    constructor() { this.parca = []; this.dizin = []; this.konum = 0; }
    ekle(ad, veri) {
      const u = typeof veri === 'string' ? new TextEncoder().encode(veri) : veri, n = new TextEncoder().encode(ad);
      const ortak = new DataView(new ArrayBuffer(26));
      ortak.setUint16(0, 20, true); ortak.setUint16(2, 0x0800, true); ortak.setUint16(8, 0x21, true);   // tarih: 1.1.1980
      ortak.setUint32(10, crc32(u), true); ortak.setUint32(14, u.length, true); ortak.setUint32(18, u.length, true); ortak.setUint16(22, n.length, true);
      const o = new Uint8Array(ortak.buffer);
      this.parca.push(new Blob([new Uint8Array([0x50, 0x4b, 3, 4]), o, n, u]));
      const son = new DataView(new ArrayBuffer(14)); son.setUint32(10, this.konum, true);
      this.dizin.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), o, new Uint8Array(son.buffer), n);
      this.konum += 30 + n.length + u.length; this.adet = (this.adet || 0) + 1;
    }
    bitir(ad, tur) {
      const d = new Blob(this.dizin), e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.adet, true); e.setUint16(10, this.adet, true);
      e.setUint32(12, d.size, true); e.setUint32(16, this.konum, true);
      return new File([...this.parca, d, new Uint8Array(e.buffer)], ad, { type: tur });
    }
  }

  /* ---- Metin parçaları ---- */
  const kos = (metin, b) => {
    const p = (b.kalin ? '<w:b/>' : '') + (b.renk ? `<w:color w:val="${b.renk}"/>` : '') + (b.boy ? `<w:sz w:val="${b.boy}"/>` : '');
    return metin.split('\n').map((t, i) => `<w:r>${p ? `<w:rPr>${p}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`).join('');
  };
  const par = (ic, o = {}) => `<w:p><w:pPr>${o.stil ? `<w:pStyle w:val="${o.stil}"/>` : ''}${o.tut ? '<w:keepNext/>' : ''}${o.ara != null ? `<w:spacing w:before="0" w:after="${o.ara}"/>` : ''}${o.orta ? '<w:jc w:val="center"/>' : ''}</w:pPr>${ic}</w:p>`;
  const BLOK = new Set(['DIV', 'P', 'UL', 'OL', 'LI', 'TABLE', 'H1', 'H2', 'H3', 'IMG']);
  const korunur = el => el.matches('.n,.gd-print') || /pre/.test(el.style?.whiteSpace || '');
  function bicimle(el, b) {
    const y = { ...b };
    if (/^(B|STRONG|TH)$/.test(el.tagName)) y.kalin = true;
    if (el.classList.contains('muted') || el.classList.contains('tt-d')) y.renk = '5B7271';
    if (el.classList.contains('tag')) { y.kalin = true; y.renk = RENK[[...el.classList].find(c => RENK[c])] || y.renk; }
    if (/--no/.test(el.getAttribute('style') || '')) y.renk = RENK.saglamaz;
    if (el.matches('.rkalem li.yok')) { y.kalin = true; y.renk = RENK.saglamaz; }
    if (el.matches('.rkalem li.var')) y.renk = RENK.saglar;
    if (el.matches('.ropts li.on')) y.kalin = true;
    if (korunur(el)) y.koru = true;
    return y;
  }

  /* ---- Rapor ağacını dolaşma ---- */
  async function bloklar(el, b, c) {
    const out = [], hucre = c.hucre; let satir = '', dolu = false;
    const kapat = o => { if (dolu) out.push(par(satir, { ara: hucre ? 0 : 80, ...o })); satir = ''; dolu = false; };
    const gez = async (n, bb) => {
      if (n.nodeType === 3) {
        let t = bb.koru ? n.data : n.data.replace(/\s+/g, ' ');
        if (!dolu) t = t.replace(/^\s+/, '');
        if (!t || (!t.trim() && !dolu)) return;
        satir += kos(t, bb); dolu = true; return;
      }
      if (n.nodeType !== 1 || n.classList.contains('noprint')) return;
      if (n.tagName === 'BR') { if (dolu) satir += '<w:r><w:br/></w:r>'; return; }
      if (!BLOK.has(n.tagName)) { const y = bicimle(n, bb); for (const k of n.childNodes) await gez(k, y); if (n.classList.contains('tt-no')) satir += kos(' ', {}); return; }
      kapat();
      out.push(...await blok(n, bb, c));
    };
    for (const n of el.childNodes) await gez(n, b);
    kapat();
    return out;
  }
  const duz = el => el.textContent.replace(/\s+/g, ' ').trim();
  async function blok(el, b, c) {
    if (el.tagName === 'H1') return [par(kos(duz(el), {}), { stil: 'Title' })];
    if (el.tagName === 'H2') return [par(kos(duz(el), {}), { stil: 'Heading1' })];
    if (el.classList.contains('lh')) return [par(kos(duz(el), {}), { stil: 'Heading2' })];
    if (el.tagName === 'H3') return [par(kos(duz(el), {}), { stil: 'Heading3' })];
    if (el.classList.contains('sub')) return (await bloklar(el, { renk: '5B7271' }, c)).map(p => p.replace('</w:pPr>', '<w:jc w:val="center"/></w:pPr>'));
    if (el.classList.contains('sign')) return [par('', { ara: 900 }), ...[...el.children].map(d => { const s = d.querySelector('span'), t = duz(d).replace(s ? s.textContent : '', '').trim(); return par(kos(t, { kalin: true }), { orta: true, ara: 40 }) + par(kos(s ? s.textContent : '', { renk: '5B7271' }), { orta: true }); })];
    if (el.tagName === 'IMG') return [par(await resim(el, c), { orta: true, ara: 160 })];
    // Yan yana fotoğraflar tek paragrafta, aralarında yaklaşık 3 mm boşluk (bölünmez boşluk: telefon önizlemesi tek boşluğa indirmesin)
    if (el.classList.contains('rsatir')) { const r = []; for (const i of el.querySelectorAll('img')) r.push(await resim(i, c)); return [par(r.join(kos('\u00A0 \u00A0', { boy: 22 })), { orta: true, ara: 160 })]; }
    if (el.tagName === 'TABLE') return [await tablo(el, c)];
    return bloklar(el, bicimle(el, b), c);
  }
  function oranlar(t, n) {
    const o = t.classList.contains('all') ? [9, 74, 17] : t.classList.contains('kv') ? [34, 66] : t.classList.contains('sum') ? [64, 18, 18] : t.classList.contains('lsum') ? [44, 14, 14, 14, 14] : t.classList.contains('kapr') ? [38, 34, 28] : Array(n).fill(100 / n);
    return o.map(v => Math.round(GENISLIK * v / 100));
  }
  /* iPhone'un dosya önizlemesi sütun genişliklerini uygulamıyor, sütunu içindeki yazı kadar daraltıyor; bu yüzden Durum
     sütunu tablodan tabloya kayıyordu. Her tablonun ilk satırındaki hücrelere, sütun genişliğinde ve 1 punto yüksekliğinde
     saydam bir resim konur: içerik sütunu doldurur, bütün tablolar hizalı kalır. Word'de görünmez. */
  const SAYDAM = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNgAAIAAAUAAen63NgAAAAASUVORK5CYII=';
  // graphicFrameLocks / picLocks: Word'de köşeden çekince en boy oranı korunur
  const cizim = (rel, id, ad, cx, cy) => `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${ad}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${ad}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1" noChangeArrowheads="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  const genislet = (tw, c) => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>${cizim('rS1', 100000 + (c.bosluk.n = c.bosluk.n + 1), 'Sütun genişliği', (tw - 2 * HUCRE_PAY) * 635, 6350)}</w:p>`;
  async function tablo(t, c) {
    const rows = [...t.rows].filter(r => !r.classList.contains('noprint')); if (!rows.length) return '';
    const w = oranlar(t, rows[0].cells.length);
    let h = `<w:tbl><w:tblPr><w:tblW w:w="${w.reduce((a, v) => a + v, 0)}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="B8C4C4"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="${HUCRE_PAY}" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="${HUCRE_PAY}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(v => `<w:gridCol w:w="${v}"/>`).join('')}</w:tblGrid>`;
    for (const [ri, r] of rows.entries()) {
      const hepsiTh = [...r.cells].every(k => k.tagName === 'TH');
      h += `<w:tr><w:trPr><w:cantSplit/>${hepsiTh && !ri ? '<w:tblHeader/>' : ''}</w:trPr>`;
      for (const [i, k] of [...r.cells].entries()) {
        const bas = k.tagName === 'TH' || (t.classList.contains('kv') && !i) || (t.classList.contains('all') && !i);
        const ic = await bloklar(k, bicimle(k, { kalin: bas }), { ...c, hucre: true });
        h += `<w:tc><w:tcPr><w:tcW w:w="${w[i]}" w:type="dxa"/>${k.tagName === 'TH' || (t.classList.contains('kv') && !i) ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF2F2"/>' : ''}</w:tcPr>${ic.join('') || par('', { ara: 0 })}${ri ? '' : genislet(w[i], c)}</w:tc>`;
      }
      h += '</w:tr>';
    }
    return h + '</w:tbl>';
  }
  /* JPEG başlığından en ve boy; resmi açmadan okunur */
  function jpegOlcu(u) {
    if (u[0] !== 0xFF || u[1] !== 0xD8) return null;
    for (let i = 2; i + 9 < u.length;) {
      if (u[i] !== 0xFF) return null;
      const m = u[i + 1]; if (m === 0xFF) { i++; continue; }
      if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return { h: u[i + 5] << 8 | u[i + 6], w: u[i + 7] << 8 | u[i + 8], renk: u[i + 9] };
      i += 2 + (u[i + 2] << 8 | u[i + 3]);
    }
    return null;
  }
  /* Word "Resim Olarak Kaydet"te fotoğrafı belgede göründüğü ölçüye küçültebiliyor. JPEG'in çözünürlük bilgisi (dpi) belgedeki
     boyuta denk yazılır ki fotoğraf Word'de %100 ölçekte sayılsın. Görüntü verisi değişmez. */
  function dpiYaz(u, dpi) {
    const jfif = u[2] === 0xFF && u[3] === 0xE0 && String.fromCharCode(...u.slice(6, 10)) === 'JFIF';
    const bas = [0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0];
    if (!jfif) { const y = new Uint8Array(u.length + bas.length); y.set(u.slice(0, 2)); y.set(bas, 2); y.set(u.slice(2), 2 + bas.length); return y; }
    const y = u.slice(); y[13] = 1; y[14] = y[16] = dpi >> 8; y[15] = y[17] = dpi & 255; return y;
  }
  // c.fotoAl(id): fotoğrafın JPEG'i, Blob (app.js raporFoto); burada yeniden sıkıştırılmaz
  async function resim(img, c) {
    let u, o;
    try { u = new Uint8Array(await (await c.fotoAl(img.dataset.pid)).arrayBuffer()); o = jpegOlcu(u); } catch (e) { console.warn('Word fotoğrafı', img.dataset.pid, e); }
    if (!o || !o.w || !o.h) return kos('[Fotoğraf okunamadı]', { renk: RENK.saglamaz });
    const oran = o.w / o.h, n = ++c.foto.n;
    // %100: en fazla 8,3 x 11 cm, yani satırda 2, sayfada 4 fotoğraf
    const wc = Math.min(16.9, 8.3 * c.fotoOran, Math.min(24, 11 * c.fotoOran) * oran), hc = wc / oran;
    const cx = Math.round(wc * EMU), cy = Math.round(hc * EMU);
    c.zip.ekle(`word/media/foto${n}.jpg`, dpiYaz(u, Math.min(65535, Math.max(1, Math.round(o.w / (wc / 2.54))))));
    c.ilerleme?.(n);
    return cizim(`rF${n}`, n, `Fotoğraf ${n}`, cx, cy);
  }

  const YAZI = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>';
  const stil = (id, ad, ppr, rpr) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${ad}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  const stiller = renk => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr>${YAZI}<w:sz w:val="22"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>` +
    stil('Title', 'Title', '<w:spacing w:after="80"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="30"/>') +
    stil('Heading1', 'heading 1', `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="1" w:color="${renk}"/></w:pBdr><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="0"/>`, `<w:b/><w:color w:val="${renk}"/><w:sz w:val="26"/>`) +
    stil('Heading2', 'heading 2', `<w:keepNext/><w:shd w:val="clear" w:color="auto" w:fill="${renk}"/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>`, '<w:b/><w:color w:val="FFFFFF"/><w:sz w:val="24"/>') +
    stil('Heading3', 'heading 3', '<w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="2"/>', '<w:b/><w:sz w:val="22"/>') + '</w:styles>';

  // rapor: ekrandaki .report öğesi; fotoOran: 1 = en fazla 11 cm yükseklik
  async function olustur(rapor, { ad, fotoAl, fotoOran = 1, ilerleme } = {}) {
    const zip = new Zip(), foto = { n: 0 };
    const parcalar = await bloklar(rapor, {}, { zip, foto, fotoAl, fotoOran, ilerleme, bosluk: { n: 0 } });
    let govde = '', onceki = false;
    for (const p of parcalar) { const t = p.startsWith('<w:tbl>'); if (t && onceki) govde += par('', { ara: 0 }); govde += p; onceki = t; }   // yan yana iki tablo Word'de birleşmesin
    const renk = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().replace('#', '').toUpperCase() || '0F4C5C';
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
    zip.ekle('[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>`);
    zip.ekle('_rels/.rels', `${X}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`);
    zip.ekle('word/_rels/document.xml.rels', `${X}<Relationships xmlns="${PR}"><Relationship Id="rS" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rA" Type="${R}/settings" Target="settings.xml"/><Relationship Id="rS1" Type="${R}/image" Target="media/bosluk.png"/>${Array.from({ length: foto.n }, (_, i) => `<Relationship Id="rF${i + 1}" Type="${R}/image" Target="media/foto${i + 1}.jpg"/>`).join('')}</Relationships>`);
    zip.ekle('word/styles.xml', stiller(renk));
    // Belge Word'de kaydedilince fotoğraflar kendiliğinden küçültülmesin
    zip.ekle('word/settings.xml', `${X}<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:doNotAutoCompressPictures/></w:settings>`);
    zip.ekle('word/media/bosluk.png', Uint8Array.from(atob(SAYDAM), k => k.charCodeAt(0)));
    zip.ekle('word/document.xml', `${X}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${govde}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`);
    return zip.bitir(ad, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }
  window.WORD = { olustur, jpegOlcu };
})();
