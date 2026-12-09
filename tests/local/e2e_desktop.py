"""Desktop-app behaviour (as the app window sees it): ChatGPT sign-in in the system browser, app notices; no links to the Claude website."""
import os, sys, subprocess, tempfile, time, pathlib
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]
cfg = tempfile.mkdtemp()
mock = subprocess.Popen(['node', str(R / 'local/test/mock_openai.js')], env=dict(os.environ, MOCK_PORT='18080'), stdout=subprocess.DEVNULL)
env = dict(os.environ, SAEMARK_AUTH_BASE='http://127.0.0.1:18080', SAEMARK_API_BASE='http://127.0.0.1:18080', SAEMARK_ISSUER='http://127.0.0.1:18080', SAEMARK_NO_OPEN='1', SAEMARK_NO_UPDATE='1', SAEMARK_CONFIG_DIR=cfg, SAEMARK_APP=str(R / 'dist/index.html'))
srv = subprocess.Popen(['node', str(R / 'local/server.js')], env=env, stdout=subprocess.DEVNULL); time.sleep(1.2)
fails = []
def check(c, m):
    print(('  ok  ' if c else '  FAIL ') + m)
    if not c: fails.append(m)
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        app = br.new_page(); errs = []; app.on('pageerror', lambda e: errs.append(str(e)))
        app.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        app.add_init_script("window.__opened=[]; window.saemarkDesktop={isDesktop:true, openExternal:u=>{window.__opened.push(u); return Promise.resolve()}};")
        app.goto('http://127.0.0.1:14550/'); app.wait_for_timeout(1200)
        check(app.is_hidden('#install'), 'no "Download" button inside the app')
        app.click('#aiChip'); app.wait_for_selector('#gptDesk')
        check(app.is_hidden('#claudeOpt'), '"Continue with Claude" (Claude website) hidden in the app')
        check('claude.ai/artifact' not in app.inner_text('#connect'), 'no link to the Claude website in the connect window')
        app.click('#gptDesk'); app.wait_for_function('window.__opened.length > 0')
        url = app.evaluate('window.__opened[0]'); check(url.startswith('http://127.0.0.1:18080/api/accounts/authorize'), 'sign-in opened in the system browser, not the app window')
        browser = br.new_page(); browser.goto(url)  # the person signs in in their browser
        check('close this tab' in browser.inner_text('body'), 'browser shows "go back to the saemark app"')
        app.wait_for_function("document.querySelector('#aiChip').textContent.includes('ChatGPT')", timeout=8000)
        check('gpt-6.2-sol' in app.inner_text('#aiChip'), 'app notices the sign-in and connects automatically')
        check(not errs, f'no page errors {errs}')
        br.close()
finally:
    srv.terminate(); mock.terminate()
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)
