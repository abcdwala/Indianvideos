import { TOP_TABS, CATEGORIES } from "../text.js";
import { getStyles } from "./styles.js";
import { getClientScript } from "./client.js";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function renderHtml(origin, initialData, sharedVideo) {
  const tabsJson = JSON.stringify(TOP_TABS);
  const catsJson = JSON.stringify(CATEGORIES.map(({ id, name }) => ({ id, name })));
  const initialJson = initialData ? JSON.stringify(initialData).replace(/</g, "\\u003c") : "null";
  const sharedJson = sharedVideo ? JSON.stringify(sharedVideo).replace(/</g, "\\u003c") : "null";

  const pageTitleText = sharedVideo
    ? `${sharedVideo.title} – Indianvideos.sbs`
    : "Indianvideos – Latest Viral Desi Videos, Trending MMS & HD Clips";
  const pageDescText = sharedVideo
    ? sharedVideo.desc || `Watch ${sharedVideo.title} online in HD on Indianvideos.`
    : "Watch latest viral desi videos, trending MMS clips, and HD collections on Indianvideos. Superfast loading, mobile friendly player, and daily updated categories.";
  const pageUrl = sharedVideo ? `${origin}${sharedVideo.canonicalPath}` : `${origin}/`;
  const ogImageTag =
    sharedVideo && sharedVideo.ogImagePath
      ? `<meta property="og:image" content="${origin}${sharedVideo.ogImagePath}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta name="twitter:image" content="${origin}${sharedVideo.ogImagePath}" />`
      : "";

  const faviconSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff2e55"/><stop offset="100%" stop-color="#ff6b2b"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><polygon points="24,18 48,32 24,46" fill="#ffffff"/></svg>`
  );

  const schemaJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": sharedVideo ? "VideoObject" : "WebSite",
    name: sharedVideo ? sharedVideo.title : "Indianvideos",
    url: pageUrl,
    description: pageDescText,
    ...(sharedVideo?.ogImagePath ? { thumbnailUrl: origin + sharedVideo.ogImagePath } : {}),
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="referrer" content="same-origin" />
  <meta name="theme-color" content="#090b10" />

  <title>${escapeHtml(pageTitleText)}</title>
  <meta name="description" content="${escapeHtml(pageDescText)}" />
  <meta name="keywords" content="Indianvideos, desi videos, indian mms, viral videos, hindi audio videos, bhabhi videos, desi clips" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(pageUrl)}" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${faviconSvg}" />

  <meta property="og:type" content="${sharedVideo ? "video.other" : "website"}" />
  <meta property="og:site_name" content="Indianvideos" />
  <meta property="og:title" content="${escapeHtml(pageTitleText)}" />
  <meta property="og:description" content="${escapeHtml(pageDescText)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  ${ogImageTag}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(pageTitleText)}" />
  <meta name="twitter:description" content="${escapeHtml(pageDescText)}" />

  <script type="application/ld+json">${schemaJson}</script>
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <script src="https://sad.adsgram.ai/js/sad.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js"></script>

  <style>${getStyles()}</style>
