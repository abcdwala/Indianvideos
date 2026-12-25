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
  <meta name="theme-color" content="#07090e" />

  <link rel="preconnect" href="https://telegram.org" crossorigin />
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />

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
  <div class="ambient-glow" aria-hidden="true"></div>

  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand" id="homeBtn" role="button" tabindex="0">
        <div class="brand-icon">▶</div>
        <div class="brand-text">
          <div class="brand-name">indian<span>videos</span></div>
          <div class="brand-tag">HD STREAMING</div>
        </div>
      </div>

      <div class="top-right-actions">
        <button class="free-pill-btn" id="shareRewardTopBtn" title="Share & Get Ad-Free Videos">🎁 Free</button>
        <button class="vip-pill-btn" id="vipTopBtn" title="Premium Plans">💎 VIP</button>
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
        <span class="search-icon" aria-hidden="true">🔍</span>
        <input type="search" id="searchInput" placeholder="Search viral videos, categories..." aria-label="Search videos" />
        <button class="search-clear-btn" id="searchClearBtn" type="button" aria-label="Clear search">✕</button>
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
    <!-- Website Broadcast Banner -->
    <div class="broadcast-banner" id="broadcastBanner" role="region" aria-label="Announcement">
      <div class="bc-icon">📢</div>
      <div class="bc-content">
        <div class="bc-title" id="bcBannerTitle">Announcement</div>
        <div class="bc-msg" id="bcBannerMsg"></div>
      </div>
      <div class="bc-actions">
        <a class="btn active bc-cta" id="bcBannerBtn" target="_blank" rel="noopener noreferrer">Open</a>
        <button class="bc-close" id="bcBannerClose" type="button" aria-label="Dismiss Announcement">✕</button>
      </div>
    </div>

    <!-- Home, Trending & VIP Feed -->
    <section class="feed-section" id="feedSection">
      <!-- VIP Section Status Banner -->
      <div class="vip-section-banner" id="vipSectionBanner">
        <div class="vsb-left">
          <div class="vsb-icon" id="vsbIcon">👑</div>
          <div>
            <div class="vsb-title" id="vsbTitle">VIP Exclusive Collection</div>
            <div class="vsb-sub" id="vsbSub">Unlock all Premium Videos & go 100% Ad-Free</div>
          </div>
        </div>
        <button class="btn active vsb-btn" id="vsbBuyBtn" type="button">Buy VIP 💎</button>
      </div>

      <!-- Share & Get Ads-Free Compact Bar -->
      <div class="share-earn-bar" id="shareEarnBar">
        <div class="se-left">
          <div class="se-badge">🎁</div>
          <div class="se-text">
            <div class="se-title" id="seBarTitle">Share & Get 5 Ad-Free Videos!</div>
            <div class="se-sub" id="seBarSub">Bonus Ad-Free Credits: 0 • 1 Share = 5 Videos</div>
          </div>
        </div>
        <button class="btn active se-btn" id="seBarBtn" type="button">Share 🚀</button>
      </div>

      <div class="quick-cats-wrap" id="quickCatsStrip" aria-label="Quick Categories"></div>

      <div class="recent-strip-wrap" id="recentStripWrap">
        <div class="recent-head">
          <span>🕒 Recently Watched</span>
          <button class="recent-clear-btn" id="clearRecentBtn" type="button">Clear</button>
        </div>
        <div class="recent-strip" id="recentStrip"></div>
      </div>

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

    <!-- Me (Telegram Profile + Share & Earn + Plans + QR + Support) -->
    <section class="me-view" id="meView" aria-label="My Profile"></section>
  </main>

  <footer>
    © ${new Date().getFullYear()} Indianvideos • Fast Mobile & Desktop Online Video Streaming
  </footer>

  <!-- Fixed 5-Tab Bottom Navigation Bar (Home | Trend | VIP | Shorts | Me) -->
  <nav class="main-nav" aria-label="Main Navigation">
    <div class="main-nav-inner">
      <button class="nav-tab active" data-nav="home"><span>🏠</span><span>Home</span></button>
      <button class="nav-tab" data-nav="trending"><span>🔥</span><span>Trend</span></button>
      <button class="nav-tab nav-vip" data-nav="vip"><span>💎</span><span>VIP</span></button>
      <button class="nav-tab" data-nav="shorts"><span>🎬</span><span>Shorts</span></button>
      <button class="nav-tab" data-nav="me"><span>👤</span><span>Me</span></button>
    </div>
  </nav>

  <!-- Share & Earn Modal -->
  <div class="sheet-modal" id="shareEarnModal" role="dialog" aria-modal="true">
    <div class="sheet-box bc-popup-box">
      <div class="sheet-head">
        <h2>🎁 Share & Get Ad-Free Videos</h2>
        <button class="cat-close-btn" id="closeShareEarnModal">✕</button>
      </div>
      <div class="sheet-body" id="shareEarnModalBody"></div>
    </div>
  </div>

  <!-- Website Broadcast Popup Modal -->
  <div class="sheet-modal" id="broadcastPopup" role="dialog" aria-modal="true">
    <div class="sheet-box bc-popup-box">
      <div class="sheet-head">
        <h2 id="bcPopupTitle">📢 Announcement</h2>
        <button class="cat-close-btn" id="bcPopupClose">✕</button>
      </div>
      <div class="sheet-body">
        <div class="bc-popup-msg" id="bcPopupMsg"></div>
        <div class="bc-popup-footer">
          <a class="btn active" id="bcPopupBtn" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;text-decoration:none;">Open Link</a>
          <button class="btn" id="bcPopupOkBtn" type="button" style="flex:1;">Got It</button>
        </div>
      </div>
    </div>
  </div>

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
          <button class="btn" id="playerSaveBtn" title="Save Video">🔖</button>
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
        <iframe
          id="embedPlayer"
          class="embed-frame"
          allowfullscreen
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          referrerpolicy="no-referrer"
        ></iframe>
        <div class="buffering-overlay" id="bufferingOverlay">
          <div class="spinner"></div>
        </div>
      </div>

      <div class="player-controls-extra" id="playerControlsExtra">
        <button class="btn" id="skipBackBtn" type="button">↶ 10s</button>
        <button class="btn" id="playPauseBtn" type="button">▶ Play</button>
        <button class="btn" id="skipForwardBtn" type="button">10s ↷</button>
        <button class="btn" id="nextVideoBtn" type="button">Next ⏭</button>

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
        <div class="desc-toggle-wrap" id="descToggleWrap">
          <button class="desc-toggle-btn" id="descToggleBtn" type="button">📝 Show Description ▾</button>
        </div>
        <div class="player-desc" id="modalDesc"></div>
        <div class="player-upnext" id="playerUpNext"></div>
        <div id="playerAdSlot" style="margin-top:14px;min-height:250px;display:flex;align-items:center;justify-content:center;width:100%;"></div>
      </div>
    </div>
  </div>

  <div class="toast" id="toast">Link Copied!</div>

  <script>${getClientScript({ tabsJson, catsJson, initialJson, sharedJson })}</script>
</body>
</html>`;
}
