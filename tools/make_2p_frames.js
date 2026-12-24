// make_2p_colors.py 用:assets/*.data.js のスプライトシートから、1 コマごとの切り出し範囲を JSON に書き出す。
//   使い方: node tools/make_2p_frames.js 出力.json     (プロジェクトのフォルダで動かす)
global.window = global; global.Game = { Data: { Sheets: {} }, Config: {} };
const fs = require('fs');
fs.readdirSync('assets').filter(f => /_sheet\.data\.js$/.test(f)).forEach(f => eval(fs.readFileSync('assets/' + f, 'utf8')));
const out = {};
Object.keys(Game.Data.Sheets).forEach(k => {
  const d = Game.Data.Sheets[k], img = Array.isArray(d.image) ? d.image[0] : d.image, set = new Set();
  Object.values(d.frames).forEach(l => l.forEach(f => set.add([f.x, f.y, f.w, f.h].join(','))));
  out[k] = { image: img, rects: Array.from(set, s => s.split(',').map(Number)) };
});
fs.writeFileSync(process.argv[2], JSON.stringify(out));
