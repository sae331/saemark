# Build saemark: run from the repo root with  python3 src/build.py
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('dist', exist_ok=True)
import re
shell=open('shell.html').read()
core=open('core.js').read().replace('</script','<\\/script')
app=open('providers.js').read()+'\n'+open('bank.js').read()+'\n'+open('app.js').read()
out=shell+"<script>\n"+core+"\n</script>\n<script>\n"+app+"\n</script>\n</body>\n</html>\n"
open('dist/index.html','w').write(out)
print('built',len(out),'bytes')

# GitHub Pages / installable web-app variant (iPhone, iPad, Android, desktop browsers)
import os, shutil
os.makedirs('site', exist_ok=True)
pwa_head = """<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<meta name="theme-color" content="#6c2bd9">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="saemark">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
"""
sw = "<script>if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})</script>\n"
site = out.replace('</title>', '</title>\n' + pwa_head, 1).replace('</body>', sw + '</body>', 1)
open('site/index.html', 'w').write(site)
for f in os.listdir('pwa'): shutil.copy(os.path.join('pwa', f), os.path.join('site', f))
print('built site/ for GitHub Pages')

# copy outputs into place: website at repo root, local app under local/app
import shutil
for f in os.listdir('site'): shutil.copy(os.path.join('site', f), os.path.join('..', f))
shutil.copy('dist/index.html', os.path.join('..', 'local', 'app', 'index.html'))
print('copied to repo root and local/app')
