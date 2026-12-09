#!/usr/bin/env node
/* saemark local: runs saemark on your own computer and lets you mark with your ChatGPT plan
   ("Sign in with ChatGPT", OpenAI's open-source plan-usage flow). No dependencies; Node 18+.
   Credentials are stored only on this computer, in your user config folder, readable only by you. */
'use strict';
const http = require('http'), https = require('https'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os'), { exec } = require('child_process');

const PORT = +(process.env.SAEMARK_PORT || 14550);
const HOST = '127.0.0.1';
const AUTH = process.env.SAEMARK_AUTH_BASE || 'https://auth.openai.com';
const API = process.env.SAEMARK_API_BASE || 'https://api.openai.com';
const ISSUER = process.env.SAEMARK_ISSUER || 'https://auth.openai.com';
const REDIRECT = `http://${HOST}:${PORT}/auth/callback`;
const SCOPE = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const RESOURCE = 'https://api.openai.com/v1';
const APP_NAME = 'saemark';
const DIR = process.env.SAEMARK_CONFIG_DIR || (process.platform === 'win32' ? path.join(process.env.APPDATA || os.homedir(), 'saemark') : path.join(os.homedir(), '.config', 'saemark'));

/* ---------- storage (atomic, 0600) ---------- */
function readJSON(f, d) { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) } catch { return d } }
function writeJSON(f, v) { fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); const p = path.join(DIR, f), tmp = p + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 2), { mode: 0o600 }); fs.renameSync(tmp, p); try { fs.chmodSync(p, 0o600) } catch {} }
function removeFile(f) { try { fs.unlinkSync(path.join(DIR, f)) } catch {} }
function hostId() { let h = readJSON('host.json', null); if (!h || !h.ext_agent_host_id) { h = { ext_agent_host_id: 'urn:uuid:' + crypto.randomUUID() }; writeJSON('host.json', h) } return h.ext_agent_host_id }
const getCred = () => readJSON('chatgpt.json', null);

/* ---------- helpers ---------- */
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64u(crypto.randomBytes(n));
function request(url, { method = 'GET', headers = {}, body } = {}) {
 return new Promise((resolve, reject) => {
  const u = new URL(url); const lib = u.protocol === 'http:' ? http : https;
  const req = lib.request(u, { method, headers }, res => { const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') })) });
  req.on('error', reject); if (body) req.write(body); req.end();
 });
}
function streamRequest(url, { method, headers, body }, onLine) {
 return new Promise((resolve, reject) => {
  const u = new URL(url); const lib = u.protocol === 'http:' ? http : https;
  const req = lib.request(u, { method, headers }, res => {
   if (res.statusCode >= 400) { const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(c).toString('utf8') })); return }
   let buf = ''; res.setEncoding('utf8');
   res.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1); onLine(line) } });
   res.on('end', () => { if (buf) onLine(buf); resolve({ status: res.statusCode }) });
  });
  req.on('error', reject); req.write(body); req.end();
 });
}
const form = o => Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');

/* ---------- ID token validation (RS256 against OpenAI's JWKS) ---------- */
async function verifyIdToken(idToken, { clientId, nonce }) {
 const [h, p, s] = String(idToken).split('.'); if (!s) throw new Error('Malformed ID token');
 const header = JSON.parse(Buffer.from(h, 'base64url').toString()), claims = JSON.parse(Buffer.from(p, 'base64url').toString());
 const jwks = JSON.parse((await request(AUTH + '/.well-known/jwks.json')).body);
 const jwk = (jwks.keys || []).find(k => k.kid === header.kid) || (jwks.keys || [])[0]; if (!jwk) throw new Error('No signing key');
 if (header.alg !== 'RS256') throw new Error('Unexpected ID token algorithm');
 const ok = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url'));
 if (!ok) throw new Error('ID token signature is invalid');
 if (claims.iss !== ISSUER) throw new Error('ID token issuer mismatch');
 const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]; if (!aud.includes(clientId)) throw new Error('ID token audience mismatch');
 if (claims.exp * 1000 < Date.now() - 60000) throw new Error('ID token expired');
 if (nonce && claims.nonce !== nonce) throw new Error('ID token nonce mismatch');
 return claims;
}

