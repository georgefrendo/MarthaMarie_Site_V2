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
const cta = document.getElementById('mobile-cta');
new IntersectionObserver(entries => { cta.hidden = entries.some(entry => entry.isIntersecting); }, {rootMargin: '0px 0px 80px 0px'}).observe(document.getElementById('contact'));
cta.hidden = false;
const form = document.getElementById('enquiry-form');
document.getElementById('continue').hidden = false;
document.getElementById('direct-whatsapp').hidden = true;
const replyMethod = document.getElementById('reply-method');
const replyEmail = document.getElementById('reply-email');
document.getElementById('reply-options').hidden = false;
function updateReplyFields() {
  const emailSelected = replyMethod.value === 'email';
  document.getElementById('reply-email-field').hidden = !emailSelected;
  replyEmail.disabled = !emailSelected;
  replyEmail.required = emailSelected;
  document.getElementById('continue').textContent = emailSelected ? 'Continue to email' : 'Continue to WhatsApp';
  document.getElementById('reply-help').textContent = emailSelected
    ? 'Opens your email app with a draft to marthamarie.psychotherapy@gmail.com.'
    : 'WhatsApp opens with a draft for you to review and send.';
  document.getElementById('send-help').textContent = emailSelected
    ? 'Review the draft and choose Send in your email app. If no app opens, email marthamarie.psychotherapy@gmail.com directly. Your enquiry is not a confirmed appointment.'
    : 'Review the draft and choose Send in WhatsApp. Your enquiry is not a confirmed appointment.';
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
  if (replyMethod.value === 'email') lines.push(`Email: ${replyEmail.value.trim()}`);
  lines.push(`Preferred time: ${document.getElementById('time').value}`);
  if (practical) lines.push(`Practical requirements: ${practical}`);
  const body = lines.join('\r\n');
  if (replyMethod.value === 'email') {
    document.getElementById('form-status').textContent = 'Opening your email app with a draft. Review and send it there. If nothing opens, use the email address shown above.';
    window.location.assign('mailto:marthamarie.psychotherapy@gmail.com?subject=' + encodeURIComponent('Appointment enquiry') + '&body=' + encodeURIComponent(body));
  } else {
    document.getElementById('form-status').textContent = 'Opening WhatsApp with your draft. Review and send it there when you are ready.';
    window.location.assign('https://wa.me/35699280694?text=' + encodeURIComponent(body));
  }
});
// Privacy links reveal the native disclosure, including with keyboard navigation.
function revealPrivacy() { if(location.hash === '#privacy') document.getElementById('privacy').open = true; }
window.addEventListener('hashchange', revealPrivacy); revealPrivacy();
