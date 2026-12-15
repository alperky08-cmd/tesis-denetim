'use strict';
/* ---------- Eksik husus denetimi: Word (.docx) okuyucu ve madde ayıklayıcı ----------
   Her şey telefonda, internetsiz çalışır; dosya hiçbir yere gönderilmez.
   .docx bir ZIP arşividir: word/document.xml (metin) ve word/numbering.xml (Word'ün otomatik
   numaralandırması) tarayıcının kendi DecompressionStream'i ile açılır, ek kütüphane gerekmez. */
(() => {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

  /* ZIP: merkezi dizinden istenen dosyayı bulup açar */
  async function zipOku(buf, adlar) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Dosya bir Word (.docx) belgesi değil.');
    const n = v.getUint16(eocd + 10, true);
    let p = v.getUint32(eocd + 16, true);
    const out = {}, dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true);
      const adL = v.getUint16(p + 28, true), ekL = v.getUint16(p + 30, true), yL = v.getUint16(p + 32, true);
      const yerel = v.getUint32(p + 42, true);
      const ad = dec.decode(u8.subarray(p + 46, p + 46 + adL));
      p += 46 + adL + ekL + yL;
      if (!adlar.includes(ad)) continue;
      const bas = yerel + 30 + v.getUint16(yerel + 26, true) + v.getUint16(yerel + 28, true);
      const veri = u8.subarray(bas, bas + boy);
      if (yontem === 0) { out[ad] = dec.decode(veri); continue; }
      if (yontem !== 8) throw new Error('Desteklenmeyen sıkıştırma.');
      if (typeof DecompressionStream === 'undefined') throw new Error('Bu tarayıcı Word dosyasını açamıyor. Telefonu güncelleyin ya da metni kopyalayıp “Metni yapıştır” ile ekleyin.');
      const s = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out[ad] = await new Response(s).text();
    }
    return out;
  }

  /* Word'ün otomatik numarası (1-, a) gibi) metinde yazmaz; numbering.xml'den yeniden üretilir */
  const harf = (n, buyuk) => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + n % 26) + s; n = Math.floor(n / 26); } return buyuk ? s.toUpperCase() : s; };
  const roma = n => { let s = ''; for (const [d, r] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= d) { s += r; n -= d; } return s; };
  function bicim(n, fmt) {
    if (fmt === 'lowerLetter') return harf(n); if (fmt === 'upperLetter') return harf(n, true);
    if (fmt === 'lowerRoman') return roma(n); if (fmt === 'upperRoman') return roma(n).toUpperCase();
    if (fmt === 'bullet' || fmt === 'none') return ''; return String(n);
  }
  const at = (el, ad) => el?.getAttributeNS(W, ad) ?? el?.getAttribute('w:' + ad);
  const ilk = (el, ad) => el?.getElementsByTagNameNS(W, ad)[0];
  function numaraTanimlari(xml) {
    if (!xml) return null;
    const d = new DOMParser().parseFromString(xml, 'application/xml');
    const soyut = {};
    for (const a of d.getElementsByTagNameNS(W, 'abstractNum')) {
      const lv = {};
      for (const l of a.getElementsByTagNameNS(W, 'lvl')) lv[at(l, 'ilvl')] = { fmt: at(ilk(l, 'numFmt'), 'val') || 'decimal', metin: at(ilk(l, 'lvlText'), 'val') ?? '', bas: +(at(ilk(l, 'start'), 'val') ?? 1) };
      soyut[at(a, 'abstractNumId')] = lv;
    }
    const num = {};
    for (const n of d.getElementsByTagNameNS(W, 'num')) num[at(n, 'numId')] = { soyut: at(ilk(n, 'abstractNumId'), 'val') };
    return { soyut, num };
  }

  // document.xml → satırlar (paragraflar); otomatik numaralar metnin başına eklenir
  // Biçem (stil) üzerinden gelen numaralandırma: ör. "Liste Numarası" biçemi
  function bicemNumaralari(xml) {
    const out = {};
    if (!xml) return out;
    const d = new DOMParser().parseFromString(xml, 'application/xml');
    for (const st of d.getElementsByTagNameNS(W, 'style')) {
      const np = ilk(ilk(st, 'pPr'), 'numPr');
      if (np) out[at(st, 'styleId')] = { numId: at(ilk(np, 'numId'), 'val'), ilvl: at(ilk(np, 'ilvl'), 'val') };
    }
    return out;
  }
  function paragraflar(docXml, numXml, stilXml) {
    const d = new DOMParser().parseFromString(docXml, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new Error('Word belgesi okunamadı.');
    const nt = numaraTanimlari(numXml), say = {}, bn = bicemNumaralari(stilXml);
    const govde = ilk(d, 'body') || d;
    const out = [];
    for (const p of govde.getElementsByTagNameNS(W, 'p')) {
      let t = '';
      const yuru = el => {
        for (const c of el.childNodes) {
          if (c.nodeType !== 1) continue;
          const ln = c.localName;
          if (ln === 'pPr' || ln === 'rPr' || ln === 'del' || ln === 'instrText' || ln === 'fldChar') continue;
          if (ln === 't') t += c.textContent;
          else if (ln === 'tab') t += ' ';
          else if (ln === 'br' || ln === 'cr') t += '\n';
          else if (ln !== 'p') yuru(c);
        }
      };
      yuru(p);
      const ppr = ilk(p, 'pPr'), np = ilk(ppr, 'numPr'), sb = bn[at(ilk(ppr, 'pStyle'), 'val')];
      if ((np || sb) && nt) {
        const id = at(ilk(np, 'numId'), 'val') ?? sb?.numId, sev = +(at(ilk(np, 'ilvl'), 'val') ?? sb?.ilvl ?? 0);
        const tanim = nt.soyut[nt.num[id]?.soyut];
        if (id && id !== '0' && tanim?.[sev]) {
          const c = say[id] ||= [];
          for (let k = 0; k <= sev; k++) if (c[k] == null) c[k] = (tanim[k]?.bas ?? 1) - 1;
          c[sev]++; c.length = sev + 1;
          const on = tanim[sev].metin.replace(/%(\d)/g, (_, k) => bicim(c[k - 1] ?? 1, tanim[k - 1]?.fmt));
          if (on.trim()) t = on + ' ' + t;
        }
      }
      for (const s of t.split('\n')) out.push(s);
    }
    return out;
  }

  async function docxSatirlar(file) {
    if (/\.doc$/i.test(file.name)) throw new Error('Eski “.doc” biçimi okunamıyor. Word\'de “Farklı kaydet → Word Belgesi (.docx)” ile kaydedip yeniden seçin.');
    if (/\.pdf$/i.test(file.name)) throw new Error('PDF okunamıyor. Raporu Word (.docx) olarak yükleyin ya da metnini “Metni yapıştır” ile ekleyin.');
    if (/\.txt$/i.test(file.name)) return (await file.text()).split(/\r?\n/);
    const z = await zipOku(await file.arrayBuffer(), ['word/document.xml', 'word/numbering.xml', 'word/styles.xml']);
    if (!z['word/document.xml']) throw new Error('Dosya bir Word (.docx) belgesi değil.');
    return paragraflar(z['word/document.xml'], z['word/numbering.xml'], z['word/styles.xml']);
  }

  /* Satırlardan başlık bilgileri ve maddeler
     "1- …" üst madde; "a) …" alt madde (üst maddenin "Tesiste;" gibi giriş cümlesi ust alanına);
     işaretsiz satır bir önceki maddenin devamıdır. "Hususları tespit edilmiştir." gibi kapanış atılır. */
  const TARIH = /(\d{1,2})[./](\d{1,2})[./](\d{4})/;
  const H = '[a-zçğıöşüâîû]*';
  const KAPANIS = new RegExp(`^(yukarıda${H}\\s+)?(belirtilen\\s+)?(husus|eksiklik)${H}\\s+tespit\\s+edil(miştir|mişti)\\.?$`, 'i');
  const UST = /^(\d{1,3})\s*(?:[-–—)]|\.(?!\d))\s*(.*)$/;
  const ALT = /^([a-zçğıöşü])\s*[)\-–]\s*(.*)$/i;
  const temiz = s => s.replace(/\s+/g, ' ').trim();
  const sonuTemiz = s => s.replace(/[\s,;]+$/, '');
  const tarihStr = m => `${m[1].padStart(2, '0')}.${m[2].padStart(2, '0')}.${m[3]}`;

  function ayikla(hamSatirlar) {
    const satirlar = hamSatirlar.map(temiz).filter(Boolean);
    const bas = [], maddeler = [], uyarilar = [];
    let ust = null, son = null;
    for (const s of satirlar) {
      if (KAPANIS.test(s)) { son = null; continue; }
      const u = s.match(UST), a = !u && ust && s.match(ALT);
      if (u) {
        ust = { no: u[1], text: u[2], alt: [] }; maddeler.push(ust); son = ust;
      } else if (a) {
        son = { harf: a[1].toLocaleLowerCase('tr'), text: a[2] }; ust.alt.push(son);
      } else if (son) son.text += (son.text ? ' ' : '') + s;
      else if (!maddeler.length) bas.push(s);
    }
    // Başlık: tarih ve sayı ("23.10.2026 tarihli ve E-… sayılı"), tesis adı ve sınıfı
    const basMetin = bas.join('\n');
    let tarih = '', sayi = '';
    const ts = basMetin.match(/(\d{1,2}[./]\d{1,2}[./]\d{4})\s*tarihli\s*(?:ve\s*)?(.+?)\s*sayılı/i);
    if (ts) { tarih = tarihStr(ts[1].match(TARIH)); sayi = temiz(ts[2]).replace(/^(ve|no|sayı)\s*:?\s*/i, ''); }
    else {
      const t2 = basMetin.match(TARIH); if (t2) tarih = tarihStr(t2);
      const s2 = basMetin.match(/\b[A-Z]-\d[\w-]*\d\b/); if (s2) sayi = s2[0];
    }
    const adSatir = bas.find(x => !/tarihli|sayılı|denetim raporu/i.test(x)) || '';
    let ad = adSatir.replace(TARIH, '').replace(/[\s\-–]+$/, '').trim(), sinif = '';
    const pm = ad.match(/^(.*?)[\s\-–]*\(([^)]+)\)\s*$/);
    if (pm) { ad = pm[1].trim(); sinif = pm[2].trim(); }
    if (!tarih) uyarilar.push('Önceki denetimin tarihi bulunamadı, elle yazın.');
    if (!sayi) uyarilar.push('Önceki denetimin sayısı bulunamadı, elle yazın.');

    // Düz madde listesi; tekrarlanan numaralar kaybolmaz, ayırt edilip uyarılır
    const items = [], gorulen = {};
    const ekle = (no, text, ustMetin) => {
      let n = no;
      if (gorulen[no]) { n = `${no} (${++gorulen[no]})`; uyarilar.push(`“${no}” numarası dosyada birden fazla geçiyor. Hiçbiri atlanmadı; ikincisi “${n}” olarak alındı, isterseniz numarayı düzeltin.`); }
      else gorulen[no] = 1;
      items.push({ no: n, text: sonuTemiz(text), ...(ustMetin ? { ust: ustMetin } : {}) });
    };
    for (const m of maddeler) {
      if (!m.alt.length) { ekle(m.no, m.text); continue; }
      const giris = sonuTemiz(m.text);
      // Giriş cümlesi kısa değilse ("Tesiste;" gibi değil) ayrı madde olarak da korunur
      if (giris.length > 60) ekle(m.no, giris);
      for (const a of m.alt) ekle(`${m.no}-${a.harf}`, a.text, giris.length <= 60 ? giris.replace(/[;:]$/, '') : '');
    }
    if (!items.length) {
      // Numarasız yazılmışsa: "… sayılı" satırından sonraki her paragraf bir madde
      const i0 = satirlar.findIndex(x => /tarihli|sayılı/i.test(x));
      const govde = satirlar.slice(i0 + 1).filter(x => !KAPANIS.test(x) && !/^tesiste[;:,]?$/i.test(x));
      if (i0 >= 0 && govde.length) {
        govde.forEach((x, n) => items.push({ no: String(n + 1), text: sonuTemiz(x) }));
        uyarilar.push('Dosyada madde numarası bulunamadı; her paragraf sırayla ayrı madde olarak alındı. Numaraları kontrol edin.');
      }
    }
    if (!items.length) uyarilar.push('Dosyada “1-”, “2-”, “a)” biçiminde madde bulunamadı. Maddeleri aşağıya elle ekleyin.');
    return { ad, sinif, tarih, sayi, items, uyarilar };
  }

  window.EKSIK = { docxSatirlar, ayikla };
})();
