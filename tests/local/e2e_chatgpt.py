"""Local saemark + Sign in with ChatGPT, end to end against a simulated OpenAI."""
import json, os, sys, stat, subprocess, tempfile, time, urllib.request, pathlib
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]
MATHJS = (R / 'node_modules/mathjs/lib/browser/math.js').read_text()
cfg = tempfile.mkdtemp()
mock = subprocess.Popen(['node', str(R / 'local/test/mock_openai.js')], env=dict(os.environ, MOCK_PORT='18080'), stdout=subprocess.DEVNULL)
env = dict(os.environ, SAEMARK_AUTH_BASE='http://127.0.0.1:18080', SAEMARK_API_BASE='http://127.0.0.1:18080', SAEMARK_ISSUER='http://127.0.0.1:18080', SAEMARK_NO_OPEN='1', SAEMARK_NO_UPDATE='1', SAEMARK_CONFIG_DIR=cfg, SAEMARK_APP=str(R / 'dist/index.html'))
srv = subprocess.Popen(['node', str(R / 'local/server.js')], env=env, stdout=subprocess.DEVNULL)
time.sleep(1.2)
mlog = lambda: json.loads(urllib.request.urlopen('http://127.0.0.1:18080/_log').read())
ESSAY = "Henry VII used bonds and recognisances to control the nobility, which secured his throne financially.\n\nHowever, the Battle of Stoke in 1487 shows military victory mattered more."
fails = []
def check(c, m):
    print(('  ok  ' if c else '  FAIL ') + m)
    if not c: fails.append(m)
try:
    print('Server safety')
    req = urllib.request.Request('http://127.0.0.1:14550/api/chatgpt/status', headers={'Host': 'evil.example:14550'})
    try: urllib.request.urlopen(req); check(False, 'foreign Host header rejected')
    except urllib.error.HTTPError as e: check(e.code == 403, 'foreign Host header rejected (DNS-rebinding guard)')
    req = urllib.request.Request('http://127.0.0.1:14550/api/chatgpt/logout', method='POST', headers={'Origin': 'https://evil.example'})
    try: urllib.request.urlopen(req); check(False, 'cross-site POST rejected')
    except urllib.error.HTTPError as e: check(e.code == 403, 'cross-site POST rejected')
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = br.new_page(viewport={'width': 1280, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        pg.route('**/mathjs@15.2.0/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MATHJS))
        pg.goto('http://127.0.0.1:14550/'); pg.wait_for_timeout(900)
        print('Sign in with ChatGPT')
        pg.click('#aiChip'); pg.wait_for_selector('#gptOpt a[href="/api/chatgpt/login"]')
        check(True, 'local app offers Sign in with ChatGPT')
        pg.click('#gptOpt a[href="/api/chatgpt/login"]')
        pg.wait_for_function("document.querySelector('#aiChip') && document.querySelector('#aiChip').textContent.includes('ChatGPT')", timeout=10000)
        a = mlog()['log'][0]['authorize']
        check(a['client_id'] == 'dynamic_agent_client' and a['agent_name_hint'] == 'saemark' and a['ext_agent_host_id'].startswith('urn:uuid:') and a['code_challenge_method'] == 'S256', 'dynamic registration request is per spec')
        check(a['redirect_uri'] == 'http://127.0.0.1:14550/auth/callback', 'loopback redirect uses 127.0.0.1')
        check('gpt-6.2-sol' in pg.inner_text('#aiChip') and 'adam@example.com' in pg.inner_text('#gptOpt'), 'signed in, model picked from account catalogue')
        f = pathlib.Path(cfg) / 'chatgpt.json'; c = json.loads(f.read_text())
        check(c['client_id'] == 'oaiapp_test123' and c['sub'] == 'user-1', 'issued client ID and verified identity saved')
        check(stat.S_IMODE(f.stat().st_mode) == 0o600, 'credentials file is private (0600)')
        check('access_token' not in pg.evaluate("localStorage.getItem('sm-ai')") or 'at-' not in pg.evaluate("localStorage.getItem('sm-ai')"), 'tokens never reach the browser')
        pg.click('#aiClose')
        print('Marking on the ChatGPT plan')
        pg.locator('.q', has_text='financial policies').click(); pg.fill('#essay', ESSAY); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
        check(pg.inner_text('#rMark').startswith('17'), f"marked with moderation (got {pg.inner_text('#rMark')})")
        rs = [x['responses'] for x in mlog()['log'] if 'responses' in x]
        check(all(r['store'] is False and r['stream'] is True and r['auth'] == 'Bearer at-1' and r['model'] == 'gpt-6.2-sol' for r in rs), f'{len(rs)} Responses calls, all store:false stream:true with the plan token')
        pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=Maths]'); pg.locator('.q', has_text='x ln x').click()
        pg.fill('#essay', '= (e^2+1)/4'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
        tr = [x['toolResult'] for x in mlog()['log'] if 'toolResult' in x]
        check(tr and tr[0].get('equivalent') is True, 'maths checker runs through ChatGPT function calling')
        check(pg.inner_text('#rMark').startswith('4'), 'maths marked 4/4')
        print('Token refresh')
        c = json.loads(f.read_text()); c['expires_at'] = 0; f.write_text(json.dumps(c))
        pg.click('.nav button[data-go=pick]'); pg.click('#subj .chip[data-s=History]'); pg.locator('.q', has_text='financial policies').click(); pg.fill('#essay', ESSAY + ' Changed.'); pg.click('#markBtn'); pg.wait_for_selector('#v-res.on', timeout=15000)
        L = mlog(); check(L['refreshCount'] == 1 and json.loads(f.read_text())['refresh_token'] == 'rt-2', 'expired token refreshed once and rotated refresh token saved')
        check(any(x.get('responses', {}).get('auth') == 'Bearer at-refreshed' for x in L['log']), 'refreshed token used for the next call')
        print('Usage limit')
        pg.click('#back2'); pg.fill('#essay', 'LIMIT_TEST'); pg.click('#markBtn'); pg.wait_for_selector('#err:not([hidden])', timeout=15000)
        check('usage limit' in pg.inner_text('#err'), f"plan limit explained ({pg.inner_text('#err')})")
        print('Re-sign-in and sign-out')
        pg.click('#aiChip'); pg.wait_for_selector('#gptOpt a[href="/api/chatgpt/login"]'); pg.click('#gptOpt a[href="/api/chatgpt/login"]'); pg.wait_for_url('**/'); pg.wait_for_timeout(800)
        a2 = [x['authorize'] for x in mlog()['log'] if 'authorize' in x][-1]
        check(a2['client_id'] == 'oaiapp_test123' and 'agent_name_hint' not in a2 and a2.get('id_token_hint') and a2.get('login_hint') == 'adam@example.com', 'reauthorization reuses the issued client ID with hints')
        if pg.is_hidden('#connect'): pg.click('#aiChip')
        pg.wait_for_selector('#aiDisconnect', state='visible'); pg.click('#aiDisconnect'); pg.wait_for_timeout(500)
        check(not f.exists(), 'sign-out deletes the credentials file')
        check(not errs, f'no page errors {errs}')
        br.close()
finally:
    srv.terminate(); mock.terminate()
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)
