from pathlib import Path
import re
root=Path(__file__).parent
css=(root/'src/styles.css').read_text()
css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
css=re.sub(r'\s+',' ',css)
css=re.sub(r'\s*([{}:;,])\s*',r'\1',css)
(root/'styles.css').write_text(css.strip()+'\n')
print('Compiled styles.css')
