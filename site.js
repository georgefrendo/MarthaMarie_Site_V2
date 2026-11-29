'use strict';
document.body.classList.add('js');
const menu = document.getElementById('navigation');
const toggle = document.getElementById('menu-button');
menu.hidden = true;
function closeMenu(restoreFocus = false) { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open navigation'); if (restoreFocus) toggle.focus(); }
toggle.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); });
menu.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('click', event => { if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) closeMenu(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) closeMenu(true); });
// Follow the actual sticky header height, including enlarged text.
new ResizeObserver(entries => { document.documentElement.style.setProperty('--header', `${entries[0].target.getBoundingClientRect().height}px`); }).observe(document.querySelector('.site-header'));

const mobileLayout = window.matchMedia('(max-width: 640px)');
const mobileSections = new Map();
for (const link of menu.querySelectorAll('a[href^="#"]')) {
  const section = document.getElementById(link.hash.slice(1));
  if (!section?.hasAttribute('data-mobile-disclosure')) continue;

  const content = Array.from(section.children);
  const heading = document.createElement('h2');
  heading.className = 'mobile-section-heading';
  heading.id = `${section.id}-mobile-heading`;
  if (!section.classList.contains('wrap')) heading.classList.add('wrap');
  heading.hidden = true;
  const originalLabel = section.getAttribute('aria-labelledby');

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = section.dataset.mobileDisclosure || link.textContent.trim();
  const icon = document.createElement('span');
  icon.className = 'mobile-section-icon';
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon);
  const controlledIds = content.map((element, index) => {
    element.id ||= `${section.id}-content-${index + 1}`;
    return element.id;
  });
  button.setAttribute('aria-controls', controlledIds.join(' '));
  heading.append(button);
  section.prepend(heading);
  section.classList.add('has-mobile-disclosure');

  function setExpanded(expanded) {
    button.setAttribute('aria-expanded', String(expanded));
    section.classList.toggle('mobile-section-expanded', expanded);
    for (const element of content) element.hidden = !expanded;
  }
  button.addEventListener('click', () => {
    setExpanded(button.getAttribute('aria-expanded') === 'false');
  });
  mobileSections.set(section, { heading, button, originalLabel, setExpanded });
}

function targetForHash(hash) {
  return document.getElementById(hash.slice(1));
}

function revealMobileSection(target) {
  if (!mobileLayout.matches) return false;
  const disclosure = mobileSections.get(target?.closest('[data-mobile-disclosure]'));
  if (disclosure?.button.getAttribute('aria-expanded') !== 'false') return false;
  disclosure.setExpanded(true);
  return true;
}

function syncMobileSections() {
  for (const [section, disclosure] of mobileSections) {
    disclosure.heading.hidden = !mobileLayout.matches;
    if (disclosure.originalLabel) {
      const label = mobileLayout.matches ? disclosure.heading.id : disclosure.originalLabel;
      section.setAttribute('aria-labelledby', label);
    }
    disclosure.setExpanded(!mobileLayout.matches || section.contains(document.activeElement));
  }
  revealMobileSection(targetForHash(window.location.hash));
}

syncMobileSections();
mobileLayout.addEventListener('change', syncMobileSections);
menu.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = targetForHash(link.hash);
  revealMobileSection(target);
  if (mobileLayout.matches && event.detail === 0) {
    mobileSections.get(target)?.button.focus({ preventScroll: true });
  }
});
window.addEventListener('hashchange', () => {
  const target = targetForHash(window.location.hash);
  if (revealMobileSection(target)) target.scrollIntoView();
});

const cta = document.getElementById('mobile-cta');
let heroActionVisible = true;
let contactVisible = false;
function updateMobileAction() { cta.hidden = heroActionVisible || contactVisible; }
new IntersectionObserver(entries => {
  heroActionVisible = entries[0].isIntersecting;
  updateMobileAction();
}).observe(document.querySelector('.hero .button'));
new IntersectionObserver(entries => {
  contactVisible = entries[0].isIntersecting;
  updateMobileAction();
}, {rootMargin: '0px 0px 80px 0px'}).observe(document.getElementById('contact'));
updateMobileAction();
const form = document.getElementById('enquiry-form');
document.getElementById('continue').hidden = false;
document.getElementById('direct-whatsapp').hidden = true;
const replyMethod = document.getElementById('reply-method');
document.getElementById('reply-options').hidden = false;
function updateReplyFields() {
  const emailSelected = replyMethod.value === 'email';
  document.getElementById('continue').textContent = emailSelected ? 'Continue to email' : 'Continue to WhatsApp';
  document.getElementById('form-status').textContent = '';
}
replyMethod.addEventListener('change', updateReplyFields);
updateReplyFields();
// Inputs have no name attributes: no native GET can leak values.
form.addEventListener('submit', event => {
  event.preventDefault();
  const name = document.getElementById('name').value.trim();
  const practical = document.getElementById('practical').value.trim();
  const lines = ['Hello Martha Marie, I would like to enquire about an appointment.'];
  if (name) lines.push(`Name: ${name}`);
  lines.push(`Preferred reply method: ${replyMethod.value === 'email' ? 'Email' : 'WhatsApp'}`);
  lines.push(`Preferred appointment time: ${document.getElementById('time').value}`);
  if (practical) lines.push(`Message: ${practical}`);
  const body = lines.join('\r\n');
  if (replyMethod.value === 'email') {
    document.getElementById('form-status').textContent = 'Opening your email app…';
    window.location.assign('mailto:marthamarie.psychotherapy@gmail.com?subject=' + encodeURIComponent('Appointment enquiry') + '&body=' + encodeURIComponent(body));
  } else {
    document.getElementById('form-status').textContent = 'Opening WhatsApp…';
    window.location.assign('https://wa.me/35699280694?text=' + encodeURIComponent(body));
  }
});
