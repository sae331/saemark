/* saemark document extraction: typed text, Word, PDF (text or scanned) and photos.
   Text is always put in front of the student to check before marking. */
const EXTRACT = (() => {
 const LIMIT_MB = 25, MAX_PDF_PAGES = 40, MAX_OCR_PAGES = 10, MAX_IMAGES = 10;
 const CDN = { pdf: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', pdfWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js', mammoth: 'https://cdn.jsdelivr.net/npm/mammoth@1.13.1/mammoth.browser.min.js' };
 const loaded = {};
 const load = src => loaded[src] || (loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('Could not load the document reader. Check your connection.')) }; document.head.append(s) }));
 const err = m => Object.assign(new Error(m), { code: 'extract' });
 const kind = f => { const n = (f.name || '').toLowerCase(), t = f.type || '';
  if (t.startsWith('image/') || /\.(png|jpe?g|gif|webp|heic)$/.test(n)) return 'image';
  if (t === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (/officedocument\.wordprocessingml/.test(t) || n.endsWith('.docx')) return 'docx';
  if (t.startsWith('text/') || /\.(txt|md|rtf)$/.test(n)) return 'text';
  if (n.endsWith('.doc')) return 'doc'; return 'other' };
 const PROMPTS = {
  answer: `Transcribe this handwritten or printed exam answer exactly as written, keeping the student's own words, spelling, accents and paragraph breaks (blank line between paragraphs). Do not correct errors or add anything. Write maths in plain text (x^2, sqrt(), integral from a to b of ...), one step per line. Describe any diagram in one bracketed line, e.g. [Diagram: supply and demand, supply shifts left, new equilibrium at higher price, axes labelled P and Q]. Mark any word you cannot read as [?]. Output only the transcription.`,
  question: `Transcribe the exam question(s) on this page exactly, including the mark allocation in brackets, any extracts, sources or scenario text, and question numbers. Output only the transcription.`,
  scheme: `Transcribe this mark scheme page exactly, keeping its structure: question numbers, mark allocations, "Marks for this question: AO1 = ..." lines, level tables (one line per level, e.g. "4 13-16 descriptor..."), marking points such as M1/A1/B1 one per line, and indicative content. Output only the transcription.`
 };
 async function ocr(blobs, purpose, getS) {
  const s = await getS(); if (!s) throw err('Reading photos needs an AI connection (Connect AI) or saemark open in Claude.');
  try { const lim = await s.limits?.(); if (lim && !lim.images) throw err('Reading photos isn\'t available here.') } catch (e) { if (e.code === 'extract') throw e }
  const parts = []; for (let i = 0; i < blobs.length; i += 4) { const r = await s(PROMPTS[purpose] + (blobs.length > 4 ? ` These are pages ${i + 1}-${Math.min(i + 4, blobs.length)} of ${blobs.length}, in order.` : ''), { images: blobs.slice(i, i + 4), modelTier: 'default', cache: false }); parts.push(String(r.text || '').trim()) }
  return parts.join('\n\n');
 }
 async function pdfText(buf) {
  await load(CDN.pdfWorker); await load(CDN.pdf); const lib = window.pdfjsLib; if (!lib) throw err('PDF reader failed to start.');
  lib.GlobalWorkerOptions.workerSrc = CDN.pdfWorker;
  const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise; const n = Math.min(doc.numPages, MAX_PDF_PAGES); const pages = [];
  for (let i = 1; i <= n; i++) { const pg = await doc.getPage(i); const tc = await pg.getTextContent(); let out = '', lastY = null, lastH = 12;
   for (const it of tc.items) { if (!('str' in it)) continue; const y = it.transform[5], h = Math.abs(it.transform[3]) || lastH;
    if (lastY != null && Math.abs(y - lastY) > 1) out += Math.abs(lastY - y) > h * 1.8 ? '\n\n' : '\n'; else if (out && !/\s$/.test(out) && it.str && !/^\s/.test(it.str)) out += ' ';
    out += it.str; lastY = y; lastH = h; if (it.hasEOL) { lastY = y } }
   pages.push(out.trim()) }
  return { doc, pages, total: doc.numPages };
 }
 async function pdfImages(doc, n) { const blobs = []; for (let i = 1; i <= n; i++) { const pg = await doc.getPage(i); const vp = pg.getViewport({ scale: 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; blobs.push(await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85))) } return blobs }
 async function extract(files, { purpose = 'answer', getS, onStatus = () => {} } = {}) {
  files = [...files]; if (!files.length) throw err('No file chosen.');
  const warnings = []; const images = []; const texts = []; let method = [];
  for (const f of files) { if (f.size > LIMIT_MB * 1048576) throw err(`${f.name} is larger than ${LIMIT_MB} MB.`);
   const k = kind(f);
   if (k === 'doc') throw err(`${f.name} is an old .doc file. Save it as .docx or PDF and try again.`);
   if (k === 'other') throw err(`${f.name} isn't a supported file. Use a PDF, Word (.docx), text file or photo.`);
   if (k === 'image') { images.push(f); continue }
   if (k === 'text') { texts.push(await f.text()); method.push('text'); continue }
   if (k === 'docx') { onStatus('Reading the Word document…'); await load(CDN.mammoth); const r = await window.mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() }); texts.push(r.value.replace(/\n{3,}/g, '\n\n')); method.push('word'); continue }
   if (k === 'pdf') { onStatus('Reading the PDF…'); const { doc, pages, total } = await pdfText(await f.arrayBuffer());
    if (total > MAX_PDF_PAGES) warnings.push(`Only the first ${MAX_PDF_PAGES} of ${total} pages were read.`);
    const chars = pages.join('').replace(/\s/g, '').length;
    if (chars >= 40 * pages.length) { texts.push(pages.join('\n\n')); method.push('pdf text'); const thin = pages.map((p, i) => p.replace(/\s/g, '').length < 20 ? i + 1 : 0).filter(Boolean); if (thin.length) warnings.push(`Page${thin.length > 1 ? 's' : ''} ${thin.join(', ')} had little or no text (possibly handwriting or a diagram). Check nothing is missing.`) }
    else { const n = Math.min(total, MAX_OCR_PAGES); if (total > MAX_OCR_PAGES) warnings.push(`This looks like a scanned PDF; only the first ${MAX_OCR_PAGES} pages were read.`); onStatus(`Scanned PDF: reading ${n} page${n > 1 ? 's' : ''}…`); images.push(...await pdfImages(doc, n)); method.push('scanned pdf') }
   } }
  if (images.length > MAX_IMAGES) { warnings.push(`Only the first ${MAX_IMAGES} images were read.`); images.length = MAX_IMAGES }
  if (images.length) { onStatus(`Reading ${images.length} image${images.length > 1 ? 's' : ''}…`); texts.push(await ocr(images, purpose, getS)); if (!method.includes('scanned pdf')) method.push('photo') }
  const text = texts.join('\n\n').replace(/ /g, ' ').trim();
  if (!text) throw err('No text could be found in that file.');
  const unclear = (text.match(/\[\?\]/g) || []).length; if (unclear) warnings.push(`${unclear} word${unclear > 1 ? 's' : ''} could not be read and ${unclear > 1 ? 'are' : 'is'} marked [?].`);
  return { text, method, warnings, usedAI: images.length > 0 };
 }
 return { extract, kind, CDN };
})();
