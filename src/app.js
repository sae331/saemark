{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const {T,SUBJ}=SAE;
const SUBJECTS=[['History','AQA','#6c2bd9'],['Politics','Edexcel','#ff7a1a'],['Psychology','AQA','#b48cff'],['Business','AQA · Edexcel','#43139a'],['Economics','AQA · Edexcel','#f0610d'],['Spanish','AQA','#8f5cf0'],['Maths','Edexcel · AQA','#ff9a52']];
const DEF_TYPE={History:'H25',Politics:'P30',Psychology:'PS16',Business:'BA25',Economics:'EA25',Spanish:'SP40',Maths:'MQ'};

/* ---------- State ---------- */
let cur=null,last=null,subj='History',topic='All',status='all',board='All',modelFrom='ans',att=[];
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
let hist=store.get('sm-hist',[]),mine=store.get('sm-mine',[]),bench=store.get('sm-bench',[]),runs=store.get('sm-bench-runs',[]);
const inClaude=()=>!!window.claude?.use;
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=!!(navigator.standalone||window.matchMedia?.('(display-mode: standalone)').matches);
const getS=async()=>inClaude()?window.claude.use('sample'):PROV.sampler();
const subjOf=k=>(T[k]||{}).s||'History';
const tName=k=>{const t=T[k];return t?`${t.board} ${t.spec} · ${t.name}`:k};

function show(v){document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===v||(!['hist','bench'].includes(v)&&b.dataset.go==='pick')));scrollTo(0,0);if(v==='hist')renderHist();if(v==='bench')renderBench()}

/* ---------- Pick view ---------- */
const allQs=()=>[...QS.map((q,i)=>({...q,key:'b'+i})),...mine.map(q=>({...q,key:'m'+q.id,mine:true}))];
function doneMap(){const m={};hist.forEach(h=>{const d=m[h.q]||(m[h.q]={n:0,best:-1,t:h.t,max:h.max});d.n++;if(h.mark>d.best)d.best=h.mark});return m}
const hasModel=q=>{try{return!!localStorage.getItem('sm-model-'+q)}catch{return false}};
function renderPick(){
 const DM=doneMap();
 $('#subj').innerHTML=SUBJECTS.map(([s,b,c])=>`<button class="chip ${s===subj?'on':''}" data-s="${s}"><i style="background:${c}"></i>${s} · ${b}</button>`).join('');
 const boards=[...new Set(allQs().filter(q=>q.s===subj).map(q=>T[q.t].board))];
 if(!boards.includes(board))board='All';$('#boards').hidden=boards.length<2;
 $('#boards').innerHTML=['All',...boards].map(b=>`<button class="${b===board?'on':''}" data-b="${esc(b)}">${b==='All'?'All boards':esc(b)}</button>`).join('');
 const qs=allQs().filter(q=>q.s===subj&&(board==='All'||T[q.t].board===board));
 const groups=[...new Set(qs.map(q=>q.g||'Other'))];
 if(topic!=='All'&&!groups.includes(topic))topic='All';
 $('#topics').innerHTML=['All',...groups].map(g=>`<button role="tab" aria-selected="${g===topic}" class="${g===topic?'on':''}" data-g="${esc(g)}">${esc(g)}<b>${g==='All'?qs.length:qs.filter(q=>(q.g||'Other')===g).length}</b></button>`).join('');
 const inTopic=qs.filter(q=>topic==='All'||(q.g||'Other')===topic);
 const shown=inTopic.filter(q=>status==='all'||(status==='done')===!!DM[q.q]);
 $('#progress').textContent=`${inTopic.filter(q=>DM[q.q]).length} of ${inTopic.length} done`;
 document.querySelectorAll('#status button').forEach(b=>b.classList.toggle('on',b.dataset.v===status));
 const card=q=>{const d=DM[q.q],t=T[q.t],mx=q.max||t.max;return`<button class="q ${d?'isdone':''}" data-k="${q.key}"><span class="meta"><span class="tag">${esc(t.board)} · ${esc(t.name)}</span><span class="tag m">${mx} marks</span>${q.mine?'<span class="tag">Mine</span>':''}</span><p>${esc(q.q)}</p><span class="foot"><span>${d?`<span class="done">Done${d.n>1?' ×'+d.n:''} · best ${d.best}/${d.max||mx}</span>`:esc(q.note||'')}${hasModel(q.q)?(d||q.note?' · ':'')+'Model ready':''}</span>${q.mine?`<span class="del" data-del="${q.id}" role="button" aria-label="Delete question">Delete</span>`:''}</span></button>`};
 let html=`<button class="q custom" data-k="new"><span class="tag">Any question</span><p>Add your own question, from a past paper, your teacher or a textbook</p></button>`;
 if(topic==='All')groups.forEach(g=>{const gq=shown.filter(q=>(q.g||'Other')===g);if(gq.length)html+=`<div class="ghead">${esc(g)}</div>`+gq.map(card).join('')});
 else html+=shown.map(card).join('');
 $('#qlist').innerHTML=html;
 $('#topicList').innerHTML=[...new Set(allQs().filter(q=>q.s===subj).map(q=>q.g))].map(g=>`<option value="${esc(g)}">`).join('');
}
$('#subj').onclick=e=>{const b=e.target.closest('.chip');if(b){subj=b.dataset.s;topic='All';board='All';renderPick()}};
$('#boards').onclick=e=>{const b=e.target.closest('button');if(b){board=b.dataset.b;topic='All';renderPick()}};
$('#status').onclick=e=>{const b=e.target.closest('button');if(b){status=b.dataset.v;renderPick()}};
$('#topics').onclick=e=>{const b=e.target.closest('button');if(b){topic=b.dataset.g;renderPick()}};
$('#qlist').onclick=e=>{
 const d=e.target.closest('[data-del]');
 if(d){e.stopPropagation();mine=mine.filter(q=>q.id!==+d.dataset.del);store.set('sm-mine',mine);renderPick();return}
 const b=e.target.closest('.q');if(!b)return;const k=b.dataset.k;
 if(k==='new'){openQ({s:subj,t:DEF_TYPE[subj],q:'',custom:true,g:topic==='All'?'':topic});return}
 const q=allQs().find(x=>x.key===k);if(q)openQ({...q,custom:false});
};
$('#saveQ').onclick=()=>{
 const q=$('#cq').value.trim(),g=$('#ctopic').value.trim()||'Other',tk=$('#ctype').value;
 if(!q){$('#saveMsg').textContent='Add the question first.';return}
 const max=T[tk].maxEditable?(parseInt($('#cmax').value,10)||T[tk].max):undefined;
 if(!mine.some(m=>m.q===q)){mine.push({id:Date.now(),s:subjOf(tk),t:tk,g,q,max,scheme:$('#scheme').value.trim()||undefined});store.set('sm-mine',mine)}
 $('#saveMsg').textContent=`Saved under ${g}.`;renderPick();

/* ---------- Your own AI (outside Claude) ---------- */
function renderAI(){const c=PROV.get();const chip=$('#aiChip');if(inClaude()){chip.hidden=true;return}chip.hidden=false;
 chip.textContent=c&&c.key?`AI: ${PROV.NAMES[c.p]} · ${String(c.model||'').replace(/^.*\//,'')}`:'Connect AI';
 $('#modelOpt').hidden=!(c&&c.key);if(c&&c.key)$('#aiNow').textContent=`Connected to ${PROV.NAMES[c.p]}.`}
async function fillModels(){const c=PROV.get();if(!c)return;const sel=$('#aiModel');sel.innerHTML=`<option>${esc(c.model||'')}</option>`;
 try{const ids=await PROV.listModels(c);if(ids.length){if(c.model&&!ids.includes(c.model))ids.unshift(c.model);sel.innerHTML=ids.map(id=>`<option ${id===c.model?'selected':''}>${esc(id)}</option>`).join('')}}catch(e){$('#aiMsg').textContent=e.message}}
const DL={mac:'https://github.com/sae331/saemark/releases/latest/download/saemark-mac.dmg',win:'https://github.com/sae331/saemark/releases/latest/download/saemark-windows-setup.exe'};
const isDesktop=!!window.saemarkDesktop?.isDesktop;
let gptPoll=null;
async function desktopChatGPT(){const m=$('#aiMsg');try{const r=await fetch('/api/chatgpt/login-url',{cache:'no-store'});const {url}=await r.json();await window.saemarkDesktop.openExternal(url);
 m.textContent='Finish signing in with ChatGPT in your browser, then come back here.';clearInterval(gptPoll);const t0=Date.now();
 gptPoll=setInterval(async()=>{const st=await PROV.chatgptStatus();if(st.signedIn){clearInterval(gptPoll);useChatGPT('Signed in with ChatGPT.')}else if(Date.now()-t0>600000){clearInterval(gptPoll);m.textContent='Sign-in timed out. Try again.'}},2000)}catch(e){m.textContent='Couldn\'t start ChatGPT sign-in: '+(e.message||'error')}}
async function renderGPT(){const box=$('#gptOpt');const local=await PROV.isLocal();
 if(!local&&isIOS){box.innerHTML=`<p class="muted" style="font-size:14px;margin:0">Signing in with a ChatGPT plan needs local saemark on a Mac or Windows computer, because Apple doesn't let it run on iPhone or iPad. Here, use Continue with Claude, OpenRouter (which includes ChatGPT models) or an API key.</p>`;return}
 if(!local){box.innerHTML=`<p class="muted" style="font-size:14px;margin:0 0 10px">Mark on your ChatGPT Plus or Pro plan with local saemark, a free app that runs on your computer.</p><div class="row"><a class="btn pri" href="${DL.mac}">Download for Mac</a><a class="btn pri" href="${DL.win}">Download for Windows</a></div>`;return}
 $('#claudeOpt').hidden=true; // Claude plans only work inside Claude itself; locally, use an Anthropic API key
 const st=await PROV.chatgptStatus();const c=PROV.get();
 if(st.signedIn){box.innerHTML=`<p style="font-size:14px;margin:0 0 10px">Signed in${st.email?` as <b>${esc(st.email)}</b>`:''}.</p><div class="row"><button class="btn pri" id="gptUse">${c&&c.p==='chatgpt'?'Using your ChatGPT plan':'Use my ChatGPT plan'}</button>${isDesktop?'<button class="btn" id="gptSwitch">Switch account</button>':'<a class="btn" href="/api/chatgpt/login">Switch account</a>'}</div>`;if(isDesktop)$('#gptSwitch').onclick=desktopChatGPT;
  $('#gptUse').onclick=()=>useChatGPT('Using your ChatGPT plan.')}
 else{box.innerHTML=`<p class="muted" style="font-size:14px;margin:0 0 10px">Use your ChatGPT Plus or Pro plan. You'll sign in on OpenAI's own page${isDesktop?' in your browser':''}; saemark never sees your password.</p>`+(isDesktop?`<button class="btn pri big" id="gptDesk">Sign in with ChatGPT</button>`:`<a class="btn pri big" href="/api/chatgpt/login" style="display:flex;justify-content:center;align-items:center;text-decoration:none">Sign in with ChatGPT</a>`);if(isDesktop)$('#gptDesk').onclick=desktopChatGPT}}
async function useChatGPT(msg){const m=$('#aiMsg');m.textContent='Loading your ChatGPT models…';try{const ids=await PROV.listModels({p:'chatgpt'});const model=PROV.defaultModel('chatgpt',ids);if(!model)throw new Error('No models are available on this ChatGPT account.');PROV.set({p:'chatgpt',key:'local',model});m.textContent=`${msg} Model: ${model}.`;renderAI();fillModels();renderGPT()}catch(e){m.textContent=e.message}}
function openConnect(msg){$('#aiMsg').textContent=msg||'';$('#connect').hidden=false;renderAI();fillModels();renderGPT()}
async function connectKey(p,key){const m=$('#aiMsg');key=key.trim();if(!key){m.textContent='Paste a key first.';return}m.textContent='Checking your key…';
 try{const cfg={p,key};const ids=await PROV.listModels(cfg);cfg.model=PROV.defaultModel(p,ids);if(!cfg.model)throw new Error('No suitable models found on this account.');PROV.set(cfg,$('#remember').checked);m.textContent=`Connected. Using ${cfg.model}.`;$('#anKey').value='';$('#oaKey').value='';$('#orKey').value='';renderAI();fillModels()}
 catch(e){m.textContent=e.message||'That key didn\'t work.'}}
$('#aiChip').onclick=()=>openConnect();
$('#orBtn').onclick=()=>{$('#aiMsg').textContent='Opening OpenRouter…';PROV.startOpenRouter()};
$('#anSave').onclick=()=>connectKey('anthropic',$('#anKey').value);
$('#orSave').onclick=()=>connectKey('openrouter',$('#orKey').value);
if(isIOS&&standalone)$('#orNote').textContent='On the Home Screen app, OpenRouter sign-in may finish in Safari instead. If it does, paste an OpenRouter key here:';
$('#oaSave').onclick=()=>connectKey('openai',$('#oaKey').value);
$('#aiModel').onchange=()=>{const c=PROV.get();if(c){c.model=$('#aiModel').value;let rem=true;try{rem=!!localStorage.getItem('sm-ai')}catch{}PROV.set(c,rem);renderAI();$('#aiMsg').textContent=`Using ${c.model}.`}};
$('#aiDisconnect').onclick=()=>{const c=PROV.get();if(c&&c.p==='chatgpt')PROV.chatgptLogout().then(renderGPT);PROV.set(null);$('#aiMsg').textContent='Disconnected. Your key was removed from this browser.';renderAI()};
$('#aiClose').onclick=()=>{$('#connect').hidden=true};
$('#dlClose').onclick=()=>{$('#dl').hidden=true};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#connect').hidden=true;$('#dl').hidden=true}});
(async()=>{const qp=new URLSearchParams(location.search);if(qp.get('chatgpt')==='signed-in'){history.replaceState(null,'',location.pathname+location.hash);openConnect('');useChatGPT('Signed in with ChatGPT.')}
 try{const c=await PROV.finishOpenRouter();if(c)openConnect(`Signed in with OpenRouter. Using ${c.model}.`)}catch(e){openConnect('OpenRouter sign-in failed: '+(e.message||'try again'))}renderAI();
 setTimeout(async()=>{renderAI();const local=await PROV.isLocal();if(local)$('#claudeOpt').hidden=true;if(!inClaude()&&!local){const b=$('#install');b.hidden=false;b.textContent=isIOS?'Add to Home Screen':'Download for Mac & Windows';$('#dlIOS').hidden=!isIOS;$('#dlDesk').hidden=isIOS;$('#dTitle').textContent=isIOS?'saemark on iPhone and iPad':'saemark for Mac and Windows';b.onclick=()=>{$('#dl').hidden=false};
  let dis=false;try{dis=localStorage.getItem('sm-ios-dismiss')==='1'}catch{}if(isIOS&&!standalone&&!dis)$('#iosBanner').hidden=false}},800)})();
$('#iosClose').onclick=()=>{$('#iosBanner').hidden=true;try{localStorage.setItem('sm-ios-dismiss','1')}catch{}};

/* ---------- Desktop app (Mac & Windows, installed through the Claude desktop app) ---------- */
function drawIcon(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
 x.fillStyle='#6c2bd9';x.beginPath();x.roundRect(0,0,256,256,56);x.fill();
 x.strokeStyle='#ff7a1a';x.lineWidth=18;x.lineCap='round';x.beginPath();x.arc(128,128,82,-1.2,4.6);x.stroke();
 x.strokeStyle='#fff';x.lineWidth=22;x.lineJoin='round';x.beginPath();x.moveTo(86,132);x.lineTo(116,162);x.lineTo(172,100);x.stroke();
 return c.toDataURL('image/png')}
(async()=>{const d=await window.claude?.use?.('desktop').catch(()=>null);if(!d)return;
 if(d.app?.dock){d.app.dock.setIcon(drawIcon()).catch(()=>{});return}
 const btn=$('#install');const offer=st=>{if(st==='available'){btn.textContent='Download for Mac & Windows';btn.hidden=false}else if(st==='installed'&&d.install.open){btn.textContent='Open the saemark app';btn.hidden=false}else if(st!=='opened'&&st!=='cancelled')btn.hidden=true};
 btn.onclick=()=>{const open=btn.textContent.startsWith('Open');(open?d.install.open():d.install.request()).then(offer,()=>{})};
 try{offer(await d.install.state())}catch{}})();
};

