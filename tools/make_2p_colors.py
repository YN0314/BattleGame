#!/usr/bin/env python3
"""2P カラーの絵を作る(同じキャラを選んだときに、2P 側が使う別の色の服)。

  対戦用のスプライトシート(assets/*_sheet*.png)と、選択・VS 画面の立ち絵(assets/portrait_*.png)を読み、
  服の色だけを塗り替えた絵を  <元の名前>_2p.png  として assets/ に書く。顔・肌・髪は塗り替えない。
  ゲームは、同じキャラを選んだときだけ、2P 側にこの絵を使う(js/data/sprites.js の palette 1、js/render/portrait.js)。

  使い方:  python tools/make_2p_colors.py                 全員ぶんを作る
           python tools/make_2p_colors.py imai kira        指定したキャラだけ
           python tools/make_2p_colors.py --preview        確認用の見本(元 / 2P を並べた画像)だけ作る(assets には書かない)
  色を変えたいときは、下の COLORS の数字を直して、もう一度動かす(元の絵は変わらない)。

  しくみ: 絵を 1 コマずつ読み、(1) 肌色のかたまりのうち一番上のもの = 顔とみなして、その上(髪)と顔まわりは塗り替えない範囲にする
          (2) それ以外で、各ルール(色相・彩度・明るさの範囲)に合う画素の色を、ルールの変え方(色相を回す・色を足す・明るさを変える)で変える。
          範囲の縁はなだらかに変えるので、ぎざぎざにならない。
  必要: numpy, opencv-python(cv2), node(コマの位置を assets/*.data.js から読むため。tools/make_2p_frames.js)。
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')

# ---------------------------------------------------------------------------------------------------------------
# 色の設定。キャラごとに rules を書く。1 つのルールは「どの画素か(h 色相 / s 彩度 / v 明るさ の範囲)」と「どう変えるか」。
#   h = [始まり, 終わり](度。0〜360。始まり > 終わり なら 0 をまたぐ)  s, v = [始まり, 終わり](0〜1)
#   縁のなだらかさは feather = (色相の度, 彩度, 明るさ)
#   変え方:  dh = 色相を回す度数 / set_h = 色相をこの値にする / sat_mul = 彩度の倍率 / sat_min = 彩度の下限(暗い色ほど強く、tint_v より明るい色には効かない)
#            sat_set = 彩度をこの値へ近づける(白・灰色の服に色をつける)
#            val_mul = 明るさの倍率 / val_add = 明るさを足す
#   head: 顔まわり(髪)を守る範囲の調整。chin = あごより下をどれだけ守るか(顔の高さに対する比。長い髪は大きく)
# ---------------------------------------------------------------------------------------------------------------
COLORS = {
    # IMAI:暗いグレーのスーツ → ワイン色、ネクタイ(青)→ 金色
    'imai': {
        'sheet': 'imai_a_sheet', 'portrait': 'portrait_imai', 'gw': 0.75, 'chin': -0.17, 'head_k': 1.2, 'pchin': -0.05,
        'rules': [
            {'h': [215, 345], 's': [0.07, 0.6], 'v': [0.35, 0.95], 'feather': (12, 0.04, 0.08), 'set_h': 46, 'sat_mul': 3.2},
            {'h': [0, 360], 's': [0.0, 0.30], 'v': [0.0, 0.48], 'feather': (0, 0.10, 0.05), 'set_h': 350, 'sat_min': 0.55, 'tint_v': 0.72, 'val_mul': 1.4},
        ],
    },
    # ISHII_K:黄色いスーツ → 青、赤い手袋・ブーツ → 金色(白いマントはそのまま)
    'ishii': {
        'sheet': 'ishii_k_sheet', 'portrait': 'portrait_ishii_k', 'gw': 0.55, 'chin': -0.07, 'pchin': -0.1,
        'rules': [
            {'h': [30, 58], 's': [0.55, 1.0], 'v': [0.3, 1.0], 'feather': (5, 0.06, 0.1), 'dh': 178},
            {'h': [345, 16], 's': [0.55, 1.0], 'v': [0.25, 1.0], 'feather': (6, 0.06, 0.1), 'dh': 48, 'val_mul': 1.2},
        ],
    },
    # KIRA:紺のスーツ → 深い緑
    'kira': {
        'sheet': 'kira_sheet', 'portrait': 'portrait_kira', 'gw': 0.6, 'chin': -0.17, 'head_k': 1.0, 'pchin': 0.1,
        'rules': [
            {'h': [200, 300], 's': [0.10, 0.6], 'v': [0.0, 0.7], 'feather': (15, 0.05, 0.1), 'set_h': 150, 'sat_min': 0.5, 'tint_v': 0.7, 'val_mul': 1.5},
        ],
    },
    # KOSHIKA:ベージュのニット → 水色、黒いズボン → 紺
    'koshika': {
        'sheet': 'koshika_sheet', 'portrait': 'portrait_koshika', 'gw': 0.5, 'chin': 0.05, 'pchin': -0.05,
        'rules': [
            {'h': [16, 38], 's': [0.08, 0.295], 'v': [0.66, 0.84], 'feather': (3, 0.012, 0.02), 'dh': 180, 'sat_mul': 1.7},    # ニット(明るい所)
            {'h': [16, 38], 's': [0.18, 0.34], 'v': [0.36, 0.68], 'feather': (3, 0.015, 0.04), 'dh': 180, 'sat_mul': 1.3},    # ニット(影の所)
            {'h': [0, 360], 's': [0.0, 0.2], 'v': [0.0, 0.30], 'feather': (0, 0.05, 0.05), 'set_h': 222, 'sat_min': 0.45, 'tint_v': 0.35, 'val_mul': 1.3},
        ],
    },
    # MATSUZAKI:茶色のコート → 深いティールグリーン
    'matsuzaki': {
        'sheet': 'matsuzaki_sheet', 'portrait': 'portrait_matsuzaki', 'gw': 0.7, 'chin': -0.05, 'pchin': 0.3,
        'rules': [
            {'h': [6, 28], 's': [0.18, 0.55], 'v': [0.30, 0.50], 'feather': (4, 0.04, 0.05), 'set_h': 165, 'sat_mul': 1.5},
        ],
    },
    # NAKAGAWA:薄紫のシャツ → ミントグリーン、暗いズボン → 紺
    'nakagawa': {
        'sheet': 'nakagawa_design_sheet', 'portrait': 'nakagawa_design_portrait_pixel', 'gw': 0.6, 'chin': -0.24, 'pchin': 0.05, 'head': (545, 130, 245),
        'rules': [
            {'h': [225, 290], 's': [0.07, 0.45], 'v': [0.4, 1.0], 'feather': (10, 0.03, 0.05), 'dh': -105, 'sat_mul': 2.0},
            {'h': [0, 360], 's': [0.0, 0.25], 'v': [0.0, 0.34], 'feather': (0, 0.05, 0.05), 'set_h': 222, 'sat_min': 0.4, 'tint_v': 0.36, 'val_mul': 1.25},
        ],
    },
    # NAKANO:ジーンズ(紺)→ オリーブ、グレーのシャツ → 水色
    'nakano': {
        'sheet': 'nakano_striped_sheet', 'portrait': 'portrait_nakano', 'gw': 0.6, 'chin': -0.17, 'pchin': -0.1,
        'rules': [
            {'h': [205, 265], 's': [0.25, 0.7], 'v': [0.1, 0.6], 'feather': (8, 0.05, 0.06), 'dh': -150, 'sat_mul': 0.9},
            {'h': [0, 360], 's': [0.0, 0.10], 'v': [0.45, 0.95], 'feather': (0, 0.04, 0.05), 'set_h': 190, 'sat_set': 0.28},
        ],
    },
    # SASAKI:白い T シャツ(と白いくつ)→ 赤
    'sasaki': {
        'sheet': 'sasaki_sheet', 'portrait': 'portrait_sasaki', 'gw': 0.55, 'chin': -0.3, 'pchin': -0.1,
        'rules': [
            {'h': [0, 360], 's': [0.0, 0.12], 'v': [0.45, 1.0], 'feather': (0, 0.03, 0.05), 'set_h': 355, 'sat_set': 0.8},
        ],
    },
    # TAKAHASHI_K:水色のシャツ → ピンク、暗いズボン → 深いティール
    'takahashi': {
        'sheet': 'takahashi_k_sheet', 'portrait': 'portrait_takahashi_k', 'gw': 0.6, 'chin': -0.27, 'pchin': -0.1,
        'rules': [
            {'h': [215, 262], 's': [0.10, 0.55], 'v': [0.4, 1.0], 'feather': (8, 0.03, 0.05), 'dh': 118, 'sat_mul': 1.5},
            {'h': [240, 330], 's': [0.08, 0.35], 'v': [0.0, 0.32], 'feather': (10, 0.05, 0.05), 'set_h': 175, 'sat_min': 0.35, 'tint_v': 0.35, 'val_mul': 1.3},
        ],
    },
}

SKIN_H = (6, 50)


def smooth(x, a, b):
    """x が a のとき 0、b のとき 1 になめらかにつなぐ(a > b でも使える)。"""
    if a == b:
        return (x >= a).astype(np.float32)
    t = np.clip((x - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)


def window(x, lo, hi, fe):
    """lo〜hi の中で 1、外へ fe かけて 0 になる窓。"""
    if fe <= 0:
        return ((x >= lo) & (x <= hi)).astype(np.float32)
    return np.minimum(smooth(x, lo - fe, lo), smooth(x, hi + fe, hi))


def hue_window(h, h0, h1, fe):
    """色相(度)の窓。0 をまたぐ範囲、全周(0〜360)にも対応。"""
    if h1 - h0 >= 360 or (h0 <= 0 and h1 >= 360):
        return np.ones_like(h, dtype=np.float32)
    c = ((h0 + h1) / 2.0) if h0 <= h1 else (((h0 + h1 + 360) / 2.0) % 360)
    half = ((h1 - h0) / 2.0) if h0 <= h1 else (((h1 + 360 - h0)) / 2.0)
    d = np.abs(((h - c + 180) % 360) - 180)
    return smooth(d, half + fe, half) if fe > 0 else (d <= half).astype(np.float32)


def to_hsv(bgr):
    hsv = cv2.cvtColor(bgr.astype(np.float32) / 255.0, cv2.COLOR_BGR2HSV)
    return hsv[..., 0], hsv[..., 1], hsv[..., 2]


def from_hsv(h, s, v):
    hsv = np.stack([h % 360, np.clip(s, 0, 1), np.clip(v, 0, 1)], axis=-1).astype(np.float32)
    return np.clip(cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR) * 255.0 + 0.5, 0, 255).astype(np.uint8)


def circ_lerp(a, b, t):
    """色相(度)を、短いほうの向きで混ぜる。"""
    d = ((b - a + 180) % 360) - 180
    return a + d * t


def find_face(bgr, alpha, top_only=None):
    """顔の中心 (x, y) と半径 r を返す。肌色のかたまりのうち、一番太い所(中に入る一番大きい円)があるものを顔とする。
    腕や手が顔に触れていても、太さで決まる。見つからなければ None。"""
    h, s, v = to_hsv(bgr)
    skin = (hue_window(h, SKIN_H[0], SKIN_H[1], 4) * window(s, 0.16, 0.72, 0.03) * smooth(v, 0.42, 0.55)) > 0.5
    skin &= alpha > 128
    if top_only:                                                 # 顔は絵の上のほう(上から 40〜45%)にある。胸の高さの拳や腕を、顔と間違えない
        rows = np.where((alpha > 128).any(axis=1))[0]
        if len(rows):
            skin[int(rows.min() + top_only * (rows.max() - rows.min() + 1)):] = False
    m = cv2.morphologyEx(skin.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(m, connectivity=8)
    best = None
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < max(40, int(0.0008 * bgr.shape[0] * bgr.shape[1])):
            continue
        dt = cv2.distanceTransform((lab == i).astype(np.uint8), cv2.DIST_L2, 5)
        r = float(dt.max())
        ys_, xs_ = np.where(dt >= 0.78 * r)                      # かたまりの中で、太さが最大の 78% 以上の所のうち一番上(顔と腕・拳がつながっていても、肘や拳でなく顔になる)
        k = int(np.argmin(ys_)); y, x = int(ys_[k]), int(xs_[k])
        r = float(dt[y, x])
        if best is None or r > best[0] * 1.25 or (r > best[0] * 0.8 and y < best[2]):   # 太い所があるほうを顔に(同じくらいなら上のほう)
            best = (r, x, y)
    return None if best is None else (best[1], best[2], best[0])


def skin_near(bgr, alpha):
    """肌色(影の所も少し入れる)を 3 画素ふくらませたもの(0〜1)。あご・首を守るために使う。"""
    h, s, v = to_hsv(bgr)
    skin = (hue_window(h, SKIN_H[0], SKIN_H[1], 4) * window(s, 0.16, 0.72, 0.03) * smooth(v, 0.5, 0.58)) > 0.5
    skin &= alpha > 128
    return cv2.dilate(skin.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2).astype(np.float32)


def find_face_head(bgr, alpha, hh):
    """対戦用のコマ用。頭は絵の上端から 1 頭分(hh)の中にある。その中だけで肌色のかたまりを探して (検出した顔の中心, 予備の中心) を返す
    (胸の高さの拳・肘・髪の毛を顔と間違えない)。予備 = 「上端から 0.55 頭分下、頭のあたりの横の真ん中」。検出できなかったときは (予備, None)。"""
    rows = np.where((alpha > 128).any(axis=1))[0]
    top = int(rows.min())
    h, s, v = to_hsv(bgr)
    skin = (hue_window(h, SKIN_H[0], SKIN_H[1], 4) * window(s, 0.16, 0.72, 0.03) * smooth(v, 0.58, 0.66)) > 0.5   # 明るい肌色だけ(茶色い髪・服の影を入れない)
    skin &= alpha > 128
    skin[int(top + 1.0 * hh):] = False
    m = cv2.morphologyEx(skin.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(m, connectivity=8)
    best = None; found = None
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < max(20, int(0.0004 * bgr.shape[0] * bgr.shape[1])):
            continue
        dt = cv2.distanceTransform((lab == i).astype(np.uint8), cv2.DIST_L2, 5)
        r = float(dt.max())
        ys_, xs_ = np.where(dt >= 0.78 * r)
        k = int(np.argmin(ys_)); y, x = int(ys_[k]), int(xs_[k])
        r = float(dt[y, x])
        if best is None or r > best[0] * 1.25 or (r > best[0] * 0.8 and y < best[2]):
            best = (r, x, y)
    if best is not None:
        cy = best[2] + 0.62 * best[0]                            # 『一番太い所の上端』から、半径の 0.62 倍下 = 顔の中心
        if 0.25 <= (cy - top) / hh <= 0.95:
            found = (best[1], cy)
    band = (alpha[top:int(top + 0.7 * hh)] > 128).any(axis=0)
    xs = np.where(band)[0]
    prior = (float(xs.mean()), top + 0.55 * hh)
    return (found, prior) if found else (prior, None)


def face_guard(bgr, alpha, head_h, chin, fixed=None, gw=0.75):
    """顔のまわり = 髪を含む、塗り替えない範囲(0〜1)を返す。見つからなければ全部 0。
    head_h = 髪の先からあごまでの高さ(画素)。fixed = (中心x, 中心y) を渡すと顔さがしをしない。"""
    guard = np.zeros(alpha.shape, np.float32)
    c2 = None
    if fixed is not None:
        cx, cy = fixed
    else:
        c1, c2 = find_face_head(bgr, alpha, head_h)
        cx, cy = c1
    centers = [(cx, cy)]
    if fixed is None and c2 is not None and np.hypot(c2[0] - cx, c2[1] - cy) > 0.3 * head_h:
        centers.append(c2)                                       # 検出した顔が、頭のありそうな所と離れている(拳を上げている等)ときは、両方を守る
    for (ccx, ccy) in centers:
        x0, x1 = int(ccx - gw * head_h), int(ccx + gw * head_h)            # gw = 顔の中心から左右に守る幅(頭の高さに対する割合)
        y0, y1 = int(ccy - 0.8 * head_h), int(ccy + (0.45 + chin) * head_h)
        guard[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = 1.0
        if fixed is None:                                        # 四角の下端より下の、あご・首は、肌色の所だけ守る(肩の上・襟は塗る)
            y2 = int(ccy + 0.62 * head_h)
            sub = np.zeros(alpha.shape, np.float32)
            sub[max(0, y1):max(0, y2), max(0, x0):max(0, x1)] = 1.0
            guard = np.maximum(guard, sub * skin_near(bgr, alpha))
    return cv2.GaussianBlur(guard, (0, 0), max(1.0, 0.04 * head_h))


def recolor(bgr, alpha, cfg, head_h, fixed=None):
    """1 コマ(または 1 枚の絵)の服の色を塗り替える。head_h = 髪の先〜あごの高さ(画素)。
    ルールごとに『完全に塗り替えた絵』を作り、重みで元の絵と RGB のまま混ぜる(色相を途中まで回すと虹色の帯が出るため)。"""
    h, s, v = to_hsv(bgr)
    guard = face_guard(bgr, alpha, head_h, cfg.get('pchin', cfg.get('chin', 0.15)) if fixed is not None else cfg.get('chin', 0.15), fixed, 0.75 if fixed is not None else cfg.get('gw', 0.75))
    out = bgr.astype(np.float32)
    for r in cfg['rules']:
        fh, fs, fv = r.get('feather', (8, 0.05, 0.06))
        w = hue_window(h, r['h'][0], r['h'][1], fh) * window(s, r['s'][0], r['s'][1], fs) * window(v, r['v'][0], r['v'][1], fv)
        w = w * (1.0 - guard) * (alpha > 0)
        nh, ns, nv = h.copy(), s.copy(), v.copy()
        if 'dh' in r:
            nh = nh + r['dh']
        if 'set_h' in r:
            nh = np.full_like(nh, r['set_h'])
        if 'sat_mul' in r:
            ns = ns * r['sat_mul']
        if 'sat_min' in r:                                       # 暗い色ほど強く色を足す(明るい色は白いまま)
            k = smooth(v, r.get('tint_v', 0.7), 0.0)
            ns = ns + np.maximum(0, r['sat_min'] * k - ns)
        if 'sat_set' in r:                                       # 白・灰色の服に色をつける(彩度をこの値へ)
            ns = np.full_like(ns, r['sat_set'])
        if 'val_mul' in r:
            nv = nv * r['val_mul']
        if 'val_add' in r:
            nv = nv + r['val_add']
        full = from_hsv(nh, np.clip(ns, 0, 1), np.clip(nv, 0, 1)).astype(np.float32)
        out = out * (1 - w[..., None]) + full * w[..., None]
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def sheet_head_height(im, rects):
    """立っている姿(1 コマ目)の高さの約 22% = 頭の高さ(髪の先〜あご)。全コマで同じ縮尺なので、これを使い回す。"""
    x, y, w, h = rects[0]
    ys = np.where((im[y:y + h, x:x + w, 3] > 128).any(axis=1))[0]
    return 0.22 * float(ys.max() - ys.min() + 1)


def portrait_head(im, cfg):
    """立ち絵の頭 (中心x, 中心y, 高さ)。設定に head があればそれ。なければ顔を自動で見つけて、半径の 3.4 倍を頭の高さとする。"""
    if 'head' in cfg:
        return cfg['head']
    f = find_face(im[..., :3], im[..., 3], 0.45)
    if f is None:
        return (im.shape[1] // 2, im.shape[0] // 5, im.shape[0] * 0.3)
    return (f[0], f[1], cfg.get('head_k', 1.75) * 3.4 * f[2])


def recolor_image(path_in, path_out, cfg, rects=None):
    im = cv2.imread(path_in, cv2.IMREAD_UNCHANGED)
    out = im.copy()
    H, W = im.shape[:2]
    if rects is None:                                            # 立ち絵:頭の位置は設定から
        cx, cy, hh = portrait_head(im, cfg)
        out[..., :3] = recolor(im[..., :3], im[..., 3], cfg, hh, (cx, cy))
        cv2.imwrite(path_out, out)
        return im, out
    hh = sheet_head_height(im, rects)
    for x, y, w, h in rects:
        x2, y2 = min(W, x + w), min(H, y + h)
        sub = im[y:y2, x:x2]
        out[y:y2, x:x2, :3] = recolor(sub[..., :3], sub[..., 3], cfg, hh)
    cv2.imwrite(path_out, out)
    return im, out


def load_frames():
    """assets/*.data.js からコマの位置を読む(node が必要)。"""
    p = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'sheet_frames.json')
    subprocess.check_call(['node', os.path.join(ROOT, 'tools', 'make_2p_frames.js'), p], cwd=ROOT)
    return json.load(open(p, encoding='utf-8'))


def preview(name, cfg, frames, outdir):
    """元 / 2P を並べた見本(いろいろなポーズのコマ)。"""
    fr = frames[cfg['sheet']]
    src = os.path.join(ROOT, fr['image'])
    im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    rects = fr['rects']
    hh = sheet_head_height(im, rects)
    pick = [rects[i] for i in np.linspace(0, len(rects) - 1, 10).astype(int)]
    tiles = []
    for x, y, w, h in pick:
        sub = im[y:y + h, x:x + w]
        new = sub.copy()
        new[..., :3] = recolor(sub[..., :3], sub[..., 3], cfg, hh)
        pair = []
        for t in (sub, new):
            bg = np.zeros((h, w, 3), np.uint8)
            bg[:] = (120, 160, 120)
            a = t[..., 3:4].astype(np.float32) / 255.0
            pair.append((t[..., :3] * a + bg * (1 - a)).astype(np.uint8))
        tiles.append(np.concatenate(pair, axis=0))
    th = max(t.shape[0] for t in tiles)
    tiles = [cv2.copyMakeBorder(t, 0, th - t.shape[0], 0, 0, cv2.BORDER_CONSTANT, value=(120, 160, 120)) for t in tiles]
    row = np.concatenate(tiles, axis=1)
    cv2.imwrite(os.path.join(outdir, 'preview_%s.png' % name), cv2.resize(row, None, fx=0.45, fy=0.45, interpolation=cv2.INTER_AREA))
    pf = os.path.join(ASSETS, cfg['portrait'] + '.png')
    if os.path.exists(pf):
        p = cv2.imread(pf, cv2.IMREAD_UNCHANGED)
        q = p.copy()
        cx, cy, ph = portrait_head(p, cfg)
        q[..., :3] = recolor(p[..., :3], p[..., 3], cfg, ph, (cx, cy))
        side = []
        for t in (p, q):
            bg = np.zeros(t.shape[:2] + (3,), np.uint8)
            bg[:] = (120, 160, 120)
            a = t[..., 3:4].astype(np.float32) / 255.0
            side.append((t[..., :3] * a + bg * (1 - a)).astype(np.uint8))
        cv2.imwrite(os.path.join(outdir, 'preview_%s_portrait.png' % name), cv2.resize(np.concatenate(side, axis=1), None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA))


def main():
    args = sys.argv[1:]
    prev = '--preview' in args
    names = [a for a in args if not a.startswith('--')] or list(COLORS)
    frames = load_frames()
    outdir = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'make_2p_preview')
    os.makedirs(outdir, exist_ok=True)
    for name in names:
        cfg = COLORS[name]
        if prev:
            preview(name, cfg, frames, outdir)
            print('見本:', name)
            continue
        fr = frames[cfg['sheet']]
        src = os.path.join(ROOT, fr['image'])
        dst = src[:-4].replace('_1p', '') + '_2p.png'
        recolor_image(src, dst, cfg, fr['rects'])
        print('書いた:', os.path.relpath(dst, ROOT))
        pf = os.path.join(ASSETS, cfg['portrait'] + '.png')
        if os.path.exists(pf):
            recolor_image(pf, pf[:-4] + '_2p.png', cfg)
            print('書いた:', os.path.relpath(pf[:-4] + '_2p.png', ROOT))
    if prev:
        print('見本の場所:', outdir)


if __name__ == '__main__':
    main()
