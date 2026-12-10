// Opening screen: "FIVITAILOR" softly appears on navy, then fades away.
// Plays once per visit (click to skip).
(function () {
  const splash = document.getElementById('splash');
  if (!splash) return;                       // only the home page has the intro
  if (sessionStorage.getItem('ftIntroSeen')) { splash.remove(); return; }
  sessionStorage.setItem('ftIntroSeen', '1');
  document.body.style.overflow = 'hidden';
  const logo = document.getElementById('logoText');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let skipped = false;
  async function type(el, text, speed) {
    for (const ch of text) { if (skipped) return; el.textContent += ch; await wait(speed); }
  }
  function finish() {
    if (splash.classList.contains('done')) return;
    skipped = true;
    splash.classList.add('done');
    document.body.style.overflow = '';
    setTimeout(() => splash.remove(), 1000);
  }
  splash.addEventListener('click', finish);
  (async () => {
    logo.textContent = 'FIVITAILOR';         // whole name, fades in (no typing)
    await wait(150);
    if (!skipped) logo.classList.add('appear');
    await wait(2600);
    finish();
  })();
})();

// Laptop preview only: reload the open tab automatically when version.js changes
// (Claude bumps version.js after every update). Does nothing on the live website.
if (location.protocol === 'file:') {
  let seen = null;
  setInterval(() => {
    const s = document.createElement('script');
    s.src = 'version.js?' + Date.now();
    s.onload = () => { if (seen === null) seen = window.__siteVersion; else if (window.__siteVersion !== seen) location.reload(); s.remove(); };
    s.onerror = () => s.remove();
    document.head.appendChild(s);
  }, 2000);
}

// Mobile menu
const header = document.getElementById('header');
document.getElementById('menuBtn').addEventListener('click', () => header.classList.toggle('open'));
header.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => header.classList.remove('open')));

// Menu sits on the photo at the top, turns white after scrolling
const topbar = document.getElementById('topbar');
const hasHero = !!document.querySelector('.hero');   // inner pages: menu is always solid
function updateTopbar() { topbar.classList.toggle('solid', !hasHero || scrollY > 60); }
addEventListener('scroll', updateTopbar, { passive: true });
updateTopbar();

// Inquiry page opened from a service card (inquire.html?service=...): pre-select that service
const wanted = new URLSearchParams(location.search).get('service');
if (wanted) {
  const choice = [...document.querySelectorAll('input[name="Service"]')].find(r => r.value === wanted);
  if (choice) choice.checked = true;
}

// Town "Other": show a box to type the town (required only when Other is chosen)
const otherTown = document.getElementById('otherTown');
document.querySelectorAll('input[name="Town"]').forEach(r => r.addEventListener('change', () => {
  const isOther = document.getElementById('townOther').checked;
  otherTown.hidden = !isOther; otherTown.required = isOther;
  if (isOther) otherTown.focus(); else otherTown.value = '';
}));

// Photos: show small previews, max 5 photos, max 10 MB total
const photos = document.getElementById('photos');
const photoCount = document.getElementById('photoCount');
const photoPreviews = document.getElementById('photoPreviews');
photos?.addEventListener('change', () => {
  let files = [...photos.files];
  const total = files.reduce((s, f) => s + f.size, 0);
  if (files.length > 5 || total > 10 * 1024 * 1024) {
    photos.value = ''; files = [];
    photoCount.textContent = 'Please choose up to 5 photos (10 MB total).';
  } else {
    photoCount.textContent = files.length ? `${files.length} photo${files.length > 1 ? 's' : ''} added` : 'Photos of your garment or an idea you love (up to 5)';
  }
  photoPreviews.innerHTML = '';
  files.forEach(f => { const img = document.createElement('img'); img.src = URL.createObjectURL(f); img.alt = f.name; photoPreviews.appendChild(img); });
});

// Booking page: switch between "Send an inquiry" and "Schedule a pickup"
const choices = document.querySelectorAll('.book-choice .choice');
function showPane(id) {
  choices.forEach(c => c.classList.toggle('active', c.dataset.pane === id));
  document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== id);
}
choices.forEach(c => c.addEventListener('click', () => showPane(c.dataset.pane)));
if (new URLSearchParams(location.search).get('type') === 'pickup' && choices.length) showPane('pickupPane');

