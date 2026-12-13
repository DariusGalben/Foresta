(function () {
  try {
    var tema = localStorage.getItem('foresta-tema');
    if (!tema) tema = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = tema;
  } catch (eroare) {
    document.documentElement.dataset.theme = 'light';
  }
})();

(function () {
  var PAGINI = ['index', 'harta', 'sector', 'arii', 'semnale', 'statistici'];
  function indexPagina(url) {
    var nume = (url.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
    return PAGINI.indexOf(nume);
  }
  window.addEventListener('pageswap', function (event) {
    try {
      sessionStorage.setItem('foresta-de-la', String(indexPagina(location)));
      var pill = document.querySelector('.nav-pill');
      if (pill && pill.style.width) sessionStorage.setItem('foresta-pastila', pill.dataset.x + ',' + pill.style.width);
    } catch (eroare) {}
  });
  window.addEventListener('pagereveal', function (event) {
    if (!event.viewTransition) return;
    try {
      var de = Number(sessionStorage.getItem('foresta-de-la'));
      var la = indexPagina(location);
      if (de >= 0 && la >= 0 && de !== la && event.viewTransition.types) {
        event.viewTransition.types.add(la > de ? 'inainte' : 'inapoi');
      }
    } catch (eroare) {}
  });
})();
