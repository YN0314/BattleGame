#!/usr/bin/env python3
"""写真を、格闘ゲームのステージらしいドット絵の背景にする(BRAVE ROOM 用)。
使い方: python tools/make_stage_pixel.py 写真 assets/stage_xxx.png [--dots 2] [--colors 40] [--crop-top 0.2] [--floor 170]
  1) 画面比 412:224 に切り出し、ゲーム1単位 = --dots ドットにする(既定 2 = 824x448、拡大後 1ドット = 2px。1 にすると 4px の太いドット)
  2) 縁を残して平らに塗り、色数を減らす(グラデーションだけ軽い網点)
  3) 物の輪郭に、暗い側へ1ドットの濃い線
  4) 床(--floor の行より下)は、写真の机やいすを消して、端から端まで何もない床を描き直す
     (遠近のついたタイル・床の奥の影・手前ほど明るい)。キャラの足元は 192 行目
  5) 1648x896 に最近傍で拡大
  写真の位置(切り出し・床の行)は braveroom.jpg(1920x1440)に合わせた値。ほかの写真では直すこと。
"""
import sys
import cv2
import numpy as np

TW, TH = 1648, 896
D = 2 if '--dots' not in sys.argv else int(sys.argv[sys.argv.index('--dots') + 1])
W, H = 412 * D, 224 * D


def opt(n, d):
    return float(sys.argv[sys.argv.index(n) + 1]) if n in sys.argv else d


src, dst = sys.argv[1], sys.argv[2]
top = opt('--crop-top', 0.2)
K = int(opt('--colors', 40))
FLOOR = int(opt('--floor', 170)) * D

im = cv2.imread(src)
ih, iw = im.shape[:2]
ch = iw * TH / TW
y0 = int(min(ih - ch, ih * top)); im = im[y0:y0 + int(round(ch))]

# ---- 平らに塗る(作業サイズ 824x448) ----
im = cv2.resize(im, (W * 2, H * 2), interpolation=cv2.INTER_AREA)
for _ in range(3):
    im = cv2.bilateralFilter(im, 7, 35, 6)
im = cv2.pyrMeanShiftFiltering(im, 6, 26)

# ---- 色: 白い壁を白に、鮮やかに、メリハリ ----
f = im.astype(np.float32)
wall = f[int(H * 2 * 0.3):int(H * 2 * 0.5), int(W * 2 * 0.42):int(W * 2 * 0.62)].reshape(-1, 3).mean(0)
f *= (wall.mean() / wall)[None, None, :]
f = np.clip(f, 0, 255).astype(np.uint8)
hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV).astype(np.float32)
hsv[..., 1] = np.clip(hsv[..., 1] * 1.8, 0, 255)
v = hsv[..., 2] / 255
v = np.clip((v ** 0.82 - 0.5) * 1.3 + 0.55, 0, 1)
hsv[..., 2] = v * 255
im = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
# 白い壁と天井の縁(木の帯)は、まだらを消してなめらかな面にする(位置はこの写真用。作業サイズの座標)
hsv_w = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
smooth = cv2.GaussianBlur(im, (0, 0), 24 * D)
for (x0_, y0_, x1_, y1_, cond) in (
        (196 * D, 66 * D, 540 * D, 264 * D, lambda h: (h[..., 1] < 45) & (h[..., 2] > 150)),     # 奥の白い壁(ウォーターサーバーより左)
        (540 * D, 66 * D, 690 * D, 156 * D, lambda h: (h[..., 1] < 45) & (h[..., 2] > 150)),     # 同じく、サーバーとバイクより上
        (40 * D, 34 * D, 820 * D, 72 * D, lambda h: h[..., 2] < 200)):                           # 天井の縁の帯
    reg = np.zeros(im.shape[:2], bool); reg[y0_:y1_, x0_:x1_] = True
    msk = reg & cond(hsv_w)
    msk = cv2.morphologyEx(msk.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    im[msk] = smooth[msk]
gray_work = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)

