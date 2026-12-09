"""End-to-end test of saemark in headless Chrome with a simulated Claude marker."""
import json, sys, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent
PAGE = (ROOT / 'dist/index.html').as_uri()
MATHJS = (ROOT / 'node_modules/mathjs/lib/browser/math.js').read_text()

FAKE = r"""
window.__calls = [];
const ANSWER_QUOTE = 'bonds and recognisances to control the nobility';
async function fake(input, opts = {}) {
  const p = typeof input === 'string' ? input : input[0].content;
  window.__calls.push(p.slice(0, 120));
  const j = o => ({ text: 'Sure:\n```json\n' + JSON.stringify(o) + '\n```' });
  if (p.startsWith('Transcribe')) return { text: 'transcribed' };
  if (p.includes('Write the question-specific')) { window.__indGen = (window.__indGen || 0) + 1; return j({ ind: 'Generated indicative content: key arguments for and against.' }); }
  if (p.includes('senior') && p.includes('QUESTION-SPECIFIC')) window.__sawInd = (window.__sawInd || 0) + 1;
  if (p.includes('Principal Examiner resolving')) {
    if (p.includes('MATHS ENGINE')) return j({ analysis: 'A1 depends on M1', points: [{ label: 'M1', value: 1, awarded: 1, reason: 'parts used' }, { label: 'A1', value: 1, awarded: 1 }, { label: 'dM1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }], sidedWith: 'B', note: 'Integration by parts was correctly applied.' });
    return j({ analysis: 'Judgement is supported; L4 fits.', grids: [{ key: 'main', level: 4, mark: 17, reason: 'analytical, judgement partly substantiated' }], sidedWith: 'A', note: 'Level 4 because the argument is analytical but the judgement is only partly substantiated.' });
  }
  if (p.includes('MATHS ENGINE')) {
    const eq = opts.tools && opts.tools.find(t => t.name === 'cas_equivalent');
    const r = eq ? await eq.execute({ a: '(e^2+1)/4', b: 'e^2/4+1/4' }) : null;
    window.__cas = r;
    const verifier = p.includes('independent senior');
    return j({ demands: 'exact integral', provisionalScheme: false, referenceAnswer: '(e^2+1)/4',
      points: [{ label: 'M1', value: 1, criterion: 'parts', quote: '', awarded: verifier ? 1 : 0, reason: 'x' }, { label: 'A1', value: 1, criterion: 'expr', awarded: 1, reason: 'y' }, { label: 'dM1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }],
      evidence: [], whyThisLevel: 'w', whyNotNext: 'n', awarded: ['a'], withheld: ['b'], next: ['c'], summary: 'Maths summary' });
  }
  if (p.includes('independent senior')) return j({ demands: 'd', grids: [{ key: 'main', ladder: [{ level: 1, met: true, reason: 'r' }], level: 3, mark: 14, placement: 'middle' }] });
  if (p.includes('model answer') || p.includes('Write a model answer')) return j({ mark: 25, paras: [{ label: 'Introduction', text: 'Model intro.', why: 'AO1' }], keyMoves: ['Judge early'] });
  if (p.startsWith('You are the examiner who marked')) return { text: 'Because your judgement was asserted.' };
  return j({ demands: 'assess validity', evidence: [{ quote: ANSWER_QUOTE, p: 1, criterion: 'AO1 precise evidence', effect: '+', why: 'specific' }, { quote: 'Star Chamber abolished in 1641', p: 2, criterion: 'AO1', effect: '+', why: 'invented' }],
    grids: [{ key: 'main', ladder: [{ level: 4, met: true, reason: 'balanced' }], level: 4, mark: 22, placement: 'top' }],
    whyThisLevel: 'Analytical and balanced.', whyNotNext: 'Judgement not fully substantiated.', awarded: ['Precise evidence'], withheld: ['Asserted conclusion'], next: ['Substantiate the judgement'], summary: 'A good answer.',
    highlights: [{ quote: ANSWER_QUOTE, type: 's', comment: 'Precise' }], notes: [{ p: 1, text: 'Good evidence' }], rewrites: [{ original: 'x', improved: 'y', why: 'z' }], errors: [], peace: ['P1 has Point and Evidence'] });
}
fake.limits = async () => ({ images: true });
window.claude = { use: name => Promise.resolve(name === 'sample' ? fake : null) };
"""

