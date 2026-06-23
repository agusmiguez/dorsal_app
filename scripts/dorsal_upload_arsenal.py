import os, sys, json, io, time, requests, torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor
from supabase import create_client

# Forzar codificación UTF-8 para la consola
sys.stdout.reconfigure(encoding='utf-8')

# 1. CREDENCIALES Y RUTAS
SUPABASE_URL = "https://mcgkaezgvhgnogkiuhjq.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jZ2thZXpndmhnbm9na2l1aGpxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MTExMTUzNiwiZXhwIjoyMDk2Njg3NTM2fQ.TmrT1Be5wmpvoaff2TX0SW_4157c0d89jprLzLcYYcY"
BUCKET = "jersey-images"
JSON_FILE = r"C:\Users\Usuario\Desktop\dorsal\dorsal_app\dorsal_urls.json"

sb = create_client(SUPABASE_URL, SUPABASE_KEY)

# 2. CARGAR MODELO CLIP
MODEL_ID = "openai/clip-vit-base-patch32"
print(f"⏳ Cargando modelo {MODEL_ID}...")
model = CLIPModel.from_pretrained(MODEL_ID)
processor = CLIPProcessor.from_pretrained(MODEL_ID)
device = "cuda" if torch.cuda.is_available() else "cpu"
model = model.to(device)
model.eval()
print(f"✅ CLIP listo en {device}\n")

def limpiar_nombre(texto):
    """Limpia caracteres extraños para usarlos en nombres de archivos/carpetas."""
    return "".join(c if c.isalnum() else "_" for c in texto).strip("_")

def run_upload():
    if not os.path.exists(JSON_FILE):
        print(f"❌ No se encontró el archivo: {JSON_FILE}")
        return

    with open(JSON_FILE, "r", encoding="utf-8") as f:
        catalogo = json.load(f)

    print(f"🚀 Iniciando ETL Masivo hacia Supabase...")
    
    for club, camisetas in catalogo.items():
        print(f"\n📦 INICIANDO SUBIDA DEL CLUB: {club.upper()}")
        contador_club = 0
        
        for key, external_url in camisetas.items():
            # DIAGNÓSTICO 1: Verificar URLs falsas
            if not external_url.startswith("http"):
                print(f"  ⏭️ Saltando {key} -> Motivo: URL falsa (base64 residual)")
                continue

            partes = key.split("|")
            season_raw = partes[0]
            kit_type_raw = partes[1].lower() if len(partes) > 1 else "unknown"
            
            # FILTRO: Forzar a ENUM válido de Supabase
            if "home" in kit_type_raw: db_kit_type = "home"
            elif "away" in kit_type_raw: db_kit_type = "away"
            elif "third" in kit_type_raw: db_kit_type = "third"
            elif "goalkeeper" in kit_type_raw or "gk" in kit_type_raw: db_kit_type = "goalkeeper"
            elif "special" in kit_type_raw: db_kit_type = "special"
            else: db_kit_type = "unknown"

            # FILTRO: Limpiar años corruptos
            season = season_raw
            if len(season) > 9: 
                season = season[:7]

            # DIAGNÓSTICO 2: Verificar si Supabase está bloqueando por existencia
            existing = sb.table("jersey").select("id").eq("club", club).eq("season", season).eq("kit_type", db_kit_type).execute()
            if existing.data:
                print(f"  ⏭️ Saltando {season} ({db_kit_type}) -> Motivo: YA EXISTE en Supabase (ID: {existing.data[0]['id']})")
                continue

            # DESCARGA DE IMAGEN CON REINTENTOS
            img_content = None
            for attempt in range(3):
                try:
                    headers = {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 
                        'Referer': 'https://www.footballkitarchive.com/'
                    }
                    response = requests.get(external_url, headers=headers, timeout=30)
                    response.raise_for_status()
                    img_content = response.content
                    break
                except Exception as e:
                    print(f"    ⚠️ Intento {attempt+1} fallido para descargar la imagen de {season}: {e}")
                    time.sleep(5)
            
            if not img_content:
                print(f"  ❌ Error permanente en {season}: No se pudo descargar la foto real.")
                continue

            # PROCESAMIENTO CLIP E INSERCIÓN
            try:
                img = Image.open(io.BytesIO(img_content)).convert("RGB")
                inputs = processor(images=img, return_tensors="pt").to(device)
                with torch.no_grad():
                    feats = model.get_image_features(**inputs)
                    embedding = (feats / feats.norm(dim=-1, keepdim=True)).squeeze().cpu().tolist()

                res = sb.table("jersey").insert({"club": club, "season": season, "kit_type": db_kit_type, "embedding": embedding}).execute()
                nuevo_id = res.data[0]['id']
                
                path = f"catalog/{limpiar_nombre(club)}/{limpiar_nombre(club)}_{limpiar_nombre(season)}_{db_kit_type}.jpg"
                sb.storage.from_(BUCKET).upload(path, img_content, {"content-type": "image/jpeg"})
                sb.table("jersey_image").insert({"jersey_id": nuevo_id, "storage_path": path, "is_primary": True}).execute()
                
                print(f"  -> {season} ({db_kit_type})... ✅ SUBIDA Y ENLAZADA!")
                contador_club += 1
            except Exception as e:
                print(f"  ❌ Error en {season} al insertar en base de datos: {e}")
        
        print(f"🏁 {club}: {contador_club} camisetas procesadas nuevas.")

if __name__ == "__main__":
    run_upload()