import { lazy } from 'react';

/**
 * Robust lazy import with automatic cache-busting reload for stale deployment chunks.
 * When a new deployment is pushed to production, users with an active tab have
 * old chunk hashes in memory. This helper catches dynamic import failures and
 * forces a hard refresh with a timestamp query param to bypass mobile browser disk cache.
 */
const RELOAD_TS_KEY = 'securekaro_last_chunk_reload';
const RELOAD_COUNT_KEY = 'securekaro_chunk_reload_count';

function buildCacheBustUrl(now) {
  const params = new URLSearchParams(window.location.search);
  params.set('_v', String(now));
  const qs = params.toString();
  return `${window.location.pathname}${qs ? `?${qs}` : ''}`;
}

export function lazyWithRetry(componentImport) {
  return lazy(async () => {
    const lastReloadTimestamp = parseInt(
      window.sessionStorage.getItem(RELOAD_TS_KEY) || '0',
      10
    );
    const reloadCount = parseInt(
      window.sessionStorage.getItem(RELOAD_COUNT_KEY) || '0',
      10
    );
    const now = Date.now();
    // Reset retry counter after 60 seconds of clean uptime
    const isFreshWindow = (now - lastReloadTimestamp) > 60000;
    const canAttemptReload = isFreshWindow || reloadCount < 1;

    try {
      const component = await componentImport();
      if (reloadCount > 0) {
        window.sessionStorage.removeItem(RELOAD_COUNT_KEY);
      }
      return component;
    } catch (error) {
      console.warn('[SecureKaro LazyLoader] Chunk load error caught:', error?.message);

      const errorText = `${error?.name || ''} ${error?.message || ''} ${error?.toString?.() || ''}`.toLowerCase();
      const isChunkLoadError =
        errorText.includes('failed to fetch dynamically imported module') ||
        errorText.includes('error loading dynamically imported module') ||
        errorText.includes('importing a module script failed') ||
        errorText.includes('unable to preload css') ||
        errorText.includes('mime type') ||
        errorText.includes('text/html') ||
        errorText.includes('loading chunk') ||
        error?.name === 'ChunkLoadError' ||
        (error instanceof SyntaxError && errorText.includes("unexpected token '<'"));

      if (isChunkLoadError && canAttemptReload) {
        window.sessionStorage.setItem(RELOAD_TS_KEY, now.toString());
        window.sessionStorage.setItem(RELOAD_COUNT_KEY, String(isFreshWindow ? 1 : reloadCount + 1));
        // Force the browser to fetch the brand new index.html with new chunk hashes once
        window.location.replace(buildCacheBustUrl(now));
        return new Promise(() => {});
      }

      throw error;
    }
  });
}


