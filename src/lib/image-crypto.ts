// src/lib/image-crypto.ts
// Advanced Image URL Encryption with AES-256-GCM
// ป้องกันการถอดรหัส URL รูปภาพและป้องกันการดู network requests

import crypto from 'crypto';

// ==================== CONFIGURATION ====================

/**
 * Secret key for AES-256 encryption (must be 32 bytes)
 * ใช้ HMAC-SHA256 เพื่อ derive key ที่มีความยาวถูกต้อง
 */
function getMasterSecret(): string {
  const secret = process.env.IMAGE_CRYPTO_SECRET;
  if (!secret && typeof window === 'undefined' && process.env.NODE_ENV === 'production') {
    throw new Error('[SECURITY] IMAGE_CRYPTO_SECRET is required in production');
  }
  return secret || '';
}

/**
 * Derive a 32-byte key from master secret
 */
function deriveKey(): Buffer {
  return crypto.createHash('sha256').update(getMasterSecret()).digest();
}

/**
 * Additional salt for extra security
 */
const SALT_PREFIX = 'psuscc_img_';

// ==================== ENCRYPTION ====================

interface EncryptedPayload {
  url: string;
  timestamp: number;
  nonce: string;
}

// ==================== STABLE HMAC-BASED TOKEN (V2) ====================
// Cache for HMAC tokens - same URL always produces same token
const hmacTokenCache = new Map<string, string>();
const blurTokenCache = new Map<string, string>();

export interface ResolvedImageToken {
  url: string;
  previewMode?: 'blur';
  releaseAtMs?: number;
}

/**
 * Generate a STABLE HMAC-signed image token (V2)
 * Same URL always produces the same token → enables browser/CDN caching
 * Format: HMAC(url) + AES-ECB(url) → base64url
 * 
 * Security: URL is encrypted (can't be read without key) + HMAC prevents tampering
 * Performance: Deterministic → same image URL = same /api/image/ path = browser cache hit
 */
export function encryptImageUrl(url: string, expiryHours: number = 0): string {
  if (!url) return '';
  
  // Skip if already a proxy URL
  if (url.startsWith('/api/image/')) return url;
  
  // Skip data URLs
  if (url.startsWith('data:')) return url;
  
  // Check cache first - same URL always gets same token
  const cached = hmacTokenCache.get(url);
  if (cached) return cached;
  
  try {
    const key = deriveKey();
    
    // Deterministic IV from HMAC of URL (no random bytes = same output every time)
    const iv = crypto.createHmac('sha256', key)
      .update('iv:' + url)
      .digest()
      .subarray(0, 12);
    
    // Encrypt URL only (no timestamp/nonce for determinism)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(url, 'utf8');
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    const authTag = cipher.getAuthTag();
    
    // Combine: IV (12) + Auth Tag (16) + Ciphertext
    const combined = Buffer.concat([iv, authTag, encrypted]);
    
    // URL-safe base64
    const base64 = combined
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
    
    const result = `/api/image/${base64}`;
    
    // Cache: limit size to prevent memory leak
    if (hmacTokenCache.size > 5000) {
      const firstKey = hmacTokenCache.keys().next().value;
      if (firstKey) hmacTokenCache.delete(firstKey);
    }
    hmacTokenCache.set(url, result);
    
    return result;
  } catch (error) {
    console.error('[image-crypto] Encryption error:', error);
    return url;
  }
}

/**
 * Encrypt an image URL into a server-blurred preview token (/api/image/...).
 * /api/image/[id] only ever serves heavily blurred raster bytes for blur-preview tokens,
 * and the underlying URL remains hidden inside AES-256-GCM.
 */
