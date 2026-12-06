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
