import worker from './worker.js';
import { handleSeoRoute, injectSeo } from './seo.js';
import { handleMcpRoute } from './mcp.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    const mcpRes = await handleMcpRoute(request, url);
    if (mcpRes) return mcpRes;

    if (method === 'GET' || method === 'HEAD') {
      const seoRes = handleSeoRoute(url);
      if (seoRes) return seoRes;
    }

    const upstreamReq = method === 'HEAD' ? new Request(request.url, { method: 'GET', headers: request.headers }) : request;
    const res = await worker.fetch(upstreamReq, env, ctx);
    const contentType = res.headers.get('content-type') || '';

    if (res.status === 200 && contentType.includes('text/html')) {
      const html = method === 'HEAD' ? null : injectSeo(await res.text(), url.pathname);
      return new Response(html, { status: res.status, headers: new Headers(res.headers) });
    }

    if (url.pathname.startsWith('/api/') || url.pathname === '/openapi.json') {
      const headers = new Headers(res.headers);
      headers.set('x-robots-tag', 'noindex');
      return new Response(method === 'HEAD' ? null : res.body, { status: res.status, headers });
    }

    return method === 'HEAD' ? new Response(null, { status: res.status, headers: new Headers(res.headers) }) : res;
  },
};
