/* saemark marking core: subject engines, question types, prompts, validation, confidence, benchmarking.
   Pure functions only (no DOM), so it can be unit-tested in Node and inlined into the page. */
var SAE = (function () {
const ENGINE_VERSION = '2.2.0';

/* ================= SUBJECT ENGINES ================= */
const SUBJ = {
 History: {
  boards: 'AQA 7042', engine: 'essay',
  method: `HISTORY ENGINE. Judge the answer as a sustained argument, not a list of facts. Distinguish narrative/description (recounting events) from analysis (explaining causation, consequence, change/continuity, significance, and weighing factors). Extensive knowledge that is not used to argue is capped at Level 2-3 however accurate. Reward precise, relevant evidence (names, dates, statistics, legislation) only where it supports a point. Check chronological range across the full date span in the question. Assess the final judgement: is it reached, is it substantiated by the preceding argument, is it consistent with it? Credit valid interpretations and factors not in the indicative content. Historiography is not required in AO1 essays and earns nothing unless it advances the argument. For AO3 extract questions: credit understanding of each extract's overall argument and evaluation using contextual knowledge; provenance of the historian is not credited. For AO2 source questions: credit provenance, tone, emphasis and content judged against context for the specific enquiry.`,
  notes: `AQA History examiner reports repeatedly note: narrative answers are capped low; the strongest answers sustain a line of argument from introduction to conclusion; answers must cover the whole date range; precise evidence separates Level 4 from Level 3; balance must be real weighing of alternatives; an asserted but unsupported judgement is "partially substantiated" (Level 4 not 5).`,
  cmd: {'assess the validity':'judge how far the statement is correct, weighing evidence for and against, and reach a substantiated judgement','to what extent':'weigh the factor/claim against alternatives and reach a judgement on degree','how far':'weigh the factor/claim against alternatives and reach a judgement on degree','how convincing':'evaluate each extract\'s argument against contextual knowledge','assess the value':'judge usefulness of each source for the stated enquiry using provenance, tone, content and context','how significant':'judge importance against criteria and alternatives','how successful':'establish criteria for success and judge against them'}
 },
 Politics: {
  boards: 'Edexcel 9PL0', engine: 'essay',
  method: `POLITICS ENGINE. AO1 knowledge, AO2 analysis, AO3 evaluation are judged together to find the level. Analysis means developed chains of reasoning explaining why a point supports or rejects the view; evaluation means judging which side is stronger and why, paragraph by paragraph, leading to a justified conclusion. Name-dropped examples without explanation of relevance earn little. Contemporary, specific examples strengthen AO1. Answers that do not consider the view and the alternative in a balanced way cannot go above Level 2. In source questions AO2/AO3 marks come only from points drawn from the source. In political ideas questions, named thinkers must be linked to their actual ideas. Recognise nuanced or unusual but valid arguments.`,
  notes: `Edexcel Politics examiner reports: AO3 is usually the weakest objective; one-sided answers are capped at Level 2; conclusions must follow from the judgements made; generic examples without development add little.`,
  cmd: {'evaluate':'weigh the view and the alternative, judge which is stronger, reach a justified conclusion','examine':'consider carefully and explain similarities/differences; no judgement required','analyse':'break down and explain with chains of reasoning; no judgement required','to what extent':'weigh agreement and disagreement and judge degree','using the source':'arguments must come from the source; own knowledge only to support them'}
 },
 Psychology: {
  boards: 'AQA 7182', engine: 'essay',
  method: `PSYCHOLOGY ENGINE. Separate AO1 (accurate knowledge of theories, concepts, research, terminology), AO2 (application to the scenario or stem, using its specific details), and AO3 (evaluation: supporting/contradicting research used as evidence, methodological issues, strengths/limitations, issues and debates). Do not award AO3 for generic criticism unconnected to the theory in the question ("lacks ecological validity" with no explanation earns little). Reward elaborated evaluation (point, evidence, explanation of why it matters, link back) over lists. Check that studies are described accurately; inaccurate details limit AO1. Description of a study is AO1 unless it is used as evidence for or against the theory.`,
  notes: `AQA Psychology examiner reports: most common weakness is too much description and undeveloped, list-like evaluation; in scenario questions application must use the stem's details; no reference to the stem prevents the top level.`,
  cmd: {'discuss':'describe and evaluate','outline':'brief description, AO1 only','describe':'AO1 detail','evaluate':'strengths and limitations with elaboration','explain':'show how/why','refer to':'application to the stem is required (AO2)','briefly evaluate':'short elaborated evaluation'}
 },
 Business: {
  boards: 'AQA 7132 / Edexcel 9BS0', engine: 'essay',
  method: `BUSINESS ENGINE. Distinguish knowledge (definitions, theory), application (use of the specific business context and data; generic statements that could apply to any business are not application), analysis (developed chains of reasoning showing causes and consequences for the business), and evaluation (weighing arguments, short vs long term, stakeholder impacts, alternative strategies, what the judgement depends on and why, leading to a supported recommendation or conclusion). "It depends" without saying on what and why earns no evaluation credit. For calculations award method marks for correct formula and working even if the final answer is wrong; check units and rounding.`,
  notes: `Business examiner reports: weak answers are generic and not rooted in the case; strongest answers make a clear, justified recommendation tied to the context; "recommend" questions need a recommendation, not a summary.`,
  cmd: {'analyse':'develop chains of reasoning in context; no judgement required','assess':'weigh and judge','evaluate':'weigh and reach a supported judgement','to what extent':'weigh and judge degree','discuss':'present both sides and conclude','justify':'give reasons for the chosen option and against alternatives','recommend':'choose an option and justify it against the alternative','calculate':'show working; method marks available','explain':'reasoned account in context'}
 },
 Economics: {
  boards: 'AQA 7136 / Edexcel 9EC0', engine: 'essay',
  method: `ECONOMICS ENGINE. Distinguish knowledge and understanding, application to the context/data, analysis (logical chains of economic reasoning, use of theory and correctly drawn diagrams integrated into the explanation) and evaluation (assessing magnitude, time period (short-run vs long-run), assumptions, unintended consequences, stakeholder impacts, likelihood, prioritisation, leading to a supported judgement). Simply stating that something "depends" earns no evaluation credit unless the answer explains on what and why. Diagrams: check axes labels, curves, shifts and new equilibria; a diagram that is wrong or not explained in the text earns little. If a diagram image is supplied, examine it.`,
  notes: `Economics examiner reports: correctly labelled diagrams integrated into the analysis access the top KAA level; evaluation must be developed and a justified conclusion reached; generic evaluation lists score low.`,
  cmd: {'evaluate':'weigh and reach a supported judgement','discuss':'both sides with a supported conclusion','assess':'weigh and judge','analyse':'chains of reasoning, often with a diagram','examine':'consider and evaluate','explain':'reasoned economic explanation','with the help of a diagram':'a correct, labelled diagram used in the explanation is required','calculate':'show working'}
 },
 Spanish: {
  boards: 'AQA 7692', engine: 'language',
  method: `SPANISH ENGINE. Assess language quality and content separately. Language (AO3): range of vocabulary and structures (complex sentences, subjunctive, varied tenses, idiom) and accuracy (verb formation, agreement, ser/estar, por/para, prepositions, accents only where grammatical or ambiguous). Distinguish minor errors that do not impede meaning from major errors that do. Do NOT invent errors: only report an error if you can quote the exact erroneous Spanish and give the correction. A grammatically correct alternative construction is not an error. Content (AO4): critical, analytical response to the work, with relevant evidence (references to characters, events, techniques, quotations), focus on the question, and justified conclusions. For translation: there are many valid translations; credit any that preserve the meaning and are grammatically correct; identify omissions and mistranslations; distinguish minor grammatical slips from meaning errors.`,
  notes: `AQA Spanish examiner reports: grammatical accuracy is the main area for improvement; strongest essays analyse rather than narrate the plot and sustain focus on the question.`,
  cmd: {'analiza':'analyse with evidence','evalúa':'weigh and judge','hasta qué punto':'judge the extent, with justification','justifica':'support with evidence and reasoning','examina':'examine critically','translate':'convey full meaning accurately'}
 },
 Maths: {
  boards: 'Edexcel 9MA0 / AQA 7357', engine: 'maths',
  method: `MATHS ENGINE. Mark point by point against the mark scheme, never holistically. M marks: method, awarded for a correct method applied to the problem even with arithmetic slips. dM: dependent on the previous M mark. A marks: accuracy, dependent on the preceding M mark(s). B marks: independent of method. ft: follow-through, award later marks on a correct method using an earlier wrong value. Verify the student's algebra and arithmetic independently with the CAS tools: check equivalence of expressions rather than string matching; accept any equivalent correct form unless the question demands a specific form (exact value, simplified, given sig figs/dp). Credit alternative valid methods with equivalent marks. Where working is required ("show that", "use algebra", "show your working"), an unsupported answer earns no method marks. "Show that" answers must reach the given result with sufficient working. Do not award A marks for a correct answer obtained from a wrong method.`,
  notes: `Maths examiner reports: lost marks most often come from missing working, premature rounding, and not giving answers in the required form.`,
  cmd: {'show that':'every step needed to reach the given result must be shown','prove':'rigorous complete argument with conclusion','hence':'must use the previous result','hence or otherwise':'previous result recommended but other valid methods accepted','exact':'no decimal approximations','find':'working may earn method marks','solve':'all solutions in the range','give your answer to':'rounding requirement'}
 }
};

/* ================= QUESTION TYPES ================= */
const T = {
 /* ---- History AQA ---- */
 H25:{s:'History',board:'AQA',spec:'7042',name:'Essay (Component 1/2 Section B)',max:25,mode:'levels',src:false,verified:true,len:'800-950 words',
  grids:[{key:'main',label:'Overall',ao:'AO1',max:25,levels:[[1,5],[6,10],[11,15],[16,20],[21,25]],
  desc:`L5 21-25: very good understanding of the full demands of the question; well organised, effectively delivered; well-selected, precise supporting information; fully analytical with balance; well-substantiated judgement. L4 16-20: good understanding of the demands; well organised; range of clear and specific supporting information; good conceptual awareness; analytical and balanced, judgement may be only partially substantiated. L3 11-15: understanding of the question; some organisation; largely accurate information but may lack specificity or precision; some balance and judgement, with some generalist or poorly supported statements. L2 6-10: descriptive or partial, limited understanding; limited scope of information, may include inaccuracy or irrelevance; comment largely unsupported. L1 1-5: question largely misunderstood; vague or irrelevant; generalist comment.`}],
  tips:['A clear line of argument from intro to conclusion','Precise evidence: names, dates, figures, laws','Cover the whole date range in the question','Weigh factors against each other','A substantiated judgement']},
 H30E:{s:'History',board:'AQA',spec:'7042/1',name:'Extracts / interpretations (Component 1 Section A)',max:30,mode:'levels',src:'Extracts',verified:true,len:'900-1050 words',
  grids:[{key:'main',label:'Overall',ao:'AO3',max:30,levels:[[1,6],[7,12],[13,18],[19,24],[25,30]],
  desc:`L5 25-30: very good understanding of the interpretations in all three extracts with strong contextual awareness; well-supported, convincing evaluation of each. L4 19-24: good understanding of all three, context used to evaluate; mostly well supported but may lack depth or breadth in places. L3 13-18: some supported comment on all three extracts and the strength of their arguments; analysis/evaluation partial or uneven. L2 7-12: accurate comment on at least two extracts; some analysis but little evaluation; some generalisation or irrelevance. L1 1-6: accurate understanding of only one extract, or generalist treatment of two or three. No comparison between extracts required; historian provenance not credited.`}],
  tips:['Identify each extract\'s overall argument','Test each argument with precise context','Treat all three extracts with similar depth','Judge how convincing each is','No provenance of the historian']},
 H30S:{s:'History',board:'AQA',spec:'7042/2',name:'Sources value (Component 2 Section A)',max:30,mode:'levels',src:'Sources',verified:false,len:'900-1050 words',
  grids:[{key:'main',label:'Overall',ao:'AO2',max:30,levels:[[1,6],[7,12],[13,18],[19,24],[25,30]],
  desc:`L5 25-30: very good understanding of all three sources in content and provenance, combined with strong contextual awareness, for a balanced, well-substantiated judgement of value; limitations minor. L4 19-24: good understanding of all three in content and provenance with awareness of context; balanced judgement but may lack depth or breadth. L3 13-18: some understanding of all three in content and provenance; some context; partial judgement. L2 7-12: some accurate comment on value of at least two sources, or all three with limited understanding; limited context. L1 1-6: partially accurate comment on one or more sources; little context. Descriptive answers ignoring provenance, tone and emphasis cap low.`}],
  tips:['Provenance: who, when, why, audience','Tone and emphasis','Use context to test content','Value for the specific enquiry','No comparison needed']},
 /* ---- Politics Edexcel ---- */
 P30:{s:'Politics',board:'Edexcel',spec:'9PL0',name:'30-mark essay',max:30,mode:'levels',src:false,verified:true,len:'900-1050 words',aoSplit:[['AO1',10],['AO2',10],['AO3',10]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO2, AO3',max:30,levels:[[1,6],[7,12],[13,18],[19,24],[25,30]],
  desc:`Holistic across AO1 (10), AO2 (10), AO3 (10). L5 25-30: thorough, in-depth, effectively selected knowledge; perceptive analysis with sustained, convincing reasoning supporting and rejecting the view; fully relevant evaluation, consistently substantiated, fully focused and justified conclusions. L4 19-24: accurate, carefully selected knowledge; consistent analysis with coherent reasoning; mostly relevant evaluation, mostly substantiated, mostly justified conclusions. L3 13-18: mostly accurate knowledge; mostly focused analysis with logical reasoning; generally relevant evaluation, many arguments substantiated, some focused conclusions. L2 7-12: some accurate knowledge; emerging analysis; some relevant evaluation, partly substantiated, generic conclusions. L1 1-6: superficial knowledge; limited analysis; simple descriptive judgements.`}],
  caps:'No balance (view AND alternative) = maximum Level 2. Judgement must appear in the conclusion.',
  tips:['View and alternative, balanced, or capped at Level 2','Specific, recent examples (AO1)','Explain why each point matters (AO2)','Judge which side is stronger in each paragraph (AO3)','Conclusion matches your judgements']},
 P30S:{s:'Politics',board:'Edexcel',spec:'9PL0',name:'30-mark source question',max:30,mode:'levels',src:'Source',verified:true,len:'850-1000 words',aoSplit:[['AO1',10],['AO2',10],['AO3',10]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO2, AO3',max:30,levels:[[1,6],[7,12],[13,18],[19,24],[25,30]],
  desc:`Same level descriptors as the 30-mark essay but "political information" means the source and AO2 requires comparative analysis of the views in the source. L5 25-30 thorough knowledge, perceptive comparative analysis, fully substantiated evaluation and justified conclusions; L4 19-24 accurate knowledge, consistent comparative analysis, mostly substantiated evaluation; L3 13-18 mostly accurate, mostly focused, generally relevant evaluation; L2 7-12 some accurate knowledge, emerging comparison, generic conclusions; L1 1-6 superficial.`}],
  caps:'AO2 and AO3 only for points drawn from the source; own knowledge earns AO1 only. No balance or no comparative analysis of the source = maximum Level 2.',
  tips:['Every argument starts from the source','Own knowledge only supports source points','Compare both sides of the source','Judge which side is stronger','Judgement in the conclusion']},
 P24:{s:'Politics',board:'Edexcel',spec:'9PL0',name:'24-mark political ideas',max:24,mode:'levels',src:false,verified:true,len:'750-900 words',aoSplit:[['AO1',8],['AO2',8],['AO3',8]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO2, AO3',max:24,levels:[[1,4],[5,9],[10,14],[15,19],[20,24]],
  desc:`L5 20-24: thorough, in-depth knowledge of concepts, theories and thinkers; perceptive comparative analysis with sustained reasoning; fully relevant evaluation with fully justified conclusions. L4 15-19: accurate, carefully selected; consistent comparison; mostly justified conclusions. L3 10-14: mostly accurate; mostly focused comparison; some focused conclusions. L2 5-9: some accurate knowledge; emerging comparison; generic conclusions. L1 1-4: superficial.`}],
  caps:'Must refer to specified thinkers (named, with their ideas) or maximum Level 2. Must be balanced or maximum Level 2.',
  tips:['Name thinkers and their actual ideas','Compare strands within the ideology','Agreement vs disagreement','Judgement in every paragraph','Conclusion answers "to what extent"']},
 P12:{s:'Politics',board:'Edexcel',spec:'9PL0/3',name:'12-mark comparative',max:12,mode:'levels',src:false,verified:false,len:'420-520 words',aoSplit:[['AO1',6],['AO2',6]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO2',max:12,levels:[[1,3],[4,6],[7,9],[10,12]],
  desc:`AO1 (6) and AO2 comparative analysis (6), no AO3. L4 10-12: accurate, thorough knowledge, effectively selected; perceptive comparative analysis with sustained, coherent reasoning. L3 7-9: mostly accurate, well selected; focused comparative analysis. L2 4-6: some accurate knowledge; emerging comparison. L1 1-3: superficial; simplistic comparison. Must be comparative throughout (US vs UK). No conclusion needed.`}],
  tips:['Three developed points','Compare in every sentence','Examples from both countries','Explain why the difference exists','No conclusion needed']},
 /* ---- Psychology AQA ---- */
 PS16:{s:'Psychology',board:'AQA',spec:'7182',name:'16-mark discuss',max:16,mode:'levels',src:false,verified:true,len:'650-800 words',aoSplit:[['AO1',6],['AO3',10]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO3',max:16,levels:[[1,4],[5,8],[9,12],[13,16]],
  desc:`L4 13-16: knowledge accurate and generally well detailed; evaluation thorough and effective; minor detail/expansion sometimes lacking; clear, coherent, focused; specialist terminology used effectively. L3 9-12: knowledge evident, occasional inaccuracies; discussion apparent and mostly effective; mostly clear and organised, lacks focus in places; some appropriate terminology. L2 5-8: limited knowledge, focus mainly on description; discussion of limited effectiveness; lacks clarity, accuracy and organisation in places; terminology sometimes inappropriate. L1 1-4: very limited knowledge; discussion limited, poorly focused or absent; terminology absent or inappropriate.`}],
  tips:['About one third AO1, two thirds AO3','Elaborate each evaluation point','Research as evidence, not more description','Specialist terminology','Issues and debates add depth']},
 PS16A:{s:'Psychology',board:'AQA',spec:'7182',name:'16-mark discuss with scenario',max:16,mode:'levels',src:'Scenario / stem',verified:true,len:'650-800 words',aoSplit:[['AO1',6],['AO2',4],['AO3',6]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO2, AO3',max:16,levels:[[1,4],[5,8],[9,12],[13,16]],
  desc:`L4 13-16: knowledge accurate and generally well detailed; application effective; discussion thorough and effective; clear, coherent, focused; terminology used effectively. L3 9-12: knowledge evident, occasional inaccuracies; application/discussion apparent and mostly effective. L2 5-8: limited knowledge, mainly description; application and/or discussion of limited effectiveness. L1 1-4: very limited; application/discussion limited or absent.`}],
  caps:'No reference to the scenario = cannot reach Level 4.',
  tips:['Quote details from the scenario','Link each point to the stem','Still evaluate in depth','No scenario = no Level 4','Precise terminology']},
 PS8:{s:'Psychology',board:'AQA',spec:'7182',name:'8-mark outline and evaluate',max:8,mode:'levels',src:false,verified:false,len:'330-420 words',aoSplit:[['AO1',3],['AO3',5]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO3',max:8,levels:[[1,2],[3,4],[5,6],[7,8]],
  desc:`L4 7-8: knowledge accurate with some detail; evaluation effective; clear, coherent; terminology used effectively. L3 5-6: knowledge evident, occasional inaccuracies; evaluation apparent and mostly effective. L2 3-4: limited knowledge; evaluation of limited effectiveness. L1 1-2: very limited knowledge; evaluation limited or absent.`}],
  tips:['Brief accurate outline','Two developed evaluation points','Explain why each matters','Terminology','No intro or conclusion needed']},
 /* ---- Business ---- */
 BA9:{s:'Business',board:'AQA',spec:'7132',name:'9-mark analyse',max:9,mode:'levels',src:false,verified:true,len:'300-400 words',aoSplit:[['AO1',2],['AO2',3],['AO3',4]],
  grids:[{key:'main',label:'Overall',ao:'AO1, AO2, AO3',max:9,levels:[[1,3],[4,6],[7,9]],
  desc:`L3 7-9: good response focused on the demands; sound knowledge and understanding of concepts; correct analysis developed in the context of the question with clear chains of reasoning. L2 4-6: reasonable response; some knowledge; analysis with some development and some application. L1 1-3: limited response; limited knowledge; analysis with little development and mainly descriptive application. No evaluation required.`}],
  tips:['Two developed lines of argument','Chains of reasoning: because… which leads to… so…','Apply to the business type','No conclusion needed','Use precise terms']},
 BA16:{s:'Business',board:'AQA',spec:'7132',name:'16-mark evaluate (case study)',max:16,mode:'levels',src:'Case information',verified:false,len:'550-700 words',
  grids:[{key:'main',label:'Overall',ao:'AO1-AO4',max:16,levels:[[1,3],[4,6],[7,10],[11,13],[14,16]],
  desc:`L5 14-16: excellent response; well-developed analysis in context; well-supported evaluation throughout leading to a justified judgement. L4 11-13: good response; good analysis in context; supported evaluation and a judgement. L3 7-10: reasonable response; some analysis in context; some evaluation. L2 4-6: limited response; limited analysis and application. L1 1-3: weak response; isolated knowledge.`}],
  tips:['Use the data in the case','Analyse both sides in context','Judgement that depends on clearly stated factors','Short vs long term','Stakeholders']},
 BA25:{s:'Business',board:'AQA',spec:'7132',name:'25-mark essay',max:25,mode:'levels',src:false,verified:false,len:'800-1000 words',
  grids:[{key:'main',label:'Overall',ao:'AO1-AO4',max:25,levels:[[1,5],[6,10],[11,15],[16,20],[21,25]],
  desc:`L5 21-25: excellent response fully focused on the demands; sound, well-developed analysis in context; well-supported, insightful evaluation throughout and a justified judgement. L4 16-20: good response; developed analysis in context; supported evaluation and judgement. L3 11-15: reasonable response; some analysis in context with some development; some supported evaluation. L2 6-10: limited response; limited analysis, mainly descriptive; little evaluation. L1 1-5: weak response; isolated knowledge, little relevance.`}],
  tips:['Define key terms in context','Balanced analysis with chains of reasoning','Evaluation throughout, not just at the end','Justified judgement','Real business examples']},
 BE20:{s:'Business',board:'Edexcel',spec:'9BS0',name:'20-mark evaluate / recommend',max:20,mode:'levels',src:'Case extract',verified:false,len:'650-850 words',aoSplit:[['Knowledge',4],['Application',4],['Analysis',6],['Evaluation',6]],
  grids:[{key:'main',label:'Overall',ao:'K, Ap, An, E',max:20,levels:[[1,4],[5,8],[9,14],[15,20]],
  desc:`L4 15-20: accurate, thorough knowledge; application to the business context throughout; coherent, developed chains of reasoning; evaluation with full awareness of competing arguments, leading to a supported judgement/recommendation. L3 9-14: accurate knowledge; relevant application; developed chains of reasoning; evaluation with an attempt to weigh competing arguments and a judgement. L2 5-8: elements of knowledge; some application; chains of reasoning presented but may be incomplete; generic evaluation with little weighing. L1 1-4: isolated knowledge; weak or no application; generic assertions.`}],
  caps:'One-sided answers cannot reach the top level. "Recommend" questions need a justified recommendation.',
  tips:['Rooted in the case throughout','Both options or both sides','Developed chains of reasoning','Weigh, don\'t just list','Clear justified recommendation']},
 /* ---- Economics ---- */
 EA9:{s:'Economics',board:'AQA',spec:'7136',name:'9-mark analyse (often with diagram)',max:9,mode:'levels',src:false,verified:false,len:'300-400 words',
  grids:[{key:'main',label:'Overall',ao:'AO1-AO3',max:9,levels:[[1,3],[4,6],[7,9]],
  desc:`L3 7-9: precise knowledge; correct, well-labelled diagram integrated in the analysis where relevant; well-developed, logical chains of reasoning. L2 4-6: some relevant knowledge and analysis; some weaknesses (e.g. diagram errors, incomplete chains). L1 1-3: limited knowledge; very limited analysis; diagram absent or wrong.`}],
  tips:['Accurate diagram, fully labelled','Explain the diagram in the text','Logical chains of reasoning','Define terms','No evaluation needed']},
 EA25:{s:'Economics',board:'AQA',spec:'7136',name:'25-mark evaluate / discuss',max:25,mode:'levels',src:false,verified:true,len:'650-900 words',
  grids:[{key:'main',label:'Overall',ao:'AO1-AO4',max:25,levels:[[1,5],[6,10],[11,15],[16,20],[21,25]],
  desc:`L5 21-25: sound, focused analysis and well-supported evaluation: good knowledge, well applied with good use of data/context; well-focused analysis with clear, logical chains of reasoning; supported evaluation throughout and in a final conclusion. L4 16-20: sound, focused analysis and some supported evaluation. L3 11-15: reasonable analysis but generally unsupported evaluation. L2 6-10: some analysis, limited evaluation. L1 1-5: very weak; little relevant analysis or evaluation.`}],
  tips:['Diagram integrated into analysis','Use the extract data','Short run vs long run, magnitude, assumptions','Evaluation throughout','Justified conclusion']},
 EE25:{s:'Economics',board:'Edexcel',spec:'9EC0',name:'25-mark essay',max:25,mode:'levels',src:false,verified:true,len:'800-1000 words',
  grids:[
   {key:'kaa',label:'Knowledge, application, analysis',ao:'KAA',max:16,levels:[[1,4],[5,8],[9,12],[13,16]],
    desc:`L4 13-16: precise knowledge and understanding; economic ideas carefully selected and applied to the context; logical, coherent chains of reasoning; accurate diagrams integrated. L3 9-12: accurate knowledge; ideas selected and applied appropriately; chains of reasoning with some development. L2 5-8: some knowledge, mostly generic application; chains of reasoning partial. L1 1-4: isolated or imprecise knowledge; generic or irrelevant examples; little reasoning.`},
   {key:'ev',label:'Evaluation',ao:'EV',max:9,levels:[[1,3],[4,6],[7,9]],
    desc:`L3 7-9: evaluative comments supported by relevant reasoning; appraisal of competing arguments leading to a supported judgement. L2 4-6: evaluative comments with some supporting reasoning; some appraisal. L1 1-3: identification of generic evaluative comments, no supporting evidence or reasoning.`}],
  tips:['Labelled diagrams integrated in KAA','Micro and macro links where asked','Developed evaluation (magnitude, time, assumptions)','Weigh competing arguments','Justified final judgement']},
 EE15:{s:'Economics',board:'Edexcel',spec:'9EC0',name:'15-mark discuss/assess',max:15,mode:'levels',src:'Extract (optional)',srcOptional:true,verified:false,len:'500-650 words',
  grids:[
   {key:'kaa',label:'Knowledge, application, analysis',ao:'KAA',max:9,levels:[[1,3],[4,6],[7,9]],
    desc:`L3 7-9: precise knowledge; ideas carefully applied to the context/data; logical chains of reasoning; accurate diagrams where relevant. L2 4-6: accurate knowledge; some application; some developed reasoning. L1 1-3: isolated knowledge; generic; little reasoning.`},
   {key:'ev',label:'Evaluation',ao:'EV',max:6,levels:[[1,2],[3,4],[5,6]],
    desc:`L3 5-6: evaluation supported by reasoning, appraisal of competing arguments, supported judgement. L2 3-4: evaluation with some reasoning. L1 1-2: generic evaluative comments.`}],
  tips:['Use the extract','Diagram where relevant','Two developed KAA points','Substantial evaluation','Judgement']},
 /* ---- Spanish ---- */
 SP40:{s:'Spanish',board:'AQA',spec:'7692/2',name:'Essay on a book or film (40)',max:40,mode:'levels',src:false,verified:true,len:'about 300 words in Spanish',
  grids:[
   {key:'ao3',label:'Language (AO3)',ao:'AO3',max:20,levels:[[1,4],[5,8],[9,12],[13,16],[17,20]],
    desc:`17-20: language mainly accurate with only occasional minor errors; wide range of vocabulary and complex structures used appropriately. 13-16: generally accurate with some minor errors; good range of vocabulary and some complex structures. 9-12: reasonably accurate, some major errors; reasonable range. 5-8: limited accuracy, frequent errors that sometimes impede communication; limited range. 1-4: very limited accuracy and range; errors often impede communication.`},
   {key:'ao4',label:'Critical response (AO4)',ao:'AO4',max:20,levels:[[1,4],[5,8],[9,12],[13,16],[17,20]],
    desc:`17-20: excellent critical and analytical response to the question; ideas well developed; conclusions convincing and well supported by evidence from the work. 13-16: good critical response; ideas developed; conclusions generally supported. 9-12: reasonable response, some analysis, some evidence; tendency to narrate. 5-8: limited response; mostly description; little evidence. 1-4: very limited; little relevance.`}],
  tips:['Analyse, don\'t retell the plot','Evidence: characters, scenes, techniques, short quotes','Subjunctive, varied tenses, complex sentences','Check agreements and verb endings','Clear conclusion that answers the question']},
 SPTS:{s:'Spanish',board:'AQA',spec:'7692/1',name:'Translation into Spanish',max:10,mode:'points',src:'English text to translate',verified:false,len:'',
  pointsGuide:`Divide the English passage into meaning sections (use the official sections if supplied; otherwise about 10 sections of equal weight, 1 mark each). A section earns its mark only if the meaning is fully conveyed in grammatically correct Spanish. Accent errors are accepted unless grammatical or causing ambiguity. Minor spelling slips that do not change meaning or grammar are tolerated; wrong verb forms, agreements or tense are not. Any valid alternative translation is accepted.`,
  tips:['Translate meaning, not word for word','Check tenses and agreements','Accents matter when grammatical','Don\'t omit any detail','Subjunctive where Spanish requires it']},
 SPTE:{s:'Spanish',board:'AQA',spec:'7692/1',name:'Translation into English',max:10,mode:'points',src:'Spanish text to translate',verified:false,len:'',
  pointsGuide:`Divide the Spanish passage into meaning sections (use official sections if supplied; otherwise about 10 sections, 1 mark each). A section earns its mark if its full meaning is conveyed in natural, accurate English. Accept any valid alternative rendering; penalise omissions, mistranslations and wrong tense/person; do not penalise stylistic choices that keep the meaning.`,
  tips:['Every detail of meaning','Natural English','Tense and person exactly','No omissions','Don\'t add information']},
 /* ---- Maths ---- */
 MQ:{s:'Maths',board:'Edexcel / AQA',spec:'9MA0 / 7357',name:'Maths question (point-marked)',max:5,maxEditable:true,mode:'points',src:false,verified:false,len:'',
  pointsGuide:`Use the supplied mark scheme points (M, dM, A, B, ft). If no scheme is supplied, first construct a standard Edexcel/AQA-style scheme for the question (marked PROVISIONAL), solving the question yourself and checking your answer with the CAS tools, then mark against it.`,
  tips:['Show every step','Keep exact values until the end','Answer in the form asked','State the conclusion in show-that/proof','Check units and rounding']}
};