</head>
<body oncontextmenu="return false;">
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand" id="homeBtn" role="button" tabindex="0">
        <div class="brand-icon">▶</div>
        <div class="brand-name">indian<span>videos</span></div>
      </div>

      <div class="top-right-actions">
        <button class="admin-top-btn" id="adminTopBtn">👑 Admin</button>
        <button class="menu-btn" id="menuBtn" aria-label="Open Categories Menu" aria-expanded="false" aria-controls="catDrawer">
          <span class="menu-dot" aria-hidden="true"></span>
          <span id="menuBtnLabel">Categories</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round">
            <line x1="4" y1="6" x2="20" y2="6"></line>
            <line x1="4" y1="12" x2="20" y2="12"></line>
            <line x1="4" y1="18" x2="20" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <section class="toolbar" id="toolbar" aria-label="Search and Sort">
    <div class="toolbar-inner">
      <div class="search-box">
        <input type="search" id="searchInput" placeholder="Search videos..." aria-label="Search videos" />
      </div>
      <nav class="sort-tabs" id="topTabs" aria-label="Sort Options"></nav>
    </div>
  </section>

  <!-- Slide-Over Category Menu Drawer -->
  <div class="cat-backdrop" id="catBackdrop"></div>
  <aside class="cat-drawer" id="catDrawer" role="dialog" aria-modal="true" aria-label="Categories Menu">
    <div class="cat-drawer-head">
      <div class="cat-drawer-title">
        <span>Categories</span>
        <span class="cat-count" id="catCountBadge">0</span>
      </div>
      <button class="cat-close-btn" id="catCloseBtn" aria-label="Close Categories">✕</button>
    </div>
    <div class="cat-filter-wrap">
      <input type="search" id="catFilterInput" placeholder="Filter categories..." aria-label="Filter categories" />
    </div>
    <div class="cat-list" id="catGrid"></div>
  </aside>

  <main>
    <!-- Home & Trending Feed -->
    <section class="feed-section" id="feedSection">
      <div class="feed-head">
        <h1 class="page-title" id="pageTitle">Trending Videos</h1>
        <div class="status-text" id="statusText"></div>
      </div>

      <div class="grid" id="videoGrid"></div>

      <div class="load-more-wrap">
        <button class="btn load-more-btn" id="moreBtn">Load More Videos</button>
      </div>
    </section>

    <!-- Instagram-Style Shorts Feed -->
    <section class="shorts-view" id="shortsView" aria-label="Shorts Player"></section>

    <!-- Me (Telegram Profile + Plans + QR + Support) -->
    <section class="me-view" id="meView" aria-label="My Profile"></section>
  </main>

  <footer>
    © ${new Date().getFullYear()} Indianvideos • Fast Mobile & Desktop Online Video Streaming
  </footer>

  <!-- Fixed Bottom Navigation Bar (Home | Trending | Shorts | Me) -->
  <nav class="main-nav" aria-label="Main Navigation">
    <div class="main-nav-inner">
      <button class="nav-tab active" data-nav="home"><span>🏠</span><span>Home</span></button>
      <button class="nav-tab" data-nav="trending"><span>🔥</span><span>Trending</span></button>
      <button class="nav-tab" data-nav="shorts"><span>🎬</span><span>Shorts</span></button>
      <button class="nav-tab" data-nav="me"><span>👤</span><span>Me</span></button>
    </div>
  </nav>

  <!-- Buy Premium Modal -->
  <div class="sheet-modal" id="premiumModal" role="dialog" aria-modal="true">
    <div class="sheet-box">
      <div class="sheet-head">
        <h2>💎 Go Ad-Free • Premium Plans</h2>
        <button class="cat-close-btn" id="closePremiumModal">✕</button>
      </div>
      <div class="sheet-body" id="premiumModalBody"></div>
    </div>
  </div>

  <!-- Admin Panel Modal -->
  <div class="sheet-modal" id="adminModal" role="dialog" aria-modal="true">
    <div class="sheet-box">
      <div class="sheet-head">
        <h2>👑 Admin Panel</h2>
        <button class="cat-close-btn" id="closeAdminModal">✕</button>
      </div>
      <div class="sheet-body" id="adminModalBody"></div>
    </div>
  </div>

  <!-- Cinema Video Stream Frame Modal -->
  <div class="modal" id="playerModal" role="dialog" aria-modal="true">
    <div class="player-shell">
      <div class="player-topbar">
        <button class="btn active" id="backModal">← Back</button>
        <h2 id="modalTitle">Video</h2>
        <div class="player-actions">
          <button class="btn" id="shareModalBtn" title="Copy Share Link">🔗 Share</button>
          <button class="btn" id="fsBtn" title="Fullscreen">⛶</button>
        </div>
      </div>

      <div class="stream-frame" id="streamFrame">
        <img id="playerPoster" class="player-poster-bg" draggable="false" alt="" />

        <video
          id="videoPlayer"
          autoplay
          playsinline
          preload="metadata"
          controls
          controlsList="nodownload"
          oncontextmenu="return false;"
        ></video>

        <div class="buffering-overlay" id="bufferingOverlay">
          <div class="spinner"></div>
        </div>
      </div>

      <div class="player-controls-extra">
        <button class="btn" id="skipBackBtn" type="button">↶ 10s</button>
        <button class="btn" id="playPauseBtn" type="button">▶ Play</button>
        <button class="btn" id="skipForwardBtn" type="button">10s ↷</button>

        <label for="playbackSpeed">Speed</label>
        <select id="playbackSpeed">
          <option value="0.5">0.5x</option>
          <option value="0.75">0.75x</option>
          <option value="1" selected>1x</option>
          <option value="1.25">1.25x</option>
          <option value="1.5">1.5x</option>
          <option value="2">2x</option>
        </select>

        <button class="btn" id="pipBtn" type="button">▣ PiP</button>
      </div>

      <div class="player-info">
        <div class="player-desc" id="modalDesc"></div>
        <div id="playerAdSlot" style="margin-top:14px;min-height:250px;display:flex;align-items:center;justify-content:center;width:100%;"></div>
      </div>
    </div>
  </div>

  <div class="toast" id="toast">Link Copied!</div>

  <script>${getClientScript({ tabsJson, catsJson, initialJson, sharedJson })}</script>
</body>
</html>`;
}