/* ---------- OAuth flow ---------- */
const pending = new Map(); // state -> {verifier, nonce, clientId, created}
function authorizeUrl(desktop = false) {
 const cred = getCred(); const verifier = rand(48), state = rand(24), nonce = rand(24);
 const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
 const clientId = cred && cred.client_id ? cred.client_id : 'dynamic_agent_client';
 pending.set(state, { verifier, nonce, clientId, desktop, created: Date.now() });
 const q = { client_id: clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPE, resource: RESOURCE, state, nonce, code_challenge: challenge, code_challenge_method: 'S256', ext_agent_host_id: hostId() };
 if (!cred) q.agent_name_hint = APP_NAME;
 else { if (cred.id_token) q.id_token_hint = cred.id_token; if (cred.email) q.login_hint = cred.email }
 return AUTH + '/api/accounts/authorize?' + form(q);
}
async function handleCallback(params) {
 const st = pending.get(params.state); if (!st) throw new Error('Sign-in expired or state mismatch. Please try again.');
 pending.delete(params.state);
 if (params.error) throw new Error(params.error === 'access_denied' ? 'Sign-in was cancelled.' : 'Sign-in failed: ' + params.error);
 let clientId = st.clientId;
 if (clientId === 'dynamic_agent_client') { if (!params.client_id || !/^oaiapp_/.test(params.client_id)) throw new Error('OpenAI did not return a client ID.'); clientId = params.client_id }
 else if (params.client_id && params.client_id !== clientId) throw new Error('Unexpected client ID on reauthorization.');
 const r = await request(AUTH + '/api/accounts/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', client_id: clientId, code: params.code, code_verifier: st.verifier, redirect_uri: REDIRECT, resource: RESOURCE }) });
 const t = JSON.parse(r.body || '{}'); if (r.status >= 400) throw new Error('Token exchange failed: ' + (t.error_description || t.error || r.status));
 const granted = String(t.scope || '').split(/\s+/);
 if (t.scope && !granted.includes('chatgpt.tokens.use.direct')) throw new Error('ChatGPT plan usage was not granted. It needs ChatGPT Plus or Pro.');
 const claims = await verifyIdToken(t.id_token, { clientId, nonce: st.nonce });
 const prev = getCred(); if (prev && prev.sub && prev.sub !== claims.sub && prev.client_id === clientId) { /* different account: replace */ }
 writeJSON('chatgpt.json', { client_id: clientId, sub: claims.sub, email: claims.email || null, name: claims.name || null, id_token: t.id_token, access_token: t.access_token, refresh_token: t.refresh_token, scope: t.scope, expires_at: Date.now() + (t.expires_in || 3600) * 1000 });
 return Object.assign({}, claims, { desktop: !!st.desktop });
}
let refreshing = null; // one refresh at a time: refresh tokens rotate, so parallel refreshes would invalidate each other
async function accessToken() {
 const c = getCred(); if (!c) return null;
 if (Date.now() < c.expires_at - 120000) return c.access_token;
 if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null });
 return refreshing;
}
async function doRefresh() {
 const c = getCred(); if (!c) return null;
 if (Date.now() < c.expires_at - 120000) return c.access_token;
 if (!c.refresh_token) return null;
 const r = await request(AUTH + '/api/accounts/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', client_id: c.client_id, refresh_token: c.refresh_token, resource: RESOURCE }) });
 const t = JSON.parse(r.body || '{}');
 if (r.status >= 400 || !t.access_token) { if (t.error === 'invalid_grant') { c.access_token = null; c.refresh_token = null; writeJSON('chatgpt.json', c) } return null }
 Object.assign(c, { access_token: t.access_token, refresh_token: t.refresh_token || c.refresh_token, scope: t.scope || c.scope, expires_at: Date.now() + (t.expires_in || 3600) * 1000 }); if (t.id_token) c.id_token = t.id_token;
 writeJSON('chatgpt.json', c); return c.access_token;
}

