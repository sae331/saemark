"""Uploads (PDF text, scanned PDF, Word, text, photos), mark-scheme upload and checks, [?] gate, duplicate-marking cache,
moderation feedback consistency, failed-examiner retry, board filter, next question, results summary."""
import json, sys, pathlib, io
from playwright.sync_api import sync_playwright
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from PIL import Image, ImageDraw
import docx

R = pathlib.Path(__file__).parent; F = R / 'testfiles'; F.mkdir(exist_ok=True)
ESSAY_P1 = ['Henry VII used bonds and recognisances to control', 'the nobility, which secured his throne financially.']
ESSAY_P2 = ['However, the Battle of Stoke in 1487 shows military', 'victory mattered more than money in the early years.']
# text PDF with wrapped lines and a paragraph gap
c = canvas.Canvas(str(F / 'answer.pdf'), pagesize=A4); y = 780
for line in ESSAY_P1: c.drawString(72, y, line); y -= 16
y -= 22
for line in ESSAY_P2: c.drawString(72, y, line); y -= 16
c.showPage(); c.drawString(72, 780, 'Overall, finance was important but not the main reason.'); c.save()
# scanned PDF (image only)
im = Image.new('RGB', (1240, 1754), 'white'); ImageDraw.Draw(im).text((100, 100), 'handwritten answer', fill='black'); im.save(F / 'scanned.pdf')
im.save(F / 'photo.jpg')
d = docx.Document(); d.add_paragraph(' '.join(ESSAY_P1)); d.add_paragraph(' '.join(ESSAY_P2)); d.save(F / 'answer.docx')
(F / 'answer.txt').write_text('\n'.join(ESSAY_P1) + '\n\n' + '\n'.join(ESSAY_P2))
(F / 'scheme.txt').write_text('0 3 Discuss research into minority influence. [16 marks]\nMarks for this question: AO1 = 6, AO3 = 10\n4 13-16 Knowledge accurate\n3 9-12 Evident\n2 5-8 Limited\n1 1-4 Very limited\nCredit other relevant material.')
(F / 'bad.exe').write_bytes(b'MZ')

FAKE = r"""
window.__calls = []; window.__failPrimaryOnce = false; window.__resolveTo3 = false;
async function fake(input, opts = {}) {
  const p = typeof input === 'string' ? input : input[0].content; window.__calls.push(p.slice(0, 60));
  const j = o => ({ text: JSON.stringify(o) });
  if (p.startsWith('Transcribe this handwritten')) return { text: 'Henry VII used bonds to control the [?] nobility.\n\nStoke in 1487 mattered more.' };
  if (p.startsWith('Transcribe the exam question')) return { text: 'Assess the importance of the Star Chamber. [25 marks]' };
  if (p.startsWith('Transcribe this mark scheme')) return { text: 'Level 1 1-5\nLevel 2 6-10' };
  if (p.includes('Write the question-specific')) return j({ ind: 'Generated content.' });
  if (p.includes('Principal Examiner resolving')) return j(window.__resolveTo3
     ? { analysis: 'asserted', grids: [{ key: 'main', level: 3, mark: 14, reason: 'judgement asserted' }], sidedWith: 'B', note: 'Level 3.', whyThisLevel: 'MODERATED: Level 3 because the judgement is asserted.', whyNotNext: 'Needs substantiated judgement.', summary: 'MODERATED summary at Level 3.' }
     : { analysis: 'ok', grids: [{ key: 'main', level: 4, mark: 17 }], sidedWith: 'A', note: 'Level 4.' });
  if (p.includes('independent senior')) return j({ demands: 'd', grids: [{ key: 'main', level: 3, mark: 14, placement: 'mid' }] });
  if (window.__failPrimaryOnce) { window.__failPrimaryOnce = false; throw Object.assign(new Error('network blip'), { code: 'error' }) }
  return j({ demands: 'd', evidence: [{ quote: 'bonds and recognisances to control the nobility', p: 1, criterion: 'AO1', effect: '+', why: 'w' }], grids: [{ key: 'main', level: 4, mark: 18, placement: 'mid' }],
    whyThisLevel: 'EXAMINER1: Level 4 analytical.', whyNotNext: 'J', awarded: ['a'], withheld: ['b'], next: ['c'], summary: 'EXAMINER1 summary at Level 4.', highlights: [], notes: [{ p: 1, text: 'note one' }, { p: 2, text: 'note two' }], rewrites: [], errors: [] });
}
fake.limits = async () => ({ images: true });
window.claude = { use: n => Promise.resolve(n === 'sample' ? fake : null) };
"""
NM = R / 'node_modules'
LIBS = {'pdfjs-dist@3.11.174/build/pdf.min.js': NM / 'pdfjs-dist/build/pdf.min.js', 'pdfjs-dist@3.11.174/build/pdf.worker.min.js': NM / 'pdfjs-dist/build/pdf.worker.min.js', 'mammoth@1.13.1/mammoth.browser.min.js': NM / 'mammoth/mammoth.browser.min.js', 'mathjs@15.2.0/lib/browser/math.js': NM / 'mathjs/lib/browser/math.js'}
def cdn(route):
    for k, v in LIBS.items():
        if k in route.request.url: return route.fulfill(status=200, content_type='application/javascript', body=v.read_text(), headers={'access-control-allow-origin': '*'})
    route.fulfill(status=404)
