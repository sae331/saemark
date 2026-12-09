const assert = require('assert');
const math = require('mathjs');
const S = require('../src/core.js');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); } }

console.log('Question type definitions');
t('every type has a known subject engine', () => Object.entries(S.T).forEach(([k, v]) => assert(S.SUBJ[v.s], k)));
t('level bands are contiguous, start at 1, end at grid max', () => Object.entries(S.T).forEach(([k, v]) => { if (v.mode !== 'levels') return;
  v.grids.forEach(g => { assert.strictEqual(g.levels[0][0], 1, k); for (let i = 1; i < g.levels.length; i++) assert.strictEqual(g.levels[i][0], g.levels[i - 1][1] + 1, `${k} gap at L${i + 1}`); assert.strictEqual(g.levels.at(-1)[1], g.max, `${k} top band`); }); }));
t('grid maxima sum to question max', () => Object.entries(S.T).forEach(([k, v]) => { if (v.mode === 'levels') assert.strictEqual(v.grids.reduce((s, g) => s + g.max, 0), v.max, k); }));
t('AO splits sum to question max', () => Object.entries(S.T).forEach(([k, v]) => { if (v.aoSplit) assert.strictEqual(v.aoSplit.reduce((s, a) => s + a[1], 0), v.max, k); }));
t('Edexcel Economics 25 = KAA 16 + Evaluation 9', () => { assert.deepStrictEqual(S.T.EE25.grids.map(g => g.max), [16, 9]); });
t('AQA Spanish essay = AO3 20 + AO4 20', () => { assert.deepStrictEqual(S.T.SP40.grids.map(g => g.max), [20, 20]); });
t('all seven subjects present', () => assert.deepStrictEqual(Object.keys(S.SUBJ).sort(), ['Business', 'Economics', 'History', 'Maths', 'Politics', 'Psychology', 'Spanish']));

console.log('Levels');
const H = S.T.H25.grids[0];
t('levelOf maps boundaries', () => { assert.strictEqual(S.levelOf(H, 0), 0); assert.strictEqual(S.levelOf(H, 5), 1); assert.strictEqual(S.levelOf(H, 6), 2); assert.strictEqual(S.levelOf(H, 21), 5); assert.strictEqual(S.levelOf(H, 25), 5); });

console.log('Command words');
t('AQA History "assess the validity" detected', () => assert(S.commandWords('History', "'X was the main reason.' Assess the validity of this view.").some(c => c.word === 'assess the validity')));
t('Maths "hence or otherwise" preferred over "hence"', () => { const c = S.commandWords('Maths', 'Hence or otherwise, find x'); assert(c.some(x => x.word === 'hence or otherwise')); assert(!c.some(x => x.word === 'hence')); });
t('Economics diagram demand detected', () => assert(S.commandWords('Economics', 'With the help of a diagram, analyse...').some(c => c.word === 'with the help of a diagram')));

console.log('JSON parsing');
t('parses fenced JSON with prose around it', () => assert.strictEqual(S.parseJSON('Here:\n```json\n{"a":1,"b":"x}y"}\n```\nthanks').b, 'x}y'));
t('tolerates trailing commas', () => assert.deepStrictEqual(S.parseJSON('{"a":[1,2,],}').a, [1, 2]));
t('throws on no JSON', () => assert.throws(() => S.parseJSON('no json here')));

