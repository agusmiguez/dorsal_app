import { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } from "@huggingface/transformers";

// Usar modelos remotos de Hugging Face (no buscar localmente)
env.allowLocalModels = false;

// MISMO modelo que usaste para el catálogo (openai/clip-vit-base-patch32 = Xenova/clip-vit-base-patch32)
const MODEL_ID = "Xenova/clip-vit-base-patch32";

let processorPromise: Promise<any> | null = null;
let modelPromise: Promise<any> | null = null;

/** Carga perezosa del modelo. La primera vez descarga ~85MB; luego queda cacheado. */
async function getModel() {
  if (!processorPromise) processorPromise = AutoProcessor.from_pretrained(MODEL_ID);
  if (!modelPromise) {
    modelPromise = CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, {
      // q8 = cuantizado, más liviano y rápido en navegador
      dtype: "q8",
    });
  }
  const [processor, model] = await Promise.all([processorPromise, modelPromise]);
  return { processor, model };
}

/** Pre-carga el modelo en segundo plano (llamar al abrir la pantalla de escaneo). */
export function warmUpModel() {
  getModel().catch((e) => console.warn("[DORSAL] warmup falló:", e));
}

/**
 * Genera el embedding CLIP (512 dims, L2-normalizado) de una imagen.
 * Compatible 1:1 con los embeddings del catálogo generados en Python.
 */
export async function embedImage(file: File | Blob): Promise<number[]> {
  const { processor, model } = await getModel();

  // Cargar imagen
  const url = URL.createObjectURL(file);
  let image: RawImage;
  try {
    image = await RawImage.fromURL(url);
  } finally {
    URL.revokeObjectURL(url);
  }

  // Procesar + generar features
  const inputs = await processor(image);
  const { image_embeds } = await model(inputs);

  // image_embeds es un Tensor [1, 512]; lo pasamos a array y normalizamos L2
  const data = Array.from(image_embeds.data as Float32Array);
  const norm = Math.sqrt(data.reduce((s, v) => s + v * v, 0));
  return data.map((v) => v / norm);
}

export const EMBEDDING_DIMS = 512;
