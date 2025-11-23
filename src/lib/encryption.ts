// Simple client-side encryption for messages
// In production, consider using a more robust encryption library

const ENCRYPTION_KEY = 'soma-message-encryption-key-v1'; // In production, use per-user keys

export const encryptMessage = async (text: string): Promise<string> => {
  try {
    // Simple base64 encoding as placeholder
    // In production, use Web Crypto API with proper key management
    return btoa(encodeURIComponent(text));
  } catch (error) {
    console.error('Encryption error:', error);
    return text;
  }
};

export const decryptMessage = async (encryptedText: string): Promise<string> => {
  try {
    // Simple base64 decoding as placeholder
    return decodeURIComponent(atob(encryptedText));
  } catch (error) {
    console.error('Decryption error:', error);
    return encryptedText;
  }
};
