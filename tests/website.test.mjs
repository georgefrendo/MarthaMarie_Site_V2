import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { chromium, devices, webkit } from 'playwright';

const site = new URL(process.env.WEBSITE_TEST_URL ?? 'http://127.0.0.1:4173');
const publicHostname = 'www.marthamariepsychotherapy.com';
const privacyPath = '/privacy.html';
const externalProviders = new Set([
  'docs.github.com', 'idpc.org.mt', 'policies.google.com', 'wa.me',
  'facebook.marthamariepsychotherapy.com', 'www.instagram.com', 'www.linkedin.com', 'www.whatsapp.com',
]);
const normalizeText = text => text.trim().replace(/\s+/g, ' ');
const viewport = (width, height) => ({ width, height });
const desktop = (width, height, deviceScaleFactor = 1) => ({
  viewport: viewport(width, height),
  deviceScaleFactor,
});
const device = (name, width, height) => {
  const { defaultBrowserType, ...options } = devices[name];
  return width ? { ...options, viewport: viewport(width, height) } : options;
};

const configurations = [
  ['Small phone', device('iPhone SE')],
  ['360 px phone', device('Pixel 7', 360, 800)],
  ['iPhone 13', device('iPhone 13')],
  ['Pixel 7', device('Pixel 7')],
  ['Large phone', device('iPhone 15 Pro Max')],
  ['Small phone landscape', device('iPhone SE', 568, 320)],
  ['Large phone landscape', device('iPhone 15 Pro Max', 739, 430)],
  ['iPad Mini portrait', device('iPad Mini')],
  ['iPad portrait', device('iPad (gen 7)')],
  ['iPad Pro portrait', device('iPad Pro 11')],
  ['Stacked layout at 850 px', device('iPad Mini', 850, 1100)],
  ['Two columns at 851 px', device('iPad Mini', 851, 1100)],
  ['Tablet landscape', device('iPad Mini', 1024, 768)],
  ['iPad Pro landscape', device('iPad Pro 11 landscape')],
  ['Small laptop', desktop(1024, 768)],
  ['Laptop', desktop(1366, 768)],
  ['Desktop', desktop(1440, 900)],
  ['High-density desktop', desktop(1440, 900, 2)],
  ['Full HD desktop', desktop(1920, 1080)],
];

async function loadPagePaths() {
  const response = await fetch(new URL('/sitemap.xml', site));
  assert.equal(response.status, 200, 'Sitemap must load');
  const xml = await response.text();
  const paths = new Set([privacyPath, '/journal/']);
  for (const [, location] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    const url = new URL(location);
    assert.equal(url.hostname, publicHostname, 'Sitemap must point to the public site');
    paths.add(url.pathname);
  }
  assert.ok(paths.has('/'), 'Sitemap must include the homepage');
  return paths;
}

async function readPage() {
  const visible = element => element.getClientRects().length > 0;
  const textBlocks = document.querySelectorAll(
    'main h1, main h2, main h3, main p, main li, main summary, main label, main figcaption, .site-header .button, footer a'
  );
  const overflowingText = [...textBlocks].filter(visible).filter(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = element.getBoundingClientRect();
    return [...range.getClientRects()].some(rect =>
      rect.left < box.left - 1 || rect.right > box.right + 1 || rect.right > innerWidth + 1
    );
  }).map(element => element.textContent.trim().slice(0, 80));

  const width = document.documentElement.scrollWidth;
  const overflowingElements = width > innerWidth ? [...document.querySelectorAll('body *')]
    .filter(element => element.getBoundingClientRect().right > innerWidth + 1)
    .slice(0, 6).map(element => element.id || element.getAttribute('class') || element.tagName) : [];

  const hero = document.querySelector('.service-hero');
  const heroImage = hero?.querySelector('img');
  const heroBox = heroImage?.getBoundingClientRect();
  const original = new Image();
  if (heroImage?.naturalWidth) {
    // Read the chosen asset at its original size, before srcset density rounding.
    original.src = heroImage.currentSrc;
    await original.decode();
  }
  const left = selector => document.querySelector(selector)?.getBoundingClientRect().left;
  return {
    viewport: innerWidth,
    width,
    overflowingElements,
    headings: document.querySelectorAll('main h1').length,
    overflowingText,
    failedImages: [...document.images].filter(image => !image.complete || !image.naturalWidth)
      .map(image => image.currentSrc || image.src),
    hero: hero && {
      columns: getComputedStyle(hero).gridTemplateColumns.split(' ').length,
      fit: heroImage && getComputedStyle(heroImage).objectFit,
      preservesRatio: heroImage && heroBox.height > 0 &&
        Math.abs(heroBox.height - heroBox.width * original.naturalHeight / original.naturalWidth) < 1,
      shouldAlign: matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine), (min-width:1024px) and (orientation:landscape)').matches,
      textPositions: [
        left('.service-breadcrumb a'), left('.service-hero h1'),
        left('.service-body h2'), left('.service-body section p'),
      ],
    },
  };
}

