#!/usr/bin/env python3
"""
DORSAL · Derivar primary_colors desde las imágenes del catálogo
================================================================

Calcula los 1–3 colores dominantes de cada camiseta y los guarda en
jersey.primary_colors como nombres canónicos (ej. ['red','white']).

Recorta el fondo de estudio (blanco/gris) antes de muestrear, así un fondo
claro no se cuenta como color de la camiseta — y una camiseta blanca igual
se detecta como 'white'.

USO
---
1) Validación (NO escribe en la base) — genera un preview HTML con miniaturas:
       python primary_colors.py
       python primary_colors.py --sample 80      # tamaño de la muestra

2) Procesar TODO en seco (CSV + HTML completos, sin escribir):
       python primary_colors.py --all

3) Aplicar a la base (escribe primary_colors en las 1.858):
       python primary_colors.py --apply

Variables de entorno (.env o exportadas):
    SUPABASE_URL          = https://mcgkaezgvhgnogkiuhjq.supabase.co
    SUPABASE_SERVICE_KEY  = <service_role key>   (la 'service_role', no la anon)

Dependencias:
    pip install supabase requests pillow numpy scikit-learn python-dotenv
"""

import os, sys, csv, argparse, urllib.parse, io, random
from datetime import datetime, timezone

import requests
import numpy as np
from PIL import Image
from sklearn.cluster import KMeans

try:
    from dotenv import load_dotenv, find_dotenv
    load_dotenv(find_dotenv(usecwd=True))   # busca .env desde el cwd hacia arriba
except Exception:
    pass
from supabase import create_client

def _first_env(*names):
    for n in names:
        v = os.environ.get(n)
        if v:
            return v
    return None

# ----------------------------------------------------------------------------
# Config
# ----------------------------------------------------------------------------
SUPABASE_URL = _first_env(
    "SUPABASE_URL", "VITE_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_PROJECT_URL"
) or "https://mcgkaezgvhgnogkiuhjq.supabase.co"

# Key con permiso de ESCRITURA (service_role). Necesaria solo para --apply.
SERVICE_KEY = _first_env(
    "SUPABASE_SERVICE_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SERVICE_ROLE",
    "SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY"
)
# Cualquier key sirve para LEER el catálogo (jersey es de lectura pública) -> dry-run.
READ_KEY = SERVICE_KEY or _first_env(
    "SUPABASE_ANON_KEY", "VITE_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_KEY"
)
BUCKET       = "jersey-images"

MAX_COLORS      = 3      # máximo de nombres por camiseta
MIN_SHARE       = 0.08   # un color secundario necesita >=8% del área para contar
K_CLUSTERS      = 5      # clusters de k-means sobre el primer plano
RESIZE_TO       = 200    # se trabaja en miniatura para velocidad
BG_DELTA_E      = 12.0   # umbral de "esto es fondo" (distancia de color al fondo)

# Paleta canónica cerrada -> color de referencia (RGB)
PALETTE = {
    "red":      (200, 20, 20),
    "blue":     (31, 79, 176),
    "sky blue": (79, 166, 224),
    "navy":     (20, 35, 63),
    "white":    (242, 242, 242),
    "black":    (26, 26, 26),
    "yellow":   (242, 209, 30),
    "gold":     (201, 162, 39),
    "green":    (30, 138, 60),
    "orange":   (232, 116, 30),
    "maroon":   (110, 26, 42),
    "purple":   (106, 46, 143),
    "pink":     (232, 127, 176),
    "gray":     (138, 138, 138),
}

