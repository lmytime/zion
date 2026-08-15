/**
 * ZIon is served from a path, not a hostname: preview.lmytime.com/zion.
 *
 * Cloudflare maps a custom domain to a host, so a plain static deployment
 * would look for /zion/index.html and find nothing — the assets sit at the
 * root of app/. This Worker strips the prefix before handing the request to
 * the asset server, which is the one thing a bare static deployment cannot do
 * and the reason ZIon runs on Workers rather than Pages.
 *
 * It also serves correctly with no prefix at all, so the workers.dev URL and
 * any future custom domain keep working without a second configuration.
 */

const PREFIX = '/zion';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // /zion -> /zion/ so that relative links inside index.html resolve against
    // the directory rather than against the parent.
    if (url.pathname === PREFIX) {
      url.pathname = `${PREFIX}/`;
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname.startsWith(`${PREFIX}/`)) {
      const inner = new URL(url);
      inner.pathname = url.pathname.slice(PREFIX.length) || '/';
      return env.ASSETS.fetch(new Request(inner, request));
    }

    return env.ASSETS.fetch(request);
  },
};
