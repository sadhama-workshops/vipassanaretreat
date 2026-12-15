/* Sadhama "how it works" cards.
   Put <div data-tip="player"></div> where a card should appear. It shows until the person taps "Got it",
   then fades away for good (remembered on this device as tip-seen-<key>). "Show the guides again" brings them all back. */
(function () {
  var T = {
    welcome: { t: 'Welcome to Sadhama', p: 'A few things worth knowing:', li: [
      '<b>A thought for today</b> changes with your day, your course and what you read.',
      'The <b>wheel</b> at the top opens Your practice: favourites, a daily reminder, the optional bell of mindfulness, and downloads for offline listening.',
      '<b>Notes</b> keeps everything you save while reading or listening.',
      'Ideas or a mistake to report? Tell us at the bottom of <b>Your practice</b>.'] },
    player: { t: 'How the reading player works', p: 'Press <b>▶ Listen</b> and the text is read aloud to you.', li: [
      '<b>Tap</b> any sentence to read from there.',
      '<b>Press and hold</b> a word, then tap <b>Aa Meaning</b> to see what it means, with a translation into your own language.',
      '<b>Select words</b> and tap <b>Save to my notes</b>, or tap <b>✎ Save</b> while listening to keep what is being read.',
      '<b>☾</b> sets a sleep timer; the <b>speed</b> chip slows or quickens the voice; ↺ ↻ step a paragraph.',
      'Your place is kept to the sentence, and <b>Carry on</b> in the library brings you straight back.',
      'Keep the screen on while it prepares the chapter. After that you can lock your phone and it keeps reading.'] },
    library: { t: 'The Dhamma library', p: 'Suttas and Dhamma books to read or listen to.', li: [
      '<b>Carry on</b> at the top takes you back to the exact sentence where you stopped.',
      'Tap <b>♡</b> to keep a text in your favourites.',
      'Anything you save while reading goes into <b>My notes</b>.'] },
    notes: { t: 'Your notes', p: 'A quiet notebook for what touches you.', li: [
      'While reading or listening, <b>select words</b> and tap <b>Save to my notes</b>; add a title or a few words on why.',
      'Tap the <b>microphone</b> to speak your note instead of typing.',
      '<b>Search</b>, edit, share or open the passage again at any time.',
      'Notes stay on this device. <b>Sign in</b> with your email to keep them on all your devices.'] },
    practice: { t: 'Your practice', p: '', li: [
      '<b>Daily reminder</b>: a gentle "time to sit" at the hour you choose.',
      '<b>Bell of mindfulness</b>: a soft gong through the day, and three mindful breaths. Tap <b>Hear the bell</b> to try it first.',
      '<b>About you</b> (optional) lets the thought for today speak to your life. It never leaves this phone.',
      '<b>Downloads</b> keep guided meditations and texts for listening offline.'] },
    timer: { t: 'The meditation timer', p: 'Sit with a bell at the start and the end.', li: [
      'Choose a length, or a guided meditation, and press <b>Begin</b>.',
      'Interval bells can mark the time gently while you sit.',
      'In the Sadhama app your sitting time is counted week by week.'] },
    ask: { t: 'Asking Ananda', p: 'Ananda answers from Dmitry’s own retreat talks, in his words.', li: [
      'Ask about the practice, a difficulty in meditation, the teaching or the retreat.',
      'Tap <b>♡</b> to keep an answer in your favourites.',
      'For anything personal, write to us at <a href="mailto:info@sadhama.com">info@sadhama.com</a>.'] }
  };
  function seen(k) { try { return localStorage.getItem('tip-seen-' + k) === '1'; } catch (e) { return false; } }
  function mark(k) { try { localStorage.setItem('tip-seen-' + k, '1'); } catch (e) {} }
  function card(k) {
    var d = T[k]; if (!d) return null;
    var el = document.createElement('aside'); el.className = 'tip'; el.setAttribute('aria-label', d.t);
    el.innerHTML = '<span class="tip-k">How it works</span><h3>' + d.t + '</h3>' + (d.p ? '<p>' + d.p + '</p>' : '') +
      '<ul>' + d.li.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '<div class="tip-x"><button type="button" class="tip-got">Got it</button></div>';
    el.querySelector('.tip-got').onclick = function () {
      mark(k); el.classList.add('gone');
      setTimeout(function () { el.remove(); }, 900);
    };
    return el;
  }
  function scan(root) {
    (root || document).querySelectorAll('[data-tip]').forEach(function (slot) {
      var k = slot.getAttribute('data-tip');
      if (slot.firstChild || seen(k)) return;
      var c = card(k); if (c) slot.appendChild(c);
    });
  }
  function reset() { Object.keys(T).forEach(function (k) { try { localStorage.removeItem('tip-seen-' + k); } catch (e) {} }); scan(); }
  window.SadTip = { scan: scan, reset: reset, seen: seen };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { scan(); }); else scan();
})();
