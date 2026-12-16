/*
 * דף ההסכמה לחיבור צ'אט AI ל-BodyBuddy (OAuth 2.1 Server של Supabase).
 * Supabase שולח לכאן את היוזר עם ?authorization_id=... ; אנחנו:
 * 1) מוודאים שהיוזר מחובר (Google או אימייל+סיסמה, אותו חשבון כמו באפליקציה)
 * 2) מציגים איזה צ'אט מבקש גישה ומה הוא יוכל לעשות
 * 3) מאשרים/דוחים, ומחזירים את היוזר לצ'אט לפי redirect_url ש-Supabase מחזיר.
 * המפתח כאן הוא המפתח הציבורי (publishable) — אותו מפתח שנמצא באפליקציה; ההרשאות נאכפות ב-RLS.
 */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://arxscyvqikyjupszspym.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_gwAXrNwZUuYRGm6_t-_0Tw_EMwi45IF';

  // צבע ואות לצ'אטים מוכרים, כשהצ'אט לא שלח לוגו משלו
  var KNOWN = [
    { match: /claude|anthropic/i, mark: 'C', color: '#d97757' },
    { match: /chatgpt|openai/i, mark: 'G', color: '#10a37f' },
    { match: /cursor/i, mark: 'Cu', color: '#2b2b2b' },
    { match: /vs ?code|visual studio|copilot/i, mark: 'VS', color: '#0078d4' },
    { match: /gemini|google/i, mark: 'G', color: '#4285f4' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var views = ['v-loading', 'v-login', 'v-consent', 'v-done', 'v-error'];
  var params = new URLSearchParams(window.location.search);
  var authorizationId = params.get('authorization_id');
  var sb = null;

  function show(id) {
    views.forEach(function (v) { $(v).hidden = v !== id; });
    var h = $(id).querySelector('h1');
    if (h && id !== 'v-loading') { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function fail(message) {
    $('cn-link').dataset.state = 'denied';
    if (message) $('error-msg').textContent = message;
    show('v-error');
  }

  function setClient(client) {
    var name = (client && client.name) || "הצ'אט";
    document.querySelectorAll('.cn-client-name').forEach(function (el) { el.textContent = name; });
    document.title = 'חיבור ' + name + ' ל-BodyBuddy';

    var box = $('cn-chat-logo');
    var known = KNOWN.filter(function (k) { return k.match.test(name); })[0];
    var mark = known ? known.mark : (name.trim().charAt(0) || 'AI').toUpperCase();
    box.style.background = known ? known.color : 'var(--inner)';
    $('cn-chat-mark').textContent = mark;

    var logo = client && client.logo_uri;
    if (logo && /^https:\/\//i.test(logo)) {
      var img = new Image();
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.onload = function () { box.textContent = ''; box.style.background = '#fff'; box.appendChild(img); };
      img.src = logo;
    }
  }

  function busy(btn, on, label) {
    btn.disabled = on;
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
    if (label) btn.textContent = label;
  }

  function friendlyAuthError(err) {
    var msg = (err && err.message) || '';
    if (/invalid login credentials/i.test(msg)) return 'האימייל או הסיסמה לא נכונים.';
    if (/email not confirmed/i.test(msg)) return 'צריך לאשר את האימייל לפני ההתחברות.';
    if (/rate limit|too many/i.test(msg)) return 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.';
    return 'ההתחברות נכשלה. נסו שוב.';
  }

  async function loadConsent(session) {
    show('v-loading');
    var res = await sb.auth.oauth.getAuthorizationDetails(authorizationId);
    if (res.error || !res.data) {
      console.error('[connect] details', res.error);
      fail('בקשת החיבור לא תקינה או שפג תוקפה. חזרו לצ\'אט ונסו לחבר מחדש.');
      return;
    }
    var d = res.data;

    // היוזר כבר אישר את הצ'אט הזה בעבר — Supabase מחזיר ישר לאן לחזור
    if (!d.authorization_id && d.redirect_url) {
      finish(d.redirect_url, true);
      return;
    }

    setClient(d.client);
    $('cn-user').textContent = (session.user && session.user.email) || '';
    show('v-consent');
  }

  function finish(redirectUrl, approved) {
    $('cn-link').dataset.state = approved ? 'done' : 'denied';
    $('done-title').textContent = approved ? 'מחובר!' : 'החיבור בוטל';
    $('done-sub').textContent = approved ? "חוזרים לצ'אט…" : "חוזרים לצ'אט בלי לחבר.";
    show('v-done');
    if (redirectUrl) {
      var link = $('done-link');
      link.href = redirectUrl;
      setTimeout(function () { link.hidden = false; }, 2500);
      setTimeout(function () { window.location.assign(redirectUrl); }, approved ? 1100 : 600);
    }
  }

  async function decide(approve) {
    var approveBtn = $('btn-approve'), denyBtn = $('btn-deny');
    $('consent-err').hidden = true;
    busy(approveBtn, true); busy(denyBtn, true);
    var fn = approve ? sb.auth.oauth.approveAuthorization : sb.auth.oauth.denyAuthorization;
    var res = await fn.call(sb.auth.oauth, authorizationId, { skipBrowserRedirect: true });
    if (res.error || !res.data || !res.data.redirect_url) {
      console.error('[connect] decision', res.error);
      busy(approveBtn, false); busy(denyBtn, false);
      $('consent-err').textContent = 'לא הצלחנו להשלים את הפעולה. ייתכן שפג תוקף הבקשה — חזרו לצ\'אט ונסו שוב.';
      $('consent-err').hidden = false;
      return;
    }
    finish(res.data.redirect_url, approve);
  }

  async function start() {
    if (!authorizationId) {
      fail('חסר מזהה בקשה. את הדף הזה פותחים מתוך הצ\'אט, כשמחברים אליו את BodyBuddy.');
      return;
    }
    if (!window.supabase || !window.supabase.createClient) {
      fail('הדף לא נטען עד הסוף. רעננו ונסו שוב.');
      return;
    }

    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true, autoRefreshToken: true }
    });

    // אחרי חזרה מ-Google, ה-URL מכיל code — supabase-js מחליף אותו ל-session; מנקים אותו מהכתובת
    var sessionRes = await sb.auth.getSession();
    if (params.has('code')) {
      window.history.replaceState(null, '', '/connect/?authorization_id=' + encodeURIComponent(authorizationId));
    }
    var session = sessionRes.data && sessionRes.data.session;
    if (session) {
      await loadConsent(session);
    } else {
      show('v-login');
    }
  }

  // ---------- אירועים ----------
  $('btn-google').addEventListener('click', async function () {
    var btn = this;
    busy(btn, true);
    var res = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/connect/?authorization_id=' + encodeURIComponent(authorizationId),
        queryParams: { prompt: 'select_account' }
      }
    });
    if (res.error) {
      busy(btn, false);
      $('login-err').textContent = 'ההתחברות עם Google נכשלה. נסו שוב.';
      $('login-err').hidden = false;
    }
  });

  $('f-login').addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = $('in-email').value.trim();
    var password = $('in-pass').value;
    var err = $('login-err');
    err.hidden = true;
    if (!email || !password) {
      err.textContent = 'נא למלא אימייל וסיסמה.';
      err.hidden = false;
      return;
    }
    var btn = $('btn-login');
    busy(btn, true, 'מתחברים…');
    var res = await sb.auth.signInWithPassword({ email: email, password: password });
    busy(btn, false, 'התחברות');
    if (res.error || !res.data.session) {
      err.textContent = friendlyAuthError(res.error);
      err.hidden = false;
      return;
    }
    $('in-pass').value = '';
    await loadConsent(res.data.session);
  });

  $('btn-approve').addEventListener('click', function () { decide(true); });
  $('btn-deny').addEventListener('click', function () { decide(false); });

  $('btn-switch').addEventListener('click', async function () {
    await sb.auth.signOut({ scope: 'local' });
    show('v-login');
  });

  start().catch(function (e) {
    console.error('[connect] start', e);
    fail();
  });
})();