// Pickup day can't be in the past
const pickupDay = document.getElementById('pickupDay');
if (pickupDay) pickupDay.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// Pickup form: emailed the same way as inquiries
document.getElementById('pickupForm')?.addEventListener('submit', async function (e) {
  e.preventDefault();
  const msg = document.getElementById('pickupMsg');
  const btn = document.getElementById('pickupBtn');
  const data = {};
  for (const [k, v] of new FormData(this).entries()) { if (v !== '') data[k] = data[k] ? data[k] + ', ' + v : v; }
  const viaEmail = () => {
    const lines = Object.entries(data).filter(([k]) => !k.startsWith('_')).map(([k, v]) => `${k}: ${v}`);
    window.location.href = 'mailto:fivitailor@gmail.com?subject=' + encodeURIComponent('New FIVITAILOR visit (fitting / pickup)') + '&body=' + encodeURIComponent(lines.join('\n'));
    msg.innerHTML = 'Your email app opened with your visit request. Just press <strong>Send</strong>. Or text <a href="sms:+13312778856">(331) 277-8856</a>.';
  };
  if (location.protocol === 'file:') { viaEmail(); return; }
  btn.disabled = true; msg.textContent = 'Sending…';
  try {
    const res = await fetch('https://formsubmit.co/ajax/509dfc9f557fbfc536b8709e42b6c46f', {
      method: 'POST', referrerPolicy: 'origin', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ ...data, _cc: 'fivitailor@gmail.com', _template: 'table' })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out.success === false || out.success === 'false') throw new Error('failed');
    msg.textContent = 'Thank you! Your visit is requested. I’ll text you to confirm.';
    this.reset();
  } catch { viaEmail(); } finally { btn.disabled = false; }
});

// "Who is it for?" → "A group": show a box to describe the group (e.g. 5 bridesmaids)
const forGroup = document.getElementById('forGroup');
const groupText = document.getElementById('groupText');
forGroup?.addEventListener('change', () => {
  groupText.hidden = !forGroup.checked; groupText.required = forGroup.checked;
  if (forGroup.checked) groupText.focus(); else groupText.value = '';
});