/* ---------- Responses API (store:false, stream:true; read until response.completed) ---------- */
async function respond({ model, input, tools }) {
 const tok = await accessToken(); if (!tok) return { status: 401, json: { error: 'not_signed_in', message: 'Sign in with ChatGPT again.' } };
 const body = { model, input, store: false, stream: true }; if (tools && tools.length) body.tools = tools;
 let text = '', completed = null, failed = null, other = null;
 const r = await streamRequest(API + '/v1/responses', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify(body) }, line => {
  if (!line.startsWith('data:')) return; const d = line.slice(5).trim(); if (!d || d === '[DONE]') return;
  let e; try { e = JSON.parse(d) } catch { return }
  if (e.type === 'response.output_text.delta') text += e.delta || '';
  else if (e.type === 'response.completed') completed = e.response;
  else if (e.type === 'response.failed') failed = e.response;
  else if (e.type === 'response.incomplete' || e.type === 'error') other = e;
 });
 if (r.status && r.status >= 400) { let j = {}; try { j = JSON.parse(r.body) } catch {} return { status: r.status, json: { error: j.error?.code || 'api_error', message: j.error?.message || ('OpenAI error ' + r.status) } } }
 if (failed) { const code = failed.error?.code || 'failed'; const limit = /subscription_sharing_usage/.test(code); return { status: limit ? 429 : 502, json: { error: code, message: limit ? 'You have reached your ChatGPT plan usage limit for now.' : (failed.error?.message || 'The request failed.') } } }
 if (!completed) return { status: 502, json: { error: other?.type || 'incomplete', message: 'The response did not complete.' } };
 const output = completed.output || [];
 if (!text) text = output.filter(o => o.type === 'message').flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('');
 return { status: 200, json: { text, output: output.filter(o => o.type === 'function_call') } };
}

