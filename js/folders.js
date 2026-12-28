/**
 * Homepage folders: which one is open, and the turning logos.
 *
 * Every folder is a link to the panel after it (#work, #blog, #about, #contact),
 * so the address says which one is open. Links from other pages, the menu and the
 * back button need nothing extra, and without this script CSS :target still opens
 * the panels.
 */
(function () {
  'use strict';

  var grid = document.querySelector('.folder-grid');
  if (!grid) return;

  var list = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
  var folders = list('.folder');
  var openId = '';

  /** Open the folder with this id and close the others; any other id closes all. */
  function show(id) {
    openId = '';
    folders.forEach(function (folder) {
      var panel = folder.nextElementSibling;
      var open = panel.id === id;
      if (open) openId = id;
      folder.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
    });
    list('#mainNav .js-scroll').forEach(function (link) {
      link.classList.toggle('active', link.hash === '#' + (openId || 'home'));
    });
    showToggles();
    if (openId === 'work') turnIn(600);
  }

  /** Whether an in-page link says something about the folders. The skip link does not. */
  function names(id) {
    return !id || id === 'home' || folders.some(function (folder) { return folder.hash === '#' + id; });
  }

  function followAddress() {
    var id = location.hash.slice(1);
    if (names(id)) show(id);
  }

  // The panel has to be open before the browser scrolls to it, so this runs on the
  // click and leaves the rest of the jump to the browser (or, with the phone menu
  // open, to js/main.js).
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var id = link.hash.slice(1);
    if (folders.indexOf(link) !== -1 && id === openId) {
      event.preventDefault();
      history.replaceState(null, '', location.pathname + location.search);
      show('');
    } else if (id && names(id)) {
      show(id);
    }
  });
  window.addEventListener('hashchange', followAddress);

  /*--- the logos turn in place, one after another ---*/

  var TURN = [
    { transform: 'perspective(500px) rotateY(0deg)', easing: 'ease-in' },
    { transform: 'perspective(500px) rotateY(90deg)', offset: 0.5 },
    // Jumps to the other edge while the logo is a line, so it never shows mirrored.
    { transform: 'perspective(500px) rotateY(-90deg)', offset: 0.5, easing: 'ease-out' },
    { transform: 'perspective(500px) rotateY(0deg)' }
  ];
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mouse = window.matchMedia('(hover: hover)');
  var toggles = list('.logos-toggle');
  var stopped = false;
  var timer;

  /** Start a round after `delay`, and then every seven seconds. */
  function turnIn(delay) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      turnIn(7000);
      if (document.hidden || (openId && openId !== 'work')) return;
      turn(document.querySelector('.folder--work'));
      if (openId) turn(document.getElementById('work'));
    }, delay);
  }

  function turn(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.turn'), function (logo, i) {
      setTimeout(function () {
        // A turn that has begun always ends facing forward.
        if (stopped || calm.matches || (mouse.matches && box.matches(':hover')) || logo.getAnimations().length) return;
        logo.animate(TURN, { duration: 1400 });
      }, i * 450);
    });
  }

  /** One button sits in the open list, the other below the closed folders. */
  function showToggles() {
    toggles.forEach(function (button) {
      button.textContent = button.getAttribute(stopped ? 'data-start' : 'data-stop');
      button.hidden = calm.matches || (Boolean(openId) && !button.closest('.folder-panel'));
    });
  }

  toggles.forEach(function (button) {
    button.addEventListener('click', function () {
      stopped = !stopped;
      showToggles();
      if (!stopped) turnIn(0);
    });
  });
  calm.addEventListener('change', showToggles);

  /*--- on Android a logo opens Google Play ---*/

  if (/Android/i.test(navigator.userAgent)) {
    list('[data-android]').forEach(function (link) { link.href = link.getAttribute('data-android'); });
  }

  turnIn(900);
  followAddress();
  grid.classList.add('is-live');
})();
