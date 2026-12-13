# Martha Marie psychotherapy website

Production website: https://www.marthamariepsychotherapy.com/

Source assets reused from georgefrendo/MarthaMarie_Site at 3bc93244d764eaf74edf7ce92d72584bba717d1e.

## Build and hosting

Run `python3 build.py` to compile `src/styles.css` to `styles.css`. The published site is static and has no runtime package dependencies.

The **Test and deploy website** workflow runs on pull requests and pushes to `main`. On `main`, it deploys the staged files only after the browser tests pass. In **Settings → Pages**, set the publishing source to **GitHub Actions** to use this deployment path.

The tests cover the pages in `sitemap.xml` and the Privacy Notice in Chromium and WebKit. They check responsive layouts, text overflow, image loading and proportions, internal links and anchors, navigation, and enquiry controls. Runs on `main` report the configured public provider links without using third-party availability to block a release. The tests send no enquiries.

To run locally, use `npm ci`, then `npx playwright install chromium webkit`. Serve the site with `python3 -m http.server 4173 --bind 127.0.0.1` and run `npm test` in another terminal.

The production homepage is indexable. Its canonical URL and sitemap use the custom domain. The privacy notice keeps its noindex directive and is excluded from the sitemap. Structured data includes only supplied professional details, no inferred practice address or clinical business claims.

## Content awaiting approval

- Biography, revised service descriptions and illustrative first-session journey. Existing four support areas retained; no new speciality added.
- Location; online/in-person format; languages; age groups; session duration/frequency; fees; initial consultation arrangements; response time; cancellation/payment/insurance arrangements. These are intentionally omitted or presented as questions to ask.
- Practice-specific privacy notice: controller identity/contact, purposes/legal bases, retention, processors/transfers, rights and complaint route. Current disclosure describes only the implemented website and WhatsApp handoff; it is not an approved practice policy.
- Confirm the existing public WhatsApp number +356 9928 0694 remains appropriate.
- Local crisis resources pending verified jurisdiction and practice approval. Generic emergency direction retained without inventing a location or number.
- Email opens a mailto draft addressed to the user-confirmed marthamarie.psychotherapy@gmail.com, with subject and form details. WhatsApp opens its own draft. The action label, explanatory copy and conditional email validation follow the selected channel. Neither action sends automatically; email requires a configured email app. A visible email link and no-JavaScript email fallback are provided.

## UX coverage

Compact measured sticky header with hamburger and appointment action; direct hero with approved credentials; help before biography and approach; consistent line icons; what-to-expect journey; native accessible FAQs; optional enquiry fields with Anytime default; no sensitive-history prompt; transparent WhatsApp draft and booking status; no-JavaScript direct enquiry fallback; privacy disclosure; mobile appointment action hidden near contact; 44px+ controls, visible focus, reduced motion, semantic headings and landmarks; smaller images with dimensions, eager hero and no third-party render resources; social metadata, sitemap and structured Person data.

A formal WCAG conformance audit, real-device screen-reader testing and measured Core Web Vitals are not claimed.

## Privacy Notice update — 28 November 2026

Added privacy.html with footer and form links. User confirmed Martha Marie alone accesses practice enquiries, and Gmail/WhatsApp enquiry messages are removed after 30 days. The notice is scoped to this website and initial enquiries, not therapy records. Article 6 bases are drafted for appointment requests (precontractual steps) and general correspondence (legitimate interests); Martha should review that these match actual practice. Review the applicable Article 9 condition for any health data, provider contracts/roles and international-transfer safeguards, and separate clinical-record information before treating this as a complete practice compliance document. No claim of GDPR certification or legal approval is made.

Email-address field removed: email enquiries rely on the sender address supplied by the visitor’s email app. Privacy Notice updated to match.

## Martha’s Journal (Phase 2.1)

The journal is generated as static HTML by `python3 build.py`. Add reflections to `src/journal/articles.json`; each entry has a unique slug, language (`en-GB` or `mt-MT`), status, title, description, category, paragraph/heading blocks and related service links. Optional images use existing `/assets/` paths with alt text and dimensions; an optional translation_key pairs separately authored translations. Every new journal entry must have an explicit ISO date (`YYYY-MM-DD`), set to the current Malta calendar date when preparing the article for deployment unless an earlier or scheduled publication date is requested. Show this date on the protected preview article, journal card and homepage card; confirm it before release. At first production publication, confirm the date matches the intended publication day. Do not reset existing publication dates on rebuilds or unrelated deployments; use `modified` for later edits. The build rejects missing or invalid dates, and the website tests check that article, cards and SEO metadata agree. Only set status to published after Martha has approved the article and attribution.

The initial two entries are **illustrative drafts based on previously discussed themes, not copies of approved social posts**. They are excluded from normal builds, structured data and the sitemap. The landing page is noindex until the first approved article exists. Use `python3 build.py --journal-preview` for local editorial review; this generates drafts with visible review notices and noindex, and omits the journal from the sitemap. Never deploy a preview build. Run `python3 build.py` again to restore normal output. The generator owns the `journal/` directory, which should not be edited manually. The default build creates canonical URLs, sharing metadata, published-article BlogPosting schema, reciprocal hreflang for paired published translations, and sitemap entries. Existing browser tests include the journal landing page even before publication.

The site uses the existing lavender branding and header/footer. The journal's CSS is separate and scoped. During each build, the article `related` entries also generate reciprocal links under “Words from Martha” on the corresponding service pages and Gestalt approach page, before the appointment call to action. Protected preview builds include draft links; production builds include published entries only. Maintain relationships in `articles.json` rather than editing generated links. The website tests verify reciprocal links and prevent unpublished article links from appearing on production pages. This first iteration deliberately has no public comments, tracking or collection of personal information. Article-specific images and exact social post text can be added after review.

### Cloudflare review builds and homepage feature

The dedicated Cloudflare project `marthamarie-preview` can use its existing `python3 build.py` command: the generator automatically renders drafts only for Cloudflare builds with `CF_PAGES=1`, a `development/` branch and a deployment URL under `*.marthamarie-preview.pages.dev`. Keep the main branch as the Cloudflare production branch and protect all preview aliases and deployment hostnames with Cloudflare Access. The main and GitHub Pages builds continue to exclude drafts. The homepage feature before the contact section is populated with up to two latest visible reflections and is omitted when there are no approved articles in a normal build. The draft source is in a public GitHub repository: never include confidential information. The preview should retain its global X-Robots-Tag noindex header. A custom hostname requires separate access protection before routing it to a development deployment.

### Journal photo standards

Journal photographs use a consistent 3:2 landscape format (1440 × 960 px), with full-frame display on listing cards, the homepage and article pages. The two initial draft photos are sourced from Pexels (free commercial website use; https://www.pexels.com/license/). Credit and original source URLs are retained in articles.json. The build downloads optimised JPEGs into assets/journal only when the corresponding article is visible; normal builds do not download unpublished draft photos. Locally cached files can be retained as assets to avoid build-time network dependence. No Pexels requests are made by visitors' browsers. The build verifies the downloaded file dimensions before deployment. Review the visual composition in the protected preview; the original supplied bench photo is a separately licensed stock image and is not reused.
