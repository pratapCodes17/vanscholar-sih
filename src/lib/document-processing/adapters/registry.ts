import type { OcrProvider } from "../types";
import { localDemoOcrProvider } from "./local-demo-ocr";

const providers: Record<string, OcrProvider> = { [localDemoOcrProvider.id]: localDemoOcrProvider };

export function getOcrProvider(providerId = "local-demo-ocr") {
  const provider = providers[providerId];
  if (!provider) throw new Error(`OCR provider '${providerId}' is not configured.`);
  return provider;
}
