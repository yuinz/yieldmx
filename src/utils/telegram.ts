import { doc, getDoc } from 'firebase/firestore';
import { db } from './db';

/**
 * Compresses an image file using HTML5 Canvas to keep base64 payload size small.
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
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string); // fallback
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

/**
 * Dispatches a notification to Telegram. If a base64 photo is provided, it is sent as sendPhoto.
 */
export async function sendTelegramNotification(message: string, base64Photo?: string): Promise<void> {
  try {
    // 1. Load active bot configurations from Firestore settings/telegram
    const docRef = doc(db, 'settings', 'telegram');
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) {
      console.warn('[Telegram] No credentials found in Firestore /settings/telegram. Notification skipped.');
      return;
    }

    const { botToken, chatId } = docSnap.data();
    if (!botToken || !chatId) {
      console.warn('[Telegram] Missing botToken or chatId in settings/telegram. Notification skipped.');
      return;
    }

    if (base64Photo) {
      // Extract base64 payload
      const base64Data = base64Photo.includes(',') ? base64Photo.split(',')[1] : base64Photo;
      
      // Convert to binary blob
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/jpeg' });

      // Build multipart/form-data payload
      const formData = new FormData();
      formData.append('chat_id', chatId);
      formData.append('photo', blob, 'receipt.jpg');
      formData.append('caption', message);

      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Telegram Bot API error: ${response.statusText} (${errText})`);
      }
      console.log('[Telegram] Wire receipt notification sent successfully');
    } else {
      // Text notification
      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: 'HTML',
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Telegram Bot API error: ${response.statusText} (${errText})`);
      }
      console.log('[Telegram] Text notification sent successfully');
    }
  } catch (error) {
    console.error('[Telegram] Failed to dispatch message:', error);
  }
}
