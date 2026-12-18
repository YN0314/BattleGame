#!/usr/bin/env python3
# 選択画面・VS画面の立ち絵(assets/portrait_<キャラ>.png)を、元絵(docs/*-concepts の画像)から作る(設計書 11b.78)。
#   使い方: python tools/make_select_portraits.py            (プロジェクトのフォルダで。要 opencv-python と numpy)
#   元絵の背景(ほぼ単色)を透明にし、「頭の高さ245・頭の中心(301,130)」になるよう 584×720 に切り出す。
#   これは NAKAGAWA の専用立ち絵(assets/nakagawa_design_portrait_pixel.png の bust [244,0,584,720]、head [545,130,245])と同じ寸法で、
#   js/data/palettes.js の portrait(bust [0,0,584,720] / face [165,4,308,445] / head [301,130,245])とそろえてある。
import os, sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# キャラ: (元絵, 頭の [中心x, 中心y, 髪の先〜あごの高さ](元絵のドット), 背景のすき間を消すしきい値[あれば])
CHARS = {
    'imai':        ('docs/imai-concepts/imai-a-photo.png',                                (540, 316, 215), 30),
    'kira':        ('docs/kira-concepts/kira-c-battle-idle-illustration.png',             (480, 148, 227), None),
    'koshika':     ('docs/koshika-concepts/koshika-a-forward-step-illustration.png',      (495, 130, 210), None),
    'matsuzaki':   ('docs/matsuzaki-concepts/matsuzaki-c-coat-step.png',                  (485, 137, 225), 16),
    'nakano':      ('docs/nakano-concepts/nakano-a-striped-shirt-illustration-v2.png',    (490, 133, 223), None),
    'sasaki':      ('docs/sasaki-concepts/sasaki-a-white.png',                            (465, 118, 207), None),
    'takahashi_k': ('docs/takahashi-concepts/takahashi-a-photo.png',                      (657, 175, 225), None),
    'ishii_k':     ('docs/ishii-concepts/ishii-a-photo.png',                              (543, 190, 250), None),
}
OW, OH, HH, HCX, HCY = 584, 720, 245, 301, 130


def cut(bgr):
    """四辺から色のほぼ同じ所をたどって背景を透明に(一番大きいかたまりだけを残す)。"""
    h, w = bgr.shape[:2]
    mask = np.zeros((h + 2, w + 2), np.uint8)
    work = bgr.copy()
    tol = (22, 22, 22)
    seeds = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2),
             (w // 4, 0), (3 * w // 4, 0), (0, h // 4), (w - 1, h // 4), (0, 3 * h // 4), (w - 1, 3 * h // 4)]
    for p in seeds:
        cv2.floodFill(work, mask, p, (0, 0, 0), tol, tol, 4 | cv2.FLOODFILL_FIXED_RANGE | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
    fg = ((mask[1:-1, 1:-1] == 0).astype(np.uint8)) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    fg = ((lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])) * 255).astype(np.uint8)
    inv = 255 - fg
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n2):                                   # 絵の中の小さな穴を埋める
        if st2[i, cv2.CC_STAT_AREA] < 4000:
            fg[lab2 == i] = 255
    return fg


def clear_pockets(bgr, fg, th, big):
    """輪郭の外に残った、背景と同じ色のすき間(腕と体の間、髪のすき間)を消す。"""
    bgcol = np.median(np.concatenate([bgr[0], bgr[-1], bgr[:, 0], bgr[:, -1]]).astype(np.float32), axis=0)
    like = ((np.abs(bgr.astype(np.float32) - bgcol).max(axis=2) < th) & (fg > 0)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(like, connectivity=4)
    near = cv2.dilate((fg == 0).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=400 if big else 45) > 0
    lo, hi = (250, 80000) if big else (0, 9000)
    for i in range(1, n):
        if lo <= st[i, cv2.CC_STAT_AREA] < hi and (((lab == i) & near).any()):
            fg[lab == i] = 0
    return fg


def build(name):
    src, (cx, cy, hh), th = CHARS[name]
    bgr = cv2.imread(os.path.join(ROOT, src), cv2.IMREAD_COLOR)
    if bgr is None:
        raise SystemExit('元絵が読めません: ' + src)
    fg = cut(bgr)
    if th:
        fg = clear_pockets(bgr, fg, th, name == 'imai')
    fg = cv2.erode(fg, np.ones((3, 3), np.uint8), iterations=2)          # 背景色のにじみを落とす
    s = HH / hh
    M = np.array([[s, 0, -(cx - HCX / s) * s], [0, s, -(cy - HCY / s) * s]], np.float32)
    a = fg.astype(np.float32) / 255
    pm = np.dstack([bgr.astype(np.float32) * a[:, :, None], a])          # 透明の縁が黒ずまないよう、アルファを掛けた色で拡大する
    out = cv2.warpAffine(pm, M, (OW, OH), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    oa = np.clip(out[:, :, 3], 0, 1)
    col = np.where(oa[:, :, None] > 1e-3, out[:, :, :3] / np.maximum(oa[:, :, None], 1e-3), 0)
    oa = cv2.GaussianBlur(oa, (0, 0), 0.6)
    return np.dstack([np.clip(col, 0, 255), np.clip(oa * 255, 0, 255)]).astype(np.uint8)


if __name__ == '__main__':
    names = sys.argv[1:] or list(CHARS)
    for n in names:
        path = os.path.join(ROOT, 'assets', 'portrait_%s.png' % n)
        cv2.imwrite(path, build(n), [cv2.IMWRITE_PNG_COMPRESSION, 6])
        print('wrote', path)