/* ---------- Answer view ---------- */
$('#ctype').innerHTML=SUBJECTS.map(([s])=>`<optgroup label="${s}">`+Object.entries(T).filter(([,v])=>v.s===s).map(([k,v])=>`<option value="${k}">${esc(v.board)} · ${esc(v.name)}${v.maxEditable?'':` (${v.max})`}</option>`).join('')+'</optgroup>').join('');
$('#bType').innerHTML=$('#ctype').innerHTML;
function openQ(q){
 cur={...q};$('#err').hidden=true;
 $('#customBox').hidden=!q.custom;
 if(q.custom){$('#ctype').value=q.t;$('#cq').value='';$('#ctopic').value=q.g||'';$('#saveMsg').textContent=''}
 $('#essay').value=store.get('sm-draft-'+(q.custom?'c':q.q),'');
 $('#src').value=store.get('sm-src-'+q.q,'')||q.srcText||'';
 $('#scheme').value=store.get('sm-scheme-'+q.q,'');$('#ownScheme').open=!!$('#scheme').value;$('#msBox').open=false;$('#reviewNote').hidden=true;$('#schemeInfo').innerHTML='';$('#msOwnTag').hidden=!$('#scheme').value;setTimeout(schemeChanged);
 $('#qnum').value='';$('#cmax').value=q.max||'';att=[];renderAtt();cur.ocr=false;
 syncQ();count();show('ans');
}
function curType(){return cur.custom?$('#ctype').value:cur.t}
/* ---------- Question-specific mark schemes: built in, or written once by the principal-examiner prompt and cached ---------- */
function bankInd(q){const b=allQs().find(x=>x.q===q);return b?(b.scheme||b.ind||null):null}
function knownInd(q){const b=bankInd(q);if(b)return{text:b,source:'built into saemark'};const g=store.get('sm-ind-'+q,null);return g?{text:g,source:'written by saemark for this question'}:null}
async function getInd(t,q,src,max){const k=knownInd(q);if(k)return k;const s=await getS();if(!s)return null;
 const opts={modelTier:'complex',cache:false};if(t.s==='Maths'){const tl=await casTools();if(tl)opts.tools=tl}
 const r=await ask(s,SAE.indicativePrompt(t,{q,src,max}),opts);if(!r||!r.ind)return null;store.set('sm-ind-'+q,String(r.ind));return{text:String(r.ind),source:'written by saemark for this question'}}
function renderScheme(){
 const tk=curType(),t=T[tk],q=cur.custom?$('#cq').value.trim():cur.q,k=q?knownInd(q):null;
 const grids=t.mode==='levels'?t.grids.map(g=>`<p style="margin:10px 0 4px;font-weight:700">${esc(g.label)} · ${esc(g.ao)} · out of ${g.max}</p><p style="margin:0;font-size:14px">${esc(g.desc)}</p>`).join('')+(t.caps?`<p style="margin:8px 0 0;font-size:14px"><b>Caps:</b> ${esc(t.caps)}</p>`:''):`<p style="margin:10px 0 0;font-size:14px">${esc(t.pointsGuide)}</p>`;
 $('#msSrc').textContent=k?'· ready':'· written automatically when you mark';
 $('#msBody').innerHTML=`<p class="muted" style="font-size:13px;margin:8px 0 0">${esc(t.board)} ${esc(t.spec)} level descriptors (paraphrased from the published mark schemes)${t.verified?'':', bands not yet checked against a published scheme'}:</p>`+grids+
  `<p style="margin:14px 0 4px;font-weight:700">${t.mode==='points'?'Mark scheme':'Indicative content'} for this question</p>`+(k?`<p class="muted" style="font-size:13px;margin:0 0 6px">${esc(k.source)}. Not exhaustive: other valid points are credited.</p><div style="white-space:pre-wrap;font-size:14px">${esc(k.text)}</div>`:`<p class="muted" style="font-size:14px;margin:0">saemark writes this the first time you mark or open it.</p>`);
 $('#msGen').hidden=!!k||!q;
}
function curMax(){const t=T[curType()];if(t.maxEditable){const v=parseInt($('#cmax').value,10);return v>0?v:(cur.max||t.max)}return t.max}
function syncQ(){
 const tk=curType(),t=T[tk];cur.t=tk;setTimeout(renderScheme);
 $('#qbox').innerHTML=`<span class="meta row" style="gap:6px"><span class="tag">${esc(t.s)}</span><span class="tag">${esc(t.board)} ${esc(t.spec)}</span><span class="tag">${esc(t.name)}</span><span class="tag m">${curMax()} marks</span></span>`+(cur.custom?'':`<h2>${esc(cur.q)}</h2>`);
 $('#srcBox').hidden=!t.src;$('#srcL').textContent=t.src?(t.src+(t.srcOptional?' (optional)':'')):'';
 $('#maxBox').hidden=!(t.maxEditable&&cur.custom);
 $('#tips').innerHTML=t.tips.map(x=>`<li>${esc(x)}</li>`).join('');
 $('#peace').closest('label').hidden=t.s!=='History';
 $('#essay').placeholder=t.s==='Maths'?'Type your working line by line, or attach a photo of it on the right.':t.s==='Spanish'?'Escribe tu respuesta aquí. Leave a blank line between paragraphs.':'Type or paste your answer. Leave a blank line between paragraphs.';
}
$('#ctype').onchange=syncQ;$('#cmax').oninput=syncQ;$('#cq').oninput=()=>renderScheme();
$('#msGen').onclick=async()=>{const tk=curType(),t=T[tk],q=cur.custom?$('#cq').value.trim():cur.q;if(!q)return;$('#msGen').disabled=true;$('#msGen').textContent='Writing the mark scheme…';
 try{await getInd(t,q,t.src?$('#src').value.trim():'',curMax())}catch(e){$('#msSrc').textContent='· couldn\'t write it: '+(e.message||'try again')}$('#msGen').disabled=false;$('#msGen').textContent='Write it now';renderScheme()};
function count(){const n=SAE.words($('#essay').value);$('#wc').textContent=n+' words';store.set('sm-draft-'+(cur?.custom?'c':cur?.q),$('#essay').value)}
$('#essay').oninput=count;
$('#back1').onclick=()=>show('pick');

/* ---------- Attachments (sent to markers) ---------- */
function renderAtt(){$('#attMsg').textContent=att.length?`${att.length} image${att.length>1?'s':''} attached`:'None attached';$('#attClear').hidden=!att.length}
async function addAtt(files){files=files.filter(f=>f.type.startsWith('image/'));if(!files.length)return;
 const s=await getS();try{const lim=await s?.limits?.();if(lim&&!lim.images){$('#attMsg').textContent='Images aren\'t available here.';return}}catch{}
 att=[...att,...files].slice(0,6);renderAtt()}
$('#att').onchange=e=>addAtt([...e.target.files]);
const ad=$('#attDrop');ad.ondragover=e=>{e.preventDefault();ad.classList.add('over')};ad.ondragleave=()=>ad.classList.remove('over');ad.ondrop=e=>{e.preventDefault();ad.classList.remove('over');addAtt([...e.dataTransfer.files])};
$('#attClear').onclick=()=>{att=[];renderAtt()};

/* ---------- Uploads: answer, question, mark scheme ---------- */
function showReview(res){const n=$('#reviewNote');const how={text:'a text file',word:'a Word document','pdf text':'the PDF\'s text','scanned pdf':'a scanned PDF (read by AI)',photo:'photos (read by AI)'};
 n.innerHTML=`<b>Check this before marking.</b> Read from ${esc(res.method.map(m=>how[m]||m).join(' and '))}. Make sure the text below matches your answer word for word${res.usedAI?', especially names, dates and numbers':''}.`+(res.warnings.length?`<ul style="margin:6px 0 0;padding-left:18px">${res.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:'');n.hidden=false}
async function uploadTo(files,purpose,msgEl,apply){files=[...files];if(!files.length)return;msgEl.textContent='Reading…';
 try{const res=await EXTRACT.extract(files,{purpose,getS,onStatus:m=>msgEl.textContent=m});apply(res);msgEl.textContent=`Done${res.warnings.length?' (see notes)':''}. Check the text.`;return res}
 catch(e){msgEl.textContent=e.code==='rate_limited'?'Too many requests just now. Try again in a minute.':(e.message||'Couldn\'t read that file.');if(/Connect AI/.test(e.message||'')&&!inClaude())openConnect('Connect an AI to read photos and scanned pages.')}}
async function ocr(files){await uploadTo(files,'answer',$('#ocrMsg'),res=>{const ta=$('#essay');ta.value=(ta.value.trim()?ta.value.trim()+'\n\n':'')+res.text;count();cur.ocr=cur.ocr||res.usedAI;showReview(res)})}
const drop=$('#drop');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};drop.ondragleave=()=>drop.classList.remove('over');
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');ocr(e.dataTransfer.files)};
$('#photo').onchange=e=>{ocr(e.target.files);e.target.value=''};
$('#qFile').onchange=e=>{uploadTo(e.target.files,'question',$('#qMsg'),res=>{$('#cq').value=res.text;renderScheme()});e.target.value=''};
$('#sFile').onchange=e=>{uploadTo(e.target.files,'scheme',$('#sMsg'),res=>{$('#scheme').value=res.text;schemeChanged()});e.target.value=''};
function schemeChanged(){const v=$('#scheme').value.trim(),q=cur.custom?$('#cq').value.trim():cur.q;if(q)store.set('sm-scheme-'+q,v);$('#msOwnTag').hidden=!v;
 const box=$('#schemeInfo');if(!v){box.innerHTML='';return}const tk=curType(),t=T[tk],p=SAE.parseScheme(v);
 const bits=[];if(p.max)bits.push(`${p.max} marks`);if(Object.keys(p.aos).length)bits.push(Object.entries(p.aos).map(([k,n])=>k+' '+n).join(', '));if(p.levels.length)bits.push(`${p.levels.length} levels (${p.levels.map(b=>`L${b.level} ${b.lo}-${b.hi}`).join(', ')})`);if(p.points.length)bits.push(`${p.points.length} marking points (${p.pointsTotal} marks)`);
 const ws=SAE.schemeWarnings(t,p,curMax(),T);const ad=SAE.adaptType(t,p);
 box.innerHTML=`<p style="margin:0">${bits.length?'Found in your mark scheme: '+esc(bits.join(' · ')):'No mark totals or level bands found; it will be used as indicative content.'}</p>`+ad.applied.map(x=>`<p style="margin:4px 0 0;color:var(--good)">${esc(x)}</p>`).join('')+
  ws.map(w=>`<p style="margin:4px 0 0;color:var(--bad);font-weight:600">${esc(w.msg)}${w.alt&&w.alt.length&&cur.custom?` <button class="btn" data-alt="${w.alt[0]}" style="min-height:32px">Switch to ${esc(T[w.alt[0]].board)} ${esc(T[w.alt[0]].name)}</button>`:''}</p>`).join('');
 box.querySelectorAll('[data-alt]').forEach(b=>b.onclick=()=>{$('#ctype').value=b.dataset.alt;syncQ();schemeChanged()})}
$('#scheme').oninput=schemeChanged;

/* ---------- CAS tools for maths (mathjs loaded on demand) ---------- */
let mathP=null;
function loadMath(){if(window.math)return Promise.resolve(window.math);if(mathP)return mathP;mathP=new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/mathjs@15.2.0/lib/browser/math.js';sc.onload=()=>res(window.math);sc.onerror=()=>{mathP=null;rej(new Error('Could not load the maths engine'))};document.head.append(sc)});return mathP}
async function casTools(){
 let m;try{m=await loadMath()}catch{return undefined}
 const str={type:'string'};
 return[
  {name:'cas_equivalent',description:'Check whether two expressions (or two equations) are mathematically equivalent by numeric sampling. Use ^ for powers, log(x) for ln, sqrt(), sin(), cos(), e, pi.',inputSchema:{type:'object',properties:{a:str,b:str},required:['a','b']},execute:({a,b})=>SAE.casEquivalent(m,a,b)},
  {name:'cas_evaluate',description:'Evaluate an expression numerically, optionally with variable values in scope (e.g. {"x":2}).',inputSchema:{type:'object',properties:{expr:str,scope:{type:'object'}},required:['expr']},execute:({expr,scope})=>SAE.casEvaluate(m,expr,scope)},
  {name:'cas_simplify',description:'Simplify an algebraic expression.',inputSchema:{type:'object',properties:{expr:str},required:['expr']},execute:({expr})=>SAE.casSimplify(m,expr)},
  {name:'cas_derivative',description:'Differentiate an expression with respect to a variable.',inputSchema:{type:'object',properties:{expr:str,variable:str},required:['expr']},execute:({expr,variable})=>SAE.casDerivative(m,expr,variable)}
 ];
}

/* ---------- Marking pipeline ---------- */
async function ask(s,prompt,opts,retry=true){
 try{const r=await s(prompt,opts);return SAE.parseJSON(r.text)}
 catch(e){if(retry&&e.code==='rate_limited'){await new Promise(r=>setTimeout(r,20000));return ask(s,prompt,opts,false)}
  if(retry&&/JSON/.test(e.message||'')){return ask(s,prompt+'\n\nYour previous reply was not valid JSON. Reply with the JSON object only.',opts,false)}throw e}
}
async function runPipeline(job,onStep=()=>{}){
 // job: {tk,q,qnum,answer,src,scheme,images,peace,max,ocr}
 const t0=T[job.tk],s=await getS();
 const parsed=job.scheme?SAE.parseScheme(job.scheme):null;const ad=SAE.adaptType(t0,parsed);const t=ad.t;
 const schemeNotes=[...ad.applied,...SAE.schemeWarnings(t0,parsed,job.max,T).map(w=>w.msg)];if(!s)throw Object.assign(new Error(inClaude()?'Marking isn\'t available here.':'Connect your AI first (top right).'),{code:'no_claude'});
 onStep(1);
 let ind=null;try{ind=await getInd(t,job.q,job.src,job.max)}catch{}
 const ctx={q:job.q,qnum:job.qnum,answer:job.answer,src:job.src,scheme:job.scheme,ind:ind?.text,indSource:ind?.source,peace:job.peace,images:(job.images||[]).length,max:job.max};
 const tools=t.s==='Maths'?await casTools():undefined;
 const base={modelTier:'complex',cache:false};if(job.images?.length)base.images=job.images;if(tools)base.tools=tools;
 let [pa,pb]=await Promise.allSettled([ask(s,SAE.markerPrompt(t,ctx,'primary'),base),ask(s,SAE.markerPrompt(t,ctx,'verifier'),base)]);
 const fatal=e=>['no_claude','not_granted','no_credits'].includes(e?.code);
 if(pa.status!=='fulfilled'&&!fatal(pa.reason)){ // Examiner 1 writes the feedback, so retry it once rather than show marks without explanations
  pa=await ask(s,SAE.markerPrompt(t,ctx,'primary'),base).then(v=>({status:'fulfilled',value:v}),e=>({status:'rejected',reason:e}))}
 if(pa.status!=='fulfilled'&&pb.status!=='fulfilled')throw pa.reason;
 onStep(2);
 const A=pa.status==='fulfilled'?SAE.validate(t,Object.assign({},pa.value,{maxUsed:job.max}),job.answer):null;
 const B=pb.status==='fulfilled'?SAE.validate(t,Object.assign({},pb.value,{maxUsed:job.max}),job.answer):null;
 const P=A||B;  // feedback source
 const mod={primary:A?.R.total??null,verifier:B?.R.total??null,primaryLevels:A?.R.grids?.map(g=>g.level),verifierLevels:B?.R.grids?.map(g=>g.level),resolved:false};
 let final=P,fixes=[...schemeNotes,...P.fixes],patch={},fbNote='';
 if(!A)fbNote='Examiner 1 could not finish, so this mark comes from the second examiner and detailed feedback is limited. Mark again for full feedback.';
 if(A&&B){const d=SAE.disagreement(t,A.R,B.R);mod.reasons=d.reasons;
  if(d.needs){onStep(3);
   try{const res=await ask(s,SAE.resolverPrompt(t,ctx,A.R,B.R,d.reasons),base);
    const ap=SAE.applyResolution(t,A.R,res);final=SAE.validate(t,Object.assign(ap.merged,{maxUsed:job.max}),job.answer);patch=ap.patch;
    fixes=[...fixes,...final.fixes.filter(f=>!fixes.includes(f))];
    mod.resolved=true;mod.sidedWith=res.sidedWith;mod.note=res.note;mod.analysis=res.analysis;
   }catch(e){mod.resolveError=e.message||'Moderation failed';const lower=A.R.total<=B.R.total?A:B;final=lower;mod.note='Moderation failed, so the lower of the two marks is shown.'}
  }
 }else mod.note=A?'Second marker unavailable for this run.':'Primary marker failed; showing the second marker\'s result.';
 onStep(4);
 if(A&&final.R.total!==A.R.total&&!patch.whyThisLevel)fbNote=`The detailed comments below were written by Examiner 1, who gave ${A.R.total}. The final, moderated mark is ${final.R.total}.`;
 const R=final.R,levelsAgree=!!(A&&B&&t.mode==='levels'&&A.R.grids.every((g,i)=>g.level===B.R.grids[i].level));
 const bt=benchFor(job.tk);
 const conf=SAE.confidence(t,{final:R.total,finalLevel:R.grids?.[0]?.level,primary:mod.primary??mod.verifier,verifier:mod.verifier,levelsAgree:t.mode==='levels'?levelsAgree:undefined,resolved:mod.resolved,quoteRatio:job.textless?0:(A||B).quoteStats.ratio,words:SAE.words(job.answer),ocr:job.ocr,hasScheme:!!job.scheme||(t.mode==='points'&&ind?.source==='built into saemark'),bench:bt,max:job.max});
 return{v:2,engine:SAE.ENGINE_VERSION,R,feedback:Object.assign({},(A||B).R,patch),fbNote,fixes,mod,conf,max:job.max,schemeUsed:job.scheme?'your official mark scheme':ind?ind.source:'generic level descriptors only'};
}
function levelText(t,R){if(t.mode!=='levels')return'Point-marked';return t.grids.length===1?`Level ${R.grids[0].level}`:R.grids.map(g=>`${g.label.split(' ')[0]} L${g.level}`).join(' · ')}
function benchFor(tk){const run=runs[runs.length-1];if(!run)return null;const rows=run.rows.filter(r=>r.t===tk);if(rows.length<1)return null;const m=SAE.metrics(rows);return{n:m.n,mae:m.mae,within1:m.within1}}

$('#markBtn').onclick=async()=>{
 const tk=curType(),t=T[tk],answer=$('#essay').value.trim(),q=cur.custom?$('#cq').value.trim():cur.q,src=t.src?$('#src').value.trim():'',scheme=$('#scheme').value.trim();
 const er=$('#err');er.hidden=true;const fail=m=>{er.textContent=m;er.hidden=false};
 if(!q)return fail('Add the question first.');
 if(!answer&&!att.length)return fail('Write an answer first.');
 if(!inClaude()&&!PROV.sampler()){openConnect('Connect an AI to mark your answer.');return}
 const unclear=(answer.match(/\[\?\]/g)||[]).length;
 if(unclear&&cur.unclearOk!==answer){cur.unclearOk=answer;return fail(`${unclear} word${unclear>1?'s are':' is'} marked [?] because ${unclear>1?'they':'it'} couldn't be read. Fix ${unclear>1?'them':'it'} in the box, or press Mark my answer again to mark it as it is.`)}
 const cfgNow=PROV.get();const ckey=hashKey([tk,q,answer,src,scheme,curMax(),att.length,inClaude()?'claude':(cfgNow?.p+':'+cfgNow?.model)].join('\u0001'));
 const prev=!cur.force&&hist.find(h=>h.data&&h.data.ckey===ckey);cur.force=false;
 if(prev){renderRes(prev.data);$('#rFbNote').hidden=false;$('#rFbNote').innerHTML=`You had this exact answer marked on ${esc(prev.date)}, so this is that result and no new AI requests were made. <button class="btn" id="remark" style="min-height:34px;margin-left:6px">Mark again</button>`;$('#remark').onclick=()=>{cur.force=true;show('ans');$('#markBtn').click()};show('res');return}
 if(t.src&&!t.srcOptional&&src.length<20)return fail(`Paste the ${t.src.toLowerCase()} so the marker can judge your use of it.`);
 if(t.src)store.set('sm-src-'+q,src);store.set('sm-scheme-'+q,scheme);
 const steps=['Identifying the question and loading its mark scheme','Two independent examiners marking from the evidence','Comparing marks','Principal examiner moderating the disagreement','Validating marks and working out confidence'];
 const st=$('#steps');const set=i=>{st.innerHTML=steps.map((x,j)=>`<li class="${j<i?'done':j===i?'now':''}">${j<i?'✓ ':''}${esc(x)}</li>`).join('')};
 set(1);show('load');
 try{
  const out=await runPipeline({tk,q,qnum:$('#qnum').value.trim(),answer:answer||'(answer supplied as images)',textless:!answer,src,scheme,images:att,peace:$('#peace').checked,max:curMax(),ocr:!!cur.ocr},set);
  last=Object.assign(out,{ckey,id:Date.now(),date:new Date().toLocaleDateString('en-GB'),q,t:tk,qnum:$('#qnum').value.trim(),essay:answer,src,scheme});
  hist.unshift({id:last.id,date:last.date,q,t:tk,mark:out.R.total,max:out.max,level:levelText(t,out.R),conf:out.conf.pct,teacher:null,data:last});hist=hist.slice(0,60);
  if(!store.set('sm-hist',hist)){hist.forEach((h,i)=>{if(i>10)delete h.data});store.set('sm-hist',hist)}
  renderRes(last);renderPick();show('res');
 }catch(e){fail(e.code==='not_granted'?'Marking was not allowed. Allow Claude access and try again.':e.code==='rate_limited'?'Too many requests right now. Wait a minute and try again.':'Marking failed: '+(e.message||'try again'));show('ans')}
};

function hashKey(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+':'+s.length}
/* ---------- Results ---------- */
function legacy(d){ // marks saved by the previous version
 if(d.v===2)return d;const t=T[d.t]||T.H25,R0=d.R||{};
 const R={total:d.mark,grids:[{key:'main',label:'Overall',level:d.level,mark:d.mark,max:t.max}],aos:R0.aos};
 return Object.assign({},d,{v:2,R,feedback:Object.assign({},R0,{next:R0.next,awarded:R0.strengths,withheld:[],whyThisLevel:R0.summary}),fixes:[],mod:{primary:d.marks?.[0],verifier:d.marks?.[1],note:'Marked by the previous engine (no moderation step).'},max:t.max,conf:{pct:d.conf?.pct??d.conf,why:d.conf?.why||[],lo:d.conf?.lo??d.mark,hi:d.conf?.hi??d.mark}});
}
function grade(p){return p>=80?'A*':p>=70?'A':p>=60?'B':p>=50?'C':p>=40?'D':p>=30?'E':'U'}
function renderRes(d){
 d=legacy(d);last=d;const t=T[d.t],R=d.R,F=d.feedback||{},c=d.conf,max=d.max||t.max;
 $('#rMark').innerHTML=`${R.total}<small>/${max}</small>`;
 $('#rBoard').textContent=`${t.s} · ${t.board} ${t.spec} · ${t.name}`;
 $('#rQnum').textContent=d.qnum?`Question ${d.qnum}`:'';
 $('#rLvl').textContent=levelText(t,R);
 const pct=Math.round(R.total/max*100);
 $('#rGrade').textContent=t.mode==='levels'?`${pct}% of the marks. Roughly ${grade(pct)}-grade standard for this question; real grade boundaries are set for the whole paper.`:`${pct}% of the marks.`;
 $('#rConfN').textContent=c.pct+'%';
 const bar=$('#rConf');bar.style.background=c.pct>=75?'var(--good)':c.pct>=55?'var(--warn)':'var(--bad)';bar.style.width='0';requestAnimationFrame(()=>requestAnimationFrame(()=>bar.style.width=c.pct+'%'));
 $('#rRange').textContent=c.lo===c.hi?`Both markers gave ${c.lo}/${max}.`:`Likely range: ${c.lo}–${c.hi}/${max}.`;
 $('#rWhy').innerHTML=(c.why||[]).map(x=>`<li>${esc(x)}</li>`).join('');
 // breakdown
 let bd='';
 if(t.mode==='levels'){bd+=R.grids.map(g=>{const p=Math.round(g.mark/g.max*100);return`<div class="ao"><div class="top2"><span>${esc(g.label)}${t.grids.length>1?'':''} · Level ${g.level}</span><span>${g.mark}/${g.max}</span></div><div class="bar"><i style="width:${p}%;background:var(--pri)"></i></div>${g.placement?`<p>${esc(g.placement)}</p>`:''}</div>`}).join('');
  if(R.aos)bd+=`<p class="muted" style="font-size:13px;margin:4px 0 0">Indicative split across assessment objectives (levels are awarded holistically):</p>`+R.aos.map(a=>{const p=Math.round(a.mark/a.max*100);return`<div class="ao"><div class="top2"><span>${esc(a.ao)}</span><span>${a.mark}/${a.max}</span></div><div class="bar"><i style="width:${p}%;background:var(--sun)"></i></div>${a.comment?`<p>${esc(a.comment)}</p>`:''}</div>`}).join('')}
 else{const types={};(R.points||[]).forEach(p=>{const k=String(p.label).replace(/\d+$/,'').toUpperCase();const o=types[k]||(types[k]={a:0,v:0});o.a+=p.awarded;o.v+=p.value});bd=Object.entries(types).map(([k,o])=>`<div class="ao"><div class="top2"><span>${esc(k)} marks</span><span>${o.a}/${o.v}</span></div><div class="bar"><i style="width:${Math.round(o.a/o.v*100)}%;background:var(--pri)"></i></div></div>`).join('')}
 $('#rAos').innerHTML=bd;
 // points table
 $('#rPtsCard').hidden=t.mode!=='points';
 if(t.mode==='points'){$('#rPts').innerHTML=(R.points||[]).map(p=>`<tr><td><b>${esc(p.label)}</b>${p.ft?' ft':''}</td><td>${esc(p.criterion||'')}</td><td>${p.quote?`<q>${esc(p.quote)}</q><br>`:''}<span class="muted">${esc(p.reason||'')}</span></td><td class="${p.awarded?'aw':'no'}">${p.awarded}/${p.value}</td></tr>`).join('');
  $('#rRef').textContent=(F.provisionalScheme?'No official scheme was supplied, so this was marked against a provisional scheme. ':'')+(F.referenceAnswer?`Reference answer: ${F.referenceAnswer}`:'')}
 $('#rSum').textContent=F.summary||'';$('#rFbNote').hidden=!d.fbNote;$('#rFbNote').textContent=d.fbNote||'';
 $('#rWhyH').textContent=t.mode==='levels'?'Why this level':'Why this mark';
 $('#rWhyLevel').textContent=F.whyThisLevel||'';$('#rWhyNot').textContent=F.whyNotNext||'';
 const li=a=>(a||[]).filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="muted">None listed</li>';
 $('#rAw').innerHTML=li(F.awarded);$('#rWh').innerHTML=li(F.withheld);
 $('#rEv').innerHTML=(R.evidence||[]).map(e=>`<li><span class="${e.effect==='-'?'mi':'pl'}">${e.effect==='-'?'−':'+'}</span> <q>${esc(e.quote)}</q> <span class="muted">· ${esc(e.criterion||'')}${e.p?` · P${esc(e.p)}`:''}</span><br>${esc(e.why||'')}</li>`).join('')||'<li class="muted">No verified evidence quotes.</li>';
 $('#rNext').innerHTML=li(F.next)+(F.errors||[]).filter(Boolean).map(x=>`<li style="color:var(--bad)">Error: ${esc(x)}</li>`).join('');
 $('#rPeaceCard').hidden=!F.peace?.length;$('#rPeace').innerHTML=(F.peace||[]).map(x=>`<li>${esc(x)}</li>`).join('');
 $('#rRw').innerHTML=(F.rewrites||[]).map(r=>`<div class="rw"><div class="o"><span class="lbl">Your version</span>${esc(r.original)}</div><div class="i"><span class="lbl">Stronger version</span>${esc(r.improved)}</div><div class="why">${esc(r.why)}</div></div>`).join('')||'<p class="muted">No rewrites suggested.</p>';
 // moderation
 const M=d.mod||{};let mh=`<p style="margin:0 0 8px">Examiner 1: <b>${M.primary??'–'}</b>${M.primaryLevels?` (Level ${M.primaryLevels.join('/')})`:''} · Examiner 2: <b>${M.verifier??'–'}</b>${M.verifierLevels?` (Level ${M.verifierLevels.join('/')})`:''}</p>`;
 if(M.resolved)mh+=`<p style="margin:0 0 8px"><b>Moderated</b> (${esc((M.reasons||[]).join('; '))}). ${esc(M.note||'')}</p>${M.analysis?`<details><summary style="font-size:13px;cursor:pointer">Principal examiner's reasoning</summary><p style="font-size:14px">${esc(M.analysis)}</p></details>`:''}`;
 else if(M.note)mh+=`<p style="margin:0 0 8px">${esc(M.note)}</p>`;
 else mh+=`<p style="margin:0 0 8px">The two examiners agreed closely, so no moderation was needed.</p>`;
 if(d.schemeUsed)mh+=`<p class="fix">Mark scheme used: ${esc(d.schemeUsed)}.</p>`;
 mh+=(d.fixes||[]).length?`<p style="font-weight:700;margin:10px 0 4px;font-size:14px">Automatic checks</p>`+d.fixes.map(f=>`<p class="fix">${esc(f)}</p>`).join(''):`<p class="fix">Automatic checks found no problems with the mark allocation.</p>`;
 $('#rMod').innerHTML=mh;
 // script
 const H=(R.highlights||F.highlights||[]).filter(h=>h.quote&&h.quote.length>8);const notes=F.notes||[];
 $('#rScript').innerHTML=SAE.paras(d.essay).map((p,i)=>{let spans=[];const pl=p.toLowerCase();H.forEach((h,k)=>{const at=pl.indexOf(String(h.quote).toLowerCase());if(at>=0&&!spans.some(s=>at<s.e&&at+h.quote.length>s.a))spans.push({a:at,e:at+h.quote.length,k})});
  spans.sort((x,y)=>x.a-y.a);let out='',pos=0;spans.forEach(s=>{out+=esc(p.slice(pos,s.a))+`<mark class="${H[s.k].type==='s'?'s':'w'}" data-k="${s.k}" tabindex="0">${esc(p.slice(s.a,s.e))}</mark>`;pos=s.e});out+=esc(p.slice(pos));
  const n=notes.find(x=>+x.p===i+1);return`<p>${out}</p>`+(n?`<span class="note">${esc(n.text)}</span>`:'')}).join('')||'<p class="muted">Answer supplied as images.</p>';
 $('#rScript').dataset.h=JSON.stringify(H.map(h=>({c:h.comment,t:h.type})));
 $('#calMax').textContent='/ '+max;$('#calIn').value='';
 const h=hist.find(x=>x.id===d.id);$('#calMsg').textContent=h?.teacher!=null?`Saved: teacher gave ${h.teacher}/${max}. It's in your accuracy benchmark.`:'Saving your teacher\'s mark adds this answer to your accuracy benchmark.';
 $('#chat').innerHTML='';chatLog=[];
}
let pop=null;
function showPop(m){hidePop();const H=JSON.parse($('#rScript').dataset.h||'[]'),h=H[+m.dataset.k];if(!h)return;pop=document.createElement('div');pop.className='pop';pop.textContent=(h.t==='s'?'✓ ':'✗ ')+h.c;document.body.append(pop);
 const r=m.getBoundingClientRect(),w=Math.min(320,innerWidth-24);pop.style.left=Math.max(12,Math.min(r.left,innerWidth-w-12))+'px';const top=r.bottom+8;pop.style.top=(top+pop.offsetHeight>innerHeight?r.top-pop.offsetHeight-8:top)+'px'}
function hidePop(){pop?.remove();pop=null}
$('#rScript').addEventListener('click',e=>{const m=e.target.closest('mark');m?showPop(m):hidePop()});
$('#rScript').addEventListener('keydown',e=>{if(e.key==='Enter'){const m=e.target.closest('mark');if(m)showPop(m)}});
addEventListener('scroll',hidePop,{passive:true});
document.addEventListener('click',e=>{if(!e.target.closest('mark')&&!e.target.closest('.pop'))hidePop()});
$('#back2').onclick=()=>{if(last){const q=allQs().find(x=>x.q===last.q);cur=q?{...q}:{s:subjOf(last.t),t:last.t,q:'',custom:true};$('#customBox').hidden=!cur.custom;if(cur.custom){$('#ctype').value=last.t;$('#cq').value=last.q}syncQ();$('#essay').value=last.essay;$('#src').value=last.src||'';$('#scheme').value=last.scheme||'';$('#qnum').value=last.qnum||'';count()}show('ans')};
$('#again').onclick=()=>show('pick');
$('#nextQ').onclick=()=>{const list=allQs().filter(x=>x.s===subjOf(last?.t||'H25'));const i=list.findIndex(x=>x.q===last?.q);const nx=list[i+1]||list.find(x=>x.q!==last?.q);if(nx)openQ({...nx,custom:false});else show('pick')};
$('#copyFb').onclick=async e=>{if(!last)return;const t=T[last.t],F=last.feedback||{};const txt=`${last.q}\n\nMark: ${last.R.total}/${last.max} (${levelText(t,last.R)}) · confidence ${last.conf.pct}%\n\n${F.summary||''}\n\nWhy this level: ${F.whyThisLevel||''}\nWhy not higher: ${F.whyNotNext||''}\n\nTo improve:\n- ${(F.next||[]).join('\n- ')}`;try{await navigator.clipboard.writeText(txt);e.target.textContent='Copied'}catch{e.target.textContent='Copy blocked'}setTimeout(()=>e.target.textContent='Copy feedback',1500)};

/* ---------- Model answers ---------- */
async function showModel(fromRes,regen){
 let q,tk,src,scheme;
 if(fromRes&&last){q=last.q;tk=last.t;src=last.src||'';scheme=last.scheme||''}else{tk=curType();q=cur.custom?$('#cq').value.trim():cur.q;src=T[tk].src?$('#src').value.trim():'';scheme=$('#scheme').value.trim()}
 const t=T[tk];modelFrom=fromRes?'res':'ans';const er=$('#err');er.hidden=true;
 if(!q){er.textContent='Add the question first.';er.hidden=false;return}
 if(t.src&&!t.srcOptional&&src.length<20){er.textContent=`Paste the ${t.src.toLowerCase()} first: the model answer has to use it.`;er.hidden=false;if(fromRes)show('ans');return}
 if(t.src)store.set('sm-src-'+q,src);
 $('#mQ').innerHTML=`<span class="meta row" style="gap:6px"><span class="tag">${esc(t.board)} ${esc(t.spec)}</span><span class="tag">${esc(t.name)}</span></span><h2>${esc(q)}</h2>`;show('model');
 const key='sm-model-'+q;let m=regen?null:store.get(key,null);
 if(!m){const s=await getS();if(!s){$('#mBody').innerHTML='<p>Model answers need this page opened in Claude.</p>';return}
  $('#mBody').innerHTML='<div class="loading" style="min-height:30vh"><svg class="pen" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="36" fill="none" stroke="var(--sun)" stroke-width="4" stroke-linecap="round"/></svg><p class="muted">Writing a top-band answer… this takes about a minute.</p></div>';
  try{const opts={modelTier:'complex',cache:false};if(t.s==='Maths'){const tl=await casTools();if(tl)opts.tools=tl}
   let ind=null;try{ind=await getInd(t,q,src,last&&fromRes?last.max:curMax())}catch{}
   m=await ask(s,SAE.modelPrompt(t,{q,src,scheme,ind:ind?.text}),opts);store.set(key,m);renderPick()}
  catch(e){$('#mBody').innerHTML=`<p style="color:var(--bad);font-weight:600">${e.code==='rate_limited'?'Too many requests just now. Wait a minute and try again.':'Couldn\'t write the model answer: '+esc(e.message||'try again')}</p>`;return}}
 $('#mBody').innerHTML=`<div class="row" style="gap:10px;margin-bottom:6px"><span class="hand" style="font-size:40px;color:var(--sun);font-weight:700">${esc(m.mark)}</span><span class="muted" style="font-size:14px">Model answer written by Claude. Check any fact you plan to reuse against your notes.</span></div>`+
  (m.paras||[]).map(p=>`<div class="mp"><div><span class="lbl">${esc(p.label)}</span><p>${esc(p.text)}</p></div><div class="why"><small>Why it scores</small>${esc(p.why)}</div></div>`).join('')+
  (m.keyMoves?.length?`<div class="card" style="margin-top:20px"><h3 style="font-size:18px;margin-bottom:8px">Moves to copy</h3><ul class="list">${m.keyMoves.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'');
 $('#mBody').dataset.txt=(m.paras||[]).map(p=>p.text).join('\n\n');
}
$('#modelBtn').onclick=()=>showModel(false,false);$('#modelBtn2').onclick=()=>showModel(true,false);$('#mRegen').onclick=()=>showModel(modelFrom==='res',true);
$('#backM').onclick=()=>show(modelFrom==='res'&&last?'res':'ans');
$('#mCopy').onclick=async e=>{try{await navigator.clipboard.writeText($('#mBody').dataset.txt||'');e.target.textContent='Copied'}catch{e.target.textContent='Copy blocked'}setTimeout(()=>e.target.textContent='Copy model answer',1500)};

/* ---------- Chat ---------- */
let chatLog=[];
$('#chatF').onsubmit=async e=>{
 e.preventDefault();const v=$('#chatIn').value.trim();if(!v||!last)return;$('#chatIn').value='';const s=await getS();if(!s)return;
 const t=T[last.t],F=last.feedback||{};
 const ctx=`You are the examiner who marked this ${t.board} ${t.spec} "${t.name}" answer (${last.R.total}/${last.max}, ${levelText(t,last.R)}). Answer the student's questions about the mark briefly and specifically, quoting their answer where useful. Be honest; change your view only if they show a genuine marking error against the scheme.\n${SAE.SUBJ[t.s].method}\nQuestion: ${last.q}\nAnswer:\n${last.essay}\nWhy this level: ${F.whyThisLevel||''}\nWhy not higher: ${F.whyNotNext||''}`;
 chatLog.push({role:'user',content:v});const box=$('#chat');const u=document.createElement('div');u.className='msg u';u.textContent=v;box.append(u);
 const a=document.createElement('div');a.className='msg a';a.textContent='…';box.append(a);box.scrollTop=box.scrollHeight;
 const msgs=[{role:'user',content:ctx+'\n\nStudent: '+chatLog[0].content},...chatLog.slice(1)];
 try{const r=await s(msgs,{modelTier:'default',cache:false,onText:({text})=>{a.textContent=text;box.scrollTop=box.scrollHeight}});a.textContent=r.text;chatLog.push({role:'assistant',content:r.text})}
 catch(err){a.textContent=err.code==='rate_limited'?'Too many messages. Wait a moment.':'Couldn\'t answer: '+(err.message||'error');chatLog.pop()}
};

/* ---------- Teacher marks -> benchmark ---------- */
function benchItemFrom(h,teacher){const d=legacy(h.data||{});return{id:'h'+h.id,t:h.t,q:h.q,answer:d.essay||'',src:d.src||'',scheme:d.scheme||'',max:h.max||d.max||T[h.t].max,ref:teacher,refLevel:null,who:'Teacher'}}
$('#calF').onsubmit=e=>{e.preventDefault();if(!last)return;const max=last.max,v=parseInt($('#calIn').value,10);if(isNaN(v)||v<0||v>max){$('#calMsg').textContent=`Enter a mark from 0 to ${max}.`;return}
 const h=hist.find(x=>x.id===last.id);if(h){h.teacher=v;store.set('sm-hist',hist);if(last.essay){bench=bench.filter(b=>b.id!=='h'+h.id);bench.push(benchItemFrom(h,v));store.set('sm-bench',bench)}}
 $('#calMsg').textContent=`Saved. saemark gave ${last.R.total}, your teacher ${v} (${last.R.total-v>0?'+':''}${last.R.total-v}). Added to your accuracy benchmark.`};
function renderHist(){
 $('#hist').innerHTML=hist.map(h=>`<tr data-id="${h.id}"><td>${esc(h.date)}</td><td><span class="tag" style="margin-right:6px">${esc(subjOf(h.t))}</span>${esc(h.q.length>90?h.q.slice(0,90)+'…':h.q)}</td><td class="n">${h.mark}/${h.max||T[h.t]?.max}</td><td>${esc(typeof h.level==='number'?'Level '+h.level:h.level)}</td><td class="n">${h.conf}%</td><td class="n">${h.teacher??''}</td></tr>`).join('');
 $('#histEmpty').hidden=hist.length>0;
 const by={};hist.forEach(h=>{const s=subjOf(h.t),mx=h.max||T[h.t]?.max||1;(by[s]=by[s]||[]).push(h.mark/mx)});
 $('#histSum').innerHTML=Object.entries(by).map(([s,v])=>`<div><b>${Math.round(v.reduce((x,y)=>x+y,0)/v.length*100)}%</b><span>${esc(s)} average · ${v.length} answer${v.length>1?'s':''}</span></div>`).join('');
 const cal=hist.filter(h=>h.teacher!=null);
 $('#bias').textContent=cal.length?`Across ${cal.length} answer${cal.length>1?'s':''} with a teacher's mark, saemark averages ${(()=>{const b=cal.reduce((s,h)=>s+(h.mark-h.teacher),0)/cal.length;return(b>0?'+':'')+b.toFixed(1)+' marks '+(b>0?'above':'below')})()} your teacher (first marking). Run the benchmark on the Accuracy page to re-test with the current engine.`:'Add your teacher\'s marks on results to start measuring accuracy.';
}
$('#hist').onclick=e=>{const r=e.target.closest('tr');if(!r)return;const h=hist.find(x=>x.id===+r.dataset.id);if(h?.data){renderRes(h.data);show('res')}};

/* ---------- Accuracy benchmark ---------- */
const pc=x=>x==null?'–':Math.round(x*100)+'%';
function renderBench(){
 $('#bCount').textContent=`(${bench.length})`;
 const lastRun=runs[runs.length-1];
 $('#bList').innerHTML=bench.map(b=>{const r=lastRun?.rows.find(x=>x.id===b.id);return`<tr><td>${esc(b.q.length>70?b.q.slice(0,70)+'…':b.q)}</td><td>${esc(T[b.t]?.s||'')} · ${esc(T[b.t]?.name||b.t)}</td><td class="n">${b.ref}/${b.max}${b.refLevel?` (L${b.refLevel})`:''}</td><td>${esc(b.who)}</td><td class="n">${r?`${r.pred}${r.pred2!=null?` / ${r.pred2}`:''}`:''}</td><td><button class="btn" data-rm="${esc(b.id)}" style="min-height:36px">Remove</button></td></tr>`}).join('')||'<tr><td colspan="6" class="muted">No reference answers yet.</td></tr>';
 $('#bStatus').innerHTML=bench.length<10?`<p class="warn">With ${bench.length} reference answer${bench.length===1?'':'s'}, results will be noisy. Aim for at least 10 per subject, including weak, borderline and top-band answers.</p>`:'';
 if(!lastRun){$('#bResults').innerHTML='<p class="muted">No benchmark run yet. Accuracy is unmeasured.</p>';return}
 const m=SAE.metrics(lastRun.rows);const reg=runs.length>1?SAE.regression(runs[runs.length-2].rows,lastRun.rows):null;const con=SAE.consistency(lastRun.rows.filter(r=>r.pred2!=null).map(r=>[r.pred,r.pred2]));
 const tbl=(rows,label)=>`<div class="scroll"><table><thead><tr><th>${label}</th><th>n</th><th>Exact</th><th>Within 1</th><th>Mean error</th><th>Over-marks</th><th>Under-marks</th><th>Level agreement</th></tr></thead><tbody>${rows.map(g=>`<tr style="cursor:default"><td>${esc(g.group)}</td><td class="n">${g.n}</td><td class="n">${pc(g.exact)}</td><td class="n">${pc(g.within1)}</td><td class="n">${g.mae.toFixed(2)}</td><td class="n">${pc(g.over)}</td><td class="n">${pc(g.under)}</td><td class="n">${pc(g.levelAgree)}</td></tr>`).join('')}</tbody></table></div>`;
 const rows=lastRun.rows.map(r=>Object.assign({},r,{subject:T[r.t]?.s||'?',board:T[r.t]?.board||'?',type:T[r.t]?`${T[r.t].s} · ${T[r.t].name}`:r.t}));
 $('#bResults').innerHTML=`<p class="muted" style="margin:0 0 10px;font-size:14px">Run ${esc(lastRun.date)} · engine ${esc(lastRun.engine)} · ${m.n} answers${lastRun.errors?` · ${lastRun.errors} failed to mark`:''}</p>
  <div class="metric"><div><b>${pc(m.exact)}</b><span>exact agreement</span></div><div><b>${pc(m.within1)}</b><span>within one mark</span></div><div><b>${m.mae.toFixed(2)}</b><span>mean absolute error (marks)</span></div><div><b>${m.bias>0?'+':''}${m.bias.toFixed(2)}</b><span>average bias (+ = over-marks)</span></div><div><b>${pc(m.levelAgree)}</b><span>level agreement${m.levelN?` (${m.levelN})`:''}</span></div>${con?`<div><b>${pc(con.identical)}</b><span>identical on re-mark (mean diff ${con.meanDiff.toFixed(2)})</span></div>`:''}</div>
  ${reg&&reg.comparable?(reg.regressed?`<p class="warn" style="margin-top:12px">Accuracy got worse than the previous run on the same ${reg.n} answers: ${esc(reg.flags.join('; '))}.</p>`:`<p class="muted" style="margin-top:12px">No regression against the previous run on the same ${reg.n} answers (mean error ${reg.prev.mae.toFixed(2)} → ${reg.cur.mae.toFixed(2)}).</p>`):''}
  <h3 style="font-size:16px;margin:16px 0 6px">By subject</h3>${tbl(SAE.groupMetrics(rows,'subject'),'Subject')}
  <h3 style="font-size:16px;margin:16px 0 6px">By exam board</h3>${tbl(SAE.groupMetrics(rows,'board'),'Board')}
  <h3 style="font-size:16px;margin:16px 0 6px">By question type</h3>${tbl(SAE.groupMetrics(rows,'type'),'Question type')}`;
}
$('#bList').onclick=e=>{const b=e.target.closest('[data-rm]');if(b){bench=bench.filter(x=>x.id!==b.dataset.rm);store.set('sm-bench',bench);renderBench()}};
$('#bType').onchange=()=>{$('#bMax').value=T[$('#bType').value].max};$('#bMax').value=T[$('#bType').value].max;
$('#bAdd').onclick=()=>{const tk=$('#bType').value,t=T[tk],max=parseInt($('#bMax').value,10)||t.max,ref=parseInt($('#bMark').value,10),lv=parseInt($('#bLevel').value,10);const msg=$('#bAddMsg');
 if(!$('#bQ').value.trim()||!$('#bA').value.trim())return msg.textContent='Add the question and the answer.';
 if(isNaN(ref)||ref<0||ref>max)return msg.textContent=`Enter a reference mark from 0 to ${max}.`;
 bench.push({id:'r'+Date.now(),t:tk,q:$('#bQ').value.trim(),answer:$('#bA').value.trim(),src:$('#bSrc').value.trim(),scheme:$('#bScheme').value.trim(),max,ref,refLevel:isNaN(lv)?null:lv,who:$('#bWho').value});
 if(!store.set('sm-bench',bench)){bench.pop();return msg.textContent='Browser storage is full; export and remove some answers first.'}
 ['#bQ','#bA','#bSrc','#bScheme','#bMark','#bLevel'].forEach(s=>$(s).value='');msg.textContent='Added.';renderBench()};
$('#bImport').onclick=()=>{let n=0;hist.filter(h=>h.teacher!=null&&h.data).forEach(h=>{if(!bench.some(b=>b.id==='h'+h.id)){const it=benchItemFrom(h,h.teacher);if(it.answer){bench.push(it);n++}}});store.set('sm-bench',bench);$('#bProg').textContent=n?`Added ${n} teacher-marked answer${n>1?'s':''}.`:'No new teacher-marked answers found in My marks.';renderBench()};
$('#bExport').onclick=async e=>{try{await navigator.clipboard.writeText(JSON.stringify({saemark:1,items:bench}));e.target.textContent='Copied'}catch{$('#bJson').value=JSON.stringify({saemark:1,items:bench});e.target.textContent='Copied into the box below'}setTimeout(()=>e.target.textContent='Copy as JSON',2000)};
$('#bLoad').onclick=()=>{try{const d=JSON.parse($('#bJson').value);const items=(d.items||d).filter(x=>x&&T[x.t]&&x.q&&x.answer&&x.ref!=null);let n=0;items.forEach(x=>{if(!bench.some(b=>b.id===x.id)){bench.push(Object.assign({max:T[x.t].max,who:'Other'},x,{id:x.id||'r'+Date.now()+n}));n++}});store.set('sm-bench',bench);$('#bProg').textContent=`Loaded ${n} answer${n===1?'':'s'}.`;renderBench()}catch{$('#bProg').textContent='That isn\'t valid JSON.'}};
let benchRunning=false;
$('#bRun').onclick=async()=>{
 if(benchRunning||!bench.length){if(!bench.length)$('#bProg').textContent='Add reference answers first.';return}
 benchRunning=true;$('#bRun').disabled=true;const twice=$('#bTwice').checked;const rows=[];let errors=0;
 for(let i=0;i<bench.length;i++){const b=bench[i],t=T[b.t];$('#bProg').textContent=`Marking ${i+1} of ${bench.length}… (each answer takes about a minute)`;
  const job={tk:b.t,q:b.q,answer:b.answer,src:b.src,scheme:b.scheme,max:b.max,peace:false,images:[]};
  try{const o=await runPipeline(job);const row={id:b.id,t:b.t,ref:b.ref,pred:o.R.total,max:b.max,refLevel:b.refLevel,predLevel:t.mode==='levels'&&t.grids.length===1?o.R.grids[0].level:null};
   if(twice){try{const o2=await runPipeline(job);row.pred2=o2.R.total}catch{}}
   rows.push(row)}catch(e){errors++;if(e.code==='no_claude'||e.code==='not_granted'){$('#bProg').textContent=e.message||'Marking not available.';break}}}
 if(rows.length){runs.push({date:new Date().toLocaleString('en-GB'),engine:SAE.ENGINE_VERSION,rows,errors});runs=runs.slice(-10);store.set('sm-bench-runs',runs);$('#bProg').textContent=`Finished: ${rows.length} marked${errors?`, ${errors} failed`:''}.`}
 benchRunning=false;$('#bRun').disabled=false;renderBench();
};

document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>show(b.dataset.go));
$('#home').onclick=()=>show('pick');
renderPick();

/* ---------- Your own AI (outside Claude) ---------- */
function renderAI(){const c=PROV.get();const chip=$('#aiChip');if(inClaude()){chip.hidden=true;return}chip.hidden=false;
 chip.textContent=c&&c.key?`AI: ${PROV.NAMES[c.p]} · ${String(c.model||'').replace(/^.*\//,'')}`:'Connect AI';
 $('#modelOpt').hidden=!(c&&c.key);if(c&&c.key)$('#aiNow').textContent=`Connected to ${PROV.NAMES[c.p]}.`}
async function fillModels(){const c=PROV.get();if(!c)return;const sel=$('#aiModel');sel.innerHTML=`<option>${esc(c.model||'')}</option>`;
 try{const ids=await PROV.listModels(c);if(ids.length){if(c.model&&!ids.includes(c.model))ids.unshift(c.model);sel.innerHTML=ids.map(id=>`<option ${id===c.model?'selected':''}>${esc(id)}</option>`).join('')}}catch(e){$('#aiMsg').textContent=e.message}}
const DL={mac:'https://github.com/sae331/saemark/releases/latest/download/saemark-mac.dmg',win:'https://github.com/sae331/saemark/releases/latest/download/saemark-windows-setup.exe'};
const isDesktop=!!window.saemarkDesktop?.isDesktop;
let gptPoll=null;
async function desktopChatGPT(){const m=$('#aiMsg');try{const r=await fetch('/api/chatgpt/login-url',{cache:'no-store'});const {url}=await r.json();await window.saemarkDesktop.openExternal(url);
 m.textContent='Finish signing in with ChatGPT in your browser, then come back here.';clearInterval(gptPoll);const t0=Date.now();
 gptPoll=setInterval(async()=>{const st=await PROV.chatgptStatus();if(st.signedIn){clearInterval(gptPoll);useChatGPT('Signed in with ChatGPT.')}else if(Date.now()-t0>600000){clearInterval(gptPoll);m.textContent='Sign-in timed out. Try again.'}},2000)}catch(e){m.textContent='Couldn\'t start ChatGPT sign-in: '+(e.message||'error')}}
async function renderGPT(){const box=$('#gptOpt');const local=await PROV.isLocal();
 if(!local&&isIOS){box.innerHTML=`<p class="muted" style="font-size:14px;margin:0">Signing in with a ChatGPT plan needs local saemark on a Mac or Windows computer, because Apple doesn't let it run on iPhone or iPad. Here, use Continue with Claude, OpenRouter (which includes ChatGPT models) or an API key.</p>`;return}
 if(!local){box.innerHTML=`<p class="muted" style="font-size:14px;margin:0 0 10px">Mark on your ChatGPT Plus or Pro plan with local saemark, a free app that runs on your computer.</p><div class="row"><a class="btn pri" href="${DL.mac}">Download for Mac</a><a class="btn pri" href="${DL.win}">Download for Windows</a></div>`;return}
 $('#claudeOpt').hidden=true; // Claude plans only work inside Claude itself; locally, use an Anthropic API key
 const st=await PROV.chatgptStatus();const c=PROV.get();
 if(st.signedIn){box.innerHTML=`<p style="font-size:14px;margin:0 0 10px">Signed in${st.email?` as <b>${esc(st.email)}</b>`:''}.</p><div class="row"><button class="btn pri" id="gptUse">${c&&c.p==='chatgpt'?'Using your ChatGPT plan':'Use my ChatGPT plan'}</button>${isDesktop?'<button class="btn" id="gptSwitch">Switch account</button>':'<a class="btn" href="/api/chatgpt/login">Switch account</a>'}</div>`;if(isDesktop)$('#gptSwitch').onclick=desktopChatGPT;
  $('#gptUse').onclick=()=>useChatGPT('Using your ChatGPT plan.')}
 else{box.innerHTML=`<p class="muted" style="font-size:14px;margin:0 0 10px">Use your ChatGPT Plus or Pro plan. You'll sign in on OpenAI's own page${isDesktop?' in your browser':''}; saemark never sees your password.</p>`+(isDesktop?`<button class="btn pri big" id="gptDesk">Sign in with ChatGPT</button>`:`<a class="btn pri big" href="/api/chatgpt/login" style="display:flex;justify-content:center;align-items:center;text-decoration:none">Sign in with ChatGPT</a>`);if(isDesktop)$('#gptDesk').onclick=desktopChatGPT}}
async function useChatGPT(msg){const m=$('#aiMsg');m.textContent='Loading your ChatGPT models…';try{const ids=await PROV.listModels({p:'chatgpt'});const model=PROV.defaultModel('chatgpt',ids);if(!model)throw new Error('No models are available on this ChatGPT account.');PROV.set({p:'chatgpt',key:'local',model});m.textContent=`${msg} Model: ${model}.`;renderAI();fillModels();renderGPT()}catch(e){m.textContent=e.message}}
function openConnect(msg){$('#aiMsg').textContent=msg||'';$('#connect').hidden=false;renderAI();fillModels();renderGPT()}
async function connectKey(p,key){const m=$('#aiMsg');key=key.trim();if(!key){m.textContent='Paste a key first.';return}m.textContent='Checking your key…';
 try{const cfg={p,key};const ids=await PROV.listModels(cfg);cfg.model=PROV.defaultModel(p,ids);if(!cfg.model)throw new Error('No suitable models found on this account.');PROV.set(cfg,$('#remember').checked);m.textContent=`Connected. Using ${cfg.model}.`;$('#anKey').value='';$('#oaKey').value='';$('#orKey').value='';renderAI();fillModels()}
 catch(e){m.textContent=e.message||'That key didn\'t work.'}}
$('#aiChip').onclick=()=>openConnect();
$('#orBtn').onclick=()=>{$('#aiMsg').textContent='Opening OpenRouter…';PROV.startOpenRouter()};
$('#anSave').onclick=()=>connectKey('anthropic',$('#anKey').value);
$('#orSave').onclick=()=>connectKey('openrouter',$('#orKey').value);
if(isIOS&&standalone)$('#orNote').textContent='On the Home Screen app, OpenRouter sign-in may finish in Safari instead. If it does, paste an OpenRouter key here:';
$('#oaSave').onclick=()=>connectKey('openai',$('#oaKey').value);
$('#aiModel').onchange=()=>{const c=PROV.get();if(c){c.model=$('#aiModel').value;let rem=true;try{rem=!!localStorage.getItem('sm-ai')}catch{}PROV.set(c,rem);renderAI();$('#aiMsg').textContent=`Using ${c.model}.`}};
$('#aiDisconnect').onclick=()=>{const c=PROV.get();if(c&&c.p==='chatgpt')PROV.chatgptLogout().then(renderGPT);PROV.set(null);$('#aiMsg').textContent='Disconnected. Your key was removed from this browser.';renderAI()};
$('#aiClose').onclick=()=>{$('#connect').hidden=true};
$('#dlClose').onclick=()=>{$('#dl').hidden=true};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#connect').hidden=true;$('#dl').hidden=true}});
(async()=>{const qp=new URLSearchParams(location.search);if(qp.get('chatgpt')==='signed-in'){history.replaceState(null,'',location.pathname+location.hash);openConnect('');useChatGPT('Signed in with ChatGPT.')}
 try{const c=await PROV.finishOpenRouter();if(c)openConnect(`Signed in with OpenRouter. Using ${c.model}.`)}catch(e){openConnect('OpenRouter sign-in failed: '+(e.message||'try again'))}renderAI();
 setTimeout(async()=>{renderAI();const local=await PROV.isLocal();if(local)$('#claudeOpt').hidden=true;if(!inClaude()&&!local){const b=$('#install');b.hidden=false;b.textContent=isIOS?'Add to Home Screen':'Download for Mac & Windows';$('#dlIOS').hidden=!isIOS;$('#dlDesk').hidden=isIOS;$('#dTitle').textContent=isIOS?'saemark on iPhone and iPad':'saemark for Mac and Windows';b.onclick=()=>{$('#dl').hidden=false};
  let dis=false;try{dis=localStorage.getItem('sm-ios-dismiss')==='1'}catch{}if(isIOS&&!standalone&&!dis)$('#iosBanner').hidden=false}},800)})();
$('#iosClose').onclick=()=>{$('#iosBanner').hidden=true;try{localStorage.setItem('sm-ios-dismiss','1')}catch{}};

/* ---------- Desktop app (Mac & Windows, installed through the Claude desktop app) ---------- */
function drawIcon(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
 x.fillStyle='#6c2bd9';x.beginPath();x.roundRect(0,0,256,256,56);x.fill();
 x.strokeStyle='#ff7a1a';x.lineWidth=18;x.lineCap='round';x.beginPath();x.arc(128,128,82,-1.2,4.6);x.stroke();
 x.strokeStyle='#fff';x.lineWidth=22;x.lineJoin='round';x.beginPath();x.moveTo(86,132);x.lineTo(116,162);x.lineTo(172,100);x.stroke();
 return c.toDataURL('image/png')}
(async()=>{const d=await window.claude?.use?.('desktop').catch(()=>null);if(!d)return;
 if(d.app?.dock){d.app.dock.setIcon(drawIcon()).catch(()=>{});return}
 const btn=$('#install');const offer=st=>{if(st==='available'){btn.textContent='Download for Mac & Windows';btn.hidden=false}else if(st==='installed'&&d.install.open){btn.textContent='Open the saemark app';btn.hidden=false}else if(st!=='opened'&&st!=='cancelled')btn.hidden=true};
 btn.onclick=()=>{const open=btn.textContent.startsWith('Open');(open?d.install.open():d.install.request()).then(offer,()=>{})};
 try{offer(await d.install.state())}catch{}})();
}