// Call day can't be in the past
const callDay = document.getElementById('callDay');
if (callDay) callDay.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// Call time: fixed 15-minute choices from 9:00 AM to 8:00 PM (:00, :15, :30, :45 only).
// If the day picked is today, times that have already passed are greyed out.
const callTime = document.getElementById('callTime');
if (callTime) {
  for (let m = 9 * 60; m <= 20 * 60; m += 15) {
    const h = Math.floor(m / 60), min = m % 60;
    const label = `${h % 12 || 12}:${String(min).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    callTime.add(new Option(label, label));
    callTime.options[callTime.options.length - 1].dataset.mins = m;
  }
  const blockPast = () => {
    const now = new Date();
    const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const nowMins = callDay.value === today ? now.getHours() * 60 + now.getMinutes() : -1;
    for (const o of callTime.options) if (o.dataset.mins) o.disabled = +o.dataset.mins <= nowMins;
    if (callTime.selectedOptions[0]?.disabled) callTime.value = '';
  };
  callDay?.addEventListener('change', blockPast);
}

// "No rush" clears and disables the date
const noRush = document.getElementById('noRush');
const neededBy = document.getElementById('neededBy');
noRush?.addEventListener('change', () => { neededBy.disabled = noRush.checked; if (noRush.checked) neededBy.value = ''; });

// Email signup ("Notify me" / "Join"): each new subscriber is emailed to fivitailor@gmail.com
document.querySelectorAll('form.subscribe').forEach(form => form.addEventListener('submit', async e => {
  e.preventDefault();
  const email = form.querySelector('input[type="email"]').value.trim();
  const msg = form.querySelector('.sub-msg');
  const btn = form.querySelector('button');
  if (!email) return;
  const where = form.dataset.where || 'Website';
  const done = () => { msg.textContent = 'Thank you! You’re on the list.'; form.querySelector('input').value = ''; };
  const viaEmail = () => {
    location.href = 'mailto:fivitailor@gmail.com?subject=' + encodeURIComponent('Please add me to the FIVITAILOR list') +
      '&body=' + encodeURIComponent('Please send me updates on the Fivi collection and news.\n\nMy email: ' + email);
    msg.textContent = 'Your email app opened. Just press Send to join the list.';
  };
  if (location.protocol === 'file:') { viaEmail(); return; }
  btn.disabled = true; msg.textContent = 'Joining…';
  try {
    const res = await fetch('https://formsubmit.co/ajax/509dfc9f557fbfc536b8709e42b6c46f', {
      method: 'POST', referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ _cc: 'fivitailor@gmail.com', _subject: 'New FIVITAILOR subscriber', _template: 'table', 'Subscriber email': email, email, 'Signed up on': where })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out.success === false || out.success === 'false') throw new Error('failed');
    done();
  } catch { viaEmail(); } finally { btn.disabled = false; }
}));

// Inquiry form (only on inquire.html): emailed to fivitailor@gmail.com through FormSubmit.
// (The very first inquiry makes FormSubmit send an "Activate" email to that address; click it once.)
document.getElementById('contactForm')?.addEventListener('submit', async function (e) {
  e.preventDefault();
  const msg = document.getElementById('formMsg');
  const btn = document.getElementById('sendBtn');
  msg.className = ''; msg.textContent = 'Sending…'; btn.disabled = true;
  // Collect answers; questions with several ticked boxes are joined, e.g. "Me, My child"
  const data = {};
  for (const [k, v] of new FormData(this).entries()) {
    if (v === '' || v instanceof File) continue;   // photos are sent separately
    data[k] = data[k] ? data[k] + ', ' + v : v;
  }
  if (!data.email) data.email = '';   // email is optional

  // Backup: open the customer's email app with the inquiry already written to Fivi.
  const openEmail = () => {
    const skip = ['_subject', '_template', '_honey'];
    const lines = Object.entries(data).filter(([k, v]) => !skip.includes(k) && !k.startsWith('_') && v).map(([k, v]) => `${k === 'email' ? 'Email' : k}: ${v}`);
    const url = 'mailto:fivitailor@gmail.com?subject=' + encodeURIComponent('New FIVITAILOR inquiry') +
                '&body=' + encodeURIComponent(lines.join('\n'));
    window.location.href = url;
    msg.className = '';
    msg.innerHTML = 'Your email app opened with your inquiry. Just press <strong>Send</strong>. Or call / text <a href="tel:+13312778856">(331) 277-8856</a>.';
  };

  const hasPhotos = photos && photos.files.length > 0;

  // Pages opened as a file (not on a website) can't use FormSubmit, so use email directly.
  if (location.protocol === 'file:') {
    openEmail(); btn.disabled = false;
    if (hasPhotos) msg.innerHTML += '<br>Please attach your photos in the email, or text them to <a href="sms:+13312778856">(331) 277-8856</a>.';
    return;
  }

  // With photos: send the whole form (photos included) the normal way, then show the thank-you page.
  if (hasPhotos) {
    document.getElementById('nextPage').value = new URL('thank-you.html', location.href).href;
    msg.textContent = 'Sending your inquiry and photos…';
    HTMLFormElement.prototype.submit.call(this);
    return;
  }

  try {
    const res = await fetch('https://formsubmit.co/ajax/509dfc9f557fbfc536b8709e42b6c46f', {
      method: 'POST', referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out.success === false || out.success === 'false') throw new Error(out.message || 'Send failed');
    msg.textContent = 'Thank you! I will call you soon to talk about your pieces.';
    this.reset();
  } catch (err) {
    openEmail();   // if the online sending fails for any reason, fall back to email
  } finally {
    btn.disabled = false;
  }
});

// Captcha (Cloudflare Turnstile) on every form: inquiry, visit / pickup and email signup.
// Every visitor is checked quietly (no Cloudflare box) before any form can send; the check resets after each send.
// Only if Cloudflare is unsure does a "Verify you are human" box appear for that visitor.
// Site key of the "FIVITAILOR website forms" widget (dash.cloudflare.com → Turnstile; allowed on fivitailor.com and localhost).
// For a quick test that always passes, swap in Cloudflare's test key 1x00000000000000000000AA.
const TURNSTILE_SITEKEY = '0x4AAAAAAGoj-tN0MJ6J3MFJ';
(function () {
  const forms = [...document.querySelectorAll('#contactForm, #pickupForm, form.subscribe')];
  if (!forms.length || location.protocol === 'file:') return;   // opened as a file: forms use email instead
  const widgets = new Map();   // form → Turnstile widget id
  const msgFor = form => form.id === 'contactForm' ? document.getElementById('formMsg')
    : form.id === 'pickupForm' ? document.getElementById('pickupMsg') : form.querySelector('.sub-msg');

  window.onTurnstileLoad = () => forms.forEach(form => {
    const box = document.createElement('div');
    box.className = 'captcha-box';
    if (form.classList.contains('subscribe')) form.querySelector('.sub-msg').before(box);
    else form.querySelector('button[type="submit"]').before(box);
    widgets.set(form, turnstile.render(box, {
      sitekey: TURNSTILE_SITEKEY,
      appearance: 'interaction-only',   // checks every visitor quietly; the box only appears if Cloudflare needs a click
      size: 'flexible',                 // fits the form's width, phones included
      theme: 'light',
      'response-field': false,          // keep the token out of the emailed form
      callback: () => {                 // passed: if they already pressed send, send now
        if (form.dataset.waiting) { delete form.dataset.waiting; form.requestSubmit(); }
      },
      'error-callback': () => { msgFor(form).textContent = 'The human check could not load. Please refresh the page, or text (331) 277-8856.'; },
      'expired-callback': () => turnstile.reset(widgets.get(form))
    }));
  });
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit';
  s.async = true; s.defer = true;
  s.onerror = () => forms.forEach(f => { msgFor(f).textContent = 'The human check could not load. Please refresh the page, or text (331) 277-8856.'; });
  document.head.appendChild(s);

  // Runs before each form's own send code: no captcha pass, no sending.
  document.addEventListener('submit', e => {
    const form = e.target;
    if (!forms.includes(form)) return;
    const id = widgets.get(form);
    const token = id !== undefined && window.turnstile ? turnstile.getResponse(id) : '';
    if (!token) {
      e.preventDefault(); e.stopImmediatePropagation();
      form.dataset.waiting = '1';
      msgFor(form).textContent = 'One moment, checking you’re human… It will send right after.';
      return;
    }
    setTimeout(() => turnstile.reset(id), 0);   // each pass is good for one send only
  }, true);
})();
