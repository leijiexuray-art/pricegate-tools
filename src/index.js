import worker from './worker.js';
import { handleSeoRoute, injectSeo } from './seo.js';
import { handleMcpRoute } from './mcp.js';

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#064e3b"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><path d="M64 18l38 14v28c0 25.4-16.2 47.8-38 54-21.8-6.2-38-28.6-38-54V32l38-14z" fill="none" stroke="#34d399" stroke-width="6"/><path d="M69 36L46 68h19l-6 24 23-32H63l6-24z" fill="#38bdf8"/></svg>`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if ((method === 'GET' || method === 'HEAD') && url.pathname === '/icon.svg') {
      return new Response(method === 'HEAD' ? null : ICON_SVG, {
        status: 200,
        headers: {
          'content-type': 'image/svg+xml; charset=utf-8',
          'cache-control': 'public, max-age=86400',
          'access-control-allow-origin': '*',
        },
      });
    }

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
