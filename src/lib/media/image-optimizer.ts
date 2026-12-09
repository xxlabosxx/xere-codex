export interface OptimizedImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
}

export const MAX_MAP_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ARTICLE_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_SUBMAP_IMAGE_SIZE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
export const MAX_GIF_IMAGE_SIZE_BYTES = 512 * 1024; // 512 KB

export function validateImageFile(file: File, maxBytes: number): string | null {
  if (!file.type.startsWith("image/")) {
    return "O arquivo selecionado não é uma imagem válida (use PNG, JPG, WebP ou GIF).";
  }
  if (file.type === "image/gif" && file.size > MAX_GIF_IMAGE_SIZE_BYTES) {
    return "GIFs maiores que 500 KB consomem muito espaço gratuito. Para GIFs pesados, cole um link externo (Imgur/Discord/Catbox — 0 bytes no banco).";
  }
  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "");
    return `A imagem ultrapassa o limite de ${maxMb} MB para preservar o espaço gratuito.`;
  }
  return null;
}

export async function optimizeImageForStorage(
  file: File,
  options: { maxWidth?: number; quality?: number } = {}
): Promise<OptimizedImageResult> {
  const { maxWidth = 2800, quality = 0.85 } = options;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Falha ao ler arquivo de imagem."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Falha ao decodificar imagem."));
    image.src = dataUrl;
  });

  // Preserva o arquivo original em GIFs para não perder a animação
  if (file.type === "image/gif") {
    return {
      blob: file,
      dataUrl,
      width: img.width,
      height: img.height,
      mimeType: "image/gif",
    };
  }

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return {
      blob: file,
      dataUrl,
      width: img.width,
      height: img.height,
      mimeType: file.type,
    };
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", quality)
  );

  if (!webpBlob) {
    return {
      blob: file,
      dataUrl,
      width: targetWidth,
      height: targetHeight,
      mimeType: file.type,
    };
  }

  const webpDataUrl = await new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(webpBlob);
  });

  return {
    blob: webpBlob,
    dataUrl: webpDataUrl,
    width: targetWidth,
    height: targetHeight,
    mimeType: "image/webp",
  };
}
