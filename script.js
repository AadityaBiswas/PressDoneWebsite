/* ═══════════════════════════════════════════════════════════════
   PRESS DONE — INTERACTION LOGIC
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ── Waitlist CTA ────────────────────────────────────────────
  function initWaitlistBlock(blockId, btnId, formId, emailId, msgId) {
    var btn   = document.getElementById(btnId);
    var form  = document.getElementById(formId);
    var email = document.getElementById(emailId);
    var msg   = document.getElementById(msgId);

    if (!btn || !form || !email || !msg) return;

    var state = 'idle';

    btn.addEventListener('click', function () {
      if (state !== 'idle') return;
      state = 'input';
      btn.style.display = 'none';
      form.classList.add('is-visible');
      requestAnimationFrame(function () { email.focus(); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state === 'loading' || state === 'success') return;

      var value = email.value.trim();
      msg.textContent = '';
      msg.className = 'waitlist-msg';

      if (!isValidEmail(value)) {
        msg.textContent = 'Enter a valid email.';
        msg.classList.add('is-error');
        shakeElement(form);
        return;
      }

      state = 'loading';
      var submitBtn = form.querySelector('.waitlist-submit');
      submitBtn.classList.add('is-loading');

      submitWaitlistEmail(value)
        .then(function () {
          state = 'success';
          submitBtn.classList.remove('is-loading');
          form.style.display = 'none';
          msg.textContent = 'The APK for beta testing is on the way, will reach your inbox by tomorrow.';
          msg.classList.add('is-success');

          // Dynamically update seat counters on successful submission with animation
          animateCounterUpdate('seats-left', '20');
          animateCounterUpdate('active-seats', '180');

          // Save registration state to localStorage
          try {
            localStorage.setItem('pressdone_registered', 'true');
          } catch (e) {
            console.warn('[PressDone] localStorage write failed:', e);
          }
        })
        .catch(function (err) {
          state = 'input';
          submitBtn.classList.remove('is-loading');
          msg.textContent = err.message || 'Something went wrong. Try again.';
          msg.classList.add('is-error');
        });
    });
  }

  // ── Counter Animation ───────────────────────────────────────
  function animateCounterUpdate(id, targetVal) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.add('is-updating');
    // Change text content near the peak of the scale-up animation
    setTimeout(function () {
      el.textContent = targetVal;
    }, 150);
    el.addEventListener('animationend', function handler() {
      el.classList.remove('is-updating');
      el.removeEventListener('animationend', handler);
    });
  }

  // ── Validation ──────────────────────────────────────────────
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  // ── Shake ───────────────────────────────────────────────────
  function shakeElement(el) {
    el.style.animation = 'none';
    el.offsetHeight;
    el.style.animation = 'shake 0.4s ease';
    el.addEventListener('animationend', function handler() {
      el.style.animation = '';
      el.removeEventListener('animationend', handler);
    });
  }

  var s = document.createElement('style');
  s.textContent =
    '@keyframes shake{0%,100%{transform:translateX(0)}' +
    '20%{transform:translateX(-6px)}40%{transform:translateX(6px)}' +
    '60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}';
  document.head.appendChild(s);

  // ── Firebase: create-only write to Firestore ────────────────
  /**
   * Writes email to Firestore waitlist_emails collection.
   * Create-only — no reads, no duplicate check.
   * Security rules enforce field validation server-side.
   *
   * @param {string} email
   * @returns {Promise<void>}
   */
  function submitWaitlistEmail(email) {
    return waitForFirebase(1000).then(function (ready) {
      if (!ready) {
        console.warn('[PressDone] Firebase not available.');
        return mockSubmit();
      }

      var db = window._firestore;
      var addDoc = window._addDoc;
      var collection = window._collection;
      var colRef = collection(db, window._waitlistCollection);

      return addDoc(colRef, {
        email: email,
        createdAt: new Date().toISOString(),
        source: 'landing_page'
      }).then(function () {
        console.log('[PressDone] Stored in Firestore:', email);
      });
    });
  }

  function waitForFirebase(timeoutMs) {
    return new Promise(function (resolve) {
      if (window._firestore) return resolve(true);
      var start = Date.now();
      var check = setInterval(function () {
        if (window._firestore) {
          clearInterval(check);
          resolve(true);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(check);
          resolve(false);
        }
      }, 50);
    });
  }

  function mockSubmit() {
    return new Promise(function (resolve) {
      setTimeout(resolve, 1200);
    });
  }

  // ── Scroll reveal ──────────────────────────────────────────
  function initScrollReveal() {
    var targets = document.querySelectorAll(
      '.flow-step, .intention__card, .final-cta__inner'
    );

    targets.forEach(function (el) { el.classList.add('reveal'); });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    targets.forEach(function (el) { observer.observe(el); });
  }

  function initStagger() {
    document.querySelectorAll('.flow-step').forEach(function (el, i) {
      el.style.transitionDelay = (i * 100) + 'ms';
    });
  }

  // ── Init ────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    // If already registered on this device, restore the counter values
    try {
      if (localStorage.getItem('pressdone_registered') === 'true') {
        var seatsLeft = document.getElementById('seats-left');
        var activeSeats = document.getElementById('active-seats');
        if (seatsLeft) seatsLeft.textContent = '20';
        if (activeSeats) activeSeats.textContent = '180';
      }
    } catch (e) {
      console.warn('[PressDone] localStorage read failed:', e);
    }

    initWaitlistBlock('hero-cta', 'hero-btn', 'hero-form', 'hero-email', 'hero-msg');
    initWaitlistBlock('final-cta-block', 'final-btn', 'final-form', 'final-email', 'final-msg');
    initStagger();
    initScrollReveal();
  });
})();
