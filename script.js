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


// City written on the home page ("Don't see your city?") arrives as ?town=…: pick it here, or fill "My city isn't listed".
const townAsked = new URLSearchParams(location.search).get('town');
if (townAsked && otherTown) {
  const match = [...document.querySelectorAll('input[name="Town"]')].find(r => r.value.toLowerCase() === townAsked.trim().toLowerCase());
  if (match) match.checked = true;
  else { document.getElementById('townOther').checked = true; otherTown.hidden = false; otherTown.required = true; otherTown.value = townAsked.trim().slice(0, 60); }
}
// Photos: keep up to 5, shrink each one on the phone before sending
// (phone photos are 3–8 MB each; shrunk ones are about 0.2–0.5 MB, so the email stays small).
const photos = document.getElementById('photos');
const photoCount = document.getElementById('photoCount');
const photoPreviews = document.getElementById('photoPreviews');
const PHOTO_MAX = 5, PHOTO_SIDE = 1600, PHOTO_TOTAL = 8 * 1024 * 1024;
const photoHint = 'Photos of your garment or an idea you love (up to 5)';
let photosBusy = false;

// Shrink one photo to at most 1600 px on its long side, as a JPEG. Returns the original if it can't.
function shrinkPhoto(file) {
  return new Promise(resolve => {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return resolve(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => {
        c.width = c.height = 0;   // free the canvas memory right away
        if (!b || b.size >= file.size) return resolve(file);
        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        resolve(new File([b], name, { type: 'image/jpeg', lastModified: Date.now() }));
      }, 'image/jpeg', 0.8);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

photos?.addEventListener('change', async () => {
  // Clear old previews and free their memory
  photoPreviews.querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));
  photoPreviews.innerHTML = '';
  let files = [...photos.files];
  if (!files.length) { photoCount.textContent = photoHint; return; }
  const extra = files.length > PHOTO_MAX;
  files = files.slice(0, PHOTO_MAX);
  photosBusy = true;
  photoCount.textContent = 'Preparing photos…';
  const small = [];
  for (const f of files) small.push(await shrinkPhoto(f));   // one at a time, to keep phone memory low
  // Put the small photos back into the form (older browsers keep the originals)
  try { const dt = new DataTransfer(); small.forEach(f => dt.items.add(f)); photos.files = dt.files; } catch (e) {}
  const sent = [...photos.files];
  const total = sent.reduce((s, f) => s + f.size, 0);
  photosBusy = false;
  if (total > PHOTO_TOTAL) {
    photos.value = '';
    photoCount.textContent = 'These photos are too large to send. Please choose fewer, or text them to (331) 277-8856.';
    return;
  }
  photoCount.textContent = `${sent.length} photo${sent.length > 1 ? 's' : ''} added` + (extra ? ' (only the first 5 are kept)' : '');
  sent.forEach(f => { const img = document.createElement('img'); img.src = URL.createObjectURL(f); img.alt = f.name; photoPreviews.appendChild(img); });
});

// Booking page: switch between "Send an inquiry" and "Schedule a pickup"
const choices = document.querySelectorAll('.book-choice .choice');
function showPane(id) {
  choices.forEach(c => c.classList.toggle('active', c.dataset.pane === id));
  document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== id);
}
choices.forEach(c => c.addEventListener('click', () => showPane(c.dataset.pane)));
if (new URLSearchParams(location.search).get('type') === 'pickup' && choices.length) showPane('pickupPane');

// "Who is it for?" → "A group": show a box to describe the group (e.g. 5 bridesmaids)
const forGroup = document.getElementById('forGroup');
const groupText = document.getElementById('groupText');
forGroup?.addEventListener('change', () => {
  groupText.hidden = !forGroup.checked; groupText.required = forGroup.checked;
  if (forGroup.checked) groupText.focus(); else groupText.value = '';
});

