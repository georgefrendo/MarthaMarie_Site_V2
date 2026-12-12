from pathlib import Path
import re
root=Path(__file__).parent
css=(root/'src/styles.css').read_text()
css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
css=re.sub(r'\s+',' ',css)
css=re.sub(r'\s*([{}:;,])\s*',r'\1',css)
(root/'styles.css').write_text(css.strip()+'\n')
print('Compiled styles.css')

# Generate static journal pages and update the sitemap from approved content.
import sys
import os
from urllib.parse import urlparse
from src.journal.build import build_journal
# Only the dedicated Cloudflare development previews can render drafts automatically.
# GitHub Pages and the Cloudflare main branch always use the normal build.
branch = os.environ.get('CF_PAGES_BRANCH', '')
preview_host = urlparse(os.environ.get('CF_PAGES_URL', '')).hostname or ''
cloudflare_preview = (
    os.environ.get('CF_PAGES') == '1'
    and branch.startswith('development/')
    and preview_host.endswith('.marthamarie-preview.pages.dev')
)
build_journal(root, preview='--journal-preview' in sys.argv or cloudflare_preview)
