"""Generate the journal from reviewed content; draft previews never enter the sitemap."""
import json
import re
import shutil
from datetime import date
from html import escape
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse

BASE = "https://www.marthamariepsychotherapy.com"
LABELS = {
    "en-GB": {"home": "Home", "journal": "Martha’s Journal", "read": "Continue reading", "related": "Related areas we can explore", "about": "About the author", "author": "Martha Marie · Warranted Gestalt Psychotherapist", "meet": "Meet your therapist", "back": "Back to Martha’s Journal", "note": "These journal entries are for general information and are not a substitute for individual therapy."},
    "mt-MT": {"home": "Paġna ewlenija", "journal": "Martha’s Journal", "read": "Kompli aqra", "related": "Suġġetti relatati", "about": "Dwar l-awtriċi", "author": "Martha Marie · Psikoterapista tal-Gestalt bil-warrant", "meet": "Iltaqa’ mat-terapista tiegħek", "back": "Lura għal Martha’s Journal", "note": "Dawn ir-riflessjonijiet huma għal informazzjoni ġenerali u mhumiex sostitut għat-terapija individwali."},
}

def esc(value):
    return escape(str(value), quote=True)

def reading_time(article):
    """Estimate reading time from the article body at 200 words per minute."""
    words = sum(len(text.split()) for block in article["body"] for text in block.values())
    minutes = max(1, (words + 199) // 200)
    label = f"{minutes} min qari" if article["lang"] == "mt-MT" else f"{minutes} min read"
    return f'<span class="journal-reading-time">{label}</span>'


def journal_date(article):
    """Render the stored editorial date, including on protected draft previews."""
    value = article["date"]
    return f'<time datetime="{esc(value)}">{esc(date.fromisoformat(value).strftime("%d %B %Y").lstrip("0"))}</time>'


def article_path(article):
    return "/journal/" + article["slug"] + "/"


def jpeg_dimensions(data):
    """Read JPEG frame dimensions without adding a build dependency."""
    if data[:2] != b'\xff\xd8':
        raise ValueError("Journal asset is not a JPEG")
    pos = 2
    frames = {0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf}
    while pos < len(data):
        if data[pos] != 0xff:
            break
        while pos < len(data) and data[pos] == 0xff:
            pos += 1
        if pos >= len(data):
            break
        marker = data[pos]
        pos += 1
        if marker in {0xd9, 0xda}:
            break
        if marker == 0x01 or 0xd0 <= marker <= 0xd7:
            continue
        if pos + 2 > len(data):
            break
        length = int.from_bytes(data[pos:pos+2], "big")
        if length < 2 or pos + length > len(data):
            break
        if marker in frames and length >= 7:
            return (int.from_bytes(data[pos+5:pos+7], "big"),
                    int.from_bytes(data[pos+3:pos+5], "big"))
        pos += length
    raise ValueError("Unable to read journal JPEG dimensions")

def prepare_image(root, article):
    """Fetch only visible stock images at build time; serve them from our own domain."""
    image = article.get("image")
    if not image:
        return
    path = image["path"]
    if not re.fullmatch(r"/assets/journal/[a-z0-9-]+\.jpg", path):
        # Other pre-existing local assets are validated separately.
        return
    target = root / path.lstrip("/")
    expected = (image["width"], image["height"])
    if expected != (1440, 960):
        raise ValueError("Journal photographs must use the 1440 × 960 landscape format")
    if not target.is_file():
        source = image.get("download", "")
        url = urlparse(source)
        if url.scheme != "https" or url.hostname != "images.pexels.com" or not re.fullmatch(r"/photos/\d+/pexels-photo-\d+\.jpeg", url.path):
            raise ValueError(f"Unapproved stock image download: {path}")
        request = Request(source, headers={"User-Agent": "MarthaMarieWebsite/1.0"})
        with urlopen(request, timeout=30) as response:
            data = response.read(5_000_001)
        if len(data) > 5_000_000 or jpeg_dimensions(data) != expected:
            raise ValueError(f"Journal image size or dimensions are incorrect: {path}")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        print(f"Prepared journal asset {path} ({len(data)} bytes)")
    elif jpeg_dimensions(target.read_bytes()) != expected:
        raise ValueError(f"Journal image dimensions are incorrect: {path}")


def image_data(root, article=None):
    image = (article or {}).get("image")
    if image:
        path = image["path"]
        if not path.startswith("/assets/") or ".." in Path(path).parts or not (root / path.lstrip("/")).is_file():
            raise ValueError(f"Unknown journal image: {path}")
        if not image.get("alt") or not isinstance(image.get("width"), int) or not isinstance(image.get("height"), int) or min(image["width"], image["height"]) <= 0:
            raise ValueError("Journal images require alt text and positive integer dimensions")
        return image
    return {"path": "/assets/portrait.jpg", "alt": "Martha Marie", "width": 512, "height": 640}

def validate(root, articles, preview=False):
    slugs = set()
    for a in articles:
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", a["slug"]) or a["slug"] in slugs:
            raise ValueError(f"Invalid or duplicate journal slug: {a['slug']}")
        slugs.add(a["slug"])
        if a["lang"] not in LABELS or a["status"] not in {"draft", "published"}:
            raise ValueError(f"Unsupported language or status: {a['slug']}")
        if not all(isinstance(a.get(key), str) and a[key].strip() for key in ("title", "description", "category")):
            raise ValueError(f"Missing journal metadata: {a['slug']}")
        if not a.get("body") or any(len(b) != 1 or next(iter(b)) not in {"p", "h2", "em", "strong", "strong_em"} or not isinstance(next(iter(b.values())), str) or not next(iter(b.values())).strip() for b in a["body"]):
            raise ValueError(f"Invalid journal body: {a['slug']}")
        # Every journal entry, including a draft, must carry a stable editorial date.
        value = a.get("date", "")
        if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError(f"Missing or invalid journal date: {a['slug']}")
        publication_date = date.fromisoformat(value)
        if a.get("modified") and date.fromisoformat(a["modified"]) < publication_date:
            raise ValueError(f"Modified date precedes publication: {a['slug']}")
        for link in a.get("related", []):
            path = link["path"]
            if not re.fullmatch(r"/[a-z0-9-]+/", path) or not (root / path.strip("/") / "index.html").is_file() or not link.get("label"):
                raise ValueError(f"Invalid related page: {path}")
        if preview or a["status"] == "published":
            prepare_image(root, a)
            image_data(root, a)
    pairs = [(a.get("translation_key"), a["lang"]) for a in articles if a.get("translation_key")]
    if len(set(pairs)) != len(pairs):
        raise ValueError("Duplicate translation language within a journal translation group")

def image_markup(image, *, lazy=False):
    loading = ' loading="lazy"' if lazy else ""
    return f'<img src="{esc(image["path"])}" alt="{esc(image["alt"])}" width="{image["width"]}" height="{image["height"]}" decoding="async"{loading}>'

def render(root, template, title, description, path, main, lang="en-GB", image=None, og_type="website", extra_head="", noindex=False, current=False):
    image = image or image_data(root)
    fields = {
        "LANG": esc(lang), "TITLE": esc(title), "DESCRIPTION": esc(description), "CANONICAL": esc(BASE + path),
        "OG_IMAGE": esc(BASE + image["path"]), "OG_ALT": esc(image["alt"]), "OG_TYPE": esc(og_type),
        "EXTRA_HEAD": ('<meta name="robots" content="noindex, follow">\n' if noindex else "") + extra_head,
        "MAIN": main, "JOURNAL_CURRENT": 'aria-current="page"' if current else "",
    }
    output = re.sub(r"@@([A-Z_]+)@@", lambda m: fields[m[1]], template)
    target = root / path.strip("/") / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(output, encoding="utf-8")

def article_page(root, template, a, visible, preview):
    labels = LABELS[a["lang"]]
    path = article_path(a)
    image = image_data(root, a)
    drafts = a["status"] == "draft"
    date_label = journal_date(a)
    def render_block(tag, text):
        safe = esc(text)
        if tag == "strong_em":
            return f"<p><strong><em>{safe}</em></strong></p>"
        if tag in {"em", "strong"}:
            return f"<p><{tag}>{safe}</{tag}></p>"
        return f"<{tag}>{safe}</{tag}>"
    body = "".join(render_block(tag, text) for block in a["body"] for tag, text in block.items())
    links = "".join(f'<li><a href="{esc(link["path"])}">{esc(link["label"])}</a></li>' for link in a.get("related", []))
    related = f'<aside class="journal-related"><h2>{labels["related"]}</h2><ul>{links}</ul></aside>' if links else ""
    hero = f'<figure class="journal-article-image">{image_markup(image)}</figure>' if a.get("image") else ""
    translations = [x for x in visible if a.get("translation_key") and x.get("translation_key") == a["translation_key"] and x["slug"] != a["slug"]]
    language_links = "".join(f'<a href="{article_path(x)}" hreflang="{esc(x["lang"])}" lang="{esc(x["lang"])}">{"Malti" if x["lang"] == "mt-MT" else "English"}</a>' for x in translations)
    language = f'<p class="journal-language">{language_links}</p>' if language_links else ""
    author = "" if drafts else f'<aside class="journal-author"><h2>{labels["about"]}</h2><p>{labels["author"]}. <a href="/#about">{labels["meet"]}</a>.</p><p class="quiet">{labels["note"]}</p></aside>'
    main = f'''<main class="wrap journal" id="main">
<nav class="journal-breadcrumb" aria-label="Breadcrumb"><a href="/">{labels["home"]}</a><span aria-hidden="true">/</span><a href="/journal/">{labels["journal"]}</a></nav>
<article class="journal-article">
<header class="journal-article-header"><p class="eyebrow">{esc(a["category"])}</p><h1>{esc(a["title"])}</h1>
<p class="journal-meta">Martha Marie{(" · " + date_label) if date_label else ""} · {reading_time(a)}</p><p class="journal-deck">{esc(a["description"])}</p>{language}</header>
{hero}<div class="journal-prose">{body}
<div class="journal-signature">
<p class="journal-signature-intro" lang="en">A word from,</p>
<img class="journal-signature-image" src="/assets/signature/martha-marie-signature.png" alt="Martha Marie" width="384" height="128" decoding="async">
</div></div>{author}{related}
<a class="journal-read" href="/journal/">← {labels["back"]}</a>
</article></main>'''
    extra = ""
    if not drafts and not preview:
        schema = {
            "@context": "https://schema.org", "@type": "BlogPosting", "headline": a["title"],
            "description": a["description"], "inLanguage": a["lang"],
            "mainEntityOfPage": BASE + path, "url": BASE + path,
            "datePublished": a["date"], "dateModified": a.get("modified", a["date"]),
            "author": {"@type": "Person", "@id": BASE + "/#about", "name": "Martha Marie", "url": BASE + "/#about"},
            "image": BASE + image["path"],
        }
        extra += '<script type="application/ld+json">' + json.dumps(schema, ensure_ascii=False).replace("<", "\\u003c") + "</script>\n"
        extra += f'<meta property="article:published_time" content="{esc(a["date"])}">\n'
        if translations:
            for x in [a] + translations:
                extra += f'<link rel="alternate" hreflang="{esc(x["lang"])}" href="{BASE + article_path(x)}">\n'
    render(root, template, a["title"] + " | Martha Marie", a["description"], path, main,
           lang=a["lang"], image=image, og_type="article", extra_head=extra, noindex=preview or drafts)

def reflection_cards(root, visible):
    cards = []
    for a in visible:
        image = f'<figure>{image_markup(image_data(root, a), lazy=True)}</figure>' if a.get("image") else ""
        label = journal_date(a)
        lang_label = " · Malti" if a["lang"] == "mt-MT" else ""
        link = article_path(a)
        cards.append(f'''<article class="journal-card" lang="{esc(a["lang"])}">{image}<div class="journal-card-body">
<p class="journal-meta">{esc(a["category"])}{(" · " + label) if label else ""}{lang_label} · {reading_time(a)}</p>
<h3><a href="{link}">{esc(a["title"])}</a></h3><p>{esc(a["description"])}</p>
<a class="journal-read" href="{link}" aria-label="{LABELS[a["lang"]]["read"]}: {esc(a["title"])}">{LABELS[a["lang"]]["read"]} →</a>
</div></article>''')
    return '<div class="journal-grid">' + "".join(cards) + "</div>" if cards else ""

def homepage_journal(root, visible, preview):
    home = root / "index.html"
    html = home.read_text(encoding="utf-8")
    start = "<!-- JOURNAL_FEATURE_START -->"
    end = "<!-- JOURNAL_FEATURE_END -->"
    if html.count(start) != 1 or html.count(end) != 1:
        raise ValueError("Missing or duplicate homepage journal markers")
    section = ""
    if visible:
        section = f'''<section class="tint journal-home" id="journal-feature" aria-labelledby="journal-home-heading">
<div class="wrap">
<div class="journal-home-intro"><p class="eyebrow">Words from Martha</p><h2 id="journal-home-heading">Martha’s Journal</h2>
<p>Thoughts on life and the experience of being human.<br>A space for curiosity, awareness and connection, one word at a time.</p></div>
{reflection_cards(root, visible[:2])}
<div class="journal-home-action"><a class="button" href="/journal/">Explore Martha’s Journal</a></div>
</div></section>'''
    html = re.sub(re.escape(start) + r"[\s\S]*?" + re.escape(end),
                  lambda _: start + "\n" + section + "\n" + end, html, count=1)
    home.write_text(html, encoding="utf-8")

def service_journal_links(root, visible):
    """Generate reciprocal links from the same editorial relationships as each article."""
    start = "<!-- RELATED_JOURNAL_START -->"
    end = "<!-- RELATED_JOURNAL_END -->"
    by_path = {}
    for article in visible:
        for related in article.get("related", []):
            linked = by_path.setdefault(related["path"], [])
            if article not in linked:
                linked.append(article)

    # Revisit previously generated blocks even when no articles remain visible.
    pages = {root / path.strip("/") / "index.html": path for path in by_path}
    for page in root.glob("*/index.html"):
        if page.parent.name == "journal":
            continue
        if start in page.read_text(encoding="utf-8"):
            pages.setdefault(page, "/" + page.parent.name + "/")
    for page, path in pages.items():
        html = page.read_text(encoding="utf-8")
        if html.count(start) != html.count(end) or html.count(start) > 1:
            raise ValueError(f"Invalid related journal markers: {path}")
        articles = by_path.get(path, [])
        section = ""
        if articles:
            links = "".join(
                f'<li><a href="{esc(article_path(a))}" lang="{esc(a["lang"])}">{esc(a["title"])}</a></li>'
                for a in articles
            )
            section = '<section class="service-journal" aria-label="Related journal articles"><h2>Words from Martha</h2><p>Related articles from Martha’s Journal:</p><ul>' + links + '</ul></section>'
        block = start + "\n" + section + "\n" + end + "\n"
        if start in html:
            html = re.sub(re.escape(start) + r"[\s\S]*?" + re.escape(end) + r"\n?", lambda _: block, html, count=1)
        elif articles:
            anchor = '<div class="service-cta">'
            if path == "/gestalt-psychotherapy-malta/":
                anchor = '<section><h2>Take the first step, at your own pace</h2>'
            if html.count(anchor) != 1:
                raise ValueError(f"Missing or ambiguous service journal insertion point: {path}")
            html = html.replace(anchor, block + anchor, 1)
        page.write_text(html, encoding="utf-8")


def landing_page(root, template, visible, preview):
    content = reflection_cards(root, visible) or '<p class="journal-empty">New journal entries will be shared here soon.</p>'
    main = f'''<main class="wrap journal" id="main">
<nav class="journal-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Martha’s Journal</span></nav>

<div class="journal-intro"><p class="eyebrow">Words from Martha</p><h1>Martha’s Journal</h1>
<p>Thoughts on life and the experience of being human.</p>
<p>A space for curiosity, awareness and connection, one word at a time.</p></div>
<section class="journal-list"><h2>Latest journal entries</h2>{content}</section>
</main>'''
    render(root, template, "Martha’s Journal | Words from Martha | Martha Marie Psychotherapy",
           "Explore thoughts on relationships, emotions, self-awareness and everyday life from Martha Marie Psychotherapy in Malta.",
           "/journal/", main, noindex=preview or not visible, current=True)

def build_journal(root, preview=False):
    source = root / "src" / "journal"
    articles = json.loads((source / "articles.json").read_text(encoding="utf-8"))
    validate(root, articles, preview)
    template = (source / "page.html").read_text(encoding="utf-8")
    visible = sorted([a for a in articles if preview or a["status"] == "published"],
                     key=lambda a: a.get("date", ""), reverse=True)
    # This directory is owned by the generator, not edited by hand.
    output = root / "journal"
    if output.exists():
        shutil.rmtree(output)
    landing_page(root, template, visible, preview)
    homepage_journal(root, visible, preview)
    service_journal_links(root, visible)
    for a in visible:
        article_page(root, template, a, visible, preview)
    sitemap = root / "sitemap.xml"
    xml = sitemap.read_text(encoding="utf-8")
    xml = re.sub(r"(?m)^[ \t]*<url><loc>" + re.escape(BASE) + r"/journal/[^<]*</loc></url>\n?", "", xml)
    if not preview and visible:
        paths = ["/journal/"] + [article_path(a) for a in visible]
        xml = xml.replace("</urlset>", "".join(f"  <url><loc>{BASE}{p}</loc></url>\n" for p in paths) + "</urlset>")
    sitemap.write_text(xml, encoding="utf-8")
    print(f"Journal generated: {len(visible)} {'preview' if preview else 'published'} article(s)")