/* ================= HELPERS ================= */
function levelOf(grid, m) { if (!m || m <= 0) return 0; const i = grid.levels.findIndex(([a, b]) => m >= a && m <= b); return i < 0 ? (m > grid.max ? grid.levels.length : 0) : i + 1; }
function clamp(x, lo, hi) { x = Math.round(+x); if (!isFinite(x)) x = lo; return Math.max(lo, Math.min(hi, x)); }
function words(s) { return (String(s || '').match(/\S+/g) || []).length; }
/* Paragraphs: if the text uses blank lines between paragraphs (typed essays, transcriptions, PDFs), single line breaks are
   line wraps inside a paragraph; otherwise each line is a paragraph. */
function paras(txt) { const s = String(txt || '').replace(/\r\n?/g, '\n'); const blocks = /\n[ \t]*\n/.test(s) ? s.split(/\n[ \t]*\n+/).map(p => p.replace(/[ \t]*\n[ \t]*/g, ' ')) : s.split('\n'); return blocks.map(p => p.trim()).filter(Boolean); }
function norm(s) { return String(s || '').toLowerCase().replace(/[‘’ʼ`´]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim(); }

function commandWords(subject, q) {
 const d = (SUBJ[subject] || {}).cmd || {}; const ql = norm(q); const out = [];
 Object.keys(d).sort((a, b) => b.length - a.length).forEach(w => { if (ql.includes(w) && !out.some(o => o.word.includes(w))) out.push({ word: w, meaning: d[w] }); });
 return out;
}

/* Robust JSON extraction: strips fences, finds the first balanced object, tolerates trailing commas. */
function parseJSON(text) {
 let s = String(text || '').replace(/```(?:json)?/gi, '');
 const start = s.indexOf('{'); if (start < 0) throw new Error('No JSON in response');
 let depth = 0, inStr = false, esc = false, end = -1;
 for (let i = start; i < s.length; i++) { const c = s[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true; else if (c === '{') depth++; else if (c === '}') { depth--; if (depth === 0) { end = i; break; } } }
 if (end < 0) throw new Error('Unterminated JSON in response');
 const body = s.slice(start, end + 1);
 try { return JSON.parse(body); } catch (e) { return JSON.parse(body.replace(/,\s*([}\]])/g, '$1')); }
}

