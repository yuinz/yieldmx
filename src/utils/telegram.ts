import { apiPost } from './api';

/**
 * Compresses an image file using HTML5 Canvas to keep payload size small.
 */
export function compressImage(file: File, maxWidth = 1000, maxHeight = 1000, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

/** Sends admin alerts via server-side /api/notify-telegram */
export async function sendTelegramNotification(message: string, base64Photo?: string): Promise<void> {
  try {
    await apiPost('/api/notify-telegram', { message, photoBase64: base64Photo });
  } catch (error) {
    console.warn('[Telegram] Notification skipped:', error);
  }
}

export interface SignupTelegramPayload {
  fullName: string;
  email: string;
  dateOfBirth: string;
  taxId: string;
  address: string;
}

/** Sends professional signup alerts (no password) to Telegram. */
export async function sendTelegramSignupNotification(signup: SignupTelegramPayload): Promise<void> {
  try {
    await apiPost('/api/notify-telegram', { event: 'signup', signup });
  } catch (error) {
    console.warn('[Telegram] Signup notification skipped:', error);
  }
}
