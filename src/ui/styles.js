export function getStyles() {
  return `
    :root {
      --bg: #090b10;
      --surface: #121621;
      --card: #171c29;
      --card-hover: #1e2436;
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #ff2e55;
      --accent-2: #ff6b2b;
      --border: #252c3f;
      --topbar-h: 57px;
      --bottomnav-h: 64px;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      background: var(--bg);
      color: var(--text);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      -webkit-user-select: none;
    }
    body.shorts-mode { overflow: hidden; }
    input, select, textarea { user-select: text; -webkit-user-select: text; }

    /* Top Header */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      height: var(--topbar-h);
      background: rgba(9, 11, 16, 0.94);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border);
      padding: 0 16px;
      display: flex;
      align-items: center;
    }
    .topbar-inner {
      width: 100%;
      max-width: 1360px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--text);
      cursor: pointer;
      flex-shrink: 0;
    }
    .brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.98rem;
      color: #fff;
      box-shadow: 0 4px 14px rgba(255, 46, 85, 0.35);
    }
    .brand-name { font-size: 1.3rem; font-weight: 800; letter-spacing: -0.4px; }
    .brand-name span { color: var(--accent); }

    .top-right-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .admin-top-btn {
      display: none;
      align-items: center;
      gap: 5px;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #fff;
      border: none;
      padding: 8px 12px;
      border-radius: 11px;
      cursor: pointer;
      font-weight: 800;
      font-size: 0.82rem;
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3);
    }
    .admin-top-btn.show { display: inline-flex; }

    .menu-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--card);
      color: var(--text);
      border: 1px solid var(--border);
      padding: 8px 14px;
      border-radius: 11px;
      cursor: pointer;
      font-weight: 700;
      font-size: 0.85rem;
      transition: all 0.18s ease;
    }
    .menu-btn:hover {
      border-color: var(--accent);
      background: var(--card-hover);
      box-shadow: 0 4px 14px rgba(255, 46, 85, 0.18);
    }
    .menu-btn.has-cat { border-color: rgba(255, 46, 85, 0.65); }
    .menu-btn svg { width: 18px; height: 18px; display: block; }
    .menu-dot {
      display: none;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      box-shadow: 0 0 8px var(--accent);
    }
    .menu-btn.has-cat .menu-dot { display: inline-block; }

    /* Search & Sort Toolbar */
    .toolbar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 10px 16px;
    }
    .toolbar.hidden { display: none; }
    .toolbar-inner {
      max-width: 1360px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      justify-content: space-between;
    }
    .search-box { flex: 1 1 240px; max-width: 360px; }
    .search-box input {
      width: 100%;
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 8px 13px;
      border-radius: 10px;
      outline: none;
      font-size: 0.88rem;
    }
    .search-box input:focus { border-color: var(--accent); }

    .sort-tabs {
      display: flex;
      gap: 6px;
      align-items: center;
      overflow-x: auto;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    .sort-tabs::-webkit-scrollbar { display: none; }

    .btn {
      background: var(--card);
      color: var(--text);
      border: 1px solid var(--border);
      padding: 7px 13px;
      border-radius: 9px;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.82rem;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .btn:hover { border-color: var(--accent); color: #fff; }
    .btn.active {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border-color: transparent;
      color: #fff;
      box-shadow: 0 3px 10px rgba(255, 46, 85, 0.3);
    }
    .btn.danger {
      background: rgba(239, 68, 68, 0.16);
      border-color: rgba(239, 68, 68, 0.45);
      color: #fca5a5;
    }
    .btn.danger:hover { background: #ef4444; color: #fff; }

    /* Fixed Bottom Nav Bar */
    .main-nav {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 45;
      height: calc(var(--bottomnav-h) + env(safe-area-inset-bottom, 0px));
      background: rgba(12, 16, 26, 0.9);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-top: 1px solid var(--border);
      padding: 8px 14px calc(8px + env(safe-area-inset-bottom, 0px));
      box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.55);
      display: flex;
      align-items: center;
    }
    .main-nav-inner {
      width: 100%;
      max-width: 680px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }
    .nav-tab {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      background: var(--card);
      color: #cbd5e1;
      border: 1px solid var(--border);
      padding: 9px 10px;
      border-radius: 12px;
      font-size: 0.84rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .nav-tab:hover { border-color: var(--accent); color: #fff; }
    .nav-tab.active {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border-color: transparent;
      color: #fff;
      box-shadow: 0 4px 14px rgba(255, 46, 85, 0.35);
    }

    /* Category Drawer */
    .cat-backdrop {
      position: fixed;
      inset: 0;
      z-index: 54;
      background: rgba(4, 6, 10, 0.72);
      backdrop-filter: blur(6px);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.24s ease;
    }
    .cat-backdrop.open { opacity: 1; pointer-events: auto; }
    .cat-drawer {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      z-index: 55;
      width: min(88vw, 370px);
      background: #0e121c;
      border-left: 1px solid var(--border);
      box-shadow: -16px 0 50px rgba(0, 0, 0, 0.75);
      display: flex;
      flex-direction: column;
      transform: translateX(100%);
      transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .cat-drawer.open { transform: translateX(0); }
    .cat-drawer-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
      background: #121725;
    }
    .cat-drawer-title { display: flex; align-items: center; gap: 8px; font-size: 1rem; font-weight: 800; }
    .cat-count {
      font-size: 0.72rem;
      font-weight: 700;
      color: #fff;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      padding: 2px 8px;
      border-radius: 999px;
    }
    .cat-close-btn {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 1.05rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cat-close-btn:hover { border-color: var(--accent); background: var(--accent); color: #fff; }
    .cat-filter-wrap {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      background: #101521;
    }
    .cat-filter-wrap input {
      width: 100%;
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 8px 12px;
      border-radius: 9px;
      outline: none;
      font-size: 0.85rem;
    }
    .cat-list {
      flex: 1;
      overflow-y: auto;
      padding: 12px 14px 28px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .cat-item {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: var(--card);
      color: #cbd5e1;
      border: 1px solid var(--border);
      padding: 11px 14px;
      border-radius: 11px;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
    }
    .cat-item:hover { border-color: var(--accent); background: var(--card-hover); color: #fff; }
    .cat-item.active {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border-color: transparent;
      color: #fff;
    }
    .cat-item-left { display: flex; align-items: center; gap: 9px; overflow: hidden; }
    .cat-item-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); flex-shrink: 0; }
    .cat-item.active .cat-item-dot { background: #fff; }
    .cat-item-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cat-empty { text-align: center; color: var(--muted); font-size: 0.84rem; padding: 24px 10px; }

    /* Main Feed */
    main { max-width: 1360px; margin: 0 auto; padding: 16px 16px 28px; }
    body.shorts-mode main { padding: 0; max-width: 100%; }
    .feed-section.hidden { display: none; }
    .feed-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 14px;
    }
    h1.page-title { font-size: 1.05rem; font-weight: 700; }
    .status-text { font-size: 0.82rem; color: var(--muted); }

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
      gap: 16px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      transition: transform 0.18s ease, border-color 0.18s ease;
    }
    .card:hover { transform: translateY(-3px); border-color: #3a4562; }
    .thumb-wrap {
      position: relative;
      aspect-ratio: 16 / 9;
      background: #0d1018;
      cursor: pointer;
      overflow: hidden;
    }
    .thumb-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; -webkit-user-drag: none; }
    .play-circle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: rgba(15, 18, 28, 0.72);
      border: 2px solid rgba(255, 255, 255, 0.85);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 1.05rem;
      padding-left: 3px;
    }
    .card:hover .play-circle { background: var(--accent); border-color: var(--accent); }
    .duration {
      position: absolute;
      bottom: 8px;
      right: 8px;
      background: rgba(0, 0, 0, 0.85);
      color: #fff;
      font-size: 0.74rem;
      padding: 2px 7px;
      border-radius: 5px;
      font-weight: 700;
    }
    .card-body { padding: 11px 12px 12px; }
    .card-title {
      font-size: 0.92rem;
      font-weight: 600;
      line-height: 1.38;
      cursor: pointer;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .card-title:hover { color: var(--accent); }
    .card-meta-row {
      margin-top: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .card-meta { font-size: 0.75rem; color: var(--muted); }
    .share-mini {
      background: var(--surface);
      color: #cbd5e1;
      border: 1px solid var(--border);
      padding: 4px 9px;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 600;
      cursor: pointer;
    }
    .share-mini:hover { border-color: var(--accent); color: #fff; }

    .skeleton {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
    }
    .skel-thumb {
      aspect-ratio: 16 / 9;
      background: linear-gradient(90deg, #151925 25%, #1e2436 50%, #151925 75%);
      background-size: 200% 100%;
      animation: shimmer 1.1s infinite;
    }
    .skel-line { height: 13px; margin: 12px; border-radius: 6px; background: #1e2436; }
    .skel-line.short { width: 55%; margin-top: 8px; }
    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .load-more-wrap { text-align: center; margin-top: 28px; }
    .load-more-btn { padding: 10px 26px; font-size: 0.92rem; border-radius: 10px; }

    /* Instagram-Style Shorts Snap-Scroll View */
    .shorts-view {
      display: none;
      position: fixed;
      top: var(--topbar-h);
      bottom: calc(var(--bottomnav-h) + env(safe-area-inset-bottom, 0px));
      left: 50%;
      transform: translateX(-50%);
      width: 100%;
      max-width: 480px;
      overflow-y: scroll;
      scroll-snap-type: y mandatory;
      scrollbar-width: none;
      -ms-overflow-style: none;
      background: #000;
      border-left: 1px solid var(--border);
      border-right: 1px solid var(--border);
    }
    .shorts-view::-webkit-scrollbar { display: none; }
    .shorts-view.active { display: block; }
    .short-slide {
      position: relative;
      width: 100%;
      height: 100%;
      scroll-snap-align: start;
      scroll-snap-stop: always;
      background: #05070b;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .short-video { width: 100%; height: 100%; object-fit: cover; background: #000; display: block; }
    .short-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0, 0, 0, 0.82) 0%, rgba(0, 0, 0, 0) 42%);
      pointer-events: none;
    }
    .short-play-badge {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0.9);
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.65);
      border: 2px solid rgba(255, 255, 255, 0.85);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 1.5rem;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .short-slide.paused .short-play-badge { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    .short-spinner { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); display: none; pointer-events: none; }
    .short-slide.loading .short-spinner { display: block; }
    .short-actions {
      position: absolute;
      right: 12px;
      bottom: 84px;
      z-index: 4;
      display: flex;
      flex-direction: column;
      gap: 14px;
      align-items: center;
    }
    .short-act-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(15, 19, 29, 0.72);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #fff;
      font-size: 1.1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .short-act-btn:hover { background: var(--accent); }
    .short-info { position: absolute; left: 14px; right: 68px; bottom: 18px; z-index: 4; pointer-events: none; }
    .short-title {
      font-size: 0.96rem;
      font-weight: 700;
      line-height: 1.35;
      color: #fff;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.85);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .short-sub { margin-top: 6px; font-size: 0.76rem; color: rgba(255, 255, 255, 0.8); display: flex; gap: 10px; }

    /* Me Profile + Plans + QR + Support */
    .me-view {
      display: none;
      max-width: 580px;
      margin: 10px auto 30px;
    }
    .me-view.active { display: block; }
    .me-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 22px 18px;
      text-align: center;
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.45);
      margin-bottom: 16px;
    }
    .me-avatar {
      width: 74px;
      height: 74px;
      margin: 0 auto 12px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.9rem;
      font-weight: 800;
      color: #fff;
      overflow: hidden;
      border: 3px solid rgba(255, 255, 255, 0.14);
    }
    .me-avatar img { width: 100%; height: 100%; object-fit: cover; }
    .me-name { font-size: 1.18rem; font-weight: 800; }
    .me-username { font-size: 0.86rem; color: var(--muted); margin-top: 3px; }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-top: 10px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 800;
      letter-spacing: 0.4px;
    }
    .status-badge.admin { background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; }
    .status-badge.premium { background: linear-gradient(135deg, #10b981, #059669); color: #fff; }
    .status-badge.free { background: var(--surface); border: 1px solid var(--border); color: #cbd5e1; }

    .me-id-box {
      margin-top: 16px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .me-id-label { font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.6px; text-align: left; }
    .me-id-val { font-size: 1.04rem; font-weight: 800; color: #fff; margin-top: 2px; text-align: left; }
    .usage-box {
      margin-top: 12px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 14px;
      text-align: left;
    }
    .usage-head { display: flex; justify-content: space-between; font-size: 0.82rem; font-weight: 700; margin-bottom: 8px; }
    .usage-bar { height: 7px; border-radius: 999px; background: #1e2436; overflow: hidden; }
    .usage-fill { height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width 0.25s ease; }
    .usage-sub { margin-top: 6px; font-size: 0.74rem; color: var(--muted); }

    .section-box {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .section-title { font-size: 0.98rem; font-weight: 800; margin-bottom: 12px; display: flex; align-items: center; gap: 7px; }
    .plans-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
    .plan-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 13px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .plan-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .plan-title { font-size: 0.92rem; font-weight: 800; color: #fff; }
    .plan-price {
      font-size: 0.86rem;
      font-weight: 800;
      color: #fff;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      padding: 3px 9px;
      border-radius: 999px;
    }
    .plan-dur { font-size: 0.78rem; color: #fbbf24; font-weight: 700; }
    .plan-desc { font-size: 0.78rem; color: var(--muted); line-height: 1.4; }

    .qr-wrap {
      background: #ffffff;
      padding: 10px;
      border-radius: 14px;
      display: inline-block;
      margin: 6px auto 10px;
      max-width: 220px;
    }
    .qr-wrap img { width: 100%; max-width: 200px; height: auto; display: block; border-radius: 8px; }
    .support-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 13px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .support-info { text-align: left; }
    .support-lbl { font-size: 0.73rem; color: var(--muted); }
    .support-uname { font-size: 0.96rem; font-weight: 800; color: #38bdf8; margin-top: 2px; }

    /* Admin Panel Modal & Premium Limit Modal */
    .sheet-modal {
      position: fixed;
      inset: 0;
      z-index: 65;
      background: rgba(5, 7, 11, 0.9);
      backdrop-filter: blur(10px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 14px;
    }
    .sheet-modal.open { display: flex; }
    .sheet-box {
      width: 100%;
      max-width: 640px;
      max-height: 90dvh;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.8);
    }
    .sheet-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 13px 16px;
      border-bottom: 1px solid var(--border);
      background: #0f131d;
    }
    .sheet-head h2 { font-size: 1rem; font-weight: 800; }
    .sheet-body { padding: 16px; overflow-y: auto; flex: 1; }

    .adm-tabs { display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; }
    .adm-pane { display: none; }
    .adm-pane.active { display: block; }
    .form-group { margin-bottom: 12px; }
    .form-label { display: block; font-size: 0.78rem; font-weight: 700; color: var(--muted); margin-bottom: 5px; }
    .form-input, .form-select {
      width: 100%;
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 9px 12px;
      border-radius: 10px;
      font-size: 0.88rem;
      outline: none;
    }
    .form-input:focus, .form-select:focus { border-color: var(--accent); }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .adm-list { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
    .adm-row {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .adm-row-main { overflow: hidden; }
    .adm-row-title { font-size: 0.88rem; font-weight: 700; color: #fff; }
    .adm-row-sub { font-size: 0.75rem; color: var(--muted); margin-top: 2px; }
    .badge-exp-ok { color: #34d399; font-weight: 700; }
    .badge-exp-no { color: #f87171; font-weight: 700; }

    /* Cinema Stream Frame Modal */
    .modal {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(5, 7, 11, 0.96);
      backdrop-filter: blur(10px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 12px;
    }
    .modal.open { display: flex; }
    .player-shell {
      width: 100%;
      max-width: 1080px;
      max-height: 95dvh;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.8);
    }
    .player-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      gap: 10px;
      background: #0f131d;
    }
    .player-topbar h2 {
      font-size: 0.95rem;
      line-height: 1.3;
      font-weight: 700;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
    }
    .player-actions { display: flex; gap: 7px; flex-shrink: 0; align-items: center; }

    .stream-frame {
      position: relative;
      width: 100%;
      background: #000;
      aspect-ratio: 16 / 9;
      max-height: 70dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border-bottom: 1px solid var(--border);
    }
    .player-poster-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      z-index: 1;
      transition: opacity 0.25s ease;
    }
    .player-poster-bg.hidden { opacity: 0; pointer-events: none; }
    .stream-frame video {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      max-height: 70dvh;
      object-fit: contain;
      background: transparent;
      display: block;
    }
    .buffering-overlay {
      position: absolute;
      inset: 0;
      z-index: 3;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.35);
      pointer-events: none;
    }
    .buffering-overlay.show { display: flex; }
    .spinner {
      width: 44px;
      height: 44px;
      border: 3px solid rgba(255, 255, 255, 0.25);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* Advanced Video Player Controls */
    .player-controls-extra {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px;
      background: #0d111b;
      border-bottom: 1px solid var(--border);
    }

    .player-controls-extra .btn {
      min-height: 40px;
      padding: 8px 14px;
      border-radius: 10px;
      font-size: 0.84rem;
    }

    .player-controls-extra label {
      color: var(--muted);
      font-size: 0.82rem;
      font-weight: 700;
    }

    #playbackSpeed {
      min-height: 38px;
      padding: 7px 10px;
      color: var(--text);
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 9px;
      outline: none;
    }

    #playbackSpeed:focus {
      border-color: var(--accent);
    }

    .player-controls-extra .btn:active {
      transform: scale(0.96);
    }

    @media (max-width: 640px) {
      .player-controls-extra {
        gap: 8px;
        padding: 10px 8px;
      }

      .player-controls-extra .btn {
        min-height: 38px;
        padding: 8px 10px;
        font-size: 0.76rem;
      }

      .player-controls-extra label {
        font-size: 0.76rem;
      }

      #playbackSpeed {
        min-height: 36px;
        font-size: 0.78rem;
      }
    }

    .player-info { padding: 12px 16px; overflow-y: auto; max-height: 18dvh; }
    .player-desc { font-size: 0.85rem; color: var(--muted); line-height: 1.5; }

    .toast {
      position: fixed;
      bottom: calc(var(--bottomnav-h) + 16px + env(safe-area-inset-bottom, 0px));
      left: 50%;
      transform: translateX(-50%) translateY(20px);
      background: #10b981;
      color: #fff;
      font-weight: 700;
      font-size: 0.85rem;
      padding: 9px 18px;
      border-radius: 999px;
      z-index: 100;
      opacity: 0;
      pointer-events: none;
      transition: all 0.2s ease;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }
    .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    footer {
      border-top: 1px solid var(--border);
      padding: 18px 16px calc(var(--bottomnav-h) + 22px + env(safe-area-inset-bottom, 0px));
      text-align: center;
      color: var(--muted);
      font-size: 0.8rem;
    }
    body.shorts-mode footer { display: none; }

    @media (max-width: 640px) {
      :root { --topbar-h: 55px; --bottomnav-h: 62px; }
      .topbar { padding: 0 12px; }
      .brand-name { font-size: 1.15rem; }
      .menu-btn, .admin-top-btn { padding: 7px 10px; font-size: 0.78rem; }
      .toolbar { padding: 9px 12px; }
      .search-box { max-width: 100%; flex: 1 1 100%; }
      .sort-tabs { width: 100%; }
      .sort-tabs .btn { padding: 7px 11px; font-size: 0.78rem; flex-shrink: 0; }
      .main-nav { padding: 6px 10px calc(6px + env(safe-area-inset-bottom, 0px)); }
      .main-nav-inner { gap: 6px; }
      .nav-tab { flex-direction: column; gap: 2px; padding: 6px 4px; font-size: 0.72rem; border-radius: 10px; }
      main { padding: 14px 12px 24px; }
      .grid { grid-template-columns: 1fr; gap: 14px; }
      .shorts-view { left: 0; transform: none; max-width: 100%; border: none; }
      .modal, .sheet-modal { padding: 0; }
      .player-shell, .sheet-box { border-radius: 0; max-height: 100dvh; height: 100dvh; border: none; }
      .stream-frame, .stream-frame video { max-height: 58dvh; }
      .player-info { max-height: 32dvh; }
    }

    /* Telegram WebView Safe Fullscreen Override */
    .modal.pseudo-fs {
      padding: 0 !important;
      background: #000 !important;
      z-index: 9999999 !important;
    }
    .modal.pseudo-fs .player-shell {
      width: 100vw !important;
      height: 100dvh !important;
      max-width: 100vw !important;
      max-height: 100dvh !important;
      border-radius: 0 !important;
      border: none !important;
      background: #000 !important;
    }
    .modal.pseudo-fs .player-topbar {
      position: absolute !important;
      top: 0;
      left: 0;
      right: 0;
      z-index: 10;
      background: linear-gradient(to bottom, rgba(0, 0, 0, 0.78), transparent) !important;
      border-bottom: none !important;
    }
    .modal.pseudo-fs .stream-frame {
      flex: 1 1 auto !important;
      width: 100vw !important;
      height: 100dvh !important;
      max-height: 100dvh !important;
      aspect-ratio: auto !important;
      border-bottom: none !important;
      background: #000 !important;
    }
    .modal.pseudo-fs .stream-frame video {
      width: 100% !important;
      height: 100% !important;
      max-height: 100dvh !important;
      object-fit: contain !important;
    }
    .modal.pseudo-fs .player-controls-extra,
    .modal.pseudo-fs .player-info {
      display: none !important;
    }
  `;
}