/* Largest-remainder apportionment of a total across AO maxima, proportional to model's raw split. */
function apportion(total, split, raw) {
 const maxSum = split.reduce((s, a) => s + a[1], 0); total = clamp(total, 0, maxSum);
 let w = split.map((a, i) => { const r = raw && raw[i] != null ? Math.max(0, +raw[i] || 0) : a[1]; return r; });
 if (w.reduce((s, x) => s + x, 0) === 0) w = split.map(a => a[1]);
 const ws = w.reduce((s, x) => s + x, 0);
 let alloc = split.map((a, i) => Math.min(a[1], Math.floor(total * w[i] / ws)));
 let left = total - alloc.reduce((s, x) => s + x, 0);
 const order = split.map((a, i) => ({ i, r: total * w[i] / ws - Math.floor(total * w[i] / ws) })).sort((a, b) => b.r - a.r);
 let guard = 0;
 while (left > 0 && guard++ < 1000) { for (const o of order) { if (left <= 0) break; if (alloc[o.i] < split[o.i][1]) { alloc[o.i]++; left--; } } }
 return split.map((a, i) => ({ ao: a[0], max: a[1], mark: alloc[i] }));
}

/* Check evidence quotes against the answer; unverifiable quotes are hallucinated evidence. */
function verifyQuotes(answer, items) {
 const A = norm(answer); let ok = 0, bad = 0; const kept = [];
 (items || []).forEach(it => { const q = norm(it && it.quote); if (q.length < 6) { bad++; return; } if (A.includes(q)) { ok++; kept.push(it); } else { bad++; } });
 return { kept, ok, bad, ratio: ok + bad ? bad / (ok + bad) : 0 };
}

