import type { MobileCardDossier } from './types';

const DEFAULT_R2_PUBLIC_URL = 'https://media.card.cogify.me';
const ENV_R2_PUBLIC_URL = (process.env.EXPO_PUBLIC_R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
const RAW_R2_PUBLIC_URL =
  ENV_R2_PUBLIC_URL && /^https?:\/\//i.test(ENV_R2_PUBLIC_URL)
    ? ENV_R2_PUBLIC_URL
    : DEFAULT_R2_PUBLIC_URL;

const remoteJsonCache = new Map<string, unknown>();
const inflightRequests = new Map<string, Promise<unknown>>();

export function hasR2CdnConfigured(): boolean {
  return Boolean(RAW_R2_PUBLIC_URL && /^https?:\/\//i.test(RAW_R2_PUBLIC_URL));
}

export function getR2PublicBaseUrl(): string {
  return RAW_R2_PUBLIC_URL;
}

/**
 * Resolves a `/lounge-photos/...`, `/golf-photos/...`, `/brand-logos/...`,
 * or `data/assets/card_images/...` path to the public Cloudflare R2 URL.
 */
export function resolveR2MediaUrl(pathOrCardAsset?: string | null): string | null {
  if (!pathOrCardAsset || !hasR2CdnConfigured()) return null;
  let normalized = pathOrCardAsset.trim();
  if (/^https?:\/\//i.test(normalized)) return normalized;
  const cardPrefix = 'data/assets/card_images/';
  if (normalized.startsWith(cardPrefix)) {
    normalized = `/card-images/${normalized.slice(cardPrefix.length)}`;
  }
  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }
  return `${RAW_R2_PUBLIC_URL}${normalized}`;
}

export async function fetchR2Json<T>(
  relativePath: string,
  options?: { forceRefresh?: boolean; timeoutMs?: number }
): Promise<T | null> {
  if (!hasR2CdnConfigured()) return null;
  const normalized = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  if (!options?.forceRefresh && remoteJsonCache.has(normalized)) {
    return remoteJsonCache.get(normalized) as T;
  }
  const existing = !options?.forceRefresh ? inflightRequests.get(normalized) : undefined;
  if (existing) {
    return (await existing) as T | null;
  }

  const job = (async (): Promise<T | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);
    try {
      const res = await fetch(`${RAW_R2_PUBLIC_URL}${normalized}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as T;
      remoteJsonCache.set(normalized, data);
      return data;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      inflightRequests.delete(normalized);
    }
  })();

  inflightRequests.set(normalized, job);
  return job;
}

export async function fetchRemoteCardDossier(cardId: string): Promise<MobileCardDossier | null> {
  const safeId = cardId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  return fetchR2Json<MobileCardDossier>(`/dossiers/${safeId}.json`);
}
