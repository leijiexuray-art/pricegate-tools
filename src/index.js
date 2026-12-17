import worker from './worker.js';
import { handleSeoRoute, injectSeo } from './seo.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if (method === 'GET' || method === 'HEAD') {
      const seoRes = handleSeoRoute(url);
      if (seoRes) return seoRes;
    }

    const res = await worker.fetch(request, env, ctx);
    const contentType = res.headers.get('content-type') || '';

    if (res.status === 200 && contentType.includes('text/html')) {
      const html = await res.text();
      return new Response(injectSeo(html, url.pathname), { status: res.status, headers: new Headers(res.headers) });
    }

    if (url.pathname.startsWith('/api/') || url.pathname === '/openapi.json') {
      const headers = new Headers(res.headers);
      headers.set('x-robots-tag', 'noindex');
      return new Response(res.body, { status: res.status, headers });
    }

    return res;
  },
};