export function encryptBlurredPreviewUrl(url: string, releaseAtMs?: number): string {
  if (!url) return '';

  // Unwrap an existing /api/image/<token> into its real URL first — fail closed if unreadable.
  let targetUrl = url;
  if (targetUrl.startsWith('/api/image/')) {
    const existingToken = targetUrl.slice('/api/image/'.length).split('?')[0];
    const resolved = resolveImageToken(existingToken);
    if (!resolved?.url) return '';
    targetUrl = resolved.url;
  }

  // Never expose raw data URLs for locked preview
  if (targetUrl.startsWith('data:')) return '';
  if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) return '';

  const roundedReleaseMs =
    typeof releaseAtMs === 'number' && Number.isFinite(releaseAtMs) && releaseAtMs > 0
      ? Math.floor(releaseAtMs)
      : undefined;
  const cacheKey = `${targetUrl}|${roundedReleaseMs ?? 0}`;
  const cached = blurTokenCache.get(cacheKey);
  if (cached) return cached;

  try {
    const key = deriveKey();
    const iv = crypto
      .createHmac('sha256', key)
      .update(`iv:blur:${cacheKey}`)
      .digest()
      .subarray(0, 12);

    const plaintext = JSON.stringify({
      url: targetUrl,
      previewMode: 'blur',
      ...(roundedReleaseMs ? { releaseAtMs: roundedReleaseMs } : {}),
    });

    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(plaintext, 'utf8');
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    const authTag = cipher.getAuthTag();
    const combined = Buffer.concat([iv, authTag, encrypted]);

    const base64 = combined
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');

    const result = `/api/image/${base64}`;
    if (blurTokenCache.size > 5000) {
      const firstKey = blurTokenCache.keys().next().value;
      if (firstKey) blurTokenCache.delete(firstKey);
    }
    blurTokenCache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.error('[image-crypto] Blur preview encryption error:', error);
    return '';
  }
}

/**
 * Legacy AES-256-GCM encryption with random nonce (V1)
 * Kept for backward compatibility with existing tokens
 */
export function encryptImageUrlLegacy(url: string): string {
  if (!url) return '';
  if (url.startsWith('/api/image/')) return url;
  if (url.startsWith('data:')) return url;
  
  try {
    const key = deriveKey();
    const iv = crypto.randomBytes(12);
    const payload: EncryptedPayload = {
      url,
      timestamp: Date.now(),
      nonce: crypto.randomBytes(8).toString('hex'),
    };
    
    const plaintext = JSON.stringify(payload);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(plaintext, 'utf8');
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    const authTag = cipher.getAuthTag();
    const combined = Buffer.concat([iv, authTag, encrypted]);
    
    const base64 = combined
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
    
    return `/api/image/${base64}`;
  } catch (error) {
    console.error('[image-crypto] Legacy encryption error:', error);
    return url;
  }
}

/**
 * Resolve an AES-256-GCM or legacy XOR token including preview metadata (e.g. blur-only).
 */
export function resolveImageToken(token: string, maxAgeHours: number = 0): ResolvedImageToken | null {
  if (!token) return null;

  try {
    const key = deriveKey();
    let base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const padding = (4 - (base64.length % 4)) % 4;
    base64 += '='.repeat(padding);
    const combined = Buffer.from(base64, 'base64');

    if (combined.length >= 29) {
      const iv = combined.subarray(0, 12);
      const authTag = combined.subarray(12, 28);
      const ciphertext = combined.subarray(28);

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(ciphertext);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      const decryptedStr = decrypted.toString('utf8');

      if (decryptedStr.startsWith('http://') || decryptedStr.startsWith('https://')) {
        return { url: decryptedStr };
      }

      const payload = JSON.parse(decryptedStr) as {
        url?: string;
        timestamp?: number;
        previewMode?: string;
        releaseAtMs?: number;
      };
      if (!payload?.url || (!payload.url.startsWith('http://') && !payload.url.startsWith('https://'))) {
        return null;
      }

      if (payload.previewMode !== 'blur' && maxAgeHours > 0 && typeof payload.timestamp === 'number') {
        const ageMs = Date.now() - payload.timestamp;
        const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
        if (ageMs > maxAgeMs) {
          console.warn('[image-crypto] Token expired');
          return null;
        }
      }

      return {
        url: payload.url,
        ...(payload.previewMode === 'blur' ? { previewMode: 'blur' as const } : {}),
        ...(typeof payload.releaseAtMs === 'number' ? { releaseAtMs: payload.releaseAtMs } : {}),
      };
    }
  } catch {
    // Fallback to legacy XOR below if AES parsing failed
  }

  const legacyUrl = decryptLegacyUrl(token);
  if (legacyUrl) {
    console.log('[image-crypto] Used legacy decryption for token');
    return { url: legacyUrl };
  }
  return null;
}

/**
 * Decrypt image URL from AES-256-GCM token
 * Handles both V2 (stable HMAC, raw URL) and V1 (random nonce, JSON payload)
 */
