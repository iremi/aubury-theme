/* Aubury — behaviour for the aubury-* sections.
   Without JavaScript the buy form still works: it posts the chosen variant to
   /cart/add and Shopify redirects to checkout. */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    initGallery();
    initBuy();
    initRating();
    initReviewList();
    initNotice();
    initWithdrawal();
  });

  /* ---- EU legal guarantee notice: full notice on the first click ---- */
  function initNotice() {
    var dialog = document.querySelector('[data-aub-notice]');
    if (!dialog || !dialog.showModal) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-aub-notice-open]'), function (link) {
      link.addEventListener('click', function (event) { event.preventDefault(); dialog.showModal(); });
    });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog || event.target.closest('[data-aub-notice-close]')) dialog.close();
    });
  }

  /* ---- Withdrawal form: details, then review and confirm ---- */
  function initWithdrawal() {
    var KEY = 'aub-withdrawal';
    var done = document.querySelector('[data-aub-wd-done]');
    if (done) {
      try {
        var saved = sessionStorage.getItem(KEY);
        var copy = done.querySelector('[data-aub-wd-copy]');
        if (saved && copy) { copy.textContent = saved; copy.hidden = false; }
        sessionStorage.removeItem(KEY);
      } catch (e) {}
      done.focus();
      return;
    }
    var form = document.querySelector('[data-aub-withdrawal]');
    if (!form) return;
    var one = form.querySelector('[data-aub-wd-step="1"]');
    var two = form.querySelector('[data-aub-wd-step="2"]');
    var next = form.querySelector('[data-aub-wd-next]');
    var back = form.querySelector('[data-aub-wd-back]');
    var summary = form.querySelector('[data-aub-wd-summary]');
    var fields = Array.prototype.slice.call(form.querySelectorAll('[data-aub-wd-field]'));
    var intro = form.querySelector('[data-aub-wd-intro]');
    var lines = [];
    next.hidden = false; back.hidden = false; two.hidden = true;

    function review() {
      if (!fields.every(function (f) { return f.reportValidity(); })) return;
      summary.textContent = ''; lines = [];
      fields.forEach(function (f) {
        var label = f.getAttribute('data-label');
        var value = f.value.trim() || f.getAttribute('data-empty') || '';
        var dt = document.createElement('dt'); dt.textContent = label;
        var dd = document.createElement('dd'); dd.textContent = value;
        summary.appendChild(dt); summary.appendChild(dd);
        lines.push(label + ': ' + value);
      });
      one.hidden = true; two.hidden = false; intro.hidden = true;
      two.querySelector('[data-aub-wd-title]').focus();
    }
    next.addEventListener('click', review);
    back.addEventListener('click', function () { two.hidden = true; one.hidden = false; intro.hidden = false; fields[0].focus(); });
    form.addEventListener('submit', function (event) {
      if (two.hidden) { event.preventDefault(); review(); return; }
      var body = form.querySelector('[name="contact[body]"]');
      if (!body.value.trim()) body.value = body.getAttribute('data-empty');
      var now = new Date().toLocaleString(document.documentElement.lang || 'de', { dateStyle: 'long', timeStyle: 'medium' });
      form.querySelector('[data-aub-wd-time]').value = now;
      try { sessionStorage.setItem(KEY, lines.concat(now).join('\n')); } catch (e) {}
    });
  }

  /* ---- Star line under the title, copied from the reviews section ---- */
  function initRating() {
    var target = document.querySelector('[data-aub-rating]');
    var source = document.querySelector('[data-aub-reviews]');
    if (!target || !source) return;
    var average = parseFloat(source.getAttribute('data-average'));
    var count = parseInt(source.getAttribute('data-count'), 10);
    if (!count || isNaN(average)) return;
    var stars = source.querySelector('.aub-reviews__summary .aub-stars');
    if (stars) target.appendChild(stars.cloneNode(true));
    var label = document.createElement('span');
    var de = (document.documentElement.lang || '').slice(0, 2) === 'de';
    label.textContent = (de ? average.toFixed(1).replace('.', ',') : average.toFixed(1)) + ' · ' + count + (de ? (count === 1 ? ' Bewertung' : ' Bewertungen') : (count === 1 ? ' review' : ' reviews'));
    target.appendChild(label);
    target.hidden = false;
  }

  /* ---- Reviews: show six, reveal the rest on request ---- */
  function initReviewList() {
    var list = document.querySelector('[data-aub-review-list]');
    var more = document.querySelector('[data-aub-review-more]');
    if (!list || !more) return;
    list.classList.add('aub-reviews--collapsed');
    more.hidden = false;
    more.addEventListener('click', function () {
      list.classList.remove('aub-reviews--collapsed');
      more.hidden = true;
    });
  }

  /* ---- Gallery: thumbnails scroll the snap track ---- */
  function initGallery() {
    var track = document.querySelector('[data-aub-track]');
    if (!track) return;
    var thumbs = Array.prototype.slice.call(document.querySelectorAll('[data-aub-thumb]'));
    var slides = Array.prototype.slice.call(track.children);
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function mark(index) {
      thumbs.forEach(function (thumb, i) {
        thumb.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    }

    thumbs.forEach(function (thumb, index) {
      thumb.addEventListener('click', function () {
        var slide = slides[index];
        if (!slide) return;
        track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
        mark(index);
      });
    });

    var ticking = false;
    track.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        var index = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
        mark(Math.min(index, slides.length - 1));
      });
    });
  }

  /* ---- Buy box: tier selection, sticky bar, straight-to-checkout ---- */
  function initBuy() {
    var form = document.querySelector('[data-aub-buy]');
    if (!form) return;

    var radios = Array.prototype.slice.call(form.querySelectorAll('input[name="id"]'));
    var button = form.querySelector('[data-aub-submit]');
    var sticky = document.querySelector('[data-aub-sticky]');
    var errorBox = form.querySelector('[data-aub-error]');
    var singles = form.querySelector('[data-aub-singles]');

    function current() {
      return radios.filter(function (radio) { return radio.checked; })[0];
    }

    function sync() {
      var radio = current();
      if (!radio) return;
      var price = radio.getAttribute('data-price') || '';
      var name = radio.getAttribute('data-name') || '';
      var ship = radio.getAttribute('data-ship') || '';

      Array.prototype.forEach.call(document.querySelectorAll('[data-aub-price]'), function (el) { el.textContent = price; });
      Array.prototype.forEach.call(document.querySelectorAll('[data-aub-name]'), function (el) { el.textContent = name; });
      Array.prototype.forEach.call(document.querySelectorAll('[data-aub-ship]'), function (el) { el.textContent = ship; });
      Array.prototype.forEach.call(document.querySelectorAll('[data-aub-saving]'), function (el) {
        el.hidden = el.getAttribute('data-aub-saving') !== radio.getAttribute('data-tier');
      });
      if (singles && radio.closest('[data-aub-singles]')) singles.open = true;
    }

    radios.forEach(function (radio) { radio.addEventListener('change', sync); });
    sync();

    if (sticky && button && 'IntersectionObserver' in window) {
      /* Phones: pinned from the start, hidden only while the main button is on screen.
         Desktop: shown once the main button has scrolled away. */
      var phone = window.matchMedia('(max-width: 59.99rem)');
      new IntersectionObserver(function (entries) {
        var entry = entries[entries.length - 1];
        var show = !entry.isIntersecting && (phone.matches || entry.boundingClientRect.top < 0);
        sticky.setAttribute('data-visible', show ? 'true' : 'false');
      }).observe(button);

      var stickyButton = sticky.querySelector('[data-aub-sticky-submit]');
      if (stickyButton) {
        stickyButton.addEventListener('click', function () {
          if (form.requestSubmit) form.requestSubmit();
          else form.submit();
        });
      }
    }

    /* Coming back from checkout with the back button restores a disabled button. */
    window.addEventListener('pageshow', function () {
      Array.prototype.forEach.call(document.querySelectorAll('[data-aub-submit], [data-aub-sticky-submit]'), function (el) {
        el.disabled = false;
      });
    });

    /* One routine per order: empty the cart, add the chosen tier, go to checkout. */
    form.addEventListener('submit', function (event) {
      var radio = current();
      if (!radio || !window.fetch) return;
      event.preventDefault();

      var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-aub-submit], [data-aub-sticky-submit]'));
      buttons.forEach(function (el) { el.disabled = true; });
      if (errorBox) errorBox.hidden = true;

      var root = form.getAttribute('data-root') || '/';
      var json = { 'Content-Type': 'application/json', Accept: 'application/json' };

      fetch(root + 'cart/clear.js', { method: 'POST', headers: json })
        .then(function () {
          return fetch(root + 'cart/add.js', {
            method: 'POST',
            headers: json,
            body: JSON.stringify({ items: [{ id: Number(radio.value), quantity: 1 }] }),
          });
        })
        .then(function (response) {
          if (!response.ok) throw new Error('add failed');
          window.location.href = root + 'checkout';
        })
        .catch(function () {
          buttons.forEach(function (el) { el.disabled = false; });
          if (errorBox) errorBox.hidden = false;
        });
    });
  }
})();
