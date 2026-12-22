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
  // מה הצ'אט יוכל ומה לא: מגיע מהשרת (נגזר מהכלים הרשומים ב-MCP), כך שהוספת כלי לא דורשת לערוך את הדף.
  // Production ו-DEV חולקים את אותו Supabase, ולכל אחד רשימת כלים משלו: מציגים את זו של השרת שאליו מתחברים.
  var PROD_SERVER = 'https://api.bodybuddy.fitness';
  var DEV_SERVER = 'https://api-dev.bodybuddy.fitness';

  // אייקון לכל תחום הרשאות, לפי המפתח שהשרת שולח (AREAS ב-bb_mcp/permissions.py); מפתח לא מוכר מקבל את other
  var AREA_ICONS = {
    nutrition: 'M7 3v7a3 3 0 0 0 6 0V3M10 3v18M18 21v-7h-3V8c0-3 1.5-5 3-5z',
    workouts: 'M3 9.5v5M6 6.5v11M18 6.5v11M21 9.5v5M6 12h12',
    body: 'M4 20L20 4M4 20l-1-4M4 20l4 1M20 4l-4-1M20 4l1 4M9 12l3 3M12 9l3 3',
    profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
    other: 'M12 5v14M5 12h14'
  };

  // לוגו (simple-icons, CC0) וצבע לצ'אטים מוכרים; צ'אט אחר — הלוגו ששלח או האות הראשונה.
  // הסדר חשוב: Claude Code לפני Claude
  var KNOWN = [
    { match: /claude code|claude-code/i, color: '#D97757', path: 'M21 10.5h3v3h-3v3h-1.5v3H18v-3h-1.5v3H15v-3H9v3H7.5v-3H6v3H4.5v-3H3v-3H0v-3h3v-6h18Zm-15 0h1.5v-3H6Zm10.5 0H18v-3h-1.5z' },
    { match: /claude|anthropic/i, color: '#D97757', path: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z' },
    { match: /chatgpt|openai/i, color: '#0D0D0D', path: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z' },
    { match: /cursor/i, color: '#0D0D0D', path: 'M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23' },
    { match: /vs ?code|visual studio/i, color: '#007ACC', path: 'M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z' }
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
    box.style.background = known ? known.color : 'var(--inner)';
    if (known) {
      // הלוגו המובנה: SVG לבן על צבע המותג
      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'cn-chat-svg');
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', known.path);
      path.setAttribute('fill', '#fff');
      svg.appendChild(path);
      box.textContent = '';
      box.appendChild(svg);
      return;
    }
    $('cn-chat-mark').textContent = (name.trim().charAt(0) || 'AI').toUpperCase();

    var logo = client && client.logo_uri;
    if (logo && /^https:\/\//i.test(logo)) {
      var img = new Image();
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.onload = function () { box.textContent = ''; box.style.background = '#fff'; box.appendChild(img); };
      img.src = logo;
    }
  }

  // ---------- הרשאות: הטקסט מהשרת, עם גיבוי סטטי שכתוב ב-index.html ----------
  function isTextList(list) {
    return Array.isArray(list) && list.length > 0 && list.every(function (s) { return typeof s === 'string' && s.trim(); });
  }

  function isGroupList(groups) {
    return Array.isArray(groups) && groups.length > 0 && groups.every(function (g) {
      return g && typeof g.title === 'string' && g.title.trim() && isTextList(g.items);
    });
  }

  function fillList(ul, items) {
    ul.textContent = '';
    items.forEach(function (text) {
      var li = document.createElement('li');
      li.textContent = text; // textContent ולא innerHTML: הטקסט מגיע מבחוץ
      ul.appendChild(li);
    });
  }

  function icon(d, className) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', className);
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
    return svg;
  }

  function span(className, text) {
    var el = document.createElement('span');
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  // תחום אחד: שורה עם שם וסוג גישה, שנפתחת לפירוט
  function groupRow(group, open) {
    var details = document.createElement('details');
    details.className = 'cn-group';
    details.open = open;
    var summary = document.createElement('summary');
    var badge = span('cn-group-icon');
    var known = Object.prototype.hasOwnProperty.call(AREA_ICONS, group.key);
    badge.appendChild(icon(AREA_ICONS[known ? group.key : 'other'], 'cn-ico'));
    summary.appendChild(badge);
    summary.appendChild(span('cn-group-title', group.title));
    // רק "read" מפורש מוצג כקריאה בלבד; כל ערך אחר נחשב לגישה שמשנה נתונים
    var readOnly = group.access === 'read';
    summary.appendChild(span('cn-group-access' + (readOnly ? '' : ' is-write'), readOnly ? 'קריאה בלבד' : 'קריאה ושינוי'));
    summary.appendChild(icon('M6 9l6 6 6-6', 'cn-ico cn-chevron'));
    details.appendChild(summary);
    var ul = document.createElement('ul');
    fillList(ul, group.items);
    details.appendChild(ul);
    return details;
  }

  function showPermissions(data) {
    var box = $('perm-groups');
    box.textContent = '';
    if (isGroupList(data.groups)) {
      data.groups.forEach(function (g, i) { box.appendChild(groupRow(g, i === 0)); });
    } else {
      // שרת שעוד לא מחלק לתחומים: אותה רשימה, שטוחה
      var ul = document.createElement('ul');
      ul.className = 'cn-flat';
      fillList(ul, data.can);
      box.appendChild(ul);
    }
    fillList($('perm-cannot'), data.cannot);
  }

  // לאיזה שרת הבקשה מיועדת. הכתובת של הדף זהה בשניהם, לכן שואלים את Supabase. כל ספק או שגיאה = Production
  async function requestedServer() {
    try {
      var res = await sb.rpc('get_mcp_request_server', { p_authorization_id: authorizationId });
      if (res.error) throw res.error;
      if (res.data && new URL(res.data).origin === DEV_SERVER) return DEV_SERVER;
    } catch (e) { console.warn('[connect] server lookup, using production', e); }
    return PROD_SERVER;
  }

  // לא נכשל לעולם: אם השרת לא עונה או שהתשובה לא תקינה, נשאר הטקסט שכתוב ב-index.html
  async function loadPermissions() {
    var server = await requestedServer();
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 3000);
    return fetch(server + '/mcp-permissions', { signal: ctrl ? ctrl.signal : undefined, credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) throw new Error('status ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !isTextList(data.can) || !isTextList(data.cannot)) throw new Error('unexpected shape');
        showPermissions(data);
      })
      .catch(function (e) { console.warn('[connect] permissions, keeping built-in text', e); })
      .then(function () { clearTimeout(timer); });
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
    var permissionsReady = loadPermissions(); // במקביל לפרטי הבקשה, כדי לא להאט את מסך ההסכמה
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
    await permissionsReady;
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
