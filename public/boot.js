// Any file may be the one that does not arrive, the game itself among them. So this one stands alone, written in
// words that old browsers understand, and the text it shows is already in the page.
(function () {
  var told = false;

  function fail() {
    document.documentElement.className = 'failed';
  }

  // The browser may remember that a file was missing. This asks the server, and the answer replaces the old one.
  function ask(file) {
    return fetch(file, { cache: 'reload' });
  }

  // The first time it tries again without a word: shortly after a release an old page asks for files that are gone,
  // and a fresh one does not. The page is only left when there is another one to go to.
  function lost(file) {
    // The title page goes away when the game begins. Nothing that happens after that belongs here.
    var begun = document.readyState !== 'loading' && !document.getElementById('boot');
    if (told || begun) return;
    told = true;
    var visit = performance.getEntriesByType('navigation')[0];
    var first = visit && visit.type !== 'reload';
    if (!first) fail();
    var retry = ask(file).catch(function () {});
    if (!first) return;
    Promise.all([ask(location.href), retry]).then(function (answers) {
      if (answers[0].ok) location.reload();
      else fail();
    }, fail);
  }

  addEventListener('zifiri:lost', function (e) {
    lost(e.detail);
  });
  // A script or a style that is missing, and a script that this browser cannot read or begin.
  addEventListener(
    'error',
    function (e) {
      var from = e.target;
      var game = document.querySelector('script[type=module]');
      if (from.tagName === 'SCRIPT' || from.rel === 'stylesheet') lost(from.src || from.href);
      else if (game && e.filename === game.src) lost(game.src);
    },
    true,
  );
})();