ESSAY = "Henry VII used bonds and recognisances to control the nobility, which secured his throne financially.\n\nHowever, the Battle of Stoke in 1487 shows military victory mattered more than money in the early years."
fails = []
def check(cond, msg):
    print(('  ok  ' if cond else '  FAIL ') + msg)
    if not cond: fails.append(msg)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    pg.route('**/mathjs@15.2.0/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MATHJS))
    pg.add_init_script(FAKE)
    pg.goto(PAGE)
    print('Load')
    check(pg.title() == 'saemark', 'title is saemark')
    check(pg.locator('#subj .chip').count() == 7, 'seven subject tabs')
    check('Scriptmark' not in pg.content(), 'old brand removed')

    print('History essay: disagreement -> moderation -> validation')
    pg.locator('.q', has_text="financial policies").click()
    pg.click('#msBox summary'); pg.wait_for_timeout(100)
    check('Acts of Resumption' in pg.inner_text('#msBody') and 'built into saemark' in pg.inner_text('#msBody'), 'built-in mark scheme shown, nothing to paste')
    pg.fill('#essay', ESSAY); pg.fill('#qnum', '04'); pg.check('#peace')
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=10000)
    check(pg.inner_text('#rMark').startswith('17'), f"final mark is moderated 17 (got {pg.inner_text('#rMark')})")
    check(pg.inner_text('#rLvl') == 'Level 4', 'level 4 shown')
    check('Question 04' in pg.inner_text('#rQnum'), 'question number shown')
    mod = pg.inner_text('#rMod')
    check('Moderated' in mod and 'Level 4 vs Level 3' in mod, 'moderation shown with reason')
    check('could not be found' in mod, 'hallucinated evidence removed and reported')
    check('outside the Level 4 band' in mod, 'out-of-band primary mark corrected and reported')
    check('bonds and recognisances' in pg.inner_text('#rEv') and 'Star Chamber' not in pg.inner_text('#rEv'), 'only verified evidence listed')
    check(pg.locator('#rScript mark.s').count() == 1, 'highlight rendered on the script')
    check(not pg.is_hidden('#rPeaceCard'), 'PEACEE+H check shown')
    check('%' in pg.inner_text('#rConfN'), 'confidence shown')
    check('unmeasured' in pg.text_content('#rWhy'), 'confidence admits accuracy unmeasured')
    calls = pg.evaluate('window.__calls')
    check(sum('independent senior' in c for c in calls) == 1 and sum('Principal Examiner' in c for c in calls) == 1, f'two markers + one resolver called ({len(calls)} calls)')

    check(pg.evaluate('window.__sawInd') == 2 and not pg.evaluate('window.__indGen'), 'both markers received the built-in scheme; nothing generated')
    check('built into saemark' in pg.inner_text('#rMod'), 'results say which mark scheme was used')

    print('Custom question: mark scheme written automatically')
    pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=Politics]'); pg.click('.q.custom')
    pg.fill('#cq', 'Evaluate the view that the House of Lords is no longer needed.'); pg.fill('#essay', ESSAY)
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=10000)
    check(pg.evaluate('window.__indGen') == 1, 'indicative content generated once')
    check('written by saemark' in pg.inner_text('#rMod'), 'results show the auto-written scheme was used')
    pg.click('#back2'); pg.click('#msBox summary'); pg.wait_for_timeout(100)
    check('Generated indicative content' in pg.inner_text('#msBody'), 'auto-written scheme cached and viewable')
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=10000)
    check(pg.evaluate('window.__indGen') == 1, 'cached scheme reused, not regenerated')

    print('Teacher mark -> benchmark item')
    pg.click('.nav button[data-go=hist]'); pg.locator('#hist tr').last.click()
    pg.fill('#calIn', '16'); pg.click('#calF button')
    check('benchmark' in pg.inner_text('#calMsg'), 'teacher mark saved to benchmark')

    print('Chat and model answer')
    pg.fill('#chatIn', 'Why not level 5?'); pg.click('#chatF button'); pg.wait_for_timeout(300)
    check('asserted' in pg.inner_text('#chat'), 'chat answers')
    pg.click('#modelBtn2'); pg.wait_for_selector('#mBody .mp', timeout=5000)
    check('Model intro.' in pg.inner_text('#mBody'), 'model answer renders')
    pg.click('#backM')

    print('Maths: CAS tool + dependency rule + moderation')
    pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=Maths]')
    pg.locator('.q', has_text='x ln x').click()
    pg.click('#msBox summary'); pg.wait_for_timeout(100)
    check('M1: integration by parts' in pg.inner_text('#msBody') and pg.input_value('#scheme') == '', 'built-in maths scheme shown; paste box left empty')
    pg.fill('#essay', 'u = ln x, dv = x\n= x^2/2 ln x - x^2/4\n= (e^2+1)/4')
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
    cas = pg.evaluate('window.__cas')
    check(cas and cas.get('equivalent') is True, f'CAS tool reached mathjs and verified equivalence ({cas})')
    check(not pg.is_hidden('#rPtsCard') and pg.locator('#rPts tr').count() == 4, 'mark-by-mark table shown')
    check(pg.inner_text('#rMark').startswith('4'), f"moderated maths mark 4/4 (got {pg.inner_text('#rMark')})")

    print('Benchmark')
    pg.click('.nav button[data-go=bench]')
    check('(1)' in pg.inner_text('#bCount'), 'teacher-marked answer is in the reference set')
    pg.select_option('#bType', 'H25'); pg.fill('#bQ', 'Q2'); pg.fill('#bA', ESSAY); pg.fill('#bMark', '17'); pg.fill('#bLevel', '4'); pg.click('#bAdd')
    check('(2)' in pg.inner_text('#bCount'), 'reference answer added')
    pg.fill('#bQ', 'Q3'); pg.fill('#bA', ESSAY); pg.fill('#bMark', '12'); pg.fill('#bLevel', '3'); pg.click('#bAdd')
    pg.check('#bTwice'); pg.click('#bRun'); pg.wait_for_function("document.querySelector('#bProg').textContent.startsWith('Finished')", timeout=20000)
    res = pg.inner_text('#bResults')
    check('exact agreement' in res and 'mean absolute error' in res and 'By question type' in res, 'metrics rendered')
    check('33%' in res, 'exact agreement 33% (17 vs 16, 17, 12)')
    check('+2.00' in res, 'bias +2.00 marks reported (over-marking)')
    check('identical on re-mark' in res, 'consistency reported')
    pg.click('#bRun'); pg.wait_for_function("document.querySelector('#bProg').textContent.startsWith('Finished')", timeout=20000)
    check('No regression' in pg.inner_text('#bResults'), 'regression check compares runs')
    pg.screenshot(path=str(ROOT / 'bench.png'), full_page=True)

    print('Confidence now uses benchmark data')
    pg.click('.nav button[data-go=hist]'); pg.locator('#hist tr').last.click()
    pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=History]')
    pg.locator('.q', has_text='financial policies').click(); pg.fill('#essay', ESSAY + ' A new final sentence.'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=10000)
    check('Only 3 benchmark answers' in pg.text_content('#rWhy'), 'confidence cites benchmark data and its small size')
    pg.screenshot(path=str(ROOT / 'result.png'), full_page=True)

    print('Mobile layout')
    pg.set_viewport_size({'width': 375, 'height': 800})
    sw = pg.evaluate('document.documentElement.scrollWidth')
    check(sw <= 376, f'no horizontal overflow on phone (scrollWidth {sw})')
    check(not errs, f'no page errors {errs}')
    b.close()
print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
sys.exit(1 if fails else 0)
