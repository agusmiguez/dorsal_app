import json
import time
import sys
import os
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
JSON_FILE = r"C:\Users\Usuario\Desktop\dorsal\dorsal_app\dorsal_urls.json"
SESSION_DIR = r"C:\Users\Usuario\Desktop\dorsal\dorsal_app\chrome_session"

equipos_a_scrapear = {
    "Arsenal": "https://www.footballkitarchive.com/arsenal-fc-kits/",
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
    if not os.path.exists(SESSION_DIR):
        os.makedirs(SESSION_DIR)

    try:
        with open(JSON_FILE, "r", encoding="utf-8") as f:
            catalogo = json.load(f)
    except:
        catalogo = {}

    with sync_playwright() as p:
        print("[SISTEMA] Intentando abrir tu Google Chrome real...")
        try:
            browser = p.chromium.launch_persistent_context(
                user_data_dir=SESSION_DIR,
                channel="chrome", 
                headless=False,
                viewport={'width': 1920, 'height': 1080},
                args=["--disable-blink-features=AutomationControlled"]
            )
        except Exception as e:
            print(f"\n❌ [ERROR CRÍTICO] No se pudo abrir Chrome: {e}")
            return
        
        page = browser.pages[0] 
        page.add_init_script("Object.defineProperty(navigator, 'webdriver', {get: () => undefined})")

        for club, url in equipos_a_scrapear.items():
            print(f"\n[INFO] Analizando {club}...")
            # Limpiamos el catálogo para borrar el historial de errores base64
            catalogo[club] = {}
            
            try:
                page.goto(url, wait_until="domcontentloaded", timeout=60000)
                
                print("  [ESPERA] 15 segundos para chequeos iniciales...")
                try:
                    page.wait_for_function('document.querySelectorAll("img").length > 10', timeout=90000)
                except:
                    print("  [ERROR] Pasaron 90s y no cargaron imágenes. Saltando.")
                    continue

                # --- NUEVO SCROLL HUMANO ---
                print("  [INFO] Bajando lentamente con la ruedita para despertar las imágenes...")
                page.evaluate("""
                    async () => {
                        await new Promise((resolve) => {
                            let totalHeight = 0;
                            let distance = 600; // Baja 600px (media pantalla) por vez
                            let timer = setInterval(() => {
                                let scrollHeight = document.body.scrollHeight;
                                window.scrollBy(0, distance);
                                totalHeight += distance;
                                
                                // Si llegamos al fondo, frenamos
                                if(totalHeight >= scrollHeight - window.innerHeight){
                                    clearInterval(timer);
                                    resolve();
                                }
                            }, 400); // Espera 400ms entre cada bajón para dar tiempo de carga
                        });
                    }
                """)
                # Le damos un margen final por si las últimas tardaron en renderizar
                time.sleep(5)
                # -----------------------------
                
                links = page.query_selector_all("a:has(img)")
                contador = 0
                
                for link in links:
                    img = link.query_selector("img")
                    if not img:
                        continue
                        
                    img_url = img.get_attribute("src")
                    
                    if img_url and img_url.startswith("data:image"):
                        img_url = img.get_attribute("data-src") or img.get_attribute("data-lazy-src") or img.get_attribute("srcset") or img_url
                        if img_url and " " in img_url:
                            img_url = img_url.split(" ")[0]

                    # Si después de todo el esfuerzo sigue siendo base64, la ignoramos de verdad
                    if not img_url or "logo" in img_url.lower() or "flag" in img_url.lower() or "avatar" in img_url.lower() or img_url.startswith("data:image"):
                        continue

                    texto_bloque = link.inner_text().strip()
                    lineas = [l.strip() for l in texto_bloque.split('\n') if l.strip()]
                    
                    season = "unknown"
                    kit_type = "home"
                    
                    if len(lineas) >= 1:
                        if "/" in lineas[0] or (len(lineas[0]) == 4 and lineas[0].isdigit()):
                            season = lineas[0]
                    
                    if len(lineas) >= 2:
                        kit_type = lineas[1].lower()
                    
                    kit_type = "".join(c for c in kit_type if c.isalnum() or c == "_")
                    if not kit_type:
                         kit_type = "unknown"

                    key = f"{season}|{kit_type}"
                    catalogo[club][key] = img_url
                    contador += 1
                
                print(f"  [OK] {club}: {contador} camisetas procesadas.")
                
            except Exception as e:
                print(f"  [ERROR] en {club}: {e}")

        with open(JSON_FILE, "w", encoding="utf-8") as f:
            json.dump(catalogo, f, indent=4, ensure_ascii=False)
        
        browser.close()

if __name__ == "__main__":
    scrapear_todo()
    print("\n[FINALIZADO] ¡Scraping terminado!")