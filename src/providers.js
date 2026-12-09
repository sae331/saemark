/* saemark AI providers for use outside Claude: the user's own OpenRouter (OAuth PKCE), Anthropic or OpenAI credits.
   Keys stay in this browser's localStorage and are sent only to the provider's own API. */
const PROV = (() => {
 const LS = 'sm-ai';
 const get = () => { try { return JSON.parse(localStorage.getItem(LS) || sessionStorage.getItem(LS)) || null } catch { return null } };
 /* remember=false keeps the key only until this browser tab closes (for shared computers) */
 const set = (v, remember = true) => { try { localStorage.removeItem(LS); sessionStorage.removeItem(LS); if (v) (remember ? localStorage : sessionStorage).setItem(LS, JSON.stringify(v)) } catch {} };
 const NAMES = { openrouter: 'OpenRouter', anthropic: 'Anthropic API', openai: 'OpenAI API', chatgpt: 'ChatGPT plan' };
 let localP = null;
 const isLocal = () => localP || (localP = fetch('/api/local/ping', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!(j && j.saemark === 'local')).catch(() => false));
 const chatgptStatus = () => fetch('/api/chatgpt/status', { cache: 'no-store' }).then(r => r.json()).catch(() => ({ signedIn: false }));
 const chatgptLogout = () => fetch('/api/chatgpt/logout', { method: 'POST' }).catch(() => {});
 const err = (code, message) => Object.assign(new Error(message), { code });

 async function http(url, opts) {
  let r; try { r = await fetch(url, opts) } catch (e) { throw err('network', 'Could not reach the AI provider. Check your connection.') }
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt) } catch {}
  if (!r.ok) { const m = (j && (j.error?.message || j.message || j.error)) || txt.slice(0, 200);
   if (r.status === 401 || r.status === 403) throw err('not_granted', 'The AI provider rejected your key: ' + m);
   if (r.status === 429) throw err('rate_limited', 'Rate limited by the AI provider: ' + m);
   if (r.status === 402) throw err('no_credits', 'Not enough credits on your AI account: ' + m);
   throw err('provider_error', `AI provider error ${r.status}: ${m}`); }
  return j;
 }
 const b64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(blob) });
 const verNum = id => (String(id).match(/\d+(?:[.-]\d+)*/g) || ['0']).join('.');
 const byVersionDesc = (a, b) => verNum(b).localeCompare(verNum(a), undefined, { numeric: true });

 /* ---------- model lists ---------- */
 async function listModels(cfg) {
  if (cfg.p === 'chatgpt') { const j = await http('/api/chatgpt/models', {}); return (j.models || []).map(m => m.id) }
  if (cfg.p === 'openrouter') { if (cfg.key) await http('https://openrouter.ai/api/v1/key', { headers: { Authorization: 'Bearer ' + cfg.key } }); const j = await http('https://openrouter.ai/api/v1/models', {}); return (j.data || []).map(m => m.id).filter(id => /^(anthropic|openai)\//.test(id)).sort(byVersionDesc) }
  if (cfg.p === 'anthropic') { const j = await http('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } }); return (j.data || []).map(m => m.id).sort(byVersionDesc) }
  if (cfg.p === 'openai') { const j = await http('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + cfg.key } }); return (j.data || []).map(m => m.id).filter(id => /^(gpt-|o\d)/.test(id) && !/(audio|realtime|image|transcribe|tts|search|embedding|instruct|codex)/.test(id)).sort(byVersionDesc) }
  return [];
 }
 function defaultModel(p, ids) {
  const pick = re => ids.find(id => re.test(id));
  if (p === 'openrouter') return pick(/^anthropic\/claude-sonnet/) || pick(/^anthropic\/claude/) || pick(/^openai\/gpt-\d+(\.\d+)?$/) || ids[0];
  if (p === 'anthropic') return pick(/^claude-sonnet/) || ids[0];
  if (p === 'openai') return pick(/^gpt-\d+(\.\d+)?$/) || pick(/^gpt-/) || ids[0];
  if (p === 'chatgpt') return ids[0];
 }

 /* ---------- OpenRouter sign-in (OAuth PKCE) ---------- */
 const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
 async function challenge(v) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)); return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
 function callbackUrl() { return location.origin + location.pathname }
 async function startOpenRouter() {
  const v = rnd(48); try { sessionStorage.setItem('sm-or-verifier', v) } catch {}
  location.href = `https://openrouter.ai/auth?callback_url=${encodeURIComponent(callbackUrl())}&code_challenge=${await challenge(v)}&code_challenge_method=S256`;
 }
 async function finishOpenRouter() {
  const code = new URLSearchParams(location.search).get('code'); let v = null; try { v = sessionStorage.getItem('sm-or-verifier') } catch {}
  if (!code || !v) return null;
  history.replaceState(null, '', callbackUrl() + location.hash);
  try { sessionStorage.removeItem('sm-or-verifier') } catch {}
  const j = await http('https://openrouter.ai/api/v1/auth/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: v, code_challenge_method: 'S256' }) });
  if (!j || !j.key) throw err('provider_error', 'OpenRouter did not return a key.');
  const cfg = { p: 'openrouter', key: j.key }; const ids = await listModels(cfg).catch(() => []); cfg.model = defaultModel('openrouter', ids) || 'anthropic/claude-sonnet-4.5'; set(cfg); return cfg;
 }

 /* ---------- sampler with the same shape as Claude's sample(): sample(input, opts) -> {text} ---------- */
 function makeSampler(cfg) {
  async function sample(input, opts = {}) {
   const msgs = typeof input === 'string' ? [{ role: 'user', content: input }] : input.map(m => ({ role: m.role, content: m.content }));
   const imgs = opts.images && opts.images.length ? await Promise.all(opts.images.map(b64)) : [];
   const tools = opts.tools || [];
   let text = cfg.p === 'anthropic' ? await runAnthropic(cfg, msgs, imgs, tools) : cfg.p === 'chatgpt' ? await runChatGPT(cfg, msgs, imgs, tools) : await runOpenAI(cfg, msgs, imgs, tools);
   if (opts.onText) try { opts.onText({ text, delta: text }) } catch {}
   return { text, truncated: false };
  }
  sample.limits = async () => ({ images: true });
  return sample;
 }
 async function runTool(tools, name, args) { const t = tools.find(x => x.name === name); if (!t) return { error: 'Unknown tool ' + name }; try { return await t.execute(args || {}) } catch (e) { return { error: e.message || String(e) } } }
 async function runAnthropic(cfg, msgs, imgs, tools) {
  const m = msgs.map((x, i) => ({ role: x.role, content: i === msgs.length - 1 && imgs.length ? [...imgs.map(d => ({ type: 'image', source: { type: 'base64', media_type: d.slice(5, d.indexOf(';')), data: d.slice(d.indexOf(',') + 1) } })), { type: 'text', text: x.content }] : x.content }));
  const body = { model: cfg.model, max_tokens: 8192, messages: m };
  if (tools.length) body.tools = tools.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema || { type: 'object', properties: {} } }));
  for (let turn = 0; turn < 10; turn++) {
   const j = await http('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) });
   const blocks = j.content || [];
   if (j.stop_reason === 'tool_use') { body.messages.push({ role: 'assistant', content: blocks });
    const results = []; for (const b of blocks.filter(b => b.type === 'tool_use')) results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(await runTool(tools, b.name, b.input)) });
    body.messages.push({ role: 'user', content: results }); continue; }
   return blocks.filter(b => b.type === 'text').map(b => b.text).join('');
  }
  throw err('provider_error', 'Too many tool steps.');
 }
 /* ChatGPT plan through the local saemark server (Responses API, store:false, stream:true) */
 async function runChatGPT(cfg, msgs, imgs, tools) {
  const input = msgs.map((x, i) => x.role === 'assistant' ? { role: 'assistant', content: [{ type: 'output_text', text: x.content }] } : { role: 'user', content: [{ type: 'input_text', text: x.content }, ...(i === msgs.length - 1 ? imgs.map(d => ({ type: 'input_image', image_url: d })) : [])] });
  const tl = tools.map(t => ({ type: 'function', name: t.name, description: t.description, parameters: t.inputSchema || { type: 'object', properties: {} } }));
  for (let turn = 0; turn < 10; turn++) {
   let j; try { j = await http('/api/chatgpt/respond', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: cfg.model, input, tools: tl }) }) }
   catch (e) { if (e.code === 'not_granted') e.message = 'Sign in with ChatGPT again (Connect AI, top right).'; if (e.code === 'rate_limited') { e.code = 'no_credits'; e.message = 'You have reached your ChatGPT plan usage limit for now. Try again later, or connect another AI.' } throw e }
   if (j.output && j.output.length) { for (const c of j.output) { input.push({ type: 'function_call', call_id: c.call_id, name: c.name, arguments: c.arguments }); let a = {}; try { a = JSON.parse(c.arguments || '{}') } catch {} input.push({ type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(await runTool(tools, c.name, a)) }) } continue }
   return j.text || '';
  }
  throw err('provider_error', 'Too many tool steps.');
 }
 async function runOpenAI(cfg, msgs, imgs, tools) {
  const url = cfg.p === 'openrouter' ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key };
  if (cfg.p === 'openrouter') { headers['HTTP-Referer'] = location.origin; headers['X-Title'] = 'saemark' }
  const m = msgs.map((x, i) => ({ role: x.role, content: i === msgs.length - 1 && imgs.length ? [{ type: 'text', text: x.content }, ...imgs.map(d => ({ type: 'image_url', image_url: { url: d } }))] : x.content }));
  const body = { model: cfg.model, messages: m };
  if (cfg.p === 'openrouter') body.max_tokens = 8192;
  if (tools.length) body.tools = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema || { type: 'object', properties: {} } } }));
  for (let turn = 0; turn < 10; turn++) {
   const j = await http(url, { method: 'POST', headers, body: JSON.stringify(body) });
   const msg = j.choices?.[0]?.message; if (!msg) throw err('provider_error', 'Empty response from the AI provider.');
   if (msg.tool_calls?.length) { body.messages.push(msg);
    for (const c of msg.tool_calls) { let a = {}; try { a = JSON.parse(c.function.arguments || '{}') } catch {} body.messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(await runTool(tools, c.function.name, a)) }) }
    continue; }
   return typeof msg.content === 'string' ? msg.content : (msg.content || []).map(p => p.text || '').join('');
  }
  throw err('provider_error', 'Too many tool steps.');
 }
 return { get, set, NAMES, isLocal, chatgptStatus, chatgptLogout, listModels, defaultModel, startOpenRouter, finishOpenRouter, makeSampler, sampler: () => { const c = get(); return c && c.key && c.model ? makeSampler(c) : null } };
})();