/* ================= OFFICIAL MARK SCHEME PARSING (deterministic) ================= */
function parseScheme(text) {
 const s = String(text || '').replace(/\r/g, '').replace(/[–—]/g, '-'); const out = { max: null, aos: {}, levels: [], points: [], hasIndicative: /indicative|credit (?:any )?other|accept/i.test(s) };
 const m = s.match(/\[\s*(\d{1,2})\s*marks?\s*\]/i) || s.match(/\(\s*(\d{1,2})\s*marks?\s*\)/i) || s.match(/(?:total|maximum)[^\d\n]{0,20}(\d{1,2})\s*marks?/i); if (m) out.max = +m[1];
 let a; const aoRe = /AO\s*([1-4])\s*(?:=|:|-)?\s*\(?\s*(\d{1,2})\s*(?:marks?)?\)?/gi; while ((a = aoRe.exec(s))) { if (out.aos['AO' + a[1]] == null) out.aos['AO' + a[1]] = +a[2] }
 const seen = {}; let l; const lvRe = /(?:^|\n)\s*(?:L(?:evel)?\s*)?([1-6])\s*[:.)]?\s+(\d{1,2})\s*-\s*(\d{1,2})\b/gi;
 while ((l = lvRe.exec(s))) { const lv = +l[1], lo = +l[2], hi = +l[3]; if (lo <= hi && !seen[lv]) { seen[lv] = 1; out.levels.push({ level: lv, lo, hi }) } }
 const lvRe2 = /Level\s*([1-6])\s*(?:\(|:|-)?\s*(\d{1,2})\s*-\s*(\d{1,2})/gi; while ((l = lvRe2.exec(s))) { const lv = +l[1]; if (!seen[lv]) { seen[lv] = 1; out.levels.push({ level: lv, lo: +l[2], hi: +l[3] }) } }
 out.levels.sort((x, y) => x.level - y.level);
 let p; const ptRe = /(?:^|\n)\s*(d?[MAB])(\d)\s*(ft)?\s*[:.\-)]?\s*(.*)/gi; while ((p = ptRe.exec(s))) out.points.push({ label: p[1].replace(/^d/i, 'd').toUpperCase().replace(/^D/, 'd') + p[2], value: +p[2], ft: !!p[3], text: p[4].trim() });
 // AO values that clearly are not a split (e.g. "AO1 = 1" lines repeated) are kept as found; consumers check sums.
 const aoSum = Object.values(out.aos).reduce((x, y) => x + y, 0); out.aoSum = aoSum;
 out.levelsValid = out.levels.length >= 2 && out.levels[0].lo === 1 && out.levels.every((b, i) => i === 0 || b.lo === out.levels[i - 1].hi + 1) && out.levels.every((b, i) => b.level === i + 1);
 out.pointsTotal = out.points.reduce((x, y) => x + y.value, 0);
 return out;
}
/* Use the uploaded scheme's own structure where it is clear and consistent; never silently guess. */
function adaptType(t, parsed, max) {
 if (!parsed) return { t, applied: [] }; const applied = []; let tt = t;
 if (t.mode === 'levels' && t.grids.length === 1 && parsed.levelsValid && parsed.levels[parsed.levels.length - 1].hi === t.max) {
  const lv = parsed.levels.map(b => [b.lo, b.hi]); const same = JSON.stringify(lv) === JSON.stringify(t.grids[0].levels);
  if (!same) { tt = Object.assign({}, t, { grids: [Object.assign({}, t.grids[0], { levels: lv })] }); applied.push(`Level bands taken from your mark scheme: ${parsed.levels.map(b => `L${b.level} ${b.lo}-${b.hi}`).join(', ')}.`) }
 }
 if (t.mode === 'levels' && t.grids.length === 1 && parsed.aoSum === t.max && Object.keys(parsed.aos).length > 1) {
  const split = Object.keys(parsed.aos).sort().map(k => [k, parsed.aos[k]]); if (JSON.stringify(split) !== JSON.stringify(t.aoSplit || [])) { tt = Object.assign({}, tt, { aoSplit: split }); applied.push(`AO split taken from your mark scheme: ${split.map(a => a[0] + ' ' + a[1]).join(', ')}.`) }
 }
 return { t: tt, applied };
}
function schemeWarnings(t, parsed, max, types) {
 const w = []; if (!parsed) return w; const qmax = max || t.max;
 if (parsed.max && parsed.max !== qmax) { const alt = Object.entries(types || {}).filter(([, v]) => v.s === t.s && v.max === parsed.max).map(([k]) => k); w.push({ kind: 'max', msg: `This mark scheme is for a ${parsed.max}-mark question, but the question type is out of ${qmax}.`, alt }) }
 if (t.mode === 'levels' && t.grids.length === 1 && parsed.levels.length && !parsed.levelsValid) w.push({ kind: 'levels', msg: 'Level bands in the mark scheme could not be read cleanly, so the standard bands are used.' });
 if (t.mode === 'levels' && t.grids.length === 1 && parsed.levelsValid && parsed.levels[parsed.levels.length - 1].hi !== t.grids[0].max) w.push({ kind: 'levels', msg: `The mark scheme's top band ends at ${parsed.levels[parsed.levels.length - 1].hi}, not ${t.grids[0].max}.` });
 if (t.mode === 'points' && parsed.points.length && parsed.pointsTotal !== qmax) w.push({ kind: 'points', msg: `The mark scheme's points add up to ${parsed.pointsTotal}, but the question is out of ${qmax}.` });
 return w;
}

