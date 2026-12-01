/**
 * Compresses an image File in the browser to a compact WebP data URL.
 * Resizes large images to fit within maxDimension and steps down quality
 * to minimize database storage & Disk IO while preserving readability.
 */
export async function compressImageToWebP(
  file: File,
  maxDimension = 900,
  targetMaxBytes = 65 * 1024
): Promise<{ dataUrl: string; sizeKB: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported in this browser."));
          return;
        }

        // Fill white background in case of transparent PNG so WebP looks clean
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Try progressive quality levels to achieve maximum size reduction
        const qualities = [0.65, 0.5, 0.38, 0.28];
        let bestDataUrl = canvas.toDataURL("image/webp", qualities[0]);

        for (const q of qualities) {
          const attempt = canvas.toDataURL("image/webp", q);
          bestDataUrl = attempt;
          const approxBytes = Math.round((attempt.length * 3) / 4);
          if (approxBytes <= targetMaxBytes) {
            break;
          }
        }

        const finalBytes = Math.round((bestDataUrl.length * 3) / 4);
        resolve({
          dataUrl: bestDataUrl,
          sizeKB: Math.max(1, Math.round(finalBytes / 1024)),
        });
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}
