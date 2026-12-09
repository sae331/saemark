"""saemark outside Claude: own-credits AI via Anthropic key, OpenAI key and OpenRouter sign-in (servers simulated)."""
import json, sys, pathlib, threading, functools, http.server, urllib.parse
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent
MATHJS = (ROOT / 'node_modules/mathjs/lib/browser/math.js').read_text()
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / 'dist'))
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:8765/index.html'
QUOTE = 'bonds and recognisances to control the nobility'
ESSAY = "Henry VII used bonds and recognisances to control the nobility, which secured his throne financially.\n\nHowever, the Battle of Stoke in 1487 shows military victory mattered more."
seen = {'anthropic_hdr': False, 'tool_result': None, 'openai_calls': 0, 'or_verifier': False, 'or_calls': 0}

def reply_for(prompt):
    if 'Write the question-specific' in prompt: return {'ind': 'Generated indicative content.'}
    if 'Principal Examiner resolving' in prompt:
        return {'analysis': 'L4 fits', 'grids': [{'key': 'main', 'level': 4, 'mark': 17, 'reason': 'r'}], 'sidedWith': 'A', 'note': 'Level 4.'}
    if 'independent senior' in prompt:
        return {'demands': 'd', 'grids': [{'key': 'main', 'level': 3, 'mark': 14, 'placement': 'mid'}]}
    return {'demands': 'd', 'evidence': [{'quote': QUOTE, 'p': 1, 'criterion': 'AO1', 'effect': '+', 'why': 'w'}],
            'grids': [{'key': 'main', 'level': 4, 'mark': 18, 'placement': 'mid'}], 'whyThisLevel': 'Analytical.', 'whyNotNext': 'Judgement.',
            'awarded': ['a'], 'withheld': ['b'], 'next': ['c'], 'summary': 'Good.', 'highlights': [{'quote': QUOTE, 'type': 's', 'comment': 'ok'}], 'notes': [], 'rewrites': [], 'errors': []}

def maths_reply(prompt, verifier):
    return {'demands': 'd', 'provisionalScheme': False, 'referenceAnswer': '(e^2+1)/4', 'points': [
        {'label': 'M1', 'value': 1, 'awarded': 1}, {'label': 'A1', 'value': 1, 'awarded': 1}, {'label': 'dM1', 'value': 1, 'awarded': 1}, {'label': 'A1', 'value': 1, 'awarded': 1}],
        'evidence': [], 'whyThisLevel': 'w', 'whyNotNext': 'n', 'awarded': ['a'], 'withheld': [], 'next': ['c'], 'summary': 'Maths ok'}

def anthropic(route):
    req = route.request
    if req.url.startswith('https://api.anthropic.com/v1/models'):
        return route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'data': [{'id': 'claude-haiku-5-5'}, {'id': 'claude-sonnet-5-5'}, {'id': 'claude-opus-5-5'}]}))
    if req.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    hdr = req.headers
    if hdr.get('anthropic-dangerous-direct-browser-access') == 'true' and hdr.get('x-api-key') == 'sk-ant-test': seen['anthropic_hdr'] = True
    body = json.loads(req.post_data); msgs = body['messages']; first = msgs[0]['content']
    prompt = first if isinstance(first, str) else ''.join(b.get('text', '') for b in first if b.get('type') == 'text')
    if 'MATHS ENGINE' in prompt and 'Write the question-specific' not in prompt and 'Principal' not in prompt:
        last = msgs[-1]
        if isinstance(last['content'], list) and last['content'] and last['content'][0].get('type') == 'tool_result':
            seen['tool_result'] = json.loads(last['content'][0]['content'])
            out = {'content': [{'type': 'text', 'text': json.dumps(maths_reply(prompt, 'independent' in prompt))}], 'stop_reason': 'end_turn'}
        else:
            assert any(t['name'] == 'cas_equivalent' for t in body.get('tools', []))
            out = {'content': [{'type': 'tool_use', 'id': 'tu1', 'name': 'cas_equivalent', 'input': {'a': '(e^2+1)/4', 'b': 'e^2/4+1/4'}}], 'stop_reason': 'tool_use'}
    else:
        out = {'content': [{'type': 'text', 'text': '```json\n' + json.dumps(reply_for(prompt)) + '\n```'}], 'stop_reason': 'end_turn'}
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(out))

def openai_like(route):
    req = route.request; u = req.url
    if req.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    cors = {'access-control-allow-origin': '*'}
    if u == 'https://api.openai.com/v1/models':
        return route.fulfill(status=200, content_type='application/json', headers=cors, body=json.dumps({'data': [{'id': 'gpt-5.1'}, {'id': 'gpt-5.1-mini'}, {'id': 'gpt-4o-realtime'}, {'id': 'text-embedding-3'}]}))
    if u == 'https://openrouter.ai/api/v1/models':
        return route.fulfill(status=200, content_type='application/json', headers=cors, body=json.dumps({'data': [{'id': 'openai/gpt-5.1'}, {'id': 'anthropic/claude-sonnet-5.5'}, {'id': 'anthropic/claude-sonnet-4.5'}, {'id': 'google/gemini'}]}))
    if u == 'https://openrouter.ai/api/v1/key':
        ok = req.headers.get('authorization') == 'Bearer sk-or-user'
        return route.fulfill(status=200 if ok else 401, content_type='application/json', headers=cors, body='{"data":{}}')
    if u == 'https://openrouter.ai/api/v1/auth/keys':
        b = json.loads(req.post_data); seen['or_verifier'] = b.get('code') == 'abc123' and len(b.get('code_verifier', '')) > 40 and b.get('code_challenge_method') == 'S256'
        return route.fulfill(status=200, content_type='application/json', headers=cors, body=json.dumps({'key': 'sk-or-user'}))
    if u.startswith('https://openrouter.ai/auth'):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        assert q['code_challenge_method'] == ['S256'] and len(q['code_challenge'][0]) > 30
        return route.fulfill(status=302, headers={'location': q['callback_url'][0] + '?code=abc123'})
    b = json.loads(req.post_data)
    if 'openrouter' in u: seen['or_calls'] += 1; assert req.headers.get('authorization') == 'Bearer sk-or-user' and b['model'] == 'anthropic/claude-sonnet-5.5'
    else: seen['openai_calls'] += 1; assert req.headers.get('authorization') == 'Bearer sk-oa-test' and b['model'] == 'gpt-5.1'
    c = b['messages'][0]['content']; prompt = c if isinstance(c, str) else ''.join(p.get('text', '') for p in c)
    route.fulfill(status=200, content_type='application/json', headers=cors, body=json.dumps({'choices': [{'message': {'role': 'assistant', 'content': json.dumps(reply_for(prompt))}}]}))