/* ================= VALIDATION (Step 10) ================= */
function validate(t, R, answer) {
 const fixes = []; R = JSON.parse(JSON.stringify(R || {}));
 if (t.mode === 'levels') {
  const byKey = {}; (R.grids || []).forEach(g => { if (g && g.key) byKey[g.key] = g; });
  if (!R.grids && R.mark != null && t.grids.length === 1) byKey[t.grids[0].key] = { key: t.grids[0].key, level: R.level, mark: R.mark };
  R.grids = t.grids.map(g => {
   const r = byKey[g.key] || {}; let mark = clamp(r.mark, 0, g.max); let level = clamp(r.level, 0, g.levels.length);
   if (level === 0 && mark > 0) { level = levelOf(g, mark); fixes.push(`${g.label}: no level given; inferred Level ${level} from mark ${mark}.`); }
   if (level > 0) { const [lo, hi] = g.levels[level - 1]; if (mark < lo || mark > hi) { const m2 = mark < lo ? lo : hi; fixes.push(`${g.label}: mark ${mark} was outside the Level ${level} band (${lo}-${hi}); set to ${m2}.`); mark = m2; } }
   if (level === 0) mark = 0;
   return Object.assign({}, r, { key: g.key, label: g.label, max: g.max, level, mark });
  });
  R.total = R.grids.reduce((s, g) => s + g.mark, 0);
  if (t.aoSplit && t.grids.length === 1) { const raw = t.aoSplit.map(a => { const f = (R.aos || []).find(x => x && String(x.ao).toUpperCase() === a[0].toUpperCase()); return f ? f.mark : null; });
   const ap = apportion(R.total, t.aoSplit, raw.some(x => x != null) ? raw : null);
   const before = raw.reduce((s, x) => s + (+x || 0), 0); if (raw.some(x => x != null) && before !== R.total) fixes.push(`AO marks summed to ${before}, not ${R.total}; rebalanced.`);
   R.aos = ap.map(a => Object.assign({ comment: ((R.aos || []).find(x => x && String(x.ao).toUpperCase() === a.ao.toUpperCase()) || {}).comment || '' }, a)); }
 } else {
  const max = R.maxUsed || t.max; let pts = (R.points || []).filter(p => p && p.label);
  pts = pts.map(p => { const v = Math.max(1, clamp(p.value == null ? 1 : p.value, 1, 20)); const aw = clamp(p.awarded, 0, v); if (+p.awarded !== aw) fixes.push(`${p.label}: awarded ${p.awarded} clamped to ${aw}.`); return Object.assign({}, p, { value: v, awarded: aw }); });
  // dependency rule: A and dM marks need the preceding M mark
  let lastM = null; pts.forEach(p => { const L = String(p.label).toUpperCase(); if (/^M/.test(L)) lastM = p; if (/^DM/.test(L) || /^A/.test(L)) { if (lastM && lastM.awarded === 0 && p.awarded > 0 && !p.ft) { fixes.push(`${p.label} withdrawn: depends on a method mark that was not awarded.`); p.awarded = 0; } } if (/^DM/.test(L)) lastM = p; });
  // A double award is the same point (label + wording) credited twice for the same evidence; repeated labels such as two "A1: cao" lines for different steps are normal.
  const seen = new Set(); pts.forEach(p => { const crit = norm(p.criterion || ''); const k = crit && norm(p.quote || '') ? [String(p.label).toUpperCase(), crit, norm(p.quote)].join('|') : ''; if (!k || !p.awarded) return; if (seen.has(k)) { fixes.push(`${p.label} withdrawn: the same marking point ("${p.criterion}") was credited twice.`); p.awarded = 0 } else seen.add(k) });
  const vSum = pts.reduce((s, p) => s + p.value, 0); if (pts.length && vSum !== max) fixes.push(`Scheme points total ${vSum}, question is out of ${max}.`);
  R.points = pts; R.total = clamp(pts.reduce((s, p) => s + p.awarded, 0), 0, max); R.max = max;
 }
 const q = verifyQuotes(answer, R.evidence); R.evidence = q.kept; if (q.bad) fixes.push(`${q.bad} quoted piece(s) of evidence could not be found in the answer and were removed.`);
 const h = verifyQuotes(answer, R.highlights); R.highlights = h.kept;
 return { R, fixes, quoteStats: { ok: q.ok + h.ok, bad: q.bad + h.bad, ratio: (q.bad + h.bad) / Math.max(1, q.ok + q.bad + h.ok + h.bad) } };
}

