/* Cookie consent for Google Analytics (Google Consent Mode v2).
   Analytics cookies stay off until the visitor clicks "Accept".
   The choice is saved in this browser; any element with data-cookie-settings reopens the banner. */
(function () {
  var KEY = 'fi-consent';
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function apply(v) {
    if (typeof window.gtag !== 'function') return;
    window.gtag('consent', 'update', { analytics_storage: v === 'granted' ? 'granted' : 'denied' });
  }

  var css = '.ck{position:fixed;left:16px;right:16px;bottom:16px;z-index:60;max-width:560px;margin:auto;background:#062628;color:#dbe8e6;'
    + 'border:1px solid rgba(201,168,106,.45);border-radius:16px;padding:18px 20px;box-shadow:0 20px 50px -20px rgba(0,0,0,.6);'
    + 'font:14.5px/1.5 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}'
    + '.ck b{display:block;color:#fff;font-size:15.5px;margin-bottom:4px}'
    + '.ck a{color:#C9A86A;text-underline-offset:3px}'
    + '.ck .ck-b{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}'
    + '.ck button{font:700 14px/1 Inter,system-ui,sans-serif;padding:11px 18px;border-radius:10px;cursor:pointer;border:1px solid #C9A86A}'
    + '.ck .ck-y{background:#C9A86A;color:#062628}.ck .ck-n{background:transparent;color:#fff;border-color:rgba(255,255,255,.35)}'
    + '.ck button:focus-visible{outline:2px solid #e2c993;outline-offset:2px}'
    + '@media(max-width:640px){.ck{bottom:84px}.ck .ck-b button{flex:1}}';

  var box;
  function close() { if (box) { box.remove(); box = null; } }
  function show() {
    if (box) return;
    if (!document.getElementById('ck-css')) {
      var s = document.createElement('style'); s.id = 'ck-css'; s.textContent = css; document.head.appendChild(s);
    }
    box = document.createElement('div');
    box.className = 'ck'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-live', 'polite'); box.setAttribute('aria-label', 'Cookie choice');
    box.innerHTML = '<b>Cookies</b>With your OK, I use Google Analytics cookies to count visits and see which pages are useful. '
      + 'No advertising cookies. <a href="/privacy/#cookies">Privacy policy</a>'
      + '<div class="ck-b"><button type="button" class="ck-y">Accept</button><button type="button" class="ck-n">Decline</button></div>';
    box.querySelector('.ck-y').onclick = function () { set('granted'); apply('granted'); close(); };
    box.querySelector('.ck-n').onclick = function () { set('denied'); apply('denied'); close(); };
    document.body.appendChild(box);
  }

  function init() {
    if (!get()) show();
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-cookie-settings]');
      if (t) { e.preventDefault(); show(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
