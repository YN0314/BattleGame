// NAKANOの縞シャツ姿。コマ番号は左上を0として、各行を左から右へ数える。
(function () {
  'use strict';

  const columns = 10;
  const width = 320;
  const height = 256;

  function frames(start, count = 1) {
    return Array.from({ length: count }, function (_, offset) {
      const cell = start + offset;
      return {
        x: (cell % columns) * width,
        y: Math.floor(cell / columns) * height,
        w: width, h: height, ox: 144, oy: 224
      };
    });
  }

  Game.Data.Sheets.nakano_striped_sheet = {
    image: 'assets/nakano_striped_sheet.png',
    artScale: 4,
    face: [0, 170, 68],
    frames: {
      idle: frames(0, 4),
      walk: frames(4, 6),
      jump: frames(10),
      crouch: frames(11),
      guard: frames(12),
      crouchGuard: frames(13),
      hit: frames(14),
      down: frames(15),
      dizzy: frames(16, 4),
      standPunch: frames(20, 3),
      standKick: frames(23, 3),
      standHPunch: frames(26, 3),
      standHKick: frames(29, 3),
      crouchPunch: frames(32, 3),
      crouchKick: frames(35, 3),
      crouchHPunch: frames(38, 3),
      crouchHKick: frames(41, 3),
      jumpPunch: frames(44, 3),
      jumpKick: frames(47, 3),
      jumpHPunch: frames(50, 3),
      jumpHKick: frames(53, 3),
      throw: frames(56, 3),
      fireball: frames(59, 3),
      uppercut: frames(62, 3),
      uppercutLand: frames(65),
      straight: frames(66, 3)
    }
  };
})();

// 技のポーズの代用(2026-12-07。設計書 11b.66)。シートにないポーズを使う技は、代わりの絵(nakano_v)に切り替わってしまうので、
// シートの近いポーズを割り当てる。PAPA KICK(flashkick。跳び上がりながらの蹴り)= 空中の強キック jumpHKick
Game.Data.Sheets.nakano_striped_sheet.frames.flashkick = Game.Data.Sheets.nakano_striped_sheet.frames.jumpHKick;
