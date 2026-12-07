import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artistsDir = path.join(root, "artists");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalise(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function formatDate(value) {
  if (!value) return "Official release";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Official release";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  }).format(date);
}

function loadRoster() {
  const source = read("artists.js");
  const match = source.match(/window\.NGS_ARTISTS\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) throw new Error("artists.js must expose window.NGS_ARTISTS");
  return JSON.parse(match[1]);
}

function loadProfiles(roster) {
  const context = vm.createContext({ window: {} });
  for (const relativePath of ["artist-profiles.js", "artist-profiles-expanded.js"]) {
    if (!fs.existsSync(path.join(root, relativePath))) continue;
    vm.runInContext(read(relativePath), context, { filename: relativePath });
  }

  for (const artist of roster) {
    const relativePath = path.join("artists", artist.slug, "profile.js");
    if (!fs.existsSync(path.join(root, relativePath))) continue;
    vm.runInContext(read(relativePath), context, { filename: relativePath });
  }

  return context.window.NGS_ARTIST_PROFILES || {};
}

function loadImages() {
  const context = vm.createContext({ window: {} });
  if (fs.existsSync(path.join(root, "artist-images.js"))) {
    vm.runInContext(read("artist-images.js"), context, { filename: "artist-images.js" });
  }
  return context.window.NGS_ARTIST_IMAGES || {};
}

function aliasesFor(profile) {
  return [profile?.name, ...(Array.isArray(profile?.catalogueAliases) ? profile.catalogueAliases : [])]
    .map(normalise)
    .filter(Boolean);
}

function releaseCredits(release) {
  const split = value => normalise(value).split(/\s+(?:x|×|feat\.?|ft\.?|with|and)\s+|\s*[&,]\s*/).filter(Boolean);
  const credits = new Set([normalise(release?.artist), ...split(release?.artist)]);
  const parts = String(release?.rawTitle || "").split("|").map(part => part.trim());
  const prefix = parts[0]?.match(/^(.+?)\s[-–—]\s/);
  if (prefix) for (const credit of split(prefix[1])) credits.add(credit);
  // Some uploads put the artist credit immediately after the song title.
  if (parts[1] && normalise(parts[0]) === normalise(release?.title)) {
    for (const credit of split(parts[1])) credits.add(credit);
  }
  return credits;
}

function releaseMatchesProfile(release, profile) {
  const credits = releaseCredits(release);
  return aliasesFor(profile).some(alias => credits.has(alias));
}

function releasesFor(profile, catalogue) {
  const matched = catalogue.filter((release) => releaseMatchesProfile(release, profile));
  const seen = new Set(matched.map((release) => release.id));
  const extras = Array.isArray(profile?.additionalReleases) ? profile.additionalReleases : [];

  for (const release of extras) {
    const id = String(release?.id || "").trim();
    if (!id || seen.has(id)) continue;
    matched.push({
      id,
      artist: release.artist || profile.name,
      title: release.title || profile.featuredVideo?.title || "Official release",
      group: release.group || profile.genre,
      published: release.published || "",
      slug: release.slug || "",
      url: release.url || "",
    });
    seen.add(id);
  }

  matched.sort((a, b) => {
    const aTime = Date.parse(a.published || "") || 0;
    const bTime = Date.parse(b.published || "") || 0;
    return bTime - aTime || String(a.title || "").localeCompare(String(b.title || ""), "en-GB");
  });
  return matched;
}

function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘']/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function releasePath(release) {
  if (String(release?.url || "").startsWith("/releases/")) return release.url;
  const slug = String(release?.slug || "").trim() || slugify(`${release?.artist || "release"}-${release?.title || "track"}`);
  return `/releases/${slug}/`;
}

function monogram(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map((word) => word[0]).join("") || "NG").toUpperCase();
}

