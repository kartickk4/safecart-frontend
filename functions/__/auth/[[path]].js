export async function onRequest(context) {
  const url = new URL(context.request.url);
  const targetUrl = `https://securekaro-f19f2.firebaseapp.com${url.pathname}${url.search}`;

  const headers = new Headers(context.request.headers);
  headers.set('Host', 'securekaro-f19f2.firebaseapp.com');

  const init = {
    method: context.request.method,
    headers,
    redirect: 'manual'
  };

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    init.body = context.request.body;
  }

  return fetch(targetUrl, init);
}