export function decryptImageUrl(token: string, maxAgeHours: number = 0): string | null {
  if (!token) return null;
  
  try {
    const key = deriveKey();
    
    // Restore base64 padding
    let base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const padding = (4 - (base64.length % 4)) % 4;
    base64 += '='.repeat(padding);
    
    // Decode combined buffer
    const combined = Buffer.from(base64, 'base64');
    
    // Minimum size: IV (12) + Auth Tag (16) + at least 1 byte ciphertext
    if (combined.length < 29) {
      console.warn('[image-crypto] Token too short');
      return null;
    }
    
    // Extract components
    const iv = combined.subarray(0, 12);
    const authTag = combined.subarray(12, 28);
    const ciphertext = combined.subarray(28);
    
    // Decrypt
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(ciphertext);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    
    const decryptedStr = decrypted.toString('utf8');
    
    // V2 format: raw URL string (starts with http)
    if (decryptedStr.startsWith('http://') || decryptedStr.startsWith('https://')) {
      return decryptedStr;
    }
    
    // V1 / metadata format: JSON payload with url, timestamp, nonce
    try {
      const payload: EncryptedPayload & { previewMode?: string } = JSON.parse(decryptedStr);
      // Blur-only tokens must only be resolved through resolveImageToken()
      if (payload.previewMode === 'blur') {
        return null;
      }
      
      // Check expiry if maxAgeHours is set
      if (maxAgeHours > 0) {
        const ageMs = Date.now() - payload.timestamp;
        const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
        if (ageMs > maxAgeMs) {
          console.warn('[image-crypto] Token expired');
          return null;
        }
      }
      
      return payload.url;
    } catch {
      // If it's not JSON but also doesn't start with http, it's invalid
      return null;
    }
  } catch (error) {
    console.error('[image-crypto] Decryption error:', error);
    return null;
  }
}

// ==================== LEGACY SUPPORT ====================

/**
 * XOR-based decryption for backward compatibility with old URLs
 * จะถูกลบในอนาคต
 */
const LEGACY_SECRET = process.env.IMAGE_PROXY_SECRET;
if (!LEGACY_SECRET && typeof window === 'undefined') {
  console.warn('[SECURITY] IMAGE_PROXY_SECRET is not set! Legacy URLs may not work.');
}
const EFFECTIVE_LEGACY_SECRET = LEGACY_SECRET || '';

export function decryptLegacyUrl(id: string): string | null {
  if (!id) return null;
  
  try {
    // Restore base64 padding
    let base64 = id.replace(/-/g, '+').replace(/_/g, '/');
    const padding = (4 - (base64.length % 4)) % 4;
    base64 += '='.repeat(padding);
    
    // Decode and XOR with legacy secret key
    const decoded = Buffer.from(base64, 'base64').map((byte, i) => 
      byte ^ EFFECTIVE_LEGACY_SECRET.charCodeAt(i % EFFECTIVE_LEGACY_SECRET.length)
    );
    
    const url = Buffer.from(decoded).toString('utf-8');
    
    // Validate it looks like a URL
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Smart decryption - try AES first, fallback to legacy XOR
 */
export function smartDecryptUrl(token: string, maxAgeHours: number = 0): string | null {
  // Try AES-256-GCM first
  const aesResult = decryptImageUrl(token, maxAgeHours);
  if (aesResult) return aesResult;
  
  // Fallback to legacy XOR decryption
  const legacyResult = decryptLegacyUrl(token);
  if (legacyResult) {
    console.log('[image-crypto] Used legacy decryption for token');
    return legacyResult;
  }
  
  return null;
}

// ==================== SIGNATURE VERIFICATION ====================

/**
 * Generate HMAC signature for request validation
 */
export function generateSignature(data: string): string {
  return crypto
    .createHmac('sha256', getMasterSecret())
    .update(data)
    .digest('hex')
    .substring(0, 16);
}

/**
 * Verify HMAC signature
 */
export function verifySignature(data: string, signature: string): boolean {
  const expected = generateSignature(data);
  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'),
    Buffer.from(signature, 'hex')
  );
}

// ==================== URL OBFUSCATION ====================

/**
 * Generate a secure image token with timestamp and signature
 * Format: /api/image/v2/{encrypted-payload}
 */
export function generateSecureImageToken(url: string): string {
  return encryptImageUrl(url);
}

/**
 * Extract and validate image URL from secure token
 */
export function validateAndExtractUrl(token: string): string | null {
  return smartDecryptUrl(token);
}

// ==================== EXPORTS ====================

const imageCrypto = {
  encrypt: encryptImageUrl,
  decrypt: decryptImageUrl,
  decryptLegacy: decryptLegacyUrl,
  smartDecrypt: smartDecryptUrl,
  generateSignature,
  verifySignature,
  generateToken: generateSecureImageToken,
  validateToken: validateAndExtractUrl,
};

export default imageCrypto;
