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

console.log('Regression tests (bugs found in audit)');
t('BUG: wrapped lines from transcriptions/PDFs no longer become separate paragraphs', () => { const s = 'Henry VII secured his throne\nthrough finance.\n\nHowever, Stoke in 1487\nmattered more.'; assert.strictEqual(S.paras(s).length, 2); assert.ok(S.paras(s)[0].includes('throne through')); });
t('typed answers with one line per paragraph still split per line', () => assert.strictEqual(S.paras('Para one.\nPara two.\nPara three.').length, 3));
t('Windows line endings handled', () => assert.strictEqual(S.paras('A\r\n\r\nB').length, 2));
t('quotes spanning a line wrap still verify', () => assert.strictEqual(S.verifyQuotes('secured his throne\nthrough finance', [{ quote: 'his throne through finance' }]).ok, 1));
t('BUG: single-examiner result no longer described as a disagreement', () => { const c = S.confidence(S.T.H25, { final: 18, finalLevel: 4, primary: 18, verifier: null, words: 900 }); assert.ok(/Only one examiner/.test(c.why[0])); assert.ok(!c.why.join(' ').includes('disagreed')); });
t('single-examiner confidence is lower than two agreeing examiners', () => assert.ok(S.confidence(S.T.H25, { final: 18, finalLevel: 4, primary: 18, verifier: null, words: 900 }).pct < S.confidence(S.T.H25, { final: 18, finalLevel: 4, primary: 18, verifier: 18, levelsAgree: true, words: 900 }).pct));
t('BUG: the same marking point credited twice is withdrawn', () => { const v = S.validate(S.T.MQ, { maxUsed: 3, points: [{ label: 'B1', value: 1, awarded: 1, criterion: 'States n, n+1, n+2', quote: 'let n, n+1, n+2' }, { label: 'B1', value: 1, awarded: 1, criterion: 'states n, n+1, n+2 ', quote: 'let n, n+1, n+2' }, { label: 'M1', value: 1, awarded: 1, criterion: 'sum' }] }, 'x'); assert.strictEqual(v.R.total, 2); assert.ok(v.fixes.some(f => /credited twice/.test(f))); });
t('BUG: moderated level replaces Examiner 1\'s level and explanations follow it', () => { const A = S.validate(S.T.H25, { grids: [{ key: 'main', level: 4, mark: 18, placement: 'mid' }], whyThisLevel: 'Level 4 because…', summary: 'L4 answer' }, 'x').R; const r = S.applyResolution(S.T.H25, A, { grids: [{ key: 'main', level: 3, mark: 15, reason: 'judgement asserted' }], whyThisLevel: 'Level 3: some balance but judgement asserted', summary: 'A Level 3 answer.' }); const f = S.validate(S.T.H25, r.merged, 'x').R; assert.strictEqual(f.grids[0].level, 3); assert.strictEqual(f.total, 15); assert.ok(r.patch.whyThisLevel.startsWith('Level 3') && r.patch.summary === 'A Level 3 answer.'); });
t('resolution keeps grids the moderator did not mention', () => { const A = S.validate(S.T.EE25, { grids: [{ key: 'kaa', level: 3, mark: 11 }, { key: 'ev', level: 2, mark: 5 }] }, 'x').R; const r = S.applyResolution(S.T.EE25, A, { grids: [{ key: 'ev', level: 3, mark: 7 }] }); assert.deepStrictEqual(S.validate(S.T.EE25, r.merged, 'x').R.grids.map(g => g.mark), [11, 7]); });
t('BUG: repeated labels (two "A1: cao") are not treated as double awards', () => { const v = S.validate(S.T.MQ, { maxUsed: 4, points: [{ label: 'M1', value: 1, awarded: 1, criterion: 'method a', quote: 'x=2' }, { label: 'A1', value: 1, awarded: 1, criterion: 'cao', quote: 'x=2' }, { label: 'M1', value: 1, awarded: 1, criterion: 'method b', quote: 'y=3' }, { label: 'A1', value: 1, awarded: 1, criterion: 'cao', quote: 'y=3' }] }, 'x'); assert.strictEqual(v.R.total, 4); });
t('BUG: moderated maths points merge by position even with repeated labels', () => { const A = { points: [{ label: 'M1', value: 1, awarded: 0, criterion: 'parts' }, { label: 'A1', value: 1, awarded: 1, criterion: 'expr' }, { label: 'dM1', value: 1, awarded: 1, criterion: 'limits' }, { label: 'A1', value: 1, awarded: 1, criterion: 'answer' }] }; const r = S.applyResolution(S.T.MQ, A, { points: [{ label: 'M1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }, { label: 'dM1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }] }); assert.deepStrictEqual(r.merged.points.map(p => p.criterion), ['parts', 'expr', 'limits', 'answer']); assert.strictEqual(S.validate(S.T.MQ, Object.assign(r.merged, { maxUsed: 4 }), 'x').R.total, 4); });
t('resolver prompt asks for explanations of the final mark', () => assert.ok(S.resolverPrompt(S.T.H25, ctx, mk(4, 16), mk(3, 14), ['x']).includes('"whyThisLevel"')));