# ---- ドットに ----
small = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
Z = small[:FLOOR].reshape(-1, 3).astype(np.float32)
crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.3)
_, _, pal = cv2.kmeans(Z, K, None, crit, 5, cv2.KMEANS_PP_CENTERS)
bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16 - 0.47
Bm = np.tile(bayer, (H // 4 + 1, W // 4 + 1))[:H, :W]
sf = small.astype(np.float32) + (Bm * 10)[..., None]
q = pal[((sf[:, :, None, :] - pal[None, None]) ** 2).sum(-1).argmin(-1)].astype(np.uint8)

# ---- 輪郭線 ----
e = cv2.Canny(cv2.GaussianBlur(gray_work, (0, 0), 1.0), 40, 100)
e = cv2.resize(cv2.dilate(e, np.ones((2, 2), np.uint8)), (W, H), interpolation=cv2.INTER_AREA) > 70
lq = cv2.cvtColor(q, cv2.COLOR_BGR2GRAY).astype(np.int16)
k3 = np.ones((3, 3), np.uint8)
qmax = cv2.dilate(lq.astype(np.uint8), k3).astype(np.int16)
qmin = cv2.erode(lq.astype(np.uint8), k3).astype(np.int16)
e |= (qmax - lq) > 55
line = e & (lq < (qmin + qmax) / 2 + 4)
out = q.astype(np.float32)
INK = np.array([38, 24, 28], np.float32)     # 輪郭の色(こげ茶寄りの黒。BGR)
out[line] = out[line] * 0.2 + INK * 0.8
out = out.astype(np.uint8)

# ---- 床を描き直す(FLOOR 行より下) ----
VX, VY = W / 2, 40.0 * D                     # 消失点
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
depth = 1.0 / np.maximum(yy - VY, 1)     # 奥ほど大きい
u = (xx - VX) * depth                    # 横方向のタイル座標(遠近つき)
z = depth                                 # 奥行き方向
TU, TZ = 0.32, 0.0019 / D                    # タイルの大きさ
iu = np.floor(u / TU); iz = np.floor((1 / z) / (1 / TZ) * 0 + (yy - VY) * 0)  # placeholder
# 奥行き方向は 1/depth の等間隔ではなく depth の等間隔で切る
iz = np.floor(z / TZ)
check = ((iu + iz) % 2 == 0)
base_far = np.array([112, 112, 116], np.float32)     # 奥(BGR。少し青みの灰色)
base_near = np.array([150, 152, 156], np.float32)    # 手前
t = np.clip((yy - FLOOR) / (H - FLOOR), 0, 1)[..., None]
col = base_far * (1 - t) + base_near * t
col = col + np.where(check[..., None], 10, -8)
# タイルの目地(1ドットの線)
fu = (u / TU) % 1; fz = (z / TZ) % 1
du = np.abs(TU / (depth + 1e-6)) * 0 + 1
seam_u = (fu < 0.5 * D * depth / TU) | (fu > 1 - 0.5 * D * depth / TU)
iz_next = np.floor(depth[:-1 if False else None] / TZ)
seam_z = np.zeros_like(check)
seam_z[1:] = np.floor(z[1:] / TZ) != np.floor(z[:-1] / TZ)
if D > 1:
    seam_z = cv2.dilate(seam_z.astype(np.uint8), np.ones((D, 1), np.uint8)) > 0
seam = seam_u | seam_z
col = np.where(seam[..., None], col * 0.82, col)
# 網点で色の段差をなじませる
col = col + (Bm * 10)[..., None]
col = np.round(col / 6) * 6
floor = np.clip(col, 0, 255).astype(np.uint8)
m = yy >= FLOOR
out[m] = floor[m]
# 床の奥の縁: 1ドットの明るい縁(写真の木の床との境目)+ その下に影
# 床の線で切れる机などは、前の面(厚み3ドット)を描いて「奥に置いてある」ように見せる
hsv_o = cv2.cvtColor(out, cv2.COLOR_BGR2HSV)
edge_row = hsv_o[FLOOR - 3 * D - 1]
light = edge_row[:, 2] > 150
for r, a in [(FLOOR - i - 1, 0.3 if i < D else (0.66 if i < 2 * D else 0.78)) for i in range(3 * D)]:
    out[r][light] = (out[FLOOR - 3 * D - 1][light].astype(np.float32) * a).astype(np.uint8)
for i in range(D):
    out[FLOOR - 1 - i][~light] = (out[FLOOR - 1 - i][~light].astype(np.float32) * 0.45).astype(np.uint8)
for i, a in enumerate(np.repeat([0.55, 0.7, 0.82, 0.92], D)):
    out[FLOOR + i] = (out[FLOOR + i].astype(np.float32) * a).astype(np.uint8)

out = cv2.resize(out, (TW, TH), interpolation=cv2.INTER_NEAREST)
cv2.imwrite(dst, out)
print('saved', dst)