/* ---------- Updates: use the latest saemark page from GitHub Pages so fixes arrive without reinstalling ---------- */
const UPDATE_URL = process.env.SAEMARK_UPDATE_URL || 'https://sae331.github.io/saemark/index.html';
function fetchText(url, ms = 8000, hops = 3) { return new Promise(resolve => { try { const req = (url.startsWith('http:') ? http : https).get(url, { timeout: ms }, res => { if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops) { res.resume(); return resolve(fetchText(new URL(res.headers.location, url).href, ms, hops - 1)) } if (res.statusCode !== 200) { res.resume(); return resolve(null) } const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve(Buffer.concat(c).toString('utf8'))) }); req.on('timeout', () => { req.destroy(); resolve(null) }); req.on('error', () => resolve(null)) } catch { resolve(null) } }) }
async function checkForUpdate() {
 if (process.env.SAEMARK_NO_UPDATE) return;
 const html = await fetchText(UPDATE_URL);
 // Only accept a complete saemark page; anything else (captive portal, error page, partial download) is ignored.
 if (html && html.length > 100000 && html.includes('<title>saemark</title>') && html.includes('var SAE') && html.includes('ENGINE_VERSION') && html.trimEnd().endsWith('</html>')) { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, 'app-latest.html'), html) } catch {} }
}
/* ---------- HTTP server ---------- */
const APP_FILE = process.env.SAEMARK_APP || path.join(__dirname, 'app', 'index.html');
function appHtml() { if (!process.env.SAEMARK_NO_UPDATE) { try { return fs.readFileSync(path.join(DIR, 'app-latest.html')) } catch {} } try { return fs.readFileSync(APP_FILE) } catch { return Buffer.from('<h1>saemark app file missing</h1>') } }
function send(res, status, body, type = 'application/json') { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)) }
function readBody(req) { return new Promise((res, rej) => { const c = []; let n = 0; req.on('data', d => { n += d.length; if (n > 25e6) { rej(new Error('Too large')); req.destroy() } else c.push(d) }); req.on('end', () => res(Buffer.concat(c).toString('utf8'))); req.on('error', rej) }) }
const page = (title, msg) => `<!DOCTYPE html><meta charset=utf-8><title>${title}</title><body style="font:17px system-ui;padding:40px;color:#1d1130"><h1 style="color:#6c2bd9">${title}</h1><p>${msg}</p><p><a href="/">Back to saemark</a></p>`;
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const server = http.createServer(async (req, res) => {
 try {
  const u = new URL(req.url, `http://${HOST}:${PORT}`);
  // Only accept requests addressed to this loopback origin (blocks DNS-rebinding and other sites' pages).
  if (req.headers.host !== `${HOST}:${PORT}`) return send(res, 403, { error: 'forbidden' });
  if (u.pathname.startsWith('/api/') && req.method === 'POST') { const o = req.headers.origin; if (o && o !== `http://${HOST}:${PORT}`) return send(res, 403, { error: 'forbidden' }) }
  if (u.pathname === '/' || u.pathname === '/index.html') return send(res, 200, appHtml(), 'text/html; charset=utf-8');
  if (u.pathname === '/api/local/ping') return send(res, 200, { saemark: 'local', version: '1.0.0' });
  if (u.pathname === '/api/chatgpt/status') { const c = getCred(); return send(res, 200, c && c.refresh_token ? { signedIn: true, email: c.email, name: c.name } : { signedIn: false }) }
  if (u.pathname === '/api/chatgpt/login') { res.writeHead(302, { Location: authorizeUrl() }); return res.end() }
  if (u.pathname === '/api/chatgpt/login-url') return send(res, 200, { url: authorizeUrl(true) }); // desktop app: sign-in happens in the system browser
  if (u.pathname === '/auth/callback') {
   try { const c = await handleCallback(Object.fromEntries(u.searchParams));
    if (c.desktop) return send(res, 200, page('Signed in to saemark', 'You can close this tab and go back to the saemark app.'), 'text/html; charset=utf-8');
    res.writeHead(302, { Location: '/?chatgpt=signed-in' }); return res.end() }
   catch (e) { return send(res, 400, page('Sign-in did not finish', escH(e.message)), 'text/html; charset=utf-8') }
  }
  if (u.pathname === '/api/chatgpt/logout' && req.method === 'POST') { removeFile('chatgpt.json'); return send(res, 200, { ok: true }) }
  if (u.pathname === '/api/chatgpt/models') {
   const tok = await accessToken(); if (!tok) return send(res, 401, { error: 'not_signed_in' });
   const r = await request(API + '/v1/models', { headers: { Authorization: 'Bearer ' + tok } }); let j = {}; try { j = JSON.parse(r.body) } catch {}
   if (r.status >= 400) return send(res, r.status, { error: 'models_failed', message: j.error?.message || 'Could not list models' });
   let list = (j.models || []).filter(m => !m.visibility || m.visibility === 'list').map(m => ({ id: m.slug || m.id, name: m.display_name || m.slug || m.id })).filter(m => m.id);
   if (!list.length && Array.isArray(j.data)) list = j.data.map(m => ({ id: m.id, name: m.id })).filter(m => /^(gpt|o\d)/.test(m.id));
   return send(res, 200, { models: list });
  }
  if (u.pathname === '/api/chatgpt/respond' && req.method === 'POST') { const b = JSON.parse(await readBody(req)); const r = await respond(b); return send(res, r.status, r.json) }
  send(res, 404, { error: 'not_found' });
 } catch (e) { send(res, 500, { error: 'server_error', message: e.message }) }
});

server.on('error', e => { if (process.env.SAEMARK_ELECTRON) { console.error('saemark server error:', e.message); return } if (e.code === 'EADDRINUSE') { console.log(`saemark is already running. Open http://${HOST}:${PORT}`); openBrowser(`http://${HOST}:${PORT}`); setTimeout(() => process.exit(0), 500) } else { console.error(e); process.exit(1) } });
function openBrowser(url) { if (process.env.SAEMARK_NO_OPEN) return; const cmd = process.platform === 'darwin' ? `open "${url}"` : process.platform === 'win32' ? `start "" "${url}"` : `xdg-open "${url}"`; exec(cmd, () => {}) }
checkForUpdate();
server.listen(PORT, HOST, () => { console.log(`saemark is running at http://${HOST}:${PORT}\nKeep this window open while you use saemark. Close it to stop.`); openBrowser(`http://${HOST}:${PORT}`) });
module.exports = { server, verifyIdToken };
