// 全画面。Z キー(Game.Config.display.fullscreen.keys)か、画面のダブルクリックで、全画面と元のウィンドウを切り替える。
// 全画面のあいだは <html class="fs"> になり、説明のパネルを隠して、画面を窓いっぱいに広げる(css/style.css と Renderer.fit)。
// ブラウザの全画面 API が使えない環境では、窓いっぱいに広げるだけにする。F11(ブラウザ自身の全画面)にしたときも、同じ表示になる。
(function () {
  'use strict';

  const root = document.documentElement;
  let pseudo = false;                    // 全画面 API が使えないときの「窓いっぱい」表示

  function cfg() { return (Game.Config.display && Game.Config.display.fullscreen) || {}; }
  function apiElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }

  // F11 でブラウザ自身が全画面になっているか(全画面 API の外なので、表示モードと窓の大きさで見る)
  function browserFull() {
    if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
    return screen.width > 0 && window.innerWidth >= screen.width - 1 && window.innerHeight >= screen.height - 1;
  }

  function active() { return !!(apiElement() || pseudo || browserFull()); }

  // 表示を、いまの状態に合わせる(<html> のクラスと、画面の大きさ)
  function update() {
    root.classList.toggle('fs', active());
    const R = Game.Render && Game.Render.Renderer;
    if (R && R.fit) R.fit();
  }

  function toggle() {
    if (apiElement()) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) ex.call(document);
      return;
    }
    if (pseudo) { pseudo = false; update(); return; }
    if (browserFull()) return;           // F11 の全画面は、ブラウザ側(F11 か Esc)で戻す
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) { pseudo = true; update(); return; }
    try {
      const p = req.call(root);
      if (p && p.catch) p.catch(function () { pseudo = true; update(); });     // 許可されなかったときは、窓いっぱいだけにする
    } catch (e) { pseudo = true; update(); }
  }

  function init(canvas) {
    const keys = cfg().keys || [];
    window.addEventListener('keydown', function (e) {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (keys.indexOf(e.code) >= 0) toggle();
    });
    if (canvas && cfg().doubleClick) canvas.addEventListener('dblclick', toggle);
    ['fullscreenchange', 'webkitfullscreenchange', 'resize'].forEach(function (ev) {
      (ev === 'resize' ? window : document).addEventListener(ev, update);
    });
    update();
  }

  Game.Core.Fullscreen = { init: init, toggle: toggle, active: active, update: update };
})();