function extractOgImage(html) {
  const match = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i)
    || html.match(/<meta\s+content=["']([^"']+)["']\s+property=["']og:image["']/i);
  return match ? match[1] : "";
}

function portraitFor(profile, imageMap, originalHtml) {
  const library = profile.imageKey ? imageMap[profile.imageKey] : null;
  return String(
    profile.image
      || library?.portrait
      || library?.src
      || extractOgImage(originalHtml)
      || "",
  ).trim();
}

function renderPortrait(profile, imageMap, originalHtml) {
  const src = portraitFor(profile, imageMap, originalHtml);
  const position = String(profile.imagePosition || imageMap[profile.imageKey]?.position || "50% 35%").trim();
  if (!src) {
    return `<div class="profile-image-shell profile-image-missing" aria-label="${escapeHtml(profile.name)} portrait unavailable"></div>`;
  }
  return `
      <div class="profile-image-shell">
        <img class="profile-image" src="${escapeHtml(src)}" alt="${escapeHtml(profile.imageAlt || `${profile.name} artist portrait`)}" style="object-position:${escapeHtml(position)}">
        <div class="profile-image-label"><strong>${escapeHtml(profile.name)}</strong><span>${escapeHtml(profile.genre)}</span></div>
      </div>`;
}

function renderReleaseCard(release, inlineVideoId = "") {
  const isFeaturedVideo = release.id === inlineVideoId;
  const artDestination = isFeaturedVideo ? "#featured-release" : releasePath(release);
  const artLabel = isFeaturedVideo ? `Play ${release.title} by ${release.artist} on this page` : `View ${release.title} by ${release.artist}`;
  return `
        <article class="discography-card">
          <a class="discography-art" data-monogram="${escapeHtml(monogram(release.artist))}" href="${escapeHtml(artDestination)}" aria-label="${escapeHtml(artLabel)}">
            <img loading="lazy" decoding="async" src="https://i.ytimg.com/vi/${encodeURIComponent(release.id)}/hqdefault.jpg" alt="${escapeHtml(release.title)} by ${escapeHtml(release.artist)} artwork">
            <span class="discography-play-mark" aria-hidden="true">▶</span>
          </a>
          <div class="discography-card-body">
            <span class="discography-genre">${escapeHtml(release.group || "Official release")}</span>
            <h3>${escapeHtml(release.title)}</h3>
            <p>${escapeHtml(formatDate(release.published))}</p>
            <div class="discography-card-actions">
              ${isFeaturedVideo ? '<a class="discography-inline-play" href="#featured-release">▶ Play here</a>' : ""}
              <a href="${escapeHtml(releasePath(release))}">Release page →</a>
              <a href="https://www.youtube.com/watch?v=${encodeURIComponent(release.id)}" target="_blank" rel="noopener">YouTube ↗</a>
            </div>
          </div>
        </article>`;
}

function similarArtists(profile, profileByName, published) {
  const name = normalise(profile.name);
  const ownAliases = new Set(aliasesFor(profile));
  const editorial = new Set((profile.related || []).map(x => normalise(x.name)));
  const belongs = (release, aliases) => [...releaseCredits(release)].some(x => aliases.has(x));
  const own = published.filter(r => belongs(r, ownAliases));
  const groups = new Set(own.map(r => normalise(r.group)).filter(Boolean));
  const candidates = [...profileByName.values()].filter(target => target !== profile && normalise(target.name) !== name && /^\/artists\/[a-z0-9-]+\/$/.test(target.path || "") && fs.existsSync(path.join(root, target.path.slice(1), "index.html")));
  return candidates.map(target => {
    const aliases = new Set(aliasesFor(target));
    const releases = published.filter(r => belongs(r, aliases));
    const shared = own.filter(r => belongs(r, aliases)).length;
    const direct = editorial.has(normalise(target.name));
    const reciprocal = (target.related || []).some(x => normalise(x.name) === name);
    const genre = releases.some(r => groups.has(normalise(r.group))) || (normalise(profile.genre) !== "" && normalise(profile.genre) === normalise(target.genre));
    const score = (shared ? 100 : 0) + (direct ? 50 : 0) + (reciprocal ? 20 : 0) + (genre ? 10 : 0);
    return {target, score, reason: shared ? "Shared release credit" : direct || reciprocal ? "Editorial artist connection" : "Related genre"};
  }).filter(x => x.score > 0).sort((a,b) => b.score-a.score || a.target.name.localeCompare(b.target.name,"en-GB")).slice(0,3);
}

function relatedProfile(profile, profileByName) {
  const published = catalogue.filter(r => r.contentType === "full-release" && Number.isFinite(Date.parse(r.published)) && Date.parse(r.published) <= Date.now());
  const related = similarArtists(profile, profileByName, published);
  if (!related.length) return "";
  const cards = related.map(({target,reason}) => `
            <a class="related-card" href="${escapeHtml(target.path)}" title="${escapeHtml(reason)}">
              <strong>${escapeHtml(target.name)}</strong>
              <span>${escapeHtml(target.genre || "NextGen Sessions artist")} · ${escapeHtml(reason)}</span>
            </a>`).join("");
  return `
        <aside class="profile-related">
          <h3>Related artists</h3>
          <div class="related-list">${cards}
          </div>
        </aside>`;
}

function renderMain(slug, profile, releases, imageMap, originalHtml, profileByName) {
  const latest = releases[0] || null;
  // Every artist automatically gets a player for an actually published catalogue video.
  // Never embed profile overrides or scheduled/unverified video IDs.
  const publishedIds = new Set(catalogue.map((item) => item.id));
  const verifiedFeatured = releases.find((release) => release.id === profile.featuredVideo?.id && publishedIds.has(release.id))
    || releases.find((release) => publishedIds.has(release.id))
    || null;
  const bio = Array.isArray(profile.bio) ? profile.bio : [];
  const bioMarkup = bio.map((paragraph) => `<p data-static-bio>${escapeHtml(paragraph)}</p>`).join("\n          ");
  const releaseMarkup = releases.length
    ? releases.map((release) => renderReleaseCard(release, verifiedFeatured?.id || "")).join("")
    : '<div class="discography-empty">No published catalogue releases are available for this artist yet.</div>';
  const latestAction = latest
    ? `<a class="button button-primary" href="${escapeHtml(releasePath(latest))}">Latest release: ${escapeHtml(latest.title)}</a>`
    : "";
  const youtubeAction = profile.youtubeUrl
    ? `<a class="button button-secondary" href="${escapeHtml(profile.youtubeUrl)}" target="_blank" rel="noopener">Explore on YouTube</a>`
    : "";

  const featuredVideoMarkup = verifiedFeatured
    ? `<section class="profile-section" id="featured-release" aria-labelledby="featured-release-title">
      <div class="profile-section-heading">
        <p class="eyebrow">Official video</p>
        <h2 id="featured-release-title">Watch ${escapeHtml(verifiedFeatured.title)}</h2>
      </div>
      <article class="profile-video-card">
        <div class="profile-video-frame">
          <iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(verifiedFeatured.id)}?rel=0" title="${escapeHtml(profile.name)} — ${escapeHtml(verifiedFeatured.title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
        </div>
        <div class="profile-video-copy"><h3>${escapeHtml(verifiedFeatured.title)}</h3><p><a href="https://www.youtube.com/watch?v=${encodeURIComponent(verifiedFeatured.id)}" target="_blank" rel="noopener">Watch on YouTube ↗</a></p></div>
      </article>
    </section>`
    : "";

  return `<main class="profile-main" id="artistProfile" data-artist="${escapeHtml(slug)}" data-static-profile="true">
    <section class="profile-hero">
      <div>
        <a class="profile-back" href="/artists/">← Back to all artists</a>
        <span class="profile-genre">${escapeHtml(profile.genre)}</span>
        <h1 class="profile-title">${escapeHtml(profile.name)}</h1>
        <p class="profile-headline">${escapeHtml(profile.headline)}</p>
        <p class="profile-location">${escapeHtml(profile.location || "NextGen Sessions")}</p>
        <div class="discography-actions">${latestAction}${youtubeAction}</div>
      </div>
      ${renderPortrait(profile, imageMap, originalHtml)}
    </section>

    ${featuredVideoMarkup}

    <section class="profile-section" id="artist-discography" aria-labelledby="artistDiscographyTitle">
      <div class="profile-section-heading profile-section-heading-split">
        <div>
          <p class="eyebrow">Official catalogue</p>
          <h2 id="artistDiscographyTitle">${escapeHtml(profile.name)} releases</h2>
          <p>Published NextGen Sessions releases from the verified catalogue.</p>
        </div>
        <span class="discography-count">${releases.length} release${releases.length === 1 ? "" : "s"}</span>
      </div>
      <div class="discography-grid">${releaseMarkup}
      </div>
    </section>

    <section class="profile-section" id="about-artist" aria-labelledby="aboutArtistTitle">
      <div class="profile-section-heading">
        <p class="eyebrow">Artist profile</p>
        <h2 id="aboutArtistTitle">About ${escapeHtml(profile.name)}</h2>
        <p>${escapeHtml(profile.headline)}</p>
      </div>
      <div class="profile-bio-grid">
        <div class="profile-bio">
          ${bioMarkup || `<p data-static-bio>${escapeHtml(profile.headline)}</p>`}
        </div>
        ${relatedProfile(profile, profileByName)}
      </div>
    </section>

    <section class="profile-section">
      <div class="profile-cta">
        <div>
          <p class="eyebrow">NextGen Sessions</p>
          <h2>Discover more original music.</h2>
          <p>Explore the full artist roster and verified release catalogue.</p>
        </div>
        <div class="discography-actions">
          <a class="button button-primary" href="/releases/">Browse releases</a>
          <a class="button button-secondary" href="/artists/">All artists</a>
        </div>
      </div>
    </section>
  </main>`;
}

function replaceMain(html, replacement) {
  const pattern = /<main\b[^>]*\bid=["']artistProfile["'][^>]*>[\s\S]*?<\/main>/i;
  if (!pattern.test(html)) throw new Error("artist page does not contain #artistProfile main element");
  return html.replace(pattern, replacement);
}

const roster = loadRoster();
const profiles = loadProfiles(roster);
const imageMap = loadImages();
const releasePayload = JSON.parse(read("releases.json"));
const catalogue = Array.isArray(releasePayload.releases) ? releasePayload.releases : [];
const profileByName = new Map(Object.values(profiles).map((profile) => [normalise(profile.name), profile]));
let rendered = 0;

for (const rosterArtist of roster) {
  const slug = rosterArtist.slug;
  const profile = profiles[slug];
  if (!profile) throw new Error(`Missing profile data for ${rosterArtist.name} (${slug})`);

  const pagePath = path.join(artistsDir, slug, "index.html");
  if (!fs.existsSync(pagePath)) throw new Error(`Missing artist page: artists/${slug}/index.html`);

  const originalHtml = fs.readFileSync(pagePath, "utf8");
  const releases = releasesFor(profile, catalogue);
  const main = renderMain(slug, profile, releases, imageMap, originalHtml, profileByName);
  let nextHtml = replaceMain(originalHtml, main);
  // The shared runtime installs responsive mobile navigation and conversion links.
  // Static-rendered artist pages must load it even when artist-profile.js is absent.
  if (!/<script\b[^>]*src=["\']\/site-metrics\.js(?:\?[^"\']*)?["\']/i.test(nextHtml)) {
    nextHtml = nextHtml.replace(/<\/body>/i, '  <script src="/site-metrics.js?v=20261019-profile-shell1" defer></script>\n</body>');
  }
  // Every artist is album-ready, including artists without a published album.
  if (!/<script\b[^>]*src=["']\/artist-albums\.js(?:\?[^"']*)?["']/i.test(nextHtml)) {
    const loader = '<script src="/artist-albums.js?v=20261203-albums1" defer></script>\n';
    const dashboard = /<script\b[^>]*src=["']\/artist-dashboard-2027\.js[^"']*["'][^>]*><\/script>/i;
    nextHtml = dashboard.test(nextHtml) ? nextHtml.replace(dashboard, match => loader + match) : nextHtml.replace(/<\/body>/i, loader + "</body>");
  }
  fs.writeFileSync(pagePath, nextHtml);
  rendered += 1;
}

console.log(`Rendered ${rendered} crawlable artist profiles from the shared profile data and verified catalogue.`);
