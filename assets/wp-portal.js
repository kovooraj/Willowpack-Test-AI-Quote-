/*
 * Willowpack quote chat: the Portal quote link after a customer accepts a price.
 * When a quote is accepted, n8n creates a Direct quote in the Willowpack Portal a few seconds later and saves its
 * number and link on the chat's Sessions row. This watches the history endpoint for that link, then adds a closing
 * message with a "Complete your purchase" button and turns the quote card's button into the same link.
 * Used by index.html and assets/wp-chat.js (embeds).
 */
(function () {
  'use strict';
  var POLL_MS = 5000, MAX_TRIES = 36; /* about 3 minutes: the Salesforce sync and the Portal quote usually take 20-40 s */
  var CTA = 'Complete your purchase';

  function attach(o) {
    var done = false, timer = null, tries = 0, watching = '';
    function stop() { if (timer) clearTimeout(timer); timer = null; watching = ''; }
    function button(url) {
      var bb = o.bookBtn && o.bookBtn(); if (!bb) return;
      bb.classList.remove('booked'); bb.classList.add('portal'); bb.disabled = false;
      bb.dataset.portal = url; bb.textContent = CTA + ' →'; bb.title = 'Opens your quote in the Willowpack Portal';
    }
    function render(p) {
      if (done || !p) return;
      if (p.url && /^https:\/\//.test(p.url)) {
        done = true; stop();
        var r = o.row('bot');
        r.innerHTML = '<img class="avatar" src="' + o.mark + '" alt=""><div class="bubble">' + o.md(
          'Your quote' + (p.number ? ' **' + p.number + '**' : '') + ' is ready in the Willowpack Portal. Upload your artwork, accept the quote and place your order in one step. We also emailed you the link.')
          + '<p class="portal-cta-row"><a class="btn btn-primary portal-cta" target="_blank" rel="noopener" href="' + o.esc(p.url).replace(/"/g, '&quot;') + '">' + CTA + ' →</a></p></div>';
        button(p.url); o.scrollEnd();
        if (o.onReady) try { o.onReady(p); } catch (x) {}
      } else if (p.status === 'error') {
        done = true; stop();
        var e = o.row('bot');
        e.innerHTML = '<img class="avatar" src="' + o.mark + '" alt=""><div class="bubble">' + o.md(
          'Our team is putting the finishing touches on your quote in the Willowpack Portal. You will get it by email shortly, with a link to upload your artwork and complete your purchase.') + '</div>';
        o.scrollEnd();
      }
    }
    function poll(sid) {
      if (done || watching !== sid || sid !== o.getSession()) return;
      tries++;
      o.post(o.historyUrl, { sessionIds: [sid] }).then(function (d) {
        var x = (d.sessions || []).filter(function (s) { return s && s.id === sid; })[0];
        if (x && x.portal) render(x.portal);
      }).catch(function () {}).then(function () {
        if (!done && watching === sid && tries < MAX_TRIES) timer = setTimeout(function () { poll(sid); }, POLL_MS);
      });
    }
    return {
      /* Call with every quote shown (live reply or a reloaded chat). */
      seen: function (qt) {
        if (done || !qt || !/^accepted/.test(String(qt.outcome || ''))) return;
        if (qt.portal) { render(qt.portal); if (done) return; }
        var sid = o.getSession();
        if (watching === sid) return;
        stop(); watching = sid; tries = 0;
        timer = setTimeout(function () { poll(sid); }, POLL_MS);
      },
      /* The quote card button: open the Portal instead of accepting again. Returns true when handled. */
      click: function () {
        var bb = o.bookBtn && o.bookBtn();
        if (!bb || !bb.dataset.portal) return false;
        window.open(bb.dataset.portal, '_blank', 'noopener');
        return true;
      },
      reset: function () {
        stop(); done = false; tries = 0;
        var bb = o.bookBtn && o.bookBtn();
        if (bb) { bb.classList.remove('portal'); delete bb.dataset.portal; bb.title = ''; }
      }
    };
  }
  window.WPPortal = { attach: attach };
})();