fails = []
def check(c, m):
    print(('  ok  ' if c else '  FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = br.new_page(viewport={'width': 1280, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/fonts.googleapis.com/**', lambda r: r.abort()); pg.route('https://cdn.jsdelivr.net/**', cdn)
    pg.add_init_script(FAKE); pg.goto((R / 'dist/index.html').as_uri()); pg.wait_for_timeout(400)
    pg.locator('.q', has_text='financial policies').click()
    up = lambda sel, f: pg.set_input_files(sel, str(F / f))
    wait_msg = lambda sel: pg.wait_for_function(f"!/reading|Reading/.test(document.querySelector('{sel}').textContent) && document.querySelector('{sel}').textContent.length>0", timeout=15000)
    print('Answer uploads')
    up('#photo', 'answer.pdf'); wait_msg('#ocrMsg')
    v = ' '.join(pg.input_value('#essay').split()); check('control the nobility' in v and 'Overall, finance' in v, 'text PDF read, both pages')
    check(pg.evaluate("SAE.paras(document.querySelector('#essay').value).length") == 3, 'PDF line wraps joined into real paragraphs (3)')
    check(pg.is_visible('#reviewNote') and "the PDF's text" in pg.inner_text('#reviewNote'), 'review notice shown with source')
    pg.fill('#essay', ''); up('#photo', 'answer.docx'); wait_msg('#ocrMsg')
    check(pg.evaluate("SAE.paras(document.querySelector('#essay').value).length") == 2 and 'Word document' in pg.inner_text('#reviewNote'), 'Word document read into 2 paragraphs')
    pg.fill('#essay', ''); up('#photo', 'answer.txt'); wait_msg('#ocrMsg'); check('Stoke' in pg.input_value('#essay'), 'text file read')
    pg.fill('#essay', ''); up('#photo', 'scanned.pdf'); wait_msg('#ocrMsg')
    check('[?]' in pg.input_value('#essay') and 'scanned PDF' in pg.inner_text('#reviewNote') and 'could not be read' in pg.inner_text('#reviewNote'), 'scanned PDF rendered and read by AI, unreadable word flagged')
    up('#photo', 'bad.exe'); wait_msg('#ocrMsg'); check("isn't a supported file" in pg.inner_text('#ocrMsg'), 'unsupported file rejected with a clear message')
    print('[?] gate')
    pg.click('#markBtn'); pg.wait_for_selector('#err:not([hidden])'); check('[?]' in pg.inner_text('#err') and pg.is_visible('#v-ans'), 'unreadable words block the first mark attempt')
    pg.fill('#essay', '\n\n'.join([' '.join(ESSAY_P1), ' '.join(ESSAY_P2)]))
    print('Moderation feedback consistency (regression)')
    pg.evaluate('window.__resolveTo3 = true'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=10000)
    check(pg.inner_text('#rLvl') == 'Level 3' and pg.inner_text('#rMark').startswith('14'), 'moderated to Level 3 / 14')
    check('MODERATED' in pg.inner_text('#rWhyLevel') and 'MODERATED' in pg.inner_text('#rSum') and 'EXAMINER1' not in pg.inner_text('#rSum'), 'explanations match the final level, not Examiner 1')
    print('Duplicate marking is free')
    n = len(pg.evaluate('window.__calls')); pg.click('#back2'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on')
    check(len(pg.evaluate('window.__calls')) == n and 'no new AI requests' in pg.inner_text('#rFbNote'), 'identical resubmission reuses the result, 0 new calls')
    pg.click('#remark'); pg.wait_for_function(f"window.__calls.length > {n}", timeout=10000); pg.wait_for_selector('#v-res.on')
    check(len(pg.evaluate('window.__calls')) > n, '"Mark again" forces a fresh marking')
    print('Failed examiner retried (regression)')
    pg.click('#back2'); pg.fill('#essay', pg.input_value('#essay') + ' Extra sentence.'); pg.evaluate('window.__failPrimaryOnce = true; window.__resolveTo3 = false')
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=10000)
    check('EXAMINER1' in pg.inner_text('#rWhyLevel'), 'Examiner 1 retried after a failure, so feedback is complete')
    print('Mark scheme upload and checks')
    pg.click('#again'); pg.click('#subj .chip[data-s=Psychology]'); pg.locator('.q', has_text='minority influence').first.click()
    pg.click('#msBox summary'); pg.click('#ownScheme summary'); up('#sFile', 'scheme.txt'); wait_msg('#sMsg')
    info = pg.inner_text('#schemeInfo'); check('16 marks' in info and 'AO1 6, AO3 10' in info and '4 levels' in info, f'scheme parsed: {info[:80]}')
    check(pg.is_visible('#msOwnTag'), 'official scheme badge shown')
    pg.click('.nav button[data-go=pick]'); pg.locator('.q', has_text='Outline and evaluate Asch').click(); pg.click('#msBox summary'); pg.click('#ownScheme summary')
    pg.fill('#scheme', (F / 'scheme.txt').read_text()); pg.dispatch_event('#scheme', 'input')
    check('16-mark question' in pg.inner_text('#schemeInfo'), 'scheme for the wrong question is flagged')
    print('Question upload (custom)')
    pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=History]'); pg.click('.q.custom'); up('#qFile', 'photo.jpg'); wait_msg('#qMsg')
    check('Star Chamber' in pg.input_value('#cq'), 'question read from a photo')
    print('Board filter, next question, results summary')
    pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=Economics]')
    check(pg.is_visible('#boards'), 'board filter shown for two-board subjects')
    pg.click('#boards button[data-b=Edexcel]'); qs = pg.locator('#qlist .q:not(.custom)').count(); check(qs == 2, f'Edexcel filter shows only Edexcel questions ({qs})')
    pg.click('#subj .chip[data-s=History]'); check(pg.is_hidden('#boards'), 'no board filter for single-board subjects')
    pg.locator('.q', has_text='financial policies').click(); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on')
    pg.click('#nextQ'); pg.wait_for_selector('#v-ans.on'); check('threats to his throne' in pg.inner_text('#qbox'), 'Next question opens the next question in the subject')
    pg.click('.nav button[data-go=hist]'); check('History average' in pg.inner_text('#histSum'), 'results summary by subject')
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.click('.nav button[data-go=pick]'); pg.locator('.q', has_text='financial policies').click()
    check(pg.evaluate('document.documentElement.scrollWidth') <= 390, 'answer page with new controls fits a phone')
    check(not errs, f'no page errors {errs}')
    br.close()
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)