/* Step 8: does the verifier disagree enough to need moderation? */
function disagreement(t, A, B) {
 if (!A || !B) return { needs: false, reasons: [] };
 const reasons = [];
 if (t.mode === 'levels') { A.grids.forEach((g, i) => { const b = B.grids[i]; if (b && g.level !== b.level) reasons.push(`${g.label}: Level ${g.level} vs Level ${b.level}`); }); }
 const tol = t.mode === 'levels' ? Math.max(1, Math.round((A.max || t.max) * 0.1)) : 0;
 if (Math.abs(A.total - B.total) > tol) reasons.push(`Total ${A.total} vs ${B.total}`);
 return { needs: reasons.length > 0, reasons };
}

/* ================= CONFIDENCE ================= */
function confidence(t, c) {
 // c: {final, primary, verifier, resolved, quoteRatio, words, ocr, hasScheme, bench:{n,mae,within1}, max}
 const max = c.max || t.max; const why = []; let p;
 const marks = [c.primary, c.verifier].filter(x => x != null);
 const spread = marks.length > 1 ? Math.abs(marks[0] - marks[1]) : null; if (spread == null && t.mode !== 'levels') {}
 if (t.mode === 'levels') {
  const g = t.grids[0]; const sameLevel = c.levelsAgree;
  if (c.verifier == null) { p = 0.55; why.push('Only one examiner\'s mark was available for this run, so it could not be cross-checked') }
  else { p = sameLevel ? 0.82 : 0.6; why.push(sameLevel ? 'Two independent markers put it in the same level' : 'The two markers disagreed on the level; a moderator resolved it') }
  if (spread != null) { const bw = (g.levels[0][1] - g.levels[0][0] + 1); p -= Math.min(0.15, 0.05 * spread / Math.max(1, bw / 2)); why.push(`Marker totals: ${c.primary} and ${c.verifier} (difference ${spread})`); }
  if (t.grids.length === 1 && c.finalLevel > 0) { const [lo, hi] = g.levels[c.finalLevel - 1]; const edge = Math.min(c.final - lo, hi - c.final); if (edge === 0 && hi > lo) { p -= 0.06; why.push(`Mark ${c.final} sits on the edge of the Level ${c.finalLevel} band (${lo}-${hi})`); } }
 } else {
  if (c.verifier == null) { p = 0.55; why.push('Only one examiner\'s mark was available for this run') } else
  p = spread === 0 ? 0.85 : 0.62; if (c.verifier != null) why.push(spread === 0 ? 'Two independent markers gave identical point-by-point totals' : `Markers differed (${c.primary} vs ${c.verifier}); resolved by moderation`);
  if (!c.hasScheme) { p -= 0.15; why.push('No official mark scheme supplied: marked against a provisional scheme'); }
 }
 if (c.resolved) { p -= 0.05; }
 if (c.hasScheme && t.mode === 'levels') { p += 0.03; why.push('Question-specific mark scheme supplied'); }
 if (!t.verified) { p -= 0.04; why.push('Level bands for this question type are from the standard board structure, not checked against a published scheme in this build'); }
 if (c.quoteRatio > 0.25) { p -= 0.08; why.push(`${Math.round(c.quoteRatio * 100)}% of cited evidence was not found in your answer and was discarded`); }
 if (c.ocr) { p -= 0.05; why.push('Transcribed from a photo: misreads can change the mark'); }
 const minW = t.mode === 'points' ? 0 : max <= 9 ? 120 : max <= 16 ? 300 : 450;
 if (minW && c.words < minW) { p -= 0.08; why.push(`Short answer (${c.words} words): harder to place reliably`); }
 if (c.bench && c.bench.n >= 5) { const pen = Math.min(0.2, c.bench.mae / max); p -= pen; why.push(`Your benchmark for this question type: mean error ${c.bench.mae.toFixed(1)} marks over ${c.bench.n} reference answers`); }
 else if (c.bench && c.bench.n > 0) why.push(`Only ${c.bench.n} benchmark answer${c.bench.n > 1 ? 's' : ''} for this question type (mean error ${c.bench.mae.toFixed(1)}): too few to measure accuracy, so not used`);
 else why.push('No benchmark data for this question type yet: accuracy is unmeasured');
 const cap = t.mode === 'points' && c.hasScheme ? 0.95 : 0.9;
 p = Math.max(0.15, Math.min(cap, p)); why.push(`Capped at ${Math.round(cap * 100)}%: AI marking is not a standardised human examiner`);
 const lo = Math.max(0, Math.min(...marks, c.final) - (c.bench && c.bench.n >= 5 ? Math.round(c.bench.mae) : 0));
 const hi = Math.min(max, Math.max(...marks, c.final) + (c.bench && c.bench.n >= 5 ? Math.round(c.bench.mae) : 0));
 return { pct: Math.round(p * 100), why, lo, hi };
}

/* ================= BENCHMARK METRICS ================= */
function metrics(rows) {
 // rows: {ref, pred, max, refLevel?, predLevel?}
 const n = rows.length; if (!n) return { n: 0 };
 let exact = 0, w1 = 0, ae = 0, over = 0, under = 0, bias = 0, lvN = 0, lvOk = 0;
 rows.forEach(r => { const d = r.pred - r.ref; if (d === 0) exact++; if (Math.abs(d) <= 1) w1++; ae += Math.abs(d); bias += d; if (d > 0) over++; if (d < 0) under++;
  if (r.refLevel != null && r.predLevel != null) { lvN++; if (+r.refLevel === +r.predLevel) lvOk++; } });
 return { n, exact: exact / n, within1: w1 / n, mae: ae / n, bias: bias / n, over: over / n, under: under / n, levelAgree: lvN ? lvOk / lvN : null, levelN: lvN };
}
function groupMetrics(rows, key) { const g = {}; rows.forEach(r => { (g[r[key]] = g[r[key]] || []).push(r); }); return Object.keys(g).sort().map(k => Object.assign({ group: k }, metrics(g[k]))); }
function consistency(pairs) { // pairs: [[a,b],...] repeated marks of same answer
 if (!pairs.length) return null; const d = pairs.map(([a, b]) => Math.abs(a - b)); return { n: pairs.length, meanDiff: d.reduce((s, x) => s + x, 0) / d.length, identical: d.filter(x => x === 0).length / d.length };
}
function regression(prevRows, curRows) {
 const ids = new Set(prevRows.map(r => r.id)); const common = curRows.filter(r => ids.has(r.id)); if (common.length < 3) return { comparable: false };
 const prev = metrics(prevRows.filter(r => common.some(c => c.id === r.id))), cur = metrics(common);
 const flags = []; if (cur.mae > prev.mae + 0.5) flags.push(`Mean error rose from ${prev.mae.toFixed(2)} to ${cur.mae.toFixed(2)}`);
 if (cur.within1 < prev.within1 - 0.1) flags.push(`Within-one agreement fell from ${Math.round(prev.within1 * 100)}% to ${Math.round(cur.within1 * 100)}%`);
 return { comparable: true, n: common.length, prev, cur, regressed: flags.length > 0, flags };
}