console.log('Validation (Step 10)');
const ans = 'Henry VII used bonds and recognisances to control the nobility. However, the Battle of Stoke in 1487 shows military victory mattered more.';
t('mark outside chosen level band is pulled into band', () => { const v = S.validate(S.T.H25, { grids: [{ key: 'main', level: 4, mark: 22 }] }, ans); assert.strictEqual(v.R.grids[0].mark, 20); assert.strictEqual(v.R.total, 20); assert(v.fixes.length); });
t('missing level inferred from mark', () => { const v = S.validate(S.T.H25, { grids: [{ key: 'main', mark: 13 }] }, ans); assert.strictEqual(v.R.grids[0].level, 3); });
t('mark clamped to max', () => { const v = S.validate(S.T.H25, { grids: [{ key: 'main', level: 5, mark: 40 }] }, ans); assert.strictEqual(v.R.total, 25); });
t('multi-grid total is sum of grids', () => { const v = S.validate(S.T.EE25, { grids: [{ key: 'kaa', level: 3, mark: 11 }, { key: 'ev', level: 2, mark: 5 }] }, 'x'); assert.strictEqual(v.R.total, 16); });
t('AO marks rebalanced to equal total', () => { const v = S.validate(S.T.P30, { grids: [{ key: 'main', level: 4, mark: 21 }], aos: [{ ao: 'AO1', mark: 9 }, { ao: 'AO2', mark: 9 }, { ao: 'AO3', mark: 9 }] }, 'x'); assert.strictEqual(v.R.aos.reduce((s, a) => s + a.mark, 0), 21); v.R.aos.forEach(a => assert(a.mark <= a.max)); });
t('hallucinated evidence quotes removed and counted', () => { const v = S.validate(S.T.H25, { grids: [{ key: 'main', level: 3, mark: 12 }], evidence: [{ quote: 'bonds and recognisances to control the nobility' }, { quote: 'Star Chamber was abolished in 1641' }] }, ans); assert.strictEqual(v.R.evidence.length, 1); assert.strictEqual(v.quoteStats.bad, 1); });
t('quote matching ignores curly quotes and spacing', () => { const r = S.verifyQuotes("Henry's  policy “worked”", [{ quote: 'henry’s policy "worked"' }]); assert.strictEqual(r.ok, 1); });
t('points: A mark withdrawn when its M mark is not awarded', () => { const v = S.validate(S.T.MQ, { maxUsed: 4, points: [{ label: 'M1', value: 1, awarded: 0 }, { label: 'A1', value: 1, awarded: 1 }, { label: 'M1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }] }, 'x'); assert.strictEqual(v.R.points[1].awarded, 0); assert.strictEqual(v.R.total, 2); });
t('points: follow-through A mark kept', () => { const v = S.validate(S.T.MQ, { maxUsed: 2, points: [{ label: 'M1', value: 1, awarded: 0 }, { label: 'A1', value: 1, awarded: 1, ft: true }] }, 'x'); assert.strictEqual(v.R.total, 1); });
t('points: total capped at max and scheme mismatch reported', () => { const v = S.validate(S.T.MQ, { maxUsed: 2, points: [{ label: 'B1', value: 1, awarded: 1 }, { label: 'B1', value: 1, awarded: 1 }, { label: 'B1', value: 1, awarded: 1 }] }, 'x'); assert.strictEqual(v.R.total, 2); assert(v.fixes.some(f => f.includes('total 3'))); });

console.log('Disagreement (Step 8)');
const mk = (lv, m) => S.validate(S.T.H25, { grids: [{ key: 'main', level: lv, mark: m }] }, 'x').R;
t('same level, close marks: no moderation', () => assert(!S.disagreement(S.T.H25, mk(4, 17), mk(4, 18)).needs));
t('different level triggers moderation', () => assert(S.disagreement(S.T.H25, mk(4, 16), mk(3, 15)).needs));
t('large gap within level triggers moderation', () => assert(S.disagreement(S.T.P30, S.validate(S.T.P30, { grids: [{ key: 'main', level: 5, mark: 25 }] }, '').R, S.validate(S.T.P30, { grids: [{ key: 'main', level: 5, mark: 30 }] }, '').R).needs));

console.log('Confidence');
const base = { final: 18, finalLevel: 4, primary: 18, verifier: 18, levelsAgree: true, resolved: false, quoteRatio: 0, words: 900, ocr: false, hasScheme: false };
t('agreement scores higher than disagreement', () => assert(S.confidence(S.T.H25, base).pct > S.confidence(S.T.H25, Object.assign({}, base, { verifier: 15, levelsAgree: false, resolved: true })).pct));
t('never above 90% for levels marking', () => assert(S.confidence(S.T.H25, Object.assign({}, base, { hasScheme: true })).pct <= 90));
t('benchmark error lowers confidence and widens range', () => { const a = S.confidence(S.T.H25, base), b = S.confidence(S.T.H25, Object.assign({}, base, { bench: { n: 10, mae: 3 } })); assert(b.pct < a.pct); assert(b.hi - b.lo > a.hi - a.lo); });
t('hallucinated evidence lowers confidence', () => assert(S.confidence(S.T.H25, Object.assign({}, base, { quoteRatio: 0.5 })).pct < S.confidence(S.T.H25, base).pct));
t('points mode without scheme is penalised', () => assert(S.confidence(S.T.MQ, { final: 3, primary: 3, verifier: 3, hasScheme: false, max: 5, words: 50 }).pct < S.confidence(S.T.MQ, { final: 3, primary: 3, verifier: 3, hasScheme: true, max: 5, words: 50 }).pct));

console.log('Benchmark metrics');
const rows = [{ id: 1, ref: 18, pred: 18, refLevel: 4, predLevel: 4 }, { id: 2, ref: 12, pred: 14, refLevel: 3, predLevel: 3 }, { id: 3, ref: 22, pred: 21, refLevel: 5, predLevel: 5 }, { id: 4, ref: 9, pred: 7, refLevel: 2, predLevel: 2 }];
t('exact / within-one / MAE / bias', () => { const m = S.metrics(rows); assert.strictEqual(m.exact, 0.25); assert.strictEqual(m.within1, 0.5); assert.strictEqual(m.mae, 1.25); assert.strictEqual(m.bias, -0.25); assert.strictEqual(m.over, 0.25); assert.strictEqual(m.under, 0.5); assert.strictEqual(m.levelAgree, 1); });
t('group metrics by subject', () => { const g = S.groupMetrics([{ s: 'A', ref: 1, pred: 1 }, { s: 'B', ref: 1, pred: 3 }], 's'); assert.strictEqual(g.length, 2); assert.strictEqual(g[1].mae, 2); });
t('consistency of repeated marking', () => { const c = S.consistency([[10, 10], [12, 14]]); assert.strictEqual(c.identical, 0.5); assert.strictEqual(c.meanDiff, 1); });
t('regression detected when error rises', () => { const r = S.regression(rows, rows.map(x => Object.assign({}, x, { pred: x.ref + 3 }))); assert(r.regressed); });
t('no regression flagged when unchanged', () => assert(!S.regression(rows, rows).regressed));

console.log('Maths CAS');
t('equivalent expressions recognised', () => assert.strictEqual(S.casEquivalent(math, '(x+1)^2', 'x^2+2x+1').equivalent, true));
t('non-equivalent expressions rejected', () => assert.strictEqual(S.casEquivalent(math, '(x+1)^2', 'x^2+1').equivalent, false));
t('trig identity recognised', () => assert.strictEqual(S.casEquivalent(math, '2cos(x)^2', '2-2sin(x)^2').equivalent, true));
t('equations equivalent up to scalar multiple', () => assert.strictEqual(S.casEquivalent(math, '2s^2-3s+1=0', '-2s^2+3s-1=0').equivalent, true));
t('ln notation and exact answer check', () => assert.strictEqual(S.casEquivalent(math, '(e^2+1)/4', 'e^2/4+1/4').equivalent, true));
t('evaluate numeric', () => assert(Math.abs(S.casEvaluate(math, '(e^2+1)/4').value - 2.0972640247) < 1e-8));
t('derivative', () => assert.strictEqual(S.casEquivalent(math, S.casDerivative(math, 'x^3*sin(x)', 'x').derivative, '3x^2 sin(x) + x^3 cos(x)').equivalent, true));
t('bad input handled', () => assert.strictEqual(S.casEquivalent(math, 'x+', 'x').equivalent, null));

console.log('Prompts');
const ctx = { q: "'Henry VII's financial policies were the main reason he had secured his throne by 1509.' Assess the validity of this view.", answer: ans, src: '', scheme: 'Indicative: bonds, Council Learned, Battle of Stoke', qnum: '04' };
const p = S.markerPrompt(S.T.H25, ctx, 'primary');
t('primary prompt asks for evidence before marks', () => assert(p.indexOf('"evidence"') < p.indexOf('"mark"')));
t('primary prompt includes engine, command word, supplied scheme and question number', () => { assert(p.includes('HISTORY ENGINE')); assert(p.includes('assess the validity')); assert(p.includes('Council Learned')); assert(p.includes('Question 04')); });
t('verifier prompt is blind (no reference to other markers\' marks)', () => { const v = S.markerPrompt(S.T.H25, ctx, 'verifier'); assert(v.includes('NOT seen')); assert(!v.includes('MARKER A')); });
t('Spanish engine forbids invented errors', () => assert(S.markerPrompt(S.T.SP40, { q: 'Analiza…', answer: 'x' }, 'primary').includes('Do NOT invent errors')));
t('resolver sees both markers and the disagreement', () => { const A = mk(4, 16), B = mk(3, 14); const r = S.resolverPrompt(S.T.H25, ctx, A, B, ['Level 4 vs 3']); assert(r.includes('MARKER A') && r.includes('MARKER B') && r.includes('Level 4 vs 3')); });

console.log('Built-in mark schemes');
const vm=require('vm');const BANK=vm.runInNewContext(require('fs').readFileSync(__dirname+'/../src/bank.js','utf8')+';QS');
t('every bank question has a question-specific mark scheme', () => BANK.forEach(q => assert((q.ind || q.scheme || '').length > 80, q.q.slice(0, 50))));
t('every bank question uses a defined question type', () => BANK.forEach(q => assert(S.T[q.t] && S.T[q.t].s === q.s, q.q.slice(0, 50))));
t('maths bank schemes total the stated marks', () => BANK.filter(q => q.s === 'Maths').forEach(q => { const tot = q.scheme.split('\n').reduce((s, l) => s + (+((l.match(/^\s*d?[MAB](\d)/i) || [])[1] || 0)), 0); assert.strictEqual(tot, q.max, q.q); }));
t('marker prompt carries indicative content and says it is not exhaustive', () => { const p = S.markerPrompt(S.T.H25, Object.assign({}, ctx, { scheme: '', ind: 'Acts of Resumption 1486', indSource: 'built into saemark' }), 'primary'); assert(p.includes('Acts of Resumption') && p.includes('not exhaustive') && !p.includes('SUPPLIED BY THE STUDENT')); });
t('student official scheme takes priority label', () => assert(S.markerPrompt(S.T.H25, Object.assign({}, ctx, { ind: 'x' }), 'primary').includes('takes priority')));
t('indicative prompt for maths asks for exact total', () => assert(S.indicativePrompt(S.T.MQ, { q: 'Solve x^2=4', max: 3 }).includes('totalling exactly 3 marks')));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
