#!/usr/bin/env python3
"""Détoure une planche d'autocollants peints (Gemini, fond blanc uni) en une image .webp par case.

Usage : python3 tools/cutout.py PLANCHE.png COLONNES LIGNES DOSSIER nom1 nom2 … [--max 320] [--holes panier,seau]
Les noms suivent l'ordre de la planche (gauche → droite, haut → bas) ; « - » saute une case.
Le fond = le blanc relié aux bords (remplissage), donc un sujet blanc (mouton, œuf, cygne) reste
plein tant que son contour est fermé. Chaque morceau va à la case qui contient son centre.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def opt(k, d):
    if k not in sys.argv: return d
    i = sys.argv.index(k); v = sys.argv[i + 1]; del sys.argv[i:i + 2]; return v
mx = int(opt('--max', 320))
holes = set(opt('--holes', '').split(','))   # sujets dont les trous fermés sont du fond (anse d'un panier, d'un seau)
args = sys.argv[1:]
src, cols, rows, out, names = args[0], int(args[1]), int(args[2]), args[3], args[4:]
os.makedirs(out, exist_ok=True)

im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(int)
H, W = a.shape[:2]
white = (a.min(2) >= 236) & (a.max(2) - a.min(2) <= 14)
# remplissage depuis le bord (cadre blanc de 2 px ajouté pour que tout le pourtour soit relié)
m = Image.fromarray(np.pad(white, 2, constant_values=True).astype(np.uint8) * 255).copy()   # copie : une image tirée de numpy est en lecture seule
ImageDraw.floodfill(m, (0, 0), 128)
bg = (np.asarray(m)[2:-2, 2:-2] == 128)
fg = ~bg

# morceaux (sur une grille réduite /4) → case de leur centre
s = 4
small = fg[::s, ::s]
h, w = small.shape
lab = np.zeros((h, w), int); n = 0; cells = {}
for y0 in range(h):
    for x0 in range(w):
        if not small[y0, x0] or lab[y0, x0]: continue
        n += 1; stack = [(y0, x0)]; lab[y0, x0] = n; pts = []
        while stack:
            y, x = stack.pop(); pts.append((y, x))
            for dy, dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
                yy, xx = y+dy, x+dx
                if 0 <= yy < h and 0 <= xx < w and small[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; stack.append((yy, xx))
        if len(pts) < 6: continue                     # poussière
        ys, xs = zip(*pts)
        c = (int(np.mean(xs) * s * cols / W), int(np.mean(ys) * s * rows / H))
        cells.setdefault(c, []).append(n)

alpha_full = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))
k = 0
for r in range(rows):
    for c in range(cols):
        name = names[k] if k < len(names) else None; k += 1
        if not name or name == '-': continue
        ids = cells.get((c, r))
        if not ids: print('VIDE', name); continue
        sel = np.isin(lab, ids)
        ys, xs = np.nonzero(sel)
        x0, x1, y0, y1 = xs.min()*s - 6, (xs.max()+1)*s + 6, ys.min()*s - 6, (ys.max()+1)*s + 6
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
        # alpha limité aux morceaux de cette case (un voisin qui déborde dans le cadre n'est pas pris)
        keep = Image.fromarray((np.kron(sel, np.ones((s, s)))[:H, :W] * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))
        alpha = np.minimum(np.asarray(alpha_full), np.asarray(keep))
        if name in holes:
            # trous fermés (intérieur d'une anse) : le blanc pur de la case qui n'est pas relié au bord.
            # Seulement sur demande : un œuf ou un cygne a aussi du blanc enfermé, qui doit rester.
            pure = (a.min(2) >= 248) & (a.max(2) - a.min(2) <= 8) & (alpha > 0)
            hm = Image.fromarray(np.where(pure, 255, 0).astype(np.uint8)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(9))
            alpha = np.where(np.asarray(hm) > 0, 0, alpha).astype(np.uint8)
        alpha = Image.fromarray(alpha)
        rgba = im.copy(); rgba.putalpha(alpha)
        spr = rgba.crop((x0, y0, x1, y1)); spr.thumbnail((mx, mx), Image.LANCZOS)
        spr.save(os.path.join(out, name + '.webp'), quality=88, method=6)
        print(name, spr.size)
