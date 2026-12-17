const CANONICAL_ORIGIN = "https://nextgensessions.com";
const LEGACY_HOSTS = new Set([
  "nextgensessions.pages.dev",
  "www.nextgensessions.com"
]);

const MOBILE_NAV_VERSION = "20261202-about1";
const VISUAL_SYSTEM_VERSION = "20261202-phase3";
const ANDRE_PORTRAIT_VERSION = "20260806-andre3";
const STARLIGHT_VERSION = "20261204-perf2";
const HEADER_LOGO_SRC = "/assets/nextgen-header-wordmark-2026.webp";

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://i.ytimg.com https://images.pexels.com",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-src https://www.youtube-nocookie.com",
    "media-src 'none'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "upgrade-insecure-requests"
  ].join("; "),
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-Frame-Options": "SAMEORIGIN"
});

function withSecurityHeaders(response, allowTurnstile = false) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, allowTurnstile && name === 'Content-Security-Policy'
      ? value.replace('https://s.ytimg.com', 'https://s.ytimg.com https://challenges.cloudflare.com').replace("frame-src https://www.youtube-nocookie.com", "frame-src https://www.youtube-nocookie.com https://challenges.cloudflare.com")
      : value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

class HeaderLogoRewriter {
  element(element) {
    element.setAttribute("src", HEADER_LOGO_SRC);
    element.setAttribute("width", "1600");
    element.setAttribute("height", "663");
  }
}

class SharedFooterRewriter {
  element(element) {
    const links = [
      ["Home", "/"], ["Artists", "/artists/"], ["Releases", "/releases/"],
      ["Albums", "/albums/"], ["Genres", "/genres/"], ["Mixes", "/mixes/"],
      ["Search", "/search/"], ["My Library", "/library/"], ["About", "/about/"],
      ["Submit", "/submit"], ["Privacy", "/privacy/"],
      ["YouTube", "https://www.youtube.com/@NextGenSessions"],
      ["TikTok", "https://www.tiktok.com/@nextgensessions"],
      ["Instagram", "https://www.instagram.com/next.gensessions/"],
      ["Contact", "mailto:contact@nextgensessions.com"]
    ];
    element.setInnerContent(links.map(([label, href]) =>
      '<a href="' + href + '"' + (href.startsWith("https:") ? ' target="_blank" rel="noopener"' : '') + '>' + label + '</a>'
    ).join(""), { html: true });
  }
}

// Track references already present in the original document before appending shared assets.
class ExistingAssetTracker {
  constructor(seen, attribute) { this.seen = seen; this.attribute = attribute; }
  element(element) {
    const value = element.getAttribute(this.attribute);
    if (!value) return;
    try {
      const url = new URL(value, CANONICAL_ORIGIN);
      if (url.origin === CANONICAL_ORIGIN) this.seen.add(url.pathname);
    } catch (_) {}
  }
}

class MobileNavHeadInjector {
  constructor(seen) { this.seen = seen; }
  element(element) {
    element.onEndTag(tag => {
      if (!this.seen.has("/mobile-nav.css")) tag.before(
        `<link rel="stylesheet" href="/mobile-nav.css?v=${MOBILE_NAV_VERSION}">`, { html: true });
    });
  }
}

class VisualSystemHeadInjector {
  element(element) {
    element.append(
      `<link rel="stylesheet" href="/visual-system.css?v=${VISUAL_SYSTEM_VERSION}">`,
      { html: true }
    );
  }
}

class VisualSystemBodyMarker {
  element(element) {
    const classes = (element.getAttribute("class") || "").split(/\s+/).filter(Boolean);
    if (!classes.includes("ngs-visual-system")) classes.push("ngs-visual-system");
    element.setAttribute("class", classes.join(" "));
  }
}

class AboutLinkRewriter {
  element(element) { element.setAttribute("href", "/about/"); element.removeAttribute("data-dash-open"); }
}

class StarlightHeadInjector {
  element(element) {
    element.append('<link rel="stylesheet" href="/starlight.css?v=20261204-v42">', { html: true });
  }
}
class StarlightBodyInjector {
  constructor(seen) { this.seen = seen; }
  element(element) {
    element.onEndTag(tag => {
      if (!this.seen.has("/starlight.js")) tag.before(`<script src="/starlight.js?v=${STARLIGHT_VERSION}" defer></script>`, { html: true });
    });
  }
}

class SharedBodyInjector {
  constructor(seen, pathname) { this.seen = seen; this.pathname = pathname.replace(/\/+$/, "") || "/"; }
  element(element) {
    element.onEndTag(tag => {
      if (!this.seen.has("/mobile-nav.js")) tag.before(
        `<script src="/mobile-nav.js?v=${MOBILE_NAV_VERSION}" defer></script>`, { html: true });
      // The portrait script itself exits on every other route.
      if ((this.pathname === "/artists" || this.pathname === "/artists/andre-kadeem") &&
          !this.seen.has("/andre-kadeem-portrait.js")) tag.before(
        `<script src="/andre-kadeem-portrait.js?v=${ANDRE_PORTRAIT_VERSION}" defer></script>`, { html: true });
    });
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const hostname = url.hostname.toLowerCase();

  if (LEGACY_HOSTS.has(hostname)) {
    const destination = new URL(url.pathname + url.search, CANONICAL_ORIGIN);
    return withSecurityHeaders(Response.redirect(destination.toString(), 301));
  }

  if (url.pathname === "/submit.html") {
    url.pathname = "/submit";
    return withSecurityHeaders(Response.redirect(url.toString(), 301));
  }

  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  const shouldEnhance = context.request.method === "GET" && contentType.includes("text/html");

  if (!shouldEnhance) return withSecurityHeaders(response);

  const seen = new Set();
  const rewriter = new HTMLRewriter()
    .on("link[href]", new ExistingAssetTracker(seen, "href"))
    .on("script[src]", new ExistingAssetTracker(seen, "src"))
    .on("a.brand img", new HeaderLogoRewriter())
    .on("head", new MobileNavHeadInjector(seen))
    .on('a[href="/#about"], a[href="/#about-nextgen"]', new AboutLinkRewriter())
    .on("footer.site-footer .footer-links", new SharedFooterRewriter())
    .on("body", new SharedBodyInjector(seen, url.pathname));

  // Keep the approved home dashboard and private operations UI unchanged.
  if (/^\/(artists|releases|albums|genres|mixes|library|search)(\/|$)/.test(url.pathname) || url.pathname === "/submit") {
    rewriter.on("head", new VisualSystemHeadInjector());
    rewriter.on("body", new VisualSystemBodyMarker());
  }
  // All public HTML pages share the effect; the approved home has its own
  // versioned assets. Private operations routes are deliberately excluded.
  if (url.pathname !== "/" && url.pathname !== "/index.html" && !/^\/ops(?:\/|$)/.test(url.pathname)) {
    rewriter.on("head", new StarlightHeadInjector());
    rewriter.on("body", new StarlightBodyInjector(seen));
  }
  const enhancedResponse = rewriter.transform(response);

  return withSecurityHeaders(enhancedResponse, /^\/producers(?:\/|\/index\.html)?$/.test(url.pathname));
}
