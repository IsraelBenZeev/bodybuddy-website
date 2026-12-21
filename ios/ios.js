// BodyBuddy — iPhone launch waiting list form (/ios/).
(function () {
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // Local testing talks to the server running on this machine (uvicorn main:app --port 8000)
  var API_URL = LOCAL ? 'http://localhost:8000/waitlist/ios' : 'https://api.bodybuddy.fitness/waitlist/ios';
  var SOURCES = { qr: 1, site: 1 };

  var params = new URLSearchParams(location.search);
  var source = SOURCES[params.get('src')] ? params.get('src') : 'direct';

  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var form = document.getElementById('waitlistForm');
  var success = document.getElementById('waitlistSuccess');
  var submit = document.getElementById('waitlistSubmit');
  var formError = document.getElementById('formError');
  if (!form) return;

  var EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,24}$/;
  var fields = [
    { input: form.first_name, error: 'firstNameError', ok: function (v) { return v.trim().length > 0; } },
    { input: form.last_name, error: 'lastNameError', ok: function (v) { return v.trim().length > 0; } },
    { input: form.email, error: 'emailError', ok: function (v) { return EMAIL_RE.test(v.trim()); } },
  ];

  function setInvalid(input, errorId, invalid) {
    var error = document.getElementById(errorId);
    input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    if (invalid) input.setAttribute('aria-describedby', errorId);
    else input.removeAttribute('aria-describedby');
    error.hidden = !invalid;
  }

  function validate() {
    var firstBad = null;
    fields.forEach(function (f) {
      var bad = !f.ok(f.input.value);
      setInvalid(f.input, f.error, bad);
      if (bad && !firstBad) firstBad = f.input;
    });
    var consentBad = !form.consent.checked;
    setInvalid(form.consent, 'consentError', consentBad);
    if (consentBad && !firstBad) firstBad = form.consent;
    return firstBad;
  }

  // Clear an error as soon as the field is fixed
  fields.forEach(function (f) {
    f.input.addEventListener('input', function () {
      if (f.input.getAttribute('aria-invalid') === 'true' && f.ok(f.input.value)) setInvalid(f.input, f.error, false);
    });
  });
  form.consent.addEventListener('change', function () {
    if (form.consent.checked) setInvalid(form.consent, 'consentError', false);
  });

  function setBusy(busy) {
    submit.disabled = busy;
    submit.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  function showError(text) {
    formError.textContent = text;
    formError.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    formError.hidden = true;
    var firstBad = validate();
    if (firstBad) { firstBad.focus(); return; }

    setBusy(true);
    var firstName = form.first_name.value.trim();
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name: firstName,
        last_name: form.last_name.value.trim(),
        email: form.email.value.trim(),
        consent: true,
        source: source,
        website: form.website.value,
      }),
    })
      .then(function (res) {
        if (res.ok) return;
        if (res.status === 429) throw new Error('נראה שניסיתם כמה פעמים ברצף. חכו דקה ונסו שוב.');
        if (res.status === 422) throw new Error('משהו בפרטים לא תקין. בדקו את השם והמייל ונסו שוב.');
        throw new Error('לא הצלחנו לשמור את ההרשמה. נסו שוב בעוד רגע.');
      })
      .then(function () {
        if (typeof window.gtag === 'function') window.gtag('event', 'ios_waitlist_signup', { source: source });
        document.getElementById('successName').textContent = firstName ? ', ' + firstName : '';
        form.hidden = true;
        success.hidden = false;
        success.focus();
      })
      .catch(function (err) {
        var msg = err && err.message && /[֐-׿]/.test(err.message)
          ? err.message
          : 'אין חיבור לשרת כרגע. בדקו את האינטרנט ונסו שוב.';
        showError(msg);
      })
      .then(function () { setBusy(false); });
  });
})();
