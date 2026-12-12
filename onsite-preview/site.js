(function () {
  var menuBtn = document.getElementById('menuBtn');
  var nav = document.getElementById('nav');
  menuBtn.addEventListener('click', function () {
    var open = nav.className.indexOf('is-open') === -1;
    nav.className = open ? 'nav is-open' : 'nav';
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.textContent = open ? 'Close' : 'Menu';
  });
  var navLinks = nav.getElementsByTagName('a');
  for (var i = 0; i < navLinks.length; i++) {
    navLinks[i].addEventListener('click', function () {
      nav.className = 'nav';
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.textContent = 'Menu';
    });
  }

  // Gallery filters
  var items = document.querySelectorAll('#gallery a');
  var filters = document.querySelectorAll('.filter');
  function visible() {
    var out = [];
    for (var i = 0; i < items.length; i++) if (items[i].className.indexOf('is-hidden') === -1) out.push(items[i]);
    return out;
  }
  for (var f = 0; f < filters.length; f++) {
    filters[f].addEventListener('click', function () {
      var key = this.getAttribute('data-f');
      for (var j = 0; j < filters.length; j++) filters[j].className = 'filter';
      this.className = 'filter is-on';
      for (var k = 0; k < items.length; k++) {
        var show = key === 'all' || items[k].getAttribute('data-c') === key;
        items[k].className = show ? '' : 'is-hidden';
      }
    });
  }

  // Lightbox
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var current = [], pos = 0;
  function show(n) {
    pos = (n + current.length) % current.length;
    var a = current[pos];
    lbImg.src = a.getAttribute('href');
    lbImg.alt = a.getElementsByTagName('img')[0].alt;
  }
  function close() { lb.hidden = true; lbImg.src = ''; }
  for (var g = 0; g < items.length; g++) {
    items[g].addEventListener('click', function (e) {
      e.preventDefault();
      current = visible();
      lb.hidden = false;
      show(current.indexOf(this));
    });
  }
  document.getElementById('lbClose').addEventListener('click', close);
  document.getElementById('lbPrev').addEventListener('click', function () { show(pos - 1); });
  document.getElementById('lbNext').addEventListener('click', function () { show(pos + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(pos - 1);
    if (e.key === 'ArrowRight') show(pos + 1);
  });
  var sx = null;
  lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; });
  lb.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 40) show(dx < 0 ? pos + 1 : pos - 1);
    sx = null;
  });

  // Show the call bar on phones once the hero buttons scroll away
  var bar = document.querySelector('.mobile-bar');
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    bar.className = y > 420 ? 'mobile-bar is-shown' : 'mobile-bar';
  }
  window.addEventListener('scroll', onScroll);
  onScroll();

  // Preview form: never sends anything
  var form = document.getElementById('quoteForm');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    document.getElementById('formNote').hidden = false;
  });
})();