console.log('Official mark scheme parsing');
const AQAPSY = '0 3 Discuss research into minority influence. [16 marks]\nMarks for this question: AO1 = 6, AO3 = 10\nLevel Marks Description\n4 13–16 Knowledge is accurate\n3 9–12 Evident\n2 5–8 Limited\n1 1–4 Very limited\n0 No relevant content\nCredit other relevant material.';
const EDPOL = 'Question 2(a) AO1 (10 marks) AO2 (10 marks) AO3 (10 marks)\nLevel 1 1-6 superficial\nLevel 2 7-12 some\nLevel 3 13-18 mostly\nLevel 4 19-24 accurate\nLevel 5 25-30 thorough\n[30 marks]';
const MATHS = '7(a) [4 marks]\nM1: integration by parts\nA1: correct expression\ndM1: substitutes limits\nA1 ft: (e^2+1)/4';
t('AQA Psychology scheme: max, AO split, four bands', () => { const p = S.parseScheme(AQAPSY); assert.strictEqual(p.max, 16); assert.deepStrictEqual(p.aos, { AO1: 6, AO3: 10 }); assert.strictEqual(p.levels.length, 4); assert.ok(p.levelsValid); assert.ok(p.hasIndicative); });
t('Edexcel Politics scheme: "Level n a-b" rows and "AO1 (10 marks)"', () => { const p = S.parseScheme(EDPOL); assert.strictEqual(p.max, 30); assert.deepStrictEqual(p.aos, { AO1: 10, AO2: 10, AO3: 10 }); assert.ok(p.levelsValid && p.levels.length === 5); });
t('maths point scheme: labels, ft, total', () => { const p = S.parseScheme(MATHS); assert.strictEqual(p.max, 4); assert.deepStrictEqual(p.points.map(x => x.label), ['M1', 'A1', 'dM1', 'A1']); assert.strictEqual(p.pointsTotal, 4); assert.ok(p.points[3].ft); });
t('prose with no structure yields nothing rather than guesses', () => { const p = S.parseScheme('Candidates should discuss Wolsey and Charles V.'); assert.strictEqual(p.max, null); assert.strictEqual(p.levels.length, 0); assert.strictEqual(p.points.length, 0); });
t('uploaded bands applied when consistent with the question', () => { const custom = 'Level 1 1-5\nLevel 2 6-10\nLevel 3 11-14\nLevel 4 15-19\nLevel 5 20-25'; const ad = S.adaptType(S.T.H25, S.parseScheme(custom)); assert.deepStrictEqual(ad.t.grids[0].levels, [[1, 5], [6, 10], [11, 14], [15, 19], [20, 25]]); assert.ok(ad.applied.length); assert.deepStrictEqual(S.T.H25.grids[0].levels[2], [11, 15], 'original type untouched'); });
t('uploaded bands ignored when they do not fit the question', () => assert.strictEqual(S.adaptType(S.T.H25, S.parseScheme(AQAPSY)).applied.length, 0));
t('AO split from the scheme applied', () => assert.deepStrictEqual(S.adaptType(S.T.PS16A, S.parseScheme(AQAPSY)).t.aoSplit, [['AO1', 6], ['AO3', 10]]));
t('wrong scheme for the question is flagged with a matching type', () => { const w = S.schemeWarnings(S.T.H25, S.parseScheme(AQAPSY), 25, S.T); assert.strictEqual(w[0].kind, 'max'); const w2 = S.schemeWarnings(S.T.PS8, S.parseScheme(AQAPSY), 8, S.T); assert.ok(w2[0].alt.includes('PS16')); });
t('maths scheme total mismatch flagged', () => assert.ok(S.schemeWarnings(S.T.MQ, S.parseScheme(MATHS), 5, S.T).some(w => w.kind === 'points')));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
