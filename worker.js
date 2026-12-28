const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://apis.google.com https://www.gstatic.com https://accounts.google.com https://sdk.cashfree.com https://app.chatwoot.com https://*.securekaro.in; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://app.chatwoot.com https://*.securekaro.in; img-src 'self' data: blob: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.securekaro.in wss://*.securekaro.in https://safecart-backend-1.onrender.com https://app.chatwoot.com wss://app.chatwoot.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.cashfree.com https://sandbox.cashfree.com https://payments.cashfree.com; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://sdk.cashfree.com https://payments.cashfree.com https://payments-test.cashfree.com https://app.chatwoot.com https://*.securekaro.in; object-src 'none'; base-uri 'self'; frame-ancestors 'none';"
};

const AUTH_PROXY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

const ALLOWED_PROXY_REQ_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'origin',
  'referer',
  'user-agent',
  'sec-fetch-dest',
  'sec-fetch-mode',
  'sec-fetch-site'
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname.startsWith('/__/auth/')) {
      const targetUrl = `https://securekaro-f19f2.firebaseapp.com${url.pathname}${url.search}`;
      const headers = new Headers();
      for (const name of ALLOWED_PROXY_REQ_HEADERS) {
        const val = request.headers.get(name);
        if (val) headers.set(name, val);
      }
      headers.set('Host', 'securekaro-f19f2.firebaseapp.com');
      const upstream = await fetch(targetUrl, {
        method: request.method,
        headers,
        body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
        redirect: 'manual'
      });
      const authResp = new Response(upstream.body, upstream);
      for (const [k, v] of Object.entries(AUTH_PROXY_HEADERS)) {
        authResp.headers.set(k, v);
      }
      return authResp;
    }
    const assetResponse = await env.ASSETS.fetch(request);
    const resp = new Response(assetResponse.body, assetResponse);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      if (!resp.headers.has(k)) resp.headers.set(k, v);
    }
    return resp;
  }
};