# ----------------------------------------------------------------------------
# Color: sRGB -> Lab (vectorizado) para nombrar y medir distancias bien
# ----------------------------------------------------------------------------
def srgb_to_lab(rgb):
    """rgb: array (...,3) en 0..255 -> Lab (...,3)."""
    rgb = np.asarray(rgb, dtype=np.float64) / 255.0
    m = rgb > 0.04045
    rgb = np.where(m, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
    x = rgb[..., 0]*0.4124 + rgb[..., 1]*0.3576 + rgb[..., 2]*0.1805
    y = rgb[..., 0]*0.2126 + rgb[..., 1]*0.7152 + rgb[..., 2]*0.0722
    z = rgb[..., 0]*0.0193 + rgb[..., 1]*0.1192 + rgb[..., 2]*0.9505
    xyz = np.stack([x/0.95047, y/1.0, z/1.08883], axis=-1)
    m2 = xyz > 0.008856
    f = np.where(m2, np.cbrt(xyz), 7.787*xyz + 16/116)
    L = 116*f[..., 1] - 16
    a = 500*(f[..., 0] - f[..., 1])
    b = 200*(f[..., 1] - f[..., 2])
    return np.stack([L, a, b], axis=-1)

PALETTE_NAMES = list(PALETTE.keys())

# Anclas para NOMBRAR (pueden ser varias por color). El azul royal de Everton/
# Brighton caía lejos de mi 'blue' brillante y lo pescaba 'purple'; agrego anclas
# de azul royal/oscuro -> 'blue' para corregirlo.
COLOR_ANCHORS = [
    ((200, 20, 20),  "red"),   ((150, 28, 32),  "red"),
    ((31, 79, 176),  "blue"),  ((22, 45, 125),  "blue"),  ((40, 66, 150), "blue"),
    ((79, 166, 224), "sky blue"),
    ((20, 35, 63),   "navy"),
    ((242, 242, 242),"white"),
    ((26, 26, 26),   "black"),
    ((242, 209, 30), "yellow"),
    ((201, 162, 39), "gold"),
    ((30, 138, 60),  "green"),
    ((232, 116, 30), "orange"),
    ((110, 26, 42),  "maroon"),
    ((106, 46, 143), "purple"),
    ((232, 127, 176),"pink"),
    ((138, 138, 138),"gray"),
]
ANCHOR_LAB   = srgb_to_lab(np.array([a[0] for a in COLOR_ANCHORS]))
ANCHOR_NAMES = [a[1] for a in COLOR_ANCHORS]

def nearest_name(rgb):
    lab = srgb_to_lab(np.array(rgb))
    d = np.linalg.norm(ANCHOR_LAB - lab, axis=1)
    return ANCHOR_NAMES[int(np.argmin(d))]

# ----------------------------------------------------------------------------
# Quitar fondo: flood-fill desde los bordes contra el color de las esquinas
# ----------------------------------------------------------------------------
def foreground_mask(rgb):
    h, w, _ = rgb.shape
    lab = srgb_to_lab(rgb)
    # color de fondo = promedio de parches en las 4 esquinas
    c = 6
    corners = np.concatenate([
        rgb[:c, :c].reshape(-1, 3), rgb[:c, -c:].reshape(-1, 3),
        rgb[-c:, :c].reshape(-1, 3), rgb[-c:, -c:].reshape(-1, 3),
    ])
    bg_lab = srgb_to_lab(corners.mean(axis=0))
    close = np.linalg.norm(lab - bg_lab, axis=2) < BG_DELTA_E  # parecido al fondo

    bg = np.zeros((h, w), bool)
    from collections import deque
    dq = deque()
    for i in range(h):
        for j in (0, w-1):
            if close[i, j] and not bg[i, j]:
                bg[i, j] = True; dq.append((i, j))
    for j in range(w):
        for i in (0, h-1):
            if close[i, j] and not bg[i, j]:
                bg[i, j] = True; dq.append((i, j))
    while dq:
        i, j = dq.popleft()
        for di, dj in ((1,0),(-1,0),(0,1),(0,-1)):
            ni, nj = i+di, j+dj
            if 0 <= ni < h and 0 <= nj < w and close[ni, nj] and not bg[ni, nj]:
                bg[ni, nj] = True; dq.append((ni, nj))

    fg = ~bg
    # Erosionar el contorno: el anillo antialias entre camiseta y fondo es grisáceo
    # y ensucia el muestreo. Quitamos ~2 px del borde del primer plano.
    for _ in range(2):
        e = fg.copy()
        e[1:, :]  &= fg[:-1, :]
        e[:-1, :] &= fg[1:, :]
        e[:, 1:]  &= fg[:, :-1]
        e[:, :-1] &= fg[:, 1:]
        fg = e
    if fg.mean() < 0.03:        # segmentación falló -> usar todo
        fg = np.ones((h, w), bool)
    return fg

# ----------------------------------------------------------------------------
# Colores dominantes de una imagen
# ----------------------------------------------------------------------------
def dominant_colors(img):
    img = img.convert("RGB")
    img.thumbnail((RESIZE_TO, RESIZE_TO))
    rgb = np.asarray(img)
    fg = foreground_mask(rgb)
    px = rgb[fg].astype(np.float64)
    if len(px) < 20:
        return []
    k = min(K_CLUSTERS, len(np.unique(px.astype(np.uint8).reshape(-1,3), axis=0)))
    k = max(1, k)
    km = KMeans(n_clusters=k, n_init=10, random_state=0).fit(px)
    counts = np.bincount(km.labels_, minlength=k).astype(float)
    shares = counts / counts.sum()
    order = np.argsort(-shares)

    names = []
    NEUTRAL_MIN = 0.20   # gris/plata como secundario necesita más presencia (suele ser sombra)
    for idx in order:
        name = nearest_name(km.cluster_centers_[idx])
        share = shares[idx]
        if name in names:                       # fusiona clusters del mismo nombre
            continue
        if names:                               # secundarios
            thr = NEUTRAL_MIN if name == "gray" else MIN_SHARE
            if share < thr:
                continue
        names.append(name)
        if len(names) >= MAX_COLORS:
            break
    return names

# ----------------------------------------------------------------------------
# Datos
# ----------------------------------------------------------------------------
def public_url(path):
    quoted = urllib.parse.quote(path, safe="/")
    return f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{quoted}"

def fetch_all(client, table, columns, eq=None):
    rows, start, page = [], 0, 1000
    while True:
        q = client.table(table).select(columns)
        if eq:
            for col, val in eq.items():
                q = q.eq(col, val)
        data = q.range(start, start + page - 1).execute().data
        rows += data
        if len(data) < page:
            break
        start += page
    return rows

def load_targets(client, only_missing=True):
    jerseys = fetch_all(client, "jersey", "id, club, season, kit_type, primary_colors")
    images  = fetch_all(client, "jersey_image", "jersey_id, storage_path", eq={"is_primary": True})
    img_by_jersey = {r["jersey_id"]: r["storage_path"] for r in images}
    out = []
    for j in jerseys:
        pc = j.get("primary_colors")
        if only_missing and pc:            # ya tiene colores -> saltar
            continue
        path = img_by_jersey.get(j["id"])
        if not path:                       # sin imagen -> no se puede
            continue
        out.append({**j, "path": path})
    return out

# ----------------------------------------------------------------------------
# Preview HTML
# ----------------------------------------------------------------------------
def swatch(name):
    r, g, b = PALETTE[name]
    return f'<span style="display:inline-block;width:14px;height:14px;border-radius:3px;border:1px solid #0003;background:rgb({r},{g},{b});vertical-align:middle"></span> {name}'

def write_preview(results, fname="primary_colors_preview.html"):
    cards = []
    for r in results:
        chips = " &nbsp; ".join(swatch(n) for n in r["colors"]) or "<i>sin resultado</i>"
        cards.append(f"""
        <div style="border:1px solid #ddd;border-radius:10px;padding:10px;width:200px">
          <img src="{public_url(r['path'])}" style="width:100%;aspect-ratio:1;object-fit:contain;background:#f6f6f4;border-radius:6px"
               onerror="this.outerHTML='&lt;div style=color:#999;font-size:11px&gt;no carga&lt;/div&gt;'">
          <div style="font-weight:700;margin-top:6px">{r['club']}</div>
          <div style="font-family:monospace;color:#777;font-size:12px">{r['season']} · {r['kit_type']}</div>
          <div style="margin-top:6px;font-size:13px">{chips}</div>
        </div>""")
    html = f"""<meta charset="utf-8"><title>primary_colors · preview</title>
    <body style="font-family:system-ui;background:#fafafa;padding:20px">
    <h2>primary_colors — preview ({len(results)} camisetas)</h2>
    <p style="color:#666">Validá que los colores detectados sean razonables. Si está bien calibrado, corré <code>--apply</code>.</p>
    <div style="display:flex;flex-wrap:wrap;gap:12px">{''.join(cards)}</div></body>"""
    with open(fname, "w", encoding="utf-8") as f:
        f.write(html)
    return fname

# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="Escribir en la base (default: dry-run)")
    ap.add_argument("--all", action="store_true", help="Procesar todas (dry-run completo)")
    ap.add_argument("--sample", type=int, default=60, help="Tamaño de muestra para el dry-run")
    ap.add_argument("--limit", type=int, default=0, help="Tope de filas a procesar (0 = sin tope)")
    args = ap.parse_args()

    if args.apply and not SERVICE_KEY:
        sys.exit("ERROR: --apply necesita la key service_role.\n"
                 "Agregá  SUPABASE_SERVICE_KEY=<service_role>  a tu .env "
                 "(Supabase → Project Settings → API → service_role).")
    key = SERVICE_KEY if args.apply else READ_KEY
    if not key:
        sys.exit("ERROR: no encontré ninguna key de Supabase en el entorno / .env.\n"
                 "Para el dry-run alcanza la anon key; para --apply hace falta la service_role.")

    client = create_client(SUPABASE_URL, key)
    targets = load_targets(client, only_missing=True)
    print(f"Camisetas sin primary_colors y con imagen: {len(targets)}")

    if not (args.apply or args.all):
        random.seed(0)
        targets = random.sample(targets, min(args.sample, len(targets)))
        print(f"Dry-run sobre muestra de {len(targets)} …")
    elif args.limit:
        targets = targets[:args.limit]

    results, fails = [], 0
    for i, t in enumerate(targets, 1):
        try:
            resp = requests.get(public_url(t["path"]), timeout=20)
            resp.raise_for_status()
            colors = dominant_colors(Image.open(io.BytesIO(resp.content)))
        except Exception as e:
            fails += 1
            print(f"  ! {t['club']} {t['season']}: {e}")
            continue
        results.append({**t, "colors": colors})
        if i % 50 == 0:
            print(f"  … {i}/{len(targets)}")

    print(f"Procesadas OK: {len(results)} · fallidas: {fails}")

    # Salidas
    write_preview(results)
    print("Preview -> primary_colors_preview.html")
    with open("primary_colors_proposed.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["id","club","season","kit_type","colors"])
        for r in results:
            w.writerow([r["id"], r["club"], r["season"], r["kit_type"], "|".join(r["colors"])])
    print("CSV     -> primary_colors_proposed.csv")

    if args.apply:
        now = datetime.now(timezone.utc).isoformat()
        n = 0
        for r in results:
            if not r["colors"]:
                continue
            client.table("jersey").update(
                {"primary_colors": r["colors"], "updated_at": now}
            ).eq("id", r["id"]).execute()
            n += 1
            if n % 50 == 0:
                print(f"  escritas {n} …")
        print(f"LISTO: {n} camisetas actualizadas en la base.")
    else:
        print("\n(Dry-run: NO se escribió nada. Revisá el preview y, si está bien, corré:  python primary_colors.py --apply)")

if __name__ == "__main__":
    main()
