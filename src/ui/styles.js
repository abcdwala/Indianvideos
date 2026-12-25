export function getStyles() {
  return `
    :root {
      --bg: #07090e;
      --surface: #0f131d;
      --card: #151a27;
      --card-hover: #1c2335;
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #ff2e55;
      --accent-2: #ff6b2b;
      --border: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.16);
      --topbar-h: 56px;
      --bottomnav-h: 62px;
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

    .ambient-glow {
      position: fixed;
      inset: 0 0 auto 0;
      height: 300px;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(60% 70% at 20% 0%, rgba(255, 46, 85, 0.13), transparent 70%),
        radial-gradient(50% 60% at 85% 0%, rgba(255, 107, 43, 0.09), transparent 70%);
    }

    /* Top Header */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      height: var(--topbar-h);
      background: rgba(7, 9, 14, 0.9);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-bottom: 1px solid var(--border);
      padding: 0 14px;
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
      gap: 8px;
    }
    .brand { display: flex; align-items: center; gap: 9px; color: var(--text); cursor: pointer; flex-shrink: 0; }
    .brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.94rem;
      color: #fff;
      box-shadow: 0 5px 16px rgba(255, 46, 85, 0.38);
    }
    .brand-text { display: flex; flex-direction: column; line-height: 1.05; }
    .brand-name { font-size: 1.18rem; font-weight: 900; letter-spacing: -0.4px; }
    .brand-name span { color: var(--accent); }
    .brand-tag { font-size: 0.56rem; font-weight: 800; letter-spacing: 1.3px; color: var(--muted); margin-top: 2px; }

    .top-right-actions { display: flex; align-items: center; gap: 6px; }
    .free-pill-btn {
      display: none;
      align-items: center;
      gap: 4px;
      background: linear-gradient(135deg, rgba(168, 85, 247, 0.24), rgba(236, 72, 153, 0.2));
      color: #f0abfc;
      border: 1px solid rgba(192, 132, 252, 0.45);
      padding: 7px 10px;
      border-radius: 10px;
      cursor: pointer;
      font-weight: 800;
      font-size: 0.75rem;
      transition: all 0.15s ease;
    }
    .free-pill-btn.show { display: inline-flex; }
    .free-pill-btn:hover { background: linear-gradient(135deg, #a855f7, #ec4899); color: #fff; }

    .vip-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.15));
      color: #6ee7b7;
      border: 1px solid rgba(16, 185, 129, 0.4);
      padding: 7px 10px;
      border-radius: 10px;
      cursor: pointer;
      font-weight: 800;
      font-size: 0.75rem;
      transition: all 0.15s ease;
    }
    .vip-pill-btn:hover { background: linear-gradient(135deg, #10b981, #059669); color: #fff; }

    .admin-top-btn {
      display: none;
      align-items: center;
      gap: 4px;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #fff;
      border: none;
      padding: 7px 10px;
      border-radius: 10px;
      cursor: pointer;
      font-weight: 800;
      font-size: 0.76rem;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.28);
    }
    .admin-top-btn.show { display: inline-flex; }

    .menu-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      background: rgba(255, 255, 255, 0.05);
      color: var(--text);
      border: 1px solid var(--border-strong);
      padding: 7px 11px;
      border-radius: 10px;
      cursor: pointer;
      font-weight: 700;
      font-size: 0.79rem;
      transition: all 0.15s ease;
    }
    .menu-btn:hover { border-color: var(--accent); background: var(--card-hover); }
    .menu-btn.has-cat { border-color: rgba(255, 46, 85, 0.7); background: rgba(255, 46, 85, 0.12); }
    .menu-btn svg { width: 16px; height: 16px; display: block; }
    .menu-dot {
      display: none;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      box-shadow: 0 0 8px var(--accent);
    }
    .menu-btn.has-cat .menu-dot { display: inline-block; }

    /* Search & Sort Toolbar */
    .toolbar {
      position: relative;
      z-index: 5;
      background: rgba(15, 19, 29, 0.78);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      padding: 9px 16px;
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
    .search-box { position: relative; flex: 1 1 250px; max-width: 380px; }
    .search-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 0.84rem;
      opacity: 0.7;
      pointer-events: none;
    }
    .search-box input {
      width: 100%;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--border-strong);
      color: var(--text);
      padding: 8px 34px 8px 34px;
      border-radius: 11px;
      outline: none;
      font-size: 0.86rem;
      transition: border-color 0.15s ease;
    }
    .search-box input:focus { border-color: var(--accent); background: rgba(255, 255, 255, 0.08); }
    .search-clear-btn {
      position: absolute;
      right: 8px;
      top: 50%;
      transform: translateY(-50%);
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: none;
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
      font-size: 0.7rem;
      cursor: pointer;
      display: none;
      align-items: center;
      justify-content: center;
    }
    .search-clear-btn.show { display: flex; }

    .sort-tabs {
      display: flex;
      gap: 6px;
      align-items: center;
      overflow-x: auto;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    .sort-tabs::-webkit-scrollbar { display: none; }
    .sort-tabs.hidden { display: none; }

    .btn {
      background: rgba(255, 255, 255, 0.05);
      color: var(--text);
      border: 1px solid var(--border-strong);
      padding: 8px 13px;
      border-radius: 10px;
      cursor: pointer;
      font-weight: 700;
      font-size: 0.82rem;
      white-space: nowrap;
      transition: all 0.14s ease;
    }
    .btn:hover { border-color: var(--accent); color: #fff; }
    .btn:active { transform: scale(0.97); }
    .btn.active {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border-color: transparent;
      color: #fff;
      box-shadow: 0 4px 14px rgba(255, 46, 85, 0.3);
    }
    .btn.danger {
      background: rgba(239, 68, 68, 0.16);
      border-color: rgba(239, 68, 68, 0.45);
      color: #fca5a5;
    }
    .btn.danger:hover { background: #ef4444; color: #fff; }

    /* VIP Section Banner & Badges */
    .vip-section-banner {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(217, 119, 6, 0.12));
      border: 1px solid rgba(245, 158, 11, 0.42);
      border-radius: 14px;
      padding: 11px 13px;
      margin-bottom: 12px;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.3);
    }
    .vip-section-banner.show { display: flex; }
    .vsb-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .vsb-icon {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      flex-shrink: 0;
    }
    .vsb-title { font-size: 0.86rem; font-weight: 900; color: #fef3c7; }
    .vsb-sub { font-size: 0.74rem; color: #fde68a; margin-top: 2px; }
    .vsb-btn { background: linear-gradient(135deg, #f59e0b, #d97706) !important; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.35) !important; flex-shrink: 0; padding: 7px 12px; font-size: 0.78rem; }
    .vip-badge {
      position: absolute;
      top: 7px;
      left: 7px;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #fff;
      font-size: 0.62rem;
      font-weight: 900;
      letter-spacing: 0.4px;
      padding: 2px 7px;
      border-radius: 6px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
    }
    .vip-lock-pill {
      position: absolute;
      top: 7px;
      right: 7px;
      background: rgba(7, 9, 14, 0.84);
      border: 1px solid rgba(251, 191, 36, 0.55);
      color: #fbbf24;
      font-size: 0.64rem;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 6px;
    }

    /* Broadcast Banner */
    .broadcast-banner {
      display: none;
      align-items: center;
      gap: 11px;
      background: linear-gradient(135deg, rgba(255, 46, 85, 0.16), rgba(124, 58, 237, 0.18));
      border: 1px solid rgba(255, 46, 85, 0.4);
      border-radius: 14px;
      padding: 10px 13px;
      margin-bottom: 10px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
    }
    .broadcast-banner.show { display: flex; }
    .bc-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;
      flex-shrink: 0;
    }
    .bc-content { flex: 1; min-width: 0; }
    .bc-title { font-size: 0.84rem; font-weight: 800; color: #fff; }
    .bc-msg { font-size: 0.79rem; color: #e2e8f0; line-height: 1.4; margin-top: 2px; word-break: break-word; }
    .bc-actions { display: flex; align-items: center; gap: 7px; flex-shrink: 0; }
    .bc-cta { display: none; text-decoration: none; padding: 6px 11px; font-size: 0.76rem; }
    .bc-cta.show { display: inline-flex; }
    .bc-close {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: rgba(255, 255, 255, 0.06);
      color: #cbd5e1;
      cursor: pointer;
    }
    .bc-popup-msg {
      font-size: 0.94rem;
      line-height: 1.6;
      color: #e2e8f0;
      white-space: pre-wrap;
      margin-bottom: 18px;
    }
    .bc-popup-footer { display: flex; gap: 10px; }

    /* Share & Earn Bar + Modal */
    .share-earn-bar {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(236, 72, 153, 0.14));
      border: 1px solid rgba(192, 132, 252, 0.35);
      border-radius: 13px;
      padding: 9px 12px;
      margin-bottom: 10px;
      cursor: pointer;
    }
    .share-earn-bar.show { display: flex; }
    .se-left { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .se-badge {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #a855f7, #ec4899);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.05rem;
      flex-shrink: 0;
    }
    .se-text { min-width: 0; }
    .se-title { font-size: 0.82rem; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .se-sub { font-size: 0.72rem; color: #e9d5ff; margin-top: 1px; }
    .se-btn { background: linear-gradient(135deg, #a855f7, #ec4899) !important; flex-shrink: 0; padding: 6px 11px; font-size: 0.76rem; }

    .se-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
    .se-stat-box {
      background: var(--card);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 12px;
      text-align: center;
    }
    .se-stat-num { font-size: 1.45rem; font-weight: 900; color: #f0abfc; }
    .se-stat-lbl { font-size: 0.74rem; color: var(--muted); margin-top: 3px; font-weight: 700; }
    .se-how {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
      font-size: 0.82rem;
      color: #cbd5e1;
      line-height: 1.55;
      margin-bottom: 14px;
    }
    .se-link-box {
      background: var(--card);
      border: 1px solid var(--border-strong);
      border-radius: 11px;
      padding: 10px 12px;
      font-size: 0.78rem;
      color: #93c5fd;
      word-break: break-all;
      margin-bottom: 12px;
    }

    /* Quick Categories Strip */
    .quick-cats-wrap {
      display: flex;
      gap: 7px;
      overflow-x: auto;
      padding: 2px 0 10px;
      margin-bottom: 4px;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    .quick-cats-wrap::-webkit-scrollbar { display: none; }
    .qcat-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--border-strong);
      color: #cbd5e1;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 0.77rem;
      font-weight: 700;
      white-space: nowrap;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .qcat-chip:hover { border-color: var(--accent); color: #fff; }
    .qcat-chip.active {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border-color: transparent;
      color: #fff;
      box-shadow: 0 3px 12px rgba(255, 46, 85, 0.28);
    }
    .qcat-chip.vip-chip { border-color: rgba(245, 158, 11, 0.45); color: #fde68a; }
    .qcat-chip.vip-chip.active { background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; }

    /* Recently Watched Strip */
    .recent-strip-wrap { display: none; margin-bottom: 14px; }
    .recent-strip-wrap.show { display: block; }
    .recent-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-size: 0.84rem;
      font-weight: 800;
      color: #e2e8f0;
    }
    .recent-clear-btn {
      background: transparent;
      border: none;
      color: var(--muted);
      font-size: 0.74rem;
      font-weight: 700;
      cursor: pointer;
    }
    .recent-clear-btn:hover { color: var(--accent); }
    .recent-strip {
      display: flex;
      gap: 9px;
      overflow-x: auto;
      padding-bottom: 3px;
      scrollbar-width: none;
    }
    .recent-strip::-webkit-scrollbar { display: none; }
    .recent-item {
      width: 144px;
      flex-shrink: 0;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 11px;
      overflow: hidden;
      cursor: pointer;
    }
    .recent-item:hover { border-color: var(--accent); }
    .recent-thumb { position: relative; aspect-ratio: 16 / 9; background: #0d1018; }
    .recent-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .recent-title {
      padding: 6px 8px;
      font-size: 0.73rem;
      font-weight: 700;
      line-height: 1.28;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    /* Fixed 5-Tab Bottom Nav Bar */
    .main-nav {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 45;
      height: calc(var(--bottomnav-h) + env(safe-area-inset-bottom, 0px));
      background: rgba(9, 12, 20, 0.94);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border-top: 1px solid var(--border);
      padding: 7px 12px calc(7px + env(safe-area-inset-bottom, 0px));
      box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.55);
      display: flex;
      align-items: center;
    }
    .main-nav-inner {
      width: 100%;
      max-width: 720px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }
    .nav-tab {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      background: rgba(255, 255, 255, 0.04);
      color: #cbd5e1;
      border: 1px solid var(--border);
      padding: 8px 6px;
      border-radius: 12px;
      font-size: 0.79rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .nav-tab:hover { border-color: var(--accent); color: #fff; }
    .nav-tab.active {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border-color: transparent;
      color: #fff;
      box-shadow: 0 4px 14px rgba(255, 46, 85, 0.34);
    }
    .nav-tab.nav-vip { border-color: rgba(245, 158, 11, 0.32); color: #fde68a; }
    .nav-tab.nav-vip.active {
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #fff;
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.38);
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
      transition: opacity 0.2s ease;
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
      transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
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
      border: 1px solid var(--border-strong);
      color: var(--text);
      font-size: 1.05rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cat-close-btn:hover { border-color: var(--accent); background: var(--accent); color: #fff; }
    .cat-filter-wrap { padding: 10px 14px; border-bottom: 1px solid var(--border); background: #101521; }
    .cat-filter-wrap input {
      width: 100%;
      background: var(--card);
      border: 1px solid var(--border-strong);
      color: var(--text);
      padding: 8px 12px;
      border-radius: 9px;
      outline: none;
      font-size: 0.85rem;
    }
    .cat-list { flex: 1; overflow-y: auto; padding: 12px 14px 28px; display: flex; flex-direction: column; gap: 7px; }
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
    .cat-item.active { background: linear-gradient(135deg, var(--accent), var(--accent-2)); border-color: transparent; color: #fff; }
    .cat-item-left { display: flex; align-items: center; gap: 9px; overflow: hidden; }
    .cat-item-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); flex-shrink: 0; }
    .cat-item.active .cat-item-dot { background: #fff; }
    .cat-item-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cat-empty { text-align: center; color: var(--muted); font-size: 0.84rem; padding: 24px 10px; }

    /* Main Feed */
    main { position: relative; z-index: 2; max-width: 1360px; margin: 0 auto; padding: 12px 16px 28px; }
    body.shorts-mode main { padding: 0; max-width: 100%; }
    .feed-section.hidden { display: none; }
    .feed-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 12px;
    }
    h1.page-title { font-size: 1.02rem; font-weight: 800; letter-spacing: -0.2px; }
    .status-text {
      font-size: 0.74rem;
      color: var(--muted);
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
      padding: 4px 10px;
      border-radius: 999px;
      font-weight: 700;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
      gap: 14px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      content-visibility: auto;
      contain-intrinsic-size: 220px;
      transition: transform 0.16s ease, border-color 0.16s ease;
    }
    .card:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 46, 85, 0.45);
    }
    .card.vip-card { border-color: rgba(245, 158, 11, 0.35); }
    .card.vip-card:hover { border-color: rgba(245, 158, 11, 0.75); }
    .thumb-wrap {
      position: relative;
      aspect-ratio: 16 / 9;
      background: #0d1018;
      cursor: pointer;
      overflow: hidden;
    }
    .thumb-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      -webkit-user-drag: none;
    }
    .thumb-placeholder {
      width: 100%;
      height: 100%;
      background: linear-gradient(135deg, #1b1628, #271b24);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
    }
    .thumb-scrim {
      position: absolute;
      inset: auto 0 0 0;
      height: 45%;
      background: linear-gradient(to top, rgba(0, 0, 0, 0.65), transparent);
      pointer-events: none;
    }
    .hd-badge {
      position: absolute;
      top: 7px;
      left: 7px;
      background: rgba(7, 9, 14, 0.74);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #fff;
      font-size: 0.62rem;
      font-weight: 800;
      letter-spacing: 0.4px;
      padding: 2px 6px;
      border-radius: 5px;
    }
    .play-circle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: rgba(15, 18, 28, 0.74);
      border: 2px solid rgba(255, 255, 255, 0.85);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 0.94rem;
      padding-left: 2px;
    }
    .card:hover .play-circle { background: var(--accent); border-color: var(--accent); }
    .duration {
      position: absolute;
      bottom: 7px;
      right: 7px;
      background: rgba(0, 0, 0, 0.82);
      color: #fff;
      font-size: 0.68rem;
      padding: 2px 6px;
      border-radius: 5px;
      font-weight: 800;
    }
    .card-body { padding: 10px 11px 11px; }
    .card-title {
      font-size: 0.86rem;
      font-weight: 700;
      line-height: 1.34;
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
      gap: 6px;
    }
    .card-meta { font-size: 0.7rem; color: var(--muted); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .card-actions { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
    .share-mini {
      background: rgba(255, 255, 255, 0.05);
      color: #cbd5e1;
      border: 1px solid var(--border-strong);
      padding: 4px 8px;
      border-radius: 7px;
      font-size: 0.7rem;
      font-weight: 700;
      cursor: pointer;
    }
    .share-mini:hover { border-color: var(--accent); color: #fff; }
    .share-mini.saved { background: rgba(255, 46, 85, 0.18); border-color: rgba(255, 46, 85, 0.55); color: #fda4af; }

    .skeleton {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
    }
    .skel-thumb {
      aspect-ratio: 16 / 9;
      background: linear-gradient(90deg, #151925 25%, #1e2436 50%, #151925 75%);
      background-size: 200% 100%;
      animation: shimmer 0.9s infinite;
    }
    .skel-line { height: 11px; margin: 10px; border-radius: 5px; background: #1e2436; }
    .skel-line.short { width: 55%; margin-top: 6px; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

    .load-more-wrap { text-align: center; margin-top: 22px; }
    .load-more-btn { padding: 10px 26px; font-size: 0.9rem; border-radius: 12px; }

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
    .short-scrim { position: absolute; inset: 0; background: linear-gradient(to top, rgba(0, 0, 0, 0.82) 0%, rgba(0, 0, 0, 0) 42%); pointer-events: none; }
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

    /* Me Profile + Share & Earn + Plans + QR + Support */
    .me-view { display: none; max-width: 580px; margin: 10px auto 30px; }
    .me-view.active { display: block; }
    .me-card {
      background: var(--card);
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      padding: 20px 16px;
      text-align: center;
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.45);
      margin-bottom: 14px;
    }
    .me-avatar {
      width: 70px;
      height: 70px;
      margin: 0 auto 10px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.8rem;
      font-weight: 800;
      color: #fff;
      overflow: hidden;
      border: 3px solid rgba(255, 255, 255, 0.14);
    }
    .me-avatar img { width: 100%; height: 100%; object-fit: cover; }
    .me-name { font-size: 1.14rem; font-weight: 800; }
    .me-username { font-size: 0.84rem; color: var(--muted); margin-top: 3px; }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-top: 10px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 800;
      letter-spacing: 0.4px;
    }
    .status-badge.admin { background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; }
    .status-badge.premium { background: linear-gradient(135deg, #10b981, #059669); color: #fff; }
    .status-badge.free { background: var(--surface); border: 1px solid var(--border-strong); color: #cbd5e1; }

    .me-id-box {
      margin-top: 14px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 11px 13px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .me-id-label { font-size: 0.7rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.6px; text-align: left; }
    .me-id-val { font-size: 1rem; font-weight: 800; color: #fff; margin-top: 2px; text-align: left; }
    .usage-box {
      margin-top: 12px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 11px 13px;
      text-align: left;
    }
    .usage-head { display: flex; justify-content: space-between; font-size: 0.81rem; font-weight: 700; margin-bottom: 7px; }
    .usage-bar { height: 7px; border-radius: 999px; background: #1e2436; overflow: hidden; }
    .usage-fill { height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width 0.25s ease; }
    .usage-sub { margin-top: 6px; font-size: 0.73rem; color: var(--muted); }

    .section-box {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 15px;
      margin-bottom: 13px;
    }
    .section-title { font-size: 0.96rem; font-weight: 800; margin-bottom: 11px; display: flex; align-items: center; gap: 7px; }
    .plans-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
    .plan-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .plan-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .plan-title { font-size: 0.9rem; font-weight: 800; color: #fff; }
    .plan-price {
      font-size: 0.84rem;
      font-weight: 800;
      color: #fff;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      padding: 3px 9px;
      border-radius: 999px;
    }
    .plan-dur { font-size: 0.76rem; color: #fbbf24; font-weight: 700; }
    .plan-desc { font-size: 0.77rem; color: var(--muted); line-height: 1.4; }

    .qr-wrap { background: #ffffff; padding: 10px; border-radius: 14px; display: inline-block; margin: 6px auto 10px; max-width: 220px; }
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
    .support-uname { font-size: 0.95rem; font-weight: 800; color: #38bdf8; margin-top: 2px; }

    /* Sheet Modals */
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
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.8);
    }
    .bc-popup-box { max-width: 440px; }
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
    .adm-card {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border-strong);
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 14px;
    }
    .adm-card-title { font-size: 0.92rem; font-weight: 800; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; }
    .adm-stat-pill {
      font-size: 0.72rem;
      background: rgba(16, 185, 129, 0.16);
      color: #6ee7b7;
      border: 1px solid rgba(16, 185, 129, 0.35);
      padding: 3px 9px;
      border-radius: 999px;
    }
    .form-group { margin-bottom: 12px; }
    .form-label { display: block; font-size: 0.78rem; font-weight: 700; color: var(--muted); margin-bottom: 5px; }
    .form-input, .form-select, .form-textarea {
      width: 100%;
      background: var(--card);
      border: 1px solid var(--border-strong);
      color: var(--text);
      padding: 9px 12px;
      border-radius: 10px;
      font-size: 0.88rem;
      outline: none;
      font-family: inherit;
    }
    .form-textarea { min-height: 82px; resize: vertical; }
    .form-input:focus, .form-select:focus, .form-textarea:focus { border-color: var(--accent); }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .adm-check-row { display: flex; align-items: center; gap: 8px; font-size: 0.82rem; color: #cbd5e1; margin-bottom: 12px; cursor: pointer; }
    .bc-progress {
      display: none;
      margin-top: 10px;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 0.8rem;
      color: #e2e8f0;
    }
    .bc-progress.show { display: block; }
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
    .adm-row-sub { font-size: 0.75rem; color: var(--muted); margin-top: 2px; word-break: break-word; }
    .badge-exp-ok { color: #34d399; font-weight: 700; }
    .badge-exp-no { color: #f87171; font-weight: 700; }

    /* Cinema Stream & Embed Frame Modal */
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
      border: 1px solid var(--border-strong);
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
    .player-topbar h2 { font-size: 0.94rem; line-height: 1.3; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
    .player-actions { display: flex; gap: 7px; flex-shrink: 0; align-items: center; }

    .stream-frame {
      position: relative;
      width: 100%;
      background: #000;
      aspect-ratio: 16 / 9;
      max-height: 62dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border-bottom: 1px solid var(--border);
    }
    .player-poster-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; z-index: 1; transition: opacity 0.2s ease; }
    .player-poster-bg.hidden { opacity: 0; pointer-events: none; }
    .stream-frame video { position: relative; z-index: 2; width: 100%; height: 100%; max-height: 62dvh; object-fit: contain; background: transparent; display: block; }
    .stream-frame video.hidden { display: none; }
    .embed-frame {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      border: 0;
      display: none;
      background: #000;
    }
    .embed-frame.show { display: block; }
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
      width: 42px;
      height: 42px;
      border: 3px solid rgba(255, 255, 255, 0.25);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .player-controls-extra {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 7px;
      padding: 9px 12px;
      background: #0d111b;
      border-bottom: 1px solid var(--border);
    }
    .player-controls-extra.hidden { display: none; }
    .player-controls-extra .btn { min-height: 36px; padding: 6px 11px; border-radius: 10px; font-size: 0.79rem; }
    .player-controls-extra label { color: var(--muted); font-size: 0.78rem; font-weight: 700; }
    #playbackSpeed {
      min-height: 35px;
      padding: 5px 9px;
      color: var(--text);
      background: var(--card);
      border: 1px solid var(--border-strong);
      border-radius: 9px;
      outline: none;
    }

    .player-info { padding: 12px 16px; overflow-y: auto; flex: 1; }
    .desc-toggle-wrap { display: none; margin-bottom: 8px; }
    .desc-toggle-wrap.show { display: block; }
    .desc-toggle-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
      color: #cbd5e1;
      padding: 8px 12px;
      border-radius: 10px;
      font-size: 0.79rem;
      font-weight: 700;
      cursor: pointer;
    }
    .desc-toggle-btn:hover { border-color: var(--accent); color: #fff; }
    .player-desc {
      display: none;
      font-size: 0.83rem;
      color: var(--muted);
      line-height: 1.5;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .player-desc.open { display: block; }

    .player-upnext { margin-top: 4px; }
    .upnext-heading { font-size: 0.82rem; font-weight: 800; color: #fff; margin-bottom: 8px; }
    .upnext-row { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
    .upnext-row::-webkit-scrollbar { display: none; }
    .upnext-card {
      width: 146px;
      flex-shrink: 0;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      cursor: pointer;
    }
    .upnext-card:hover { border-color: var(--accent); }
    .upnext-card img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block; }
    .upnext-title {
      padding: 6px 8px;
      font-size: 0.73rem;
      font-weight: 700;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .toast {
      position: fixed;
      bottom: calc(var(--bottomnav-h) + 16px + env(safe-area-inset-bottom, 0px));
      left: 50%;
      transform: translateX(-50%) translateY(20px);
      background: #10b981;
      color: #fff;
      font-weight: 700;
      font-size: 0.84rem;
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
      padding: 16px 14px calc(var(--bottomnav-h) + 20px + env(safe-area-inset-bottom, 0px));
      text-align: center;
      color: var(--muted);
      font-size: 0.78rem;
    }
    body.shorts-mode footer { display: none; }

    @media (max-width: 640px) {
      :root { --topbar-h: 53px; --bottomnav-h: 60px; }
      .topbar { padding: 0 10px; }
      .brand-name { font-size: 1.05rem; }
      .brand-tag { display: none; }
      .menu-btn, .admin-top-btn, .vip-pill-btn, .free-pill-btn { padding: 6px 8px; font-size: 0.71rem; }
      .toolbar { padding: 8px 10px; }
      .search-box { max-width: 100%; flex: 1 1 100%; }
      .sort-tabs { width: 100%; }
      .sort-tabs .btn { padding: 6px 10px; font-size: 0.76rem; flex-shrink: 0; }
      .broadcast-banner { flex-wrap: wrap; }
      .bc-actions { width: 100%; justify-content: flex-end; }
      .main-nav { padding: 6px 8px calc(6px + env(safe-area-inset-bottom, 0px)); }
      .main-nav-inner { gap: 5px; }
      .nav-tab { flex-direction: column; gap: 2px; padding: 6px 3px; font-size: 0.68rem; border-radius: 10px; }
      main { padding: 10px 10px 22px; }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .card { border-radius: 12px; }
      .play-circle { width: 34px; height: 34px; font-size: 0.82rem; }
      .hd-badge, .vip-badge, .vip-lock-pill { font-size: 0.56rem; padding: 2px 5px; top: 5px; }
      .hd-badge, .vip-badge { left: 5px; }
      .vip-lock-pill { right: 5px; }
      .duration { font-size: 0.62rem; padding: 2px 5px; bottom: 5px; right: 5px; }
      .card-body { padding: 8px 9px 9px; }
      .card-title { font-size: 0.78rem; line-height: 1.3; }
      .card-meta-row { margin-top: 7px; gap: 4px; }
      .card-meta { font-size: 0.64rem; }
      .share-mini { padding: 3px 6px; font-size: 0.66rem; }
      .shorts-view { left: 0; transform: none; max-width: 100%; border: none; }
      .modal, .sheet-modal { padding: 0; }
      .player-shell, .sheet-box { border-radius: 0; max-height: 100dvh; height: 100dvh; border: none; }
      .bc-popup-box { height: auto; max-height: 85dvh; border-radius: 18px; margin: 14px; border: 1px solid var(--border-strong); }
      .stream-frame, .stream-frame video { max-height: 46dvh; }
      .player-controls-extra { gap: 6px; padding: 8px; }
      .player-controls-extra .btn { min-height: 34px; padding: 6px 8px; font-size: 0.73rem; }
    }

    .modal.pseudo-fs { padding: 0 !important; background: #000 !important; z-index: 9999999 !important; }
    .modal.pseudo-fs .player-shell { width: 100vw !important; height: 100dvh !important; max-width: 100vw !important; max-height: 100dvh !important; border-radius: 0 !important; border: none !important; background: #000 !important; }
    .modal.pseudo-fs .player-topbar { position: absolute !important; top: 0; left: 0; right: 0; z-index: 10; background: linear-gradient(to bottom, rgba(0, 0, 0, 0.78), transparent) !important; border-bottom: none !important; }
    .modal.pseudo-fs .stream-frame { flex: 1 1 auto !important; width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important; aspect-ratio: auto !important; border-bottom: none !important; background: #000 !important; }
    .modal.pseudo-fs .stream-frame video,
    .modal.pseudo-fs .embed-frame { width: 100% !important; height: 100% !important; max-height: 100dvh !important; object-fit: contain !important; }
    .modal.pseudo-fs .player-controls-extra, .modal.pseudo-fs .player-info { display: none !important; }
  `;
}
