#!/usr/bin/env python3
# スプライトシートを、コマごとに 2 倍の細かさへ拡大する(超解像 EDSR x2。OpenCV の dnn_superres)。 設計書 11b.81
#   使い方: python upscale_sheet.py 入力.png 出力.png --cell 160 --model EDSR_x2.pb [--only 0,1,2]
#   - コマ(cell×cell の正方形)ごとに処理する(コマの境目に絵がにじまない)。完全に透明なコマはそのまま空にする
#   - 色: 透明な所を近くの色で埋めてから拡大(縁が黒ずまない)。 アルファ: 3次補間で拡大し、縁だけ少しくっきりさせる
import argparse, sys, time
import cv2
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--cell', type=int, default=160)
ap.add_argument('--model', required=True)
ap.add_argument('--pad', type=int, default=8)
ap.add_argument('--only', default='')
ap.add_argument('--sharpen', type=float, default=0.8, help='拡大のあとの輪郭の強調(アンシャープマスク、半径1.0)。0 で無し')
a = ap.parse_args()

im = cv2.imread(a.src, cv2.IMREAD_UNCHANGED)
if im is None or im.shape[2] != 4: sys.exit('RGBA の画像が必要です')
H, W = im.shape[:2]; C = a.cell
assert W % C == 0 and H % C == 0, 'コマの大きさで割り切れません'
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(a.model); sr.setModel('edsr', 2)
out = np.zeros((H * 2, W * 2, 4), np.uint8)
only = set(int(x) for x in a.only.split(',') if x != '')
cols, rows = W // C, H // C
t0 = time.time(); n = 0
for r in range(rows):
    for c in range(cols):
        idx = r * cols + c
        if only and idx not in only: continue
        cell = im[r * C:(r + 1) * C, c * C:(c + 1) * C]
        if cell[:, :, 3].max() == 0: continue
        p = a.pad
        cp = cv2.copyMakeBorder(cell, p, p, p, p, cv2.BORDER_REPLICATE)
        alpha = cp[:, :, 3]
        rgb = np.ascontiguousarray(cp[:, :, :3])
        hole = (alpha < 8).astype(np.uint8) * 255
        rgb = cv2.inpaint(rgb, hole, 3, cv2.INPAINT_TELEA)             # 透明な所を、近くの色で埋める
        big = sr.upsample(rgb)                                          # 2 倍(超解像)
        a2 = cv2.resize(alpha, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
        a2 = np.clip((a2 - 0.5) * 1.5 + 0.5, 0, 1)                      # 縁を少しくっきり(にじみを減らす)
        res = np.dstack([big, (a2 * 255).astype(np.uint8)])
        res = res[2 * p:2 * p + 2 * C, 2 * p:2 * p + 2 * C]
        out[r * 2 * C:(r + 1) * 2 * C, c * 2 * C:(c + 1) * 2 * C] = res
        n += 1
        print('cell %d (%d,%d) done  %.0fs' % (idx, c, r, time.time() - t0), flush=True)
if a.sharpen > 0:                                                       # 拡大でやわらいだ輪郭を、少しだけくっきりさせる
    rgb = out[:, :, :3].astype(np.float32)
    out[:, :, :3] = np.clip(rgb + (rgb - cv2.GaussianBlur(rgb, (0, 0), 1.0)) * a.sharpen, 0, 255).astype(np.uint8)
out[out[:, :, 3] == 0, :3] = 0                                          # 見えない所の色は 0 に(ファイルが小さくなる)
cv2.imwrite(a.dst, out, [cv2.IMWRITE_PNG_COMPRESSION, 9])
print('wrote', a.dst, out.shape, 'cells', n, flush=True)
