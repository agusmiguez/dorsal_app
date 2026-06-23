import json
import time
from playwright.sync_api import sync_playwright

# JSON donde guardamos el progreso
JSON_FILE = r"C:\Users\Usuario\Desktop\dorsal\dorsal_app\dorsal_urls.json"

# SOLO PONEMOS LOS QUE FALTAN AQUÍ
equipos_a_scrapear = {
    "Aston Villa": "https://www.footballkitarchive.com/aston-villa-kits/",
    "Crystal Palace": "https://www.footballkitarchive.com/crystal-palace-kits/",
    "Manchester City": "https://www.footballkitarchive.com/manchester-city-kits/",
    "Manchester United": "https://www.footballkitarchive.com/manchester-united-kits/",
    "Newcastle United": "https://www.footballkitarchive.com/newcastle-united-kits/",
    "Nottingham Forest": "https://www.footballkitarchive.com/nottingham-forest-kits/",
    "Tottenham Hotspur": "https://www.footballkitarchive.com/tottenham-hotspur-kits/",
    "West Ham United": "https://www.footballkitarchive.com/west-ham-united-kits/"
}

def scrapear_todo():
    # Cargar lo que ya tenemos para no sobreescribir
    try:
        with open(JSON_FILE, "r", encoding="utf-8") as f:
            catalogo = json.load(f)
    except:
        catalogo = {}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False) # Headless False para ver si hay captcha
        page = browser.new_page()

        for club, url in equipos_a_scrapear.items():
            print(f"\n🔍 Analizando {club}...")
            catalogo[club] = {}
            
            try:
                page.goto(url, wait_until="networkidle", timeout=60000)
                # Damos tiempo para resolver el Captcha manualmente
                print("  ⚠️ Si ves un Captcha, resuélvelo manualmente en la ventana.")
                time.sleep(15) 
                
                # Selector de las imágenes de kits (basado en la estructura de la web)
                items = page.query_selector_all(".kit-item")
                contador = 0
                
                for item in items:
                    img = item.query_selector("img")
                    link = item.query_selector("a")
                    if img and link:
                        season = item.query_selector(".season").inner_text() if item.query_selector(".season") else "unknown"
                        kit_type = item.query_selector(".type").inner_text() if item.query_selector(".type") else "home"
                        img_url = img.get_attribute("src")
                        
                        key = f"{season}|{kit_type.lower()}"
                        catalogo[club][key] = img_url
                        contador += 1
                
                print(f"  ✅ {club}: {contador} camisetas procesadas.")
                
            except Exception as e:
                print(f"  ❌ Error inesperado en {club}: {e}")

        # Guardar progreso
        with open(JSON_FILE, "w", encoding="utf-8") as f:
            json.dump(catalogo, f, indent=4, ensure_ascii=False)
        
        browser.close()

if __name__ == "__main__":
    scrapear_todo()
    print("\n🎉 ¡Proceso de scraping finalizado!")