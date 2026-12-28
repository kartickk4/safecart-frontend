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

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const targetUrl = `https://securekaro-f19f2.firebaseapp.com${url.pathname}${url.search}`;

  const headers = new Headers();
  for (const name of ALLOWED_PROXY_REQ_HEADERS) {
    const val = context.request.headers.get(name);
    if (val) headers.set(name, val);
  }
  headers.set('Host', 'securekaro-f19f2.firebaseapp.com');

  const init = {
    method: context.request.method,
    headers,
    redirect: 'manual'
  };

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    init.body = context.request.body;
  }

  const upstream = await fetch(targetUrl, init);
  const resp = new Response(upstream.body, upstream);
  for (const [k, v] of Object.entries(AUTH_PROXY_HEADERS)) {
    resp.headers.set(k, v);
  }
  return resp;
}
