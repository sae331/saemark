// Simulated OpenAI auth + API for testing local saemark. Not used in production.
const http = require('http'), crypto = require('crypto');
const PORT = +process.env.MOCK_PORT || 18080, BASE = `http://127.0.0.1:${PORT}`;
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'k1', alg: 'RS256', use: 'sig' });
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = claims => { const h = b64u({ alg: 'RS256', kid: 'k1' }), p = b64u(claims); return h + '.' + p + '.' + crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), privateKey).toString('base64url') };
const codes = new Map(); const log = []; let refreshCount = 0; let issued = 0;
const QUOTE = 'bonds and recognisances to control the nobility';
function reply(prompt) {
 if (prompt.includes('Write the question-specific')) return { ind: 'Generated indicative content.' };
 if (prompt.includes('Principal Examiner resolving')) return { analysis: 'L4', grids: [{ key: 'main', level: 4, mark: 17, reason: 'r' }], sidedWith: 'A', note: 'Level 4.' };
 if (prompt.includes('independent senior')) return { demands: 'd', grids: [{ key: 'main', level: 3, mark: 14, placement: 'mid' }] };
 return { demands: 'd', evidence: [{ quote: QUOTE, p: 1, criterion: 'AO1', effect: '+', why: 'w' }], grids: [{ key: 'main', level: 4, mark: 18, placement: 'mid' }], whyThisLevel: 'Analytical.', whyNotNext: 'J', awarded: ['a'], withheld: ['b'], next: ['c'], summary: 'Good.', highlights: [], notes: [], rewrites: [], errors: [] };
}
const maths = { demands: 'd', provisionalScheme: false, referenceAnswer: '(e^2+1)/4', points: [{ label: 'M1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }, { label: 'dM1', value: 1, awarded: 1 }, { label: 'A1', value: 1, awarded: 1 }], evidence: [], whyThisLevel: 'w', whyNotNext: 'n', awarded: ['a'], withheld: [], next: ['c'], summary: 'ok' };
const body = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => r(d)) });
http.createServer(async (req, res) => {
 const u = new URL(req.url, BASE); const send = (s, o, h = {}) => { res.writeHead(s, Object.assign({ 'Content-Type': 'application/json' }, h)); res.end(JSON.stringify(o)) };
 if (u.pathname === '/_log') return send(200, { log, refreshCount });
 if (u.pathname === '/.well-known/jwks.json') return send(200, { keys: [jwk] });
 if (u.pathname === '/api/accounts/authorize') {
  const q = Object.fromEntries(u.searchParams); log.push({ authorize: q });
  const need = ['client_id', 'response_type', 'redirect_uri', 'scope', 'resource', 'state', 'nonce', 'code_challenge', 'code_challenge_method', 'ext_agent_host_id'];
  const miss = need.filter(k => !q[k]); if (miss.length) return send(400, { error: 'missing ' + miss });
  if (!/^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/.test(q.redirect_uri) || !q.scope.includes('chatgpt.tokens.use.direct') || q.resource !== 'https://api.openai.com/v1') return send(400, { error: 'bad params' });
  if (q.client_id === 'dynamic_agent_client' && q.agent_name_hint !== 'saemark') return send(400, { error: 'agent_name_hint required' });
  const code = 'code' + (++issued); const clientId = q.client_id === 'dynamic_agent_client' ? 'oaiapp_test123' : q.client_id;
  codes.set(code, { challenge: q.code_challenge, nonce: q.nonce, clientId, redirect: q.redirect_uri });
  res.writeHead(302, { Location: `${q.redirect_uri}?code=${code}&state=${encodeURIComponent(q.state)}${q.client_id === 'dynamic_agent_client' ? '&client_id=' + clientId : ''}` }); return res.end();
 }
 if (u.pathname === '/api/accounts/oauth/token') {
  const f = Object.fromEntries(new URLSearchParams(await body(req))); log.push({ token: Object.assign({}, f, { code_verifier: f.code_verifier ? 'present' : undefined, refresh_token: f.refresh_token ? 'present' : undefined }) });
  if (f.grant_type === 'refresh_token') { refreshCount++; return send(200, { access_token: 'at-refreshed', refresh_token: 'rt-2', expires_in: 3600, token_type: 'Bearer', scope: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct' }) }
  const c = codes.get(f.code); if (!c) return send(400, { error: 'invalid_grant' }); codes.delete(f.code);
  const ch = crypto.createHash('sha256').update(f.code_verifier).digest('base64url');
  if (ch !== c.challenge || f.client_id !== c.clientId || f.redirect_uri !== c.redirect || f.resource !== 'https://api.openai.com/v1') return send(400, { error: 'invalid_grant', error_description: 'pkce/client/redirect mismatch' });
  const now = Math.floor(Date.now() / 1000);
  return send(200, { id_token: sign({ iss: BASE, aud: c.clientId, sub: 'user-1', email: 'adam@example.com', nonce: c.nonce, iat: now, exp: now + 3600 }), access_token: 'at-1', refresh_token: 'rt-1', token_type: 'Bearer', expires_in: 3600, scope: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct' });
 }
 if (u.pathname === '/v1/models') { if (!/^Bearer at-/.test(req.headers.authorization || '')) return send(401, { error: { message: 'bad token' } }); return send(200, { models: [{ slug: 'gpt-6.2-sol', display_name: 'GPT-6.2 Sol', visibility: 'list' }, { slug: 'internal-x', visibility: 'hide' }] }) }
 if (u.pathname === '/v1/responses') {
  const b = JSON.parse(await body(req)); log.push({ responses: { model: b.model, store: b.store, stream: b.stream, tools: (b.tools || []).map(t => t.name), auth: req.headers.authorization, items: b.input.length } });
  if (b.store !== false || b.stream !== true || b.input.some(i => i.role === 'system')) return send(400, { error: { message: 'store/stream/system invalid' } });
  const prompt = b.input[0].content.map(c => c.text || '').join('');
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const ev = o => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
  if (prompt.includes('LIMIT_TEST')) { ev({ type: 'response.failed', response: { error: { code: 'subscription_sharing_usage_limit_exceeded' } } }); return res.end() }
  if (prompt.includes('MATHS ENGINE') && !prompt.includes('Principal') && !prompt.includes('Write the question-specific')) {
   const out = b.input.find(i => i.type === 'function_call_output');
   if (!out) { ev({ type: 'response.completed', response: { output: [{ type: 'function_call', call_id: 'c1', name: 'cas_equivalent', arguments: JSON.stringify({ a: '(e^2+1)/4', b: 'e^2/4+1/4' }) }] } }); return res.end() }
   log.push({ toolResult: JSON.parse(out.output) });
   const t = JSON.stringify(maths); ev({ type: 'response.output_text.delta', delta: t }); ev({ type: 'response.completed', response: { output: [{ type: 'message', content: [{ type: 'output_text', text: t }] }] } }); return res.end();
  }
  const t = JSON.stringify(reply(prompt)); for (let i = 0; i < t.length; i += 200) ev({ type: 'response.output_text.delta', delta: t.slice(i, i + 200) });
  ev({ type: 'response.completed', response: { output: [] } }); return res.end();
 }
 send(404, { error: 'nf' });
}).listen(PORT, '127.0.0.1', () => console.log('mock on ' + PORT));