// Best time to call: a small calendar where closed days (Sundays, holidays, past days) are greyed out and can't be picked,
// then times every 15 minutes (:00, :15, :30, :45). Same hours as the Google Calendar booking page:
//   Mon, Wed–Sat: 8:00–9:00 AM and 5:30–8:30 PM · Tuesday: 8:00 AM–8:30 PM · Sunday and holidays: closed.
// Hours are minutes after midnight (8 * 60 = 8:00 AM, 17 * 60 + 30 = 5:30 PM). Index 0 = Sunday … 6 = Saturday.
const SPLIT_DAY = [[8 * 60, 9 * 60], [17 * 60 + 30, 20 * 60 + 30]];
const CALL_HOURS = [[], SPLIT_DAY, [[8 * 60, 20 * 60 + 30]], SPLIT_DAY, SPLIT_DAY, SPLIT_DAY, SPLIT_DAY];
// Holidays (closed). Keep in step with "Change a date's availability" in Google Calendar.
const HOLIDAYS = ['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01', '2027-05-31', '2027-07-05',
                  '2027-09-06', '2027-11-25', '2027-12-24', '2027-12-25', '2027-12-31'];
const MONTHS_AHEAD = 3; // how far ahead people can pick a call day
const callDay = document.getElementById('callDay');
const callTime = document.getElementById('callTime');
const callCal = document.getElementById('callCal');
if (callDay && callTime && callCal) {
  const fmt = m => { const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const nowMins = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  // Times still open on a day (on today, times already past are left out)
  const timesFor = key => {
    const d = new Date(key + 'T12:00'), past = key === iso(new Date()) ? nowMins() : -1, out = [];
    for (const [from, to] of CALL_HOURS[d.getDay()]) for (let m = from; m <= to; m += 15) if (m > past) out.push(fmt(m));
    return out;
  };
  // Why a day is closed ('' = open)
  const closedWhy = d => {
    const key = iso(d), today = new Date(); today.setHours(0, 0, 0, 0);
    if (d < today) return 'Past';
    if (d.getDay() === 0) return 'Closed Sundays';
    if (HOLIDAYS.includes(key)) return 'Closed, holiday';
    if (!timesFor(key).length) return 'No times left today';
    return '';
  };
  const first = new Date(); first.setDate(1); first.setHours(0, 0, 0, 0);
  let shown = new Date(first);
  const last = new Date(first); last.setMonth(last.getMonth() + MONTHS_AHEAD - 1);
  const fillTimes = () => {
    const picked = callTime.value;
    while (callTime.options.length > 1) callTime.remove(1);
    if (!callDay.value) { callTime.options[0].text = 'Pick a day first'; callTime.setCustomValidity('Please pick a day on the calendar first.'); return; }
    callTime.setCustomValidity('');
    timesFor(callDay.value).forEach(t => callTime.add(new Option(t, t)));
    callTime.options[0].text = 'Choose a time';
    if ([...callTime.options].some(o => o.value === picked)) callTime.value = picked;
  };
  const draw = () => {
    const y = shown.getFullYear(), mo = shown.getMonth();
    const title = shown.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    let html = `<div class="cal-head"><button type="button" class="cal-nav" data-step="-1" aria-label="Previous month" ${shown <= first ? 'disabled' : ''}>‹</button>
      <strong>${title}</strong><button type="button" class="cal-nav" data-step="1" aria-label="Next month" ${shown >= last ? 'disabled' : ''}>›</button></div>
      <div class="cal-grid" role="grid">` + ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => `<span class="cal-dow">${d}</span>`).join('');
    for (let i = 0; i < new Date(y, mo, 1).getDay(); i++) html += '<span></span>';
    for (let day = 1; day <= new Date(y, mo + 1, 0).getDate(); day++) {
      const d = new Date(y, mo, day), key = iso(d), why = closedWhy(d);
      const label = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      html += why
        ? `<button type="button" class="cal-day closed${why.includes('holiday') ? ' holiday' : ''}" disabled title="${why}" aria-label="${label}, ${why.toLowerCase()}">${day}</button>`
        : `<button type="button" class="cal-day${key === callDay.value ? ' on' : ''}" data-day="${key}" aria-pressed="${key === callDay.value}" aria-label="${label}">${day}</button>`;
    }
    callCal.innerHTML = html + '</div><p class="cal-key"><span class="cal-swatch"></span> Closed: Sundays &amp; holidays</p>';
  };
  callCal.addEventListener('click', e => {
    const nav = e.target.closest('.cal-nav'), day = e.target.closest('.cal-day[data-day]');
    if (nav) { shown.setMonth(shown.getMonth() + +nav.dataset.step); draw(); }
    if (day) { callDay.value = day.dataset.day; draw(); fillTimes(); callTime.focus(); }
  });
  callTime.form?.addEventListener('reset', () => setTimeout(() => { callDay.value = ''; shown = new Date(first); draw(); fillTimes(); }));
  draw(); fillTimes();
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
  if (photosBusy) { msg.className = ''; msg.textContent = 'One moment, your photos are still being prepared…'; return; }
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

// Human check on every form (inquiry and email signup), no outside service and no logo. (Visits are booked through Google Calendar.)
// Each form gets a "Verify you are human" tick box. A form only sends when:
//   · the box was ticked by a real click or key press (scripts can't fake that),
//   · the page has been open at least 3 seconds (spam robots send instantly),
//   · the hidden "_honey" field is empty (people never see it; robots fill it in).
// The tick clears after each send.
(function () {
  const forms = [...document.querySelectorAll('#contactForm, form.subscribe')];
  if (!forms.length) return;
  const opened = Date.now();
  const msgFor = form => form.id === 'contactForm' ? document.getElementById('formMsg') : form.querySelector('.sub-msg');

  forms.forEach(form => {
    if (!form.querySelector('[name="_honey"]')) {
      const hp = document.createElement('input');
      Object.assign(hp, { type: 'text', name: '_honey', tabIndex: -1, autocomplete: 'off', className: 'honey' });
      hp.setAttribute('aria-hidden', 'true');
      form.prepend(hp);
    }
    const box = document.createElement('label');
    box.className = 'human-check';
    box.innerHTML = '<input type="checkbox"><span class="hc-box" aria-hidden="true"></span><span class="hc-text">Verify you are human</span>';
    if (form.classList.contains('subscribe')) form.querySelector('.sub-msg').before(box);
    else form.querySelector('button[type="submit"]').before(box);
    const tick = box.querySelector('input');
    tick.addEventListener('change', e => {
      if (!e.isTrusted) { tick.checked = false; return; }   // ticked by a script, not a person
      box.classList.remove('done');
      if (!tick.checked) { form.dataset.human = ''; return; }
      box.classList.add('checking'); box.querySelector('.hc-text').textContent = 'Checking…';
      setTimeout(() => {
        box.classList.remove('checking'); box.classList.add('done');
        box.querySelector('.hc-text').textContent = 'Verified, you’re human';
        form.dataset.human = '1';
        if (form.dataset.waiting) { delete form.dataset.waiting; form.requestSubmit(); }
      }, 600);
    });
    const clear = () => { tick.checked = false; form.dataset.human = ''; box.classList.remove('done', 'checking'); box.querySelector('.hc-text').textContent = 'Verify you are human'; };
    form.addEventListener('reset', () => setTimeout(clear));
    form._clearHuman = clear;
  });

  // Runs before each form's own send code: no human check, no sending.
  document.addEventListener('submit', e => {
    const form = e.target;
    if (!forms.includes(form)) return;
    const stop = text => { e.preventDefault(); e.stopImmediatePropagation(); if (text) msgFor(form).textContent = text; };
    if (form.querySelector('[name="_honey"]').value) return stop('Thank you!');   // a robot: pretend it worked, send nothing
    if (form.dataset.human !== '1') {
      form.dataset.waiting = '1';
      form.querySelector('.human-check').classList.add('nudge');
      setTimeout(() => form.querySelector('.human-check').classList.remove('nudge'), 600);
      return stop('Please tick “Verify you are human”, then it will send.');
    }
    if (Date.now() - opened < 3000) return stop('One moment, please try again.');
    setTimeout(form._clearHuman, 0);   // each tick is good for one send only
  }, true);
})();