fails = []
def check(c, m):
    print(('  ok  ' if c else '  FAIL ') + m)
    if not c: fails.append(m)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = br.new_page(viewport={'width': 1280, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    pg.route('**/mathjs@15.2.0/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MATHJS))
    pg.route('https://api.anthropic.com/**', anthropic)
    pg.route('https://api.openai.com/**', openai_like)
    pg.route('https://openrouter.ai/**', openai_like)
    pg.goto(BASE); pg.wait_for_timeout(1000)
    print('Standalone site')
    check(pg.is_visible('#aiChip') and pg.inner_text('#aiChip') == 'Connect AI', 'Connect AI shown outside Claude')
    check(pg.is_visible('#install'), 'Download for Mac & Windows shown')
    pg.click('#install'); check(pg.is_visible('#dl') and 'claude.ai/download' in pg.inner_html('#dl'), 'download steps dialog'); pg.click('#dlClose')

    print('Anthropic key')
    pg.locator('.q', has_text='financial policies').click(); pg.fill('#essay', ESSAY); pg.click('#markBtn')
    check(pg.is_visible('#connect'), 'marking without an AI opens the connect dialog')
    check(pg.get_attribute('#claudeBtn', 'href') == 'https://claude.ai/artifact/FJbuXxHzsar1ovPiV6yZ53', 'Continue with Claude opens saemark in Claude')
    pg.fill('#anKey', 'sk-ant-test'); pg.click('#anSave'); pg.wait_for_function("document.querySelector('#aiMsg').textContent.startsWith('Connected')")
    check('claude-sonnet-5-5' in pg.inner_text('#aiChip'), 'picks newest Sonnet by default')
    pg.click('#aiClose'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
    check(pg.inner_text('#rMark').startswith('17'), f"marked via Anthropic with moderation (got {pg.inner_text('#rMark')})")
    check(seen['anthropic_hdr'], 'browser-access header and key sent to Anthropic only')
    pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=Maths]'); pg.locator('.q', has_text='x ln x').click()
    pg.fill('#essay', '= (e^2+1)/4'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
    check(seen['tool_result'] and seen['tool_result'].get('equivalent') is True, f"maths CAS tool loop works through the Anthropic API ({seen['tool_result']})")
    check(pg.inner_text('#rMark').startswith('4'), 'maths marked 4/4')

    print('OpenAI key')
    pg.click('#aiChip'); pg.click('#aiDisconnect'); check(pg.evaluate("localStorage.getItem('sm-ai')") is None, 'disconnect removes the key')
    pg.fill('#oaKey', 'sk-oa-test'); pg.click('#oaSave'); pg.wait_for_function("document.querySelector('#aiMsg').textContent.startsWith('Connected')")
    check('gpt-5.1' in pg.inner_text('#aiChip') and 'mini' not in pg.inner_text('#aiChip'), 'picks main GPT model, filters non-chat models')
    opts = pg.eval_on_selector_all('#aiModel option', 'o=>o.map(x=>x.value)')
    check('text-embedding-3' not in opts and 'gpt-4o-realtime' not in opts, f'model list filtered ({opts})')
    pg.click('#aiClose'); pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=History]'); pg.locator('.q', has_text='financial policies').click()
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
    check(pg.inner_text('#rMark').startswith('17') and seen['openai_calls'] >= 3, f"marked via OpenAI ({seen['openai_calls']} calls)")

    print('Sign in with OpenRouter')
    pg.click('#aiChip'); pg.click('#aiDisconnect'); pg.click('#orBtn'); pg.wait_for_function("document.querySelector('#aiChip') && document.querySelector('#aiChip').textContent.includes('OpenRouter')", timeout=10000)
    check(seen['or_verifier'], 'PKCE code + verifier exchanged for a user key')
    check('claude-sonnet-5.5' in pg.inner_text('#aiChip'), 'defaults to newest Claude Sonnet on OpenRouter')
    check('code=' not in pg.url, 'code removed from the address bar')
    pg.click('#aiClose'); pg.locator('.q', has_text='financial policies').click(); pg.fill('#essay', ESSAY)
    pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
    check(pg.inner_text('#rMark').startswith('17') and seen['or_calls'] >= 3, f"marked via OpenRouter ({seen['or_calls']} calls)")
    check(not errs, f'no page errors {errs}')
    br.close()
srv.shutdown()
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)
