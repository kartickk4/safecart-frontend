const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://apis.google.com https://www.gstatic.com https://accounts.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.securekaro.in https://*.onrender.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.phonepe.com https://api-preprod.phonepe.com; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://*.phonepe.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none';"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    const isPreviewHost = url.hostname.endsWith('.pages.dev') || url.hostname.endsWith('.workers.dev');
    if (isPreviewHost && env?.PREVIEW_PASSWORD) {
      const authHeader = request.headers.get('Authorization') || '';
      const expectedUser = env.PREVIEW_USER || 'preview';
      let authorized = false;
      if (authHeader.startsWith('Basic ')) {
        try {
          const decoded = atob(authHeader.slice(6).trim());
          const sepIdx = decoded.indexOf(':');
          if (sepIdx !== -1) {
            const user = decoded.slice(0, sepIdx);
            const pass = decoded.slice(sepIdx + 1);
            authorized = user === expectedUser && pass === env.PREVIEW_PASSWORD;
          }
        } catch {
          authorized = false;
        }
      }
      if (!authorized) {
        return new Response('Preview environment authentication required.', {
          status: 401,
          headers: {
            'WWW-Authenticate': 'Basic realm="SecureKaro Preview"',
            'X-Robots-Tag': 'noindex, nofollow',
            'Cache-Control': 'no-store'
          }
        });
      }
    }
    if (url.pathname.startsWith('/__/auth/')) {
      const targetUrl = `https://securekaro-f19f2.firebaseapp.com${url.pathname}${url.search}`;
      const headers = new Headers(request.headers);
      headers.set('Host', 'securekaro-f19f2.firebaseapp.com');
      return fetch(targetUrl, {
        method: request.method,
        headers,
        body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
        redirect: 'manual'
      });
    }
    const assetResponse = await env.ASSETS.fetch(request);
    const resp = new Response(assetResponse.body, assetResponse);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      if (!resp.headers.has(k)) resp.headers.set(k, v);
    }
    if (isPreviewHost) {
      resp.headers.set('X-Robots-Tag', 'noindex, nofollow');
    }
    return resp;
  }
};
