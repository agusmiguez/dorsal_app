"""
DORSAL — Regenerar embeddings con CLIP ViT-B-32 (512 dims)
============================================================
Usa el MISMO modelo que correrá en el navegador (Transformers.js
usa Xenova/clip-vit-base-patch32, que es el openai/clip-vit-base-patch32
de HuggingFace). Esto garantiza que el embedding de la foto del usuario
y los del catálogo sean 100% compatibles.

Las imágenes ya están en Supabase Storage (bucket jersey-images),
así que este script las baja de ahí, no de las URLs originales.

Requisitos:
  pip install transformers torch pillow supabase httpx

Correr desde la carpeta dorsal:
  python scripts/dorsal_regen_embeddings_vitb32.py
"""

import io, time
import httpx
import torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor
from supabase import create_client
import sys

# Forzar a la terminal de Windows a usar UTF-8 para que no exploten los emojis
sys.stdout.reconfigure(encoding='utf-8')

SUPABASE_URL = "https://mcgkaezgvhgnogkiuhjq.supabase.co"
# IMPORTANTE: usar la service_role key (no la anon) para poder escribir.
# La sacás de Supabase > Settings > API > service_role (secret).
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jZ2thZXpndmhnbm9na2l1aGpxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MTExMTUzNiwiZXhwIjoyMDk2Njg3NTM2fQ.TmrT1Be5wmpvoaff2TX0SW_4157c0d89jprLzLcYYcY"
BUCKET = "jersey-images"

# ─── Modelo: EXACTAMENTE el mismo que Transformers.js ───────────
MODEL_ID = "openai/clip-vit-base-patch32"   # 512 dims, compatible con Xenova/clip-vit-base-patch32
print(f"Cargando {MODEL_ID} (puede tardar la primera vez)...")
model = CLIPModel.from_pretrained(MODEL_ID)
processor = CLIPProcessor.from_pretrained(MODEL_ID)
model.eval()
device = "cuda" if torch.cuda.is_available() else "cpu"
model = model.to(device)
print(f"  ✓ CLIP ViT-B-32 listo en {device}\n")

sb = create_client(SUPABASE_URL, SUPABASE_KEY)


def storage_public_url(path: str) -> str:
    return f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{path}"


def download_from_storage(path):
    try:
        return sb.storage.from_(BUCKET).download(path)
    except Exception as e:
        print(f"     download error: {e}")
    return None


def generate_embedding(image_bytes):
    """Genera embedding L2-normalizado de 512 dims, igual que Transformers.js."""
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    inputs = processor(images=img, return_tensors="pt").to(device)
    with torch.no_grad():
        feats = model.get_image_features(**inputs)
        feats = feats / feats.norm(dim=-1, keepdim=True)  # normalizar
    return feats.squeeze().cpu().tolist()


def run():
    # Traer camisetas con su imagen asociada
    jerseys = sb.table("jersey") \
        .select("id, club, national_team, season, kit_type, embedding, jersey_image(storage_path, is_primary)") \
        .execute().data

    total = len(jerseys)
    print(f"Camisetas en la DB: {total}\n")

    ok = errors = skipped = no_img = 0

    for i, j in enumerate(jerseys, 1):
        club = j.get("club") or j.get("national_team")
        label = f"{club} {j['season']} {j['kit_type']}"
        jid = j["id"]

        # Saltar si ya tiene embedding nuevo
        if j.get("embedding"):
            skipped += 1
            continue

        # Buscar la imagen primaria
        images = j.get("jersey_image") or []
        primary = next((im for im in images if im.get("is_primary")), None) or (images[0] if images else None)

        if not primary or not primary.get("storage_path"):
            print(f"[{i}/{total}] {label} — sin imagen")
            no_img += 1
            continue

        path = primary["storage_path"]
        print(f"[{i}/{total}] {label}")

        img_bytes = download_from_storage(path)
        if not img_bytes:
            print(f"  ✗ No se pudo descargar {path}")
            errors += 1
            continue

        try:
            embedding = generate_embedding(img_bytes)
        except Exception as e:
            print(f"  ✗ Error embedding: {e}")
            errors += 1
            continue

        sb.table("jersey").update({"embedding": embedding}).eq("id", jid).execute()
        print(f"  ✅ embedding 512d guardado")
        ok += 1
        time.sleep(0.1)

    print(f"\n{'='*50}")
    print(f"  ✅ Procesadas:  {ok}")
    print(f"  ⏭️  Ya tenían:   {skipped}")
    print(f"  ⚠️  Sin imagen:  {no_img}")
    print(f"  ❌ Errores:     {errors}")
    print(f"{'='*50}")
    print("\nAhora tu catálogo tiene embeddings ViT-B-32 compatibles con el navegador.")


if __name__ == "__main__":
    run()