/* ================= MATHS (CAS) ================= */
function _toZero(math, s) { s = String(s).replace(/\*\*/g, '^').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√\s*\(/g, 'sqrt(').replace(/\bln\(/g, 'log(');
 const parts = s.split('='); if (parts.length > 2) throw new Error('More than one "="'); return parts.length === 2 ? { eq: true, node: math.parse(`(${parts[0]})-(${parts[1]})`) } : { eq: false, node: math.parse(s) }; }
function _symbols(math, node) { const set = new Set(); node.traverse(n => { if (n.isSymbolNode && !['e', 'pi', 'i', 'E', 'PI', 'Infinity'].includes(n.name) && typeof math[n.name] !== 'function') set.add(n.name); }); return [...set]; }
function casEquivalent(math, a, b) {
 let A, B; try { A = _toZero(math, a); B = _toZero(math, b); } catch (e) { return { equivalent: null, note: 'Could not parse: ' + e.message }; }
 const vars = [...new Set([..._symbols(math, A.node), ..._symbols(math, B.node)])];
 const fa = A.node.compile(), fb = B.node.compile(); let valid = 0, ok = 0, ratio = null; const seed = [0.37, 1.21, 2.13, 0.71, 1.67, 2.59, 0.53, 1.93, 1.09, 2.41];
 for (let k = 0; k < seed.length; k++) { const sc = {}; vars.forEach((v, j) => { sc[v] = seed[(k + j * 3) % seed.length] + 0.11 * j; });
  let x, y; try { x = fa.evaluate(sc); y = fb.evaluate(sc); } catch (e) { continue; }
  if (typeof x === 'object' && x && 're' in x) { if (Math.abs(x.im) > 1e-9) continue; x = x.re; } if (typeof y === 'object' && y && 're' in y) { if (Math.abs(y.im) > 1e-9) continue; y = y.re; }
  if (!isFinite(x) || !isFinite(y)) continue; valid++;
  if (A.eq && B.eq) { if (Math.abs(y) < 1e-12 && Math.abs(x) < 1e-12) { ok++; continue; } if (Math.abs(y) < 1e-12) continue; const r = x / y; if (ratio == null) ratio = r; if (Math.abs(r - ratio) <= 1e-7 * Math.max(1, Math.abs(ratio))) ok++; }
  else if (Math.abs(x - y) <= 1e-8 * Math.max(1, Math.abs(x), Math.abs(y))) ok++; }
 if (valid < 4) return { equivalent: null, note: 'Not enough valid sample points to decide', vars };
 return { equivalent: ok === valid, samples: valid, vars, note: A.eq && B.eq ? 'Compared as equations (up to a constant multiple)' : 'Compared numerically at sample points' };
}
function casEvaluate(math, expr, scope) { try { const v = _toZero(math, expr); if (v.eq) return { error: 'Use an expression, not an equation' }; const r = v.node.evaluate(scope || {}); return { value: typeof r === 'number' ? +r.toPrecision(12) : String(r) }; } catch (e) { return { error: e.message }; } }
function casSimplify(math, expr) { try { return { simplified: math.simplify(_toZero(math, expr).node).toString() }; } catch (e) { return { error: e.message }; } }
function casDerivative(math, expr, v) { try { return { derivative: math.derivative(_toZero(math, expr).node, v || 'x').toString() }; } catch (e) { return { error: e.message }; } }

/* ================= PROMPTS ================= */
function schemeBlock(t, ctx) {
 if (t.mode === 'levels') return t.grids.map(g => `${g.label} (${g.ao}, out of ${g.max}; bands ${g.levels.map((b, i) => `L${i + 1} ${b[0]}-${b[1]}`).join(', ')}):\n${g.desc}`).join('\n\n') + (t.caps ? `\nCAPS: ${t.caps}` : '');
 return `Point-based marking, total ${ctx.max || t.max} marks.\n${t.pointsGuide}`;
}
function contextBlock(t, ctx) {
 const S = SUBJ[t.s]; const cw = commandWords(t.s, ctx.q);
 return `SUBJECT ENGINE: ${t.s} - ${t.board} ${t.spec} - ${t.name}${ctx.qnum ? ` - Question ${ctx.qnum}` : ''}
${S.method}
${S.notes}

COMMAND WORDS DETECTED: ${cw.length ? cw.map(c => `"${c.word}" = ${c.meaning}`).join('; ') : 'none detected; infer the demand from the question wording'}

GENERIC MARK SCHEME
${schemeBlock(t, ctx)}
${ctx.ind ? `\nQUESTION-SPECIFIC ${t.mode === 'points' ? 'MARK SCHEME' : 'INDICATIVE CONTENT'} (${ctx.indSource || 'saemark'}; ${t.mode === 'points' ? 'follow these points; accept equivalent correct methods' : 'not exhaustive - credit any other valid, relevant material; do not penalise omissions of listed points if the answer reaches the level another way'}):\n${ctx.ind}\n` : ''}${ctx.scheme ? `\nOFFICIAL MARK SCHEME SUPPLIED BY THE STUDENT (takes priority over everything above where they differ):\n${ctx.scheme}\n` : ''}
QUESTION: ${ctx.q}
${ctx.src ? `\n${(t.src || 'MATERIAL').toString().toUpperCase()}:\n${ctx.src}\n` : ''}${ctx.images ? `\n(${ctx.images} image(s) of the student's work/diagrams are attached. Examine them.)\n` : ''}
STUDENT ANSWER (paragraphs labelled [P#]):
${paras(ctx.answer).map((p, i) => `[P${i + 1}] ${p}`).join('\n\n')}`;
}
const RULES = `MARKING RULES (follow in order; do not decide the mark first and justify it afterwards):
1. Read the whole answer. Identify what the question demands (command word, key terms, date range/context).
2. Collect evidence: quote exact phrases from the answer (copied character-for-character) and say which criterion/AO each meets or fails.
3. Use each level grid as a ladder: for each level from the lowest, state whether the answer meets that descriptor and why, citing evidence. Stop at the highest level fully met (best fit; do not pick holes).
4. Place within the level: top if it shows qualities of the next level, bottom if it only just meets the level, otherwise middle. Apply any caps.
5. Do not reward length, isolated sophisticated sentences, or knowledge not used to answer the question. Do not penalise concise but sophisticated answers. Do not invent requirements absent from the mark scheme. Credit valid alternative arguments and interpretations.
6. Only report a factual or language error if you can quote it exactly and are certain it is wrong.`;
const PRULES = `MARKING RULES (point-based):
1. Write or adopt the scheme as a list of points (label like M1, A1, B1, dM1; value; what earns it).
2. For each point, find the evidence in the student's work (exact quote) and decide awarded or not, with a reason. Apply dependency (A and dM need the preceding M) and follow-through (ft) correctly.
3. Verify the student's algebra/arithmetic and your own reference answer with the CAS tools where available rather than by eye; accept equivalent forms unless a form is demanded.
4. Never award marks for an unsupported answer where working is required.`;

function markerPrompt(t, ctx, role) {
 const isL = t.mode === 'levels'; const peace = ctx.peace && t.s === 'History';
 const head = role === 'verifier'
  ? `You are an independent senior ${t.board} examiner checking a script. You have NOT seen any other marker's decision. Mark it from scratch.`
  : `You are a senior ${t.board} A-level examiner, standardised for this paper. Mark exactly as a standardised examiner would: neither harsh nor generous.`;
 const levelsSchema = `"grids":[${t.grids ? t.grids.map(g => `{"key":"${g.key}","ladder":[{"level":1,"met":true|false,"reason":"<short, cite evidence>"}...],"level":<int>,"placement":"<top|middle|bottom of level and why>","mark":<int 0-${g.max}>}`).join(',') : ''}]`;
 const pointsSchema = `"provisionalScheme":true|false,"points":[{"label":"<M1|A1|B1|dM1...>","value":<int>,"criterion":"<what earns it>","quote":"<exact student text or empty>","awarded":<int>,"ft":true|false,"reason":"<why awarded/withheld>"}...],"referenceAnswer":"<your verified final answer>"`;
 if (role === 'verifier') return `${head}\n\n${contextBlock(t, ctx)}\n\n${isL ? RULES : PRULES}\n\nReturn ONLY JSON, no markdown, in this order:\n{"demands":"<one sentence>",${isL ? levelsSchema : pointsSchema}}`;
 const aoLine = t.aoSplit ? `,"aos":[${t.aoSplit.map(a => `{"ao":"${a[0]}","mark":<int 0-${a[1]}>,"comment":"<1-2 sentences>"}`).join(',')}]` : '';
 return `${head}\n\n${contextBlock(t, ctx)}\n\n${isL ? RULES : PRULES}\n
Return ONLY JSON, no markdown, with keys in THIS ORDER (evidence and reasoning before any mark):
{"demands":"<what the question requires: command word, key terms, scope>",
"evidence":[{"quote":"<EXACT text from the answer, 4-30 words>","p":<paragraph number>,"criterion":"<AO / descriptor element>","effect":"+"|"-","why":"<why it gains or loses credit>"}...6-12],
${isL ? levelsSchema + aoLine : pointsSchema},
"whyThisLevel":"<why this level/mark was selected, citing the descriptor>",
"whyNotNext":"<what is missing for the next level or the marks withheld, citing the descriptor>",
"awarded":["<specific reason marks were awarded>"...],
"withheld":["<specific reason marks were withheld>"...],
"next":["<specific, actionable improvement>"...3-4],
"summary":"<3-4 sentences, examiner voice>",
"highlights":[{"quote":"<EXACT text from the answer>","type":"s"|"w","comment":"<why>"}...5-10],
"notes":[{"p":<paragraph>,"text":"<margin comment, max 12 words>"}...],
"rewrites":[{"original":"<exact weak sentence>","improved":"<stronger version in the student's voice>","why":"<what it adds>"}...2-3],
"errors":["<quoted error and correction; only if certain>"]${peace ? `,
"peace":["<per body paragraph: which of Point, Evidence, Analysis, Counter-evidence & analysis, Evaluation, Historiography are present/missing; intro Define/Discuss/Decide; conclusion Decide/Compare/Provide>"]` : ''}}`;
}
function resolverPrompt(t, ctx, A, B, reasons) {
 const brief = (R) => t.mode === 'levels' ? R.grids.map(g => `${g.label}: Level ${g.level}, ${g.mark}/${g.max}. Ladder: ${(g.ladder || []).map(l => `L${l.level} ${l.met ? 'met' : 'not met'} (${l.reason})`).join('; ')}. Placement: ${g.placement || ''}`).join('\n') : (R.points || []).map(p => `${p.label} (${p.value}): ${p.awarded ? 'awarded' : 'withheld'} - ${p.reason || ''}`).join('\n');
 return `You are the Principal Examiner resolving a disagreement between two markers (a normal part of moderation). Do not split the difference by default and do not assume either marker is right. Revisit the mark scheme criteria, re-read the answer, check each disputed judgement against the descriptors and evidence, and decide.

${contextBlock(t, ctx)}

DISAGREEMENT: ${reasons.join('; ')}

MARKER A:
${brief(A)}

MARKER B:
${brief(B)}

Return ONLY JSON:
{"analysis":"<which specific criteria were disputed and what the evidence shows>",${t.mode === 'levels' ? `"grids":[${t.grids.map(g => `{"key":"${g.key}","level":<int>,"mark":<int 0-${g.max}>,"reason":"<cite descriptor and evidence>"}`).join(',')}]` : `"points":[{"label":"<label>","value":<int>,"awarded":<int>,"ft":true|false,"reason":"<why>"}...]`},"sidedWith":"A"|"B"|"neither","note":"<one sentence for the student explaining the final decision>","whyThisLevel":"<why the FINAL level/mark is right, citing the descriptor and evidence>","whyNotNext":"<what is missing for the next level or the marks withheld at the FINAL mark>","summary":"<3-4 sentences in examiner voice consistent with the FINAL mark>"}`;
}
function modelPrompt(t, ctx) {
 const isMaths = t.s === 'Maths', isSp = t.s === 'Spanish';
 return `You are a senior ${t.board} examiner and outstanding A-level teacher. ${isMaths ? 'Write a fully worked model solution that would earn full marks, with every step shown and annotated with the mark it earns (M1, A1, ...). Verify your answer with the CAS tools.' : `Write a model answer that would be placed securely in the TOP level, as a very strong 17-18 year old would write it in timed conditions (${t.len}).${isSp ? ' Write it in Spanish.' : ''} Use precise, accurate evidence that is on the specification. Do not invent facts, quotations, studies or statistics; leave out any detail you are unsure of.`}

${SUBJ[t.s].method}

${schemeBlock(t, ctx)}
${ctx.ind ? `\nINDICATIVE CONTENT / MARK SCHEME:\n${ctx.ind}\n` : ''}${ctx.scheme ? `\nOFFICIAL MARK SCHEME:\n${ctx.scheme}\n` : ''}${t.s === 'History' ? `Structure: introduction defining key terms, outlining the debate and stating a judgement; analytical paragraphs (point, evidence, analysis, counter-argument, evaluation linked to the question); conclusion that decides, compares factors and qualifies.\n` : ''}
QUESTION: ${ctx.q}
${ctx.src ? `MATERIAL:\n${ctx.src}\n` : ''}
Return ONLY JSON: {"mark":<int>,"paras":[{"label":"<Introduction|Paragraph 1|...|Conclusion|Step 1...>","text":"<text>","why":"<which AO/descriptor or mark point this earns>"}],"keyMoves":["<3-4 techniques to copy>"]}`;
}

/* Merge a moderator's decision into Examiner 1's result so marks and explanations always agree. */
function applyResolution(t, AR, res) {
 const merged = Object.assign({}, AR, t.mode === 'levels'
  ? { grids: AR.grids.map(g => { const x = (res.grids || []).find(y => y.key === g.key) || {}; return Object.assign({}, g, { level: x.level != null ? x.level : g.level, mark: x.mark != null ? x.mark : g.mark, placement: x.reason || g.placement }) }) }
  : { points: (res.points && res.points.length) ? res.points.map((p, i) => { const ap = AR.points || []; const base = ap.length === res.points.length ? ap[i] : null; return Object.assign({}, base || {}, p) }) : AR.points });
 const patch = {}; ['whyThisLevel', 'whyNotNext', 'summary'].forEach(k => { if (res[k]) patch[k] = res[k] });
 return { merged, patch };
}

function indicativePrompt(t, ctx) {
 const isP = t.mode === 'points';
 return `You are the Principal Examiner for ${t.board} ${t.spec}. Write the question-specific ${isP ? 'mark scheme' : 'indicative content'} for this ${t.s} question, as it would appear in an official mark scheme, based on the specification content.
${SUBJ[t.s].method}

${schemeBlock(t, ctx)}

QUESTION: ${ctx.q}
${ctx.src ? `MATERIAL:\n${ctx.src}\n` : ''}
${isP ? `Write a point scheme totalling exactly ${ctx.max || t.max} marks, one point per line in the form "M1: ...", "A1: ...", "B1: ...", "dM1: ...", including the final answer(s) and accepted equivalents. Solve the question yourself first and verify the answer with the CAS tools if available.` : `List the content an examiner would expect to credit: key knowledge (specific, accurate names, dates, studies, examples, thinkers or data relevant to this specification), the main arguments on each side, and what a top-level judgement or evaluation would weigh. ${t.src ? 'Refer to the supplied material where relevant. ' : ''}Do not invent facts, statistics or studies; leave out anything you are not sure of. Note that indicative content is not exhaustive.`}
Return ONLY JSON: {"ind":"<the ${isP ? 'scheme' : 'indicative content'} as plain text, using line breaks>"}`;
}

return { ENGINE_VERSION, indicativePrompt, applyResolution, parseScheme, adaptType, schemeWarnings, SUBJ, T, levelOf, clamp, words, paras, norm, commandWords, parseJSON, apportion, verifyQuotes, validate, disagreement, confidence, metrics, groupMetrics, consistency, regression, casEquivalent, casEvaluate, casSimplify, casDerivative, markerPrompt, resolverPrompt, modelPrompt, contextBlock };
})();
if (typeof module !== 'undefined') module.exports = SAE;
