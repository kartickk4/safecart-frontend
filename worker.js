export default {
  async fetch(request, env) {
    const url = new URL(request.url);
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
    return env.ASSETS.fetch(request);
  }
};
