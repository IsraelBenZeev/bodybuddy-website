// BodyBuddy — accessibility helpers shared by the home and share pages.
// Pause / resume control for the drifting screen wall (WCAG 2.2.2: moving content that
// starts automatically and lasts more than 5 seconds needs a way to pause it).
(function () {
  var btn = document.getElementById('motionToggle');
  if (!btn) return;
  var root = document.documentElement;
  var KEY = 'bb-motion-paused';

  function read() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function write(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* storage may be blocked */ } }

  function apply(paused) {
    root.classList.toggle('motion-paused', paused);
    btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
  }

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    // the wall never moves for these visitors, so there is nothing to pause
    btn.hidden = true;
    return;
  }

  apply(read());
  btn.addEventListener('click', function () {
    var paused = btn.getAttribute('aria-pressed') !== 'true';
    apply(paused);
    write(paused);
  });
})();
