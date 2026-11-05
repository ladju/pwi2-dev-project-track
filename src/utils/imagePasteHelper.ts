// Image Paste & Upload Helper for Footwear Styles
// Supports direct clipboard paste (Ctrl+V), clipboard read, drag-and-drop, and file upload

const STORAGE_KEY = 'pwi2_custom_shoe_images';

/**
 * Optimizes an image blob/file into an 800px max dimensions JPEG Data URL.
 */
export function processImageFileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) {
        resolve('');
        return;
      }

      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts an image or image URL from a paste event.
 */
export async function extractImageFromPasteEvent(
  e: ClipboardEvent | React.ClipboardEvent
): Promise<string | null> {
  const clipboardData = 'clipboardData' in e ? e.clipboardData : null;
  if (!clipboardData) return null;

  // 1. Check for image files in items
  const items = clipboardData.items;
  if (items && items.length > 0) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        const blob = item.getAsFile();
        if (blob) {
          const dataUrl = await processImageFileToDataUrl(blob);
          return dataUrl;
        }
      }
    }
  }

  // 2. Check for text that might be an image URL or data URL
  const text = clipboardData.getData('text/plain')?.trim();
  if (text) {
    if (
      text.startsWith('data:image/') ||
      text.match(/\.(jpeg|jpg|png|webp|gif|svg)(\?.*)?$/i) ||
      text.includes('unsplash.com') ||
      text.includes('images.') ||
      text.startsWith('http://') ||
      text.startsWith('https://')
    ) {
      return text;
    }
  }

  return null;
}

/**
 * Attempts to read image directly from system clipboard using Async Clipboard API.
 */
export async function readImageFromSystemClipboard(): Promise<string | null> {
  if (!navigator.clipboard) return null;

  try {
    // Try reading clipboard items (modern browsers)
    if (navigator.clipboard.read) {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          return await processImageFileToDataUrl(blob);
        }
      }
    }

    // Fallback: check text for URL
    if (navigator.clipboard.readText) {
      const text = (await navigator.clipboard.readText())?.trim();
      if (
        text &&
        (text.startsWith('data:image/') ||
          text.match(/\.(jpeg|jpg|png|webp|gif|svg)(\?.*)?$/i) ||
          text.includes('unsplash.com') ||
          text.startsWith('http://') ||
          text.startsWith('https://'))
      ) {
        return text;
      }
    }
  } catch (err) {
    console.warn('Clipboard read failed or permission denied:', err);
  }

  return null;
}

/**
 * Saves a custom shoe image override in localStorage.
 */
export function saveCustomShoeImage(projectId: string, imageUrl: string): void {
  try {
    const existing = loadCustomShoeImages();
    existing[projectId] = imageUrl;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch (err) {
    console.warn('Failed to save shoe image to localStorage:', err);
  }
}

/**
 * Loads all custom shoe image overrides from localStorage.
 */
export function loadCustomShoeImages(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
