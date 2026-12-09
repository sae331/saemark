"""GitHub Pages build on an iPhone-sized screen with an iPhone user agent."""
import json, sys, pathlib, threading, functools, http.server
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).parent
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / 'site'))
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8766), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
fails = []
def check(c, m):
    print(('  ok  ' if c else '  FAIL ') + m)
    if not c: fails.append(m)
def orr(route):
    u = route.request.url; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
    if route.request.method == 'OPTIONS': return route.fulfill(status=200, headers=cors)
    if u.endswith('/api/v1/key'): return route.fulfill(status=200 if route.request.headers.get('authorization') == 'Bearer sk-or-good' else 401, content_type='application/json', headers=cors, body='{"data":{}}' if route.request.headers.get('authorization') == 'Bearer sk-or-good' else '{"error":{"message":"bad key"}}')
    if u.endswith('/api/v1/models'): return route.fulfill(status=200, content_type='application/json', headers=cors, body=json.dumps({'data': [{'id': 'anthropic/claude-sonnet-5.5'}, {'id': 'openai/gpt-5.1'}]}))
    route.fulfill(status=404)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, user_agent=UA, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/fonts.googleapis.com/**', lambda r: r.abort()); pg.route('https://openrouter.ai/**', orr)
    pg.goto('http://127.0.0.1:8766/'); pg.wait_for_timeout(1200)
    html = pg.content()
    check('manifest.webmanifest' in html and 'apple-touch-icon' in html and 'apple-mobile-web-app-capable' in html, 'installable web-app tags present')
    m = json.loads((ROOT / 'site/manifest.webmanifest').read_text()); check(m['display'] == 'standalone' and len(m['icons']) == 3, 'manifest is valid')
    check(pg.is_visible('#iosBanner') and 'Add to Home Screen' in pg.inner_text('#iosBanner'), 'iPhone gets the Add to Home Screen banner')
    sw = pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'no sideways scrolling on iPhone (width {sw})')
    check(pg.is_visible('#aiChip'), 'Connect AI reachable in the header')
    pg.click('#iosClose'); check(pg.is_hidden('#iosBanner'), 'banner can be dismissed')
    pg.reload(); pg.wait_for_timeout(1000); check(pg.is_hidden('#iosBanner'), 'dismissal remembered')
    pg.click('#aiChip'); pg.wait_for_timeout(300)
    t = pg.inner_text('#gptOpt'); check('Mac or Windows' in t and 'Download' not in t, 'ChatGPT section explains iPhone limits, no desktop downloads offered')
    check(pg.get_attribute('#claudeBtn', 'href').startswith('https://claude.ai/artifact/'), 'Continue with Claude available on iPhone')
    pg.fill('#orKey', 'sk-or-bad'); pg.click('#orSave'); pg.wait_for_timeout(500); check('rejected' in pg.inner_text('#aiMsg'), 'bad OpenRouter key rejected')
    pg.fill('#orKey', 'sk-or-good'); pg.click('#orSave'); pg.wait_for_function("document.querySelector('#aiMsg').textContent.startsWith('Connected')")
    check('claude-sonnet-5.5' in pg.inner_text('#aiChip') or 'claude-sonne' in pg.inner_text('#aiChip'), 'pasted OpenRouter key connects')
    pg.click('#aiClose')
    pg.locator('.q', has_text='financial policies').click(); pg.wait_for_timeout(300)
    sw = pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'answer page fits iPhone (width {sw})')
    fs = pg.evaluate("getComputedStyle(document.querySelector('#essay')).fontSize"); check(fs == '16px', 'text box is 16px so iOS does not zoom in')
    pg.screenshot(path=str(ROOT / 'ios.png'))
    check(not errs, f'no page errors {errs}')
    br.close()
srv.shutdown()
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)