async function reportExternalLinks(links, test) {
  const results = await Promise.all([...links].map(async link => {
    try {
      const response = await fetch(link, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
      await response.body?.cancel();
      if (response.ok) return `Public link reachable: ${link}`;
      if (response.status < 400) return `Public link redirects: ${link} (HTTP ${response.status})`;
      return `Public link unverified: ${link} (HTTP ${response.status})`;
    } catch (error) {
      return `Public link unverified: ${link} (${error.message})`;
    }
  }));
  for (const result of results) test.diagnostic(result);
}

async function assertMenuFits(page) {
  const menu = page.locator('#menu-button');
  const navigation = page.locator('#navigation');
  await menu.click();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  const fits = await navigation.evaluate(element => {
    const box = element.getBoundingClientRect();
    return box.left >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
  });
  assert.ok(fits, 'Expanded navigation must fit in the viewport');
  await page.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.ok(await navigation.isHidden());
}

async function assertMenuLink(page, path, hash) {
  await page.goto(new URL(path, site).href);
  const menu = page.locator('#menu-button');
  const navigation = page.locator('#navigation');
  await menu.click();
  await navigation.locator(`a[href$="${hash}"]`).click();
  await page.waitForURL(url => url.pathname === '/' && url.hash === hash);
  assert.ok(await navigation.isHidden());
  const section = page.locator(hash);
  const disclosure = section.locator('.mobile-section-heading button');
  if (await disclosure.isVisible()) assert.equal(await disclosure.getAttribute('aria-expanded'), 'true');
  const headerBottom = await page.locator('.site-header').evaluate(header => header.getBoundingClientRect().bottom);
  const sectionTop = await section.evaluate(target => target.getBoundingClientRect().top);
  assert.ok(sectionTop >= headerBottom - 1, `${path} → ${hash} is obscured by the sticky header`);
}

const engines = { chromium, webkit };
const engineNames = process.env.WEBSITE_TEST_BROWSER ? [process.env.WEBSITE_TEST_BROWSER] : Object.keys(engines);

for (const name of engineNames) {
  assert.ok(engines[name], `Unknown browser: ${name}`);
  describe(name, { concurrency: 4 }, () => {
    let browser;
    let paths;

    before(async () => {
      paths = await loadPagePaths();
      browser = await engines[name].launch();
    });
    after(async () => browser?.close());

    for (const [label, options] of configurations) {
      it(`${label}: page layout and images`, { timeout: 90000 }, async () => {
        const context = await browser.newContext(options);
        try {
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          for (const path of paths) {
            errors.length = 0;
            const response = await page.goto(new URL(path, site).href);
            assert.equal(response.status(), 200, `${path} must load`);
            await page.evaluate(async () => {
              await document.fonts.ready;
              await Promise.all([...document.images].map(image => {
                image.loading = 'eager';
                return image.decode().catch(() => {});
              }));
            });
            const rendered = await page.evaluate(readPage);
            assert.deepEqual(errors, [], `${path} has JavaScript errors`);
            assert.equal(rendered.headings, 1, `${path} must have one main heading`);
            assert.ok(rendered.width <= rendered.viewport, `${path} scrolls sideways (${rendered.width} > ${rendered.viewport}): ${rendered.overflowingElements.join(', ')}`);
            assert.deepEqual(rendered.overflowingText, [], `${path} has overflowing text`);
            assert.deepEqual(rendered.failedImages, [], `${path} has broken images`);
            const journalImages = await page.locator('.journal-card figure img, .journal-article-image img').evaluateAll(images => images.map(image => {
              const box = image.getBoundingClientRect();
              return { ratio: box.width / box.height, naturalRatio: image.naturalWidth / image.naturalHeight, fit: getComputedStyle(image).objectFit };
            }));
            for (const image of journalImages) {
              assert.ok(Math.abs(image.ratio - 1.5) < 0.02, path + ' journal image frame must be 3:2');
              assert.ok(Math.abs(image.naturalRatio - 1.5) < 0.02, path + ' journal image source must be 3:2');
              assert.equal(image.fit, 'contain', path + ' journal photos must preserve the full frame');
            }
            if (path === '/') await assertMenuFits(page);
            if (rendered.hero) {
              assert.equal(rendered.hero.columns, rendered.viewport <= 850 ? 1 : 2, `${path} service columns`);
              assert.equal(rendered.hero.fit, 'contain', `${path} service image must show the full frame`);
              assert.ok(rendered.hero.preservesRatio, `${path} service image is distorted`);
              if (rendered.hero.shouldAlign) {
                const [breadcrumb, ...rest] = rendered.hero.textPositions;
                assert.ok(rest.every(position => Math.abs(position - breadcrumb) < 1),
                  `${path} misaligned breadcrumb, hero and body: ${rendered.hero.textPositions.join(', ')}`);
              }
            }
          }
        } finally {
          await context.close();
        }
      });
    }

    it('checks journal publication metadata and navigation', { timeout: 90000 }, async () => {
      const context = await browser.newContext(desktop(1440, 900));
      try {
        const page = await context.newPage();
        await page.goto(site.href);
        await page.locator('#menu-button').click();
        await page.locator('#navigation a[href="/journal/"]').click();
        await page.waitForURL(url => url.pathname === '/journal/');
        assert.equal(await page.locator('main h1').innerText(), 'Martha’s Journal');
        const journalDates = new Map(await page.locator('.journal-card').evaluateAll(cards => cards.map(card => [card.querySelector('h3 a').pathname, card.querySelector('time')?.getAttribute('datetime')])));
        for (const [path, value] of journalDates) assert.match(value || '', /^\d{4}-\d{2}-\d{2}$/, `${path} must have a date on its journal card`);
        const sitemap = await (await fetch(new URL('/sitemap.xml', site))).text();
        const articlePaths = [...paths].filter(path => path.startsWith('/journal/') && path !== '/journal/');
        assert.equal(sitemap.includes(publicHostname + '/journal/</loc>'), articlePaths.length > 0);
        if (!articlePaths.length) assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
        await page.goto(site.href);
        const feature = page.locator('#journal-feature');
        if (articlePaths.length) {
          assert.equal(await feature.count(), 1);
          assert.equal(await feature.locator('.journal-card').count(), Math.min(2, articlePaths.length));
          assert.equal(await feature.locator('.journal-card .journal-reading-time').count(), Math.min(2, articlePaths.length));
          for (const [path, value] of await feature.locator('.journal-card').evaluateAll(cards => cards.map(card => [card.querySelector('h3 a').pathname, card.querySelector('time')?.getAttribute('datetime')]))) {
            assert.ok(value, `${path} must have a date on its homepage card`);
            assert.equal(value, journalDates.get(path));
          }
          for (const href of await feature.locator('.journal-card h3 a').evaluateAll(links => links.map(a => a.pathname))) {
            assert.ok(articlePaths.includes(href), 'Homepage must only feature published journal articles');
          }
        } else {
          assert.equal(await feature.count(), 0, 'Unapproved drafts must not appear on the public homepage');
        }

        const reciprocal = new Map();
        for (const path of articlePaths) {
          await page.goto(new URL(path, site).href);
          for (const servicePath of await page.locator('.journal-related a').evaluateAll(links => links.map(a => a.pathname))) {
            if (!reciprocal.has(servicePath)) reciprocal.set(servicePath, new Set());
            reciprocal.get(servicePath).add(path);
          }
          assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://' + publicHostname + path);
          assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), 'https://' + publicHostname + path);
          assert.ok(await page.locator('meta[name="description"]').getAttribute('content'));
          const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
          assert.equal(schema['@type'], 'BlogPosting');
          assert.match(schema.datePublished, /^\d{4}-\d{2}-\d{2}$/);
          assert.equal(await page.locator('.journal-article-header time').getAttribute('datetime'), schema.datePublished);
          assert.equal(journalDates.get(path), schema.datePublished);
          assert.equal(await page.locator('meta[property="article:published_time"]').getAttribute('content'), schema.datePublished);
          assert.equal(schema.author.name, 'Martha Marie');
          const words = await page.locator('.journal-prose > p, .journal-prose > h2').evaluateAll(nodes => nodes.map(n => n.innerText.trim()).join(' ').trim().split(/\s+/).length);
          const expectedMinutes = Math.max(1, Math.ceil(words / 200));
          const readingLabel = (await page.locator('html').getAttribute('lang')) === 'mt-MT' ? 'min qari' : 'min read';
          assert.equal(await page.locator('.journal-article-header .journal-reading-time').innerText(), expectedMinutes + ' ' + readingLabel);
          const signature = page.locator('.journal-prose .journal-signature');
          assert.equal(await signature.count(), 1);
          assert.equal(await signature.locator('.journal-signature-intro').innerText(), 'A word from,');
          const image = signature.locator('img.journal-signature-image');
          assert.equal(await image.count(), 1);
          assert.equal(await image.getAttribute('alt'), 'Martha Marie');
          assert.equal(await image.getAttribute('src'), '/assets/signature/martha-marie-signature.png');
          assert.ok(await image.evaluate(async element => { await element.decode(); return element.naturalWidth === 384 && element.naturalHeight === 128 && getComputedStyle(element).transform === 'none'; }), 'Journal signature must use the uploaded image without extra rotation');
          assert.equal(await page.locator('meta[name="robots"][content*="noindex"]').count(), 0);
        }
        for (const servicePath of [...paths].filter(path => path !== '/' && !path.startsWith('/journal/') && path !== privacyPath)) {
          await page.goto(new URL(servicePath, site).href);
          const actual = await page.locator('.service-journal a').evaluateAll(links => links.map(a => a.pathname));
          const expected = [...(reciprocal.get(servicePath) || [])].sort();
          assert.deepEqual([...actual].sort(), expected, `${servicePath} must link to exactly its published related journal articles`);
          assert.equal(await page.locator('.service-journal').count(), expected.length ? 1 : 0);
        }
      } finally {
        await context.close();
      }
    });

    it('checks page copy and every internal link target', { timeout: 90000 }, async test => {
      const context = await browser.newContext(desktop(1440, 900));
      try {
        const page = await context.newPage();
        const pages = new Map();
        for (const path of paths) {
          const response = await page.goto(new URL(path, site).href);
          assert.equal(response.status(), 200, `${path} must load`);
          pages.set(path, {
            heading: normalizeText(await page.locator('main h1').innerText()),
            ids: await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id)),
            links: await page.locator('a[href]').evaluateAll(anchors => anchors.map(anchor => anchor.href)),
          });
          assert.equal(new Set(pages.get(path).ids).size, pages.get(path).ids.length, `${path} has duplicate IDs`);
        }
        const checkedResources = new Set();
        const externalLinks = new Set();
        for (const [path, { links }] of pages) {
          for (const link of links) {
            const target = new URL(link);
            if (target.origin !== site.origin && target.hostname !== publicHostname) {
              if (target.protocol === 'https:' && externalProviders.has(target.hostname)) {
                target.hash = '';
                externalLinks.add(target.href);
              }
              continue;
            }
            const targetPage = pages.get(target.pathname);
            if (target.hash) {
              assert.ok(targetPage?.ids.includes(decodeURIComponent(target.hash.slice(1))), `${path} links to missing ${target.pathname}${target.hash}`);
            } else if (!targetPage && !checkedResources.has(target.pathname)) {
              const response = await context.request.get(new URL(target.pathname, site).href);
              assert.ok(response.ok(), `${path} links to missing ${target.pathname}`);
              checkedResources.add(target.pathname);
            }
          }
        }

        await page.goto(site.href);
        const title = 'Psychotherapy in Malta | Martha Marie';
        assert.equal(await page.title(), title);
        assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), title);
        for (const path of ['/low-mood-therapy-malta/', '/personal-growth-therapy/']) {
          const card = page.locator('#help .card').filter({ has: page.locator(`a[href$="${path.slice(1)}"]`) });
          const heading = pages.get(path).heading;
          assert.equal(normalizeText(await card.locator('h3').innerText()), heading);
          assert.equal(await card.locator('a').getAttribute('aria-label'), `Learn more about ${heading}`);
        }

        await page.goto(new URL(privacyPath, site).href);
        assert.doesNotMatch(await page.locator('#contact-details p').first().innerText(), /\bGestalt\b/i);
        assert.match(await page.locator('#cancellations').innerText(), /cancellation fee/i);
        if (name === 'chromium' && process.env.WEBSITE_CHECK_EXTERNAL_LINKS === '1') {
          await reportExternalLinks(externalLinks, test);
        }
      } finally {
        await context.close();
      }
    });

    for (const [label, options] of [configurations[0], configurations[7], configurations[16]]) {
      it(`${label}: navigation and enquiry controls`, { timeout: 90000 }, async () => {
        const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
        try {
          const page = await context.newPage();
          for (const hash of ['#help', '#about', '#approach', '#practical-info', '#expect', '#faq', '#contact']) {
            await assertMenuLink(page, '/', hash);
            await assertMenuLink(page, '/anxiety-therapy-malta/', hash);
          }

          for (const [path, selector] of [
            [privacyPath, 'main a[href$="#contact"]'],
            ['/anxiety-therapy-malta/', '.service-cta .button'],
          ]) {
            await page.goto(new URL(path, site).href);
            await page.locator(selector).click();
            await page.waitForURL(url => url.pathname === '/' && url.hash === '#contact');
          }

          await page.goto(new URL('/#help', site).href);
          const serviceLinks = await page.locator('#help .service-link').evaluateAll(links => links.map(link => link.pathname));
          for (const [index, path] of serviceLinks.entries()) {
            await page.goto(new URL('/#help', site).href);
            await page.locator('#help .service-link').nth(index).click();
            await page.waitForURL(url => url.pathname === path);
          }

          await page.goto(new URL('/#contact', site).href);
          assert.ok(await page.locator('#name').evaluate(input => input.validity.valueMissing));
          const replyMethod = page.locator('#reply-method');
          const continueButton = page.locator('#continue');
          await replyMethod.selectOption('email');
          assert.equal(await continueButton.innerText(), 'Continue to email');
          await replyMethod.selectOption('whatsapp');
          assert.equal(await continueButton.innerText(), 'Continue to WhatsApp');
        } finally {
          await context.close();
        }
      });
    }
  });
}
