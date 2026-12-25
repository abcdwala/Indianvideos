
export function getClientScript({ tabsJson, catsJson, initialJson, sharedJson }) {
  return `
    const TG_BOT_URL = "https://t.me/Indianvdosbot";
    const TG_MINIAPP_DIRECT = "https://t.me/Indianvdosbot/viral";
    const DEFAULT_ADSGRAM_BLOCK = "int-64351";
    const SAVED_KEY = "vk_saved_videos_v1";
    const RECENT_KEY = "vk_recent_videos_v1";
    const BC_DISMISS_KEY = "vk_bc_dismissed_v1";
    const ME_CACHE_KEY = "vk_me_cache_v1";
    const CHANNEL_OK_KEY = "indianvideos_ch_ok_ts";

    const tgApp = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
    if (tgApp) {
      try {
        tgApp.ready();
        tgApp.expand();
      } catch {}
    }

    let AdController = null;
    let currentAdsgramBlockId = "";

    function initAdsgram(blockId) {
      const bid = (blockId || DEFAULT_ADSGRAM_BLOCK).trim() || DEFAULT_ADSGRAM_BLOCK;
      if (AdController && currentAdsgramBlockId === bid) return AdController;
      currentAdsgramBlockId = bid;
      if (window.Adsgram && typeof window.Adsgram.init === "function") {
        try { AdController = window.Adsgram.init({ blockId: bid }); } catch { AdController = null; }
      }
      return AdController;
    }
    initAdsgram(DEFAULT_ADSGRAM_BLOCK);

    function showAdsgramAd() {
      const bid = (meState.access && meState.access.adsgramBlockId) || DEFAULT_ADSGRAM_BLOCK;
      const ctrl = initAdsgram(bid);
      if (!ctrl) return Promise.resolve({ skipped: true });
      return ctrl.show().then((result) => ({ ok: true, result })).catch((err) => ({ ok: false, err }));
    }

    async function showAdsgramSequence(count = 1) {
      const total = Math.max(1, Math.min(10, Number(count) || 1));
      for (let i = 0; i < total; i++) {
        if (total > 1) showToast("📺 Ad " + (i + 1) + " / " + total);
        const res = await showAdsgramAd();
        if (res && res.skipped) break;
        if (i < total - 1) await new Promise((r) => setTimeout(r, 250));
      }
    }

    function getGuestId() {
      try {
        let gid = localStorage.getItem("vk_guest_id");
        if (!gid) {
          gid = Math.random().toString(36).slice(2) + Date.now().toString(36);
          localStorage.setItem("vk_guest_id", gid);
        }
        return gid;
      } catch { return ""; }
    }

    function getTelegramUser() {
      try {
        if (tgApp && tgApp.initDataUnsafe && tgApp.initDataUnsafe.user && tgApp.initDataUnsafe.user.id) {
          const u = tgApp.initDataUnsafe.user;
          localStorage.setItem("vk_tg_user", JSON.stringify(u));
          return u;
        }
      } catch {}
      try {
        const p = new URLSearchParams(window.location.search);
        const qId = p.get("tg_id") || p.get("user_id");
        if (qId && /^[0-9]+$/.test(qId)) {
          const u = { id: Number(qId), first_name: p.get("first_name") || "Telegram User", username: p.get("username") || "" };
          localStorage.setItem("vk_tg_user", JSON.stringify(u));
          return u;
        }
      } catch {}
      try {
        const saved = localStorage.getItem("vk_tg_user");
        if (saved) return JSON.parse(saved);
      } catch {}
      return null;
    }

    function tgHeaders(extra = {}) {
      const h = Object.assign({ "X-Guest-Id": getGuestId() }, extra);
      const u = getTelegramUser();
      if (u && u.id) h["X-Tg-User-Id"] = String(u.id);
      if (tgApp && tgApp.initData) h["X-Tg-Init-Data"] = tgApp.initData;
      return h;
    }

    function isSafeUrl(u) {
      const s = String(u || "").trim().toLowerCase();
      return s.startsWith("https://") || s.startsWith("http://") || s.startsWith("tg://");
    }

    function openExternalSafe(urlStr) {
      if (!isSafeUrl(urlStr)) return;
      const lower = String(urlStr || "").trim().toLowerCase();
      if (tgApp && lower.startsWith("https://t.me/") && typeof tgApp.openTelegramLink === "function") {
        tgApp.openTelegramLink(urlStr);
      } else if (tgApp && typeof tgApp.openLink === "function") {
        tgApp.openLink(urlStr);
      } else {
        window.open(urlStr, "_blank", "noopener,noreferrer");
      }
    }

    // ===== 18+ AGE CONFIRMATION + TELEGRAM CHANNEL GATE (WITH 10-MIN SESSION CACHE) =====
    const AGE_STORAGE_KEY = "indianvideos_18plus_accepted";
    const REQUIRED_CHANNEL = "https://t.me/indianbackupbot";
    let ageConfirmed = localStorage.getItem(AGE_STORAGE_KEY) === "yes";
    let appBooted = false;

    const accessGate = document.createElement("div");
    accessGate.id = "indianvideosAccessGate";
    accessGate.style.cssText = "position:fixed;inset:0;z-index:999999;background:rgba(7,9,14,0.98);backdrop-filter:blur(12px);display:none;align-items:center;justify-content:center;padding:24px;color:#fff;font-family:system-ui,sans-serif;text-align:center;";
    accessGate.innerHTML =
      '<div style="width:100%;max-width:380px;background:#131724;border:1px solid rgba(255,255,255,0.12);border-radius:22px;padding:28px 22px;box-shadow:0 24px 70px rgba(0,0,0,0.75);box-sizing:border-box;">' +
      '<div style="font-size:44px;margin-bottom:14px;">🔞</div>' +
      '<h2 id="accessGateTitle" style="font-size:22px;font-weight:800;margin:0 0 10px;">Age Confirmation</h2>' +
      '<p id="accessGateMessage" style="font-size:14px;line-height:1.6;color:#94a3b8;margin:0 0 22px;"></p>' +
      '<button id="accessGatePrimary" style="width:100%;padding:14px;border:0;border-radius:13px;background:linear-gradient(135deg,#ff2e55,#ff6b2b);color:white;font-size:15px;font-weight:800;margin-bottom:10px;cursor:pointer;">I am 18 or older</button>' +
      '<button id="accessGateSecondary" style="width:100%;padding:13px;border:1px solid rgba(255,255,255,0.16);border-radius:13px;background:#1d2334;color:white;font-size:14px;font-weight:700;display:none;cursor:pointer;">Verify Membership</button>' +
      '<div id="accessGateStatus" style="font-size:12px;color:#fca5a5;margin-top:14px;line-height:1.5;"></div>' +
      '</div>';
    document.body.appendChild(accessGate);

    const gateTitle = document.getElementById("accessGateTitle");
    const gateMessage = document.getElementById("accessGateMessage");
    const gatePrimary = document.getElementById("accessGatePrimary");
    const gateSecondary = document.getElementById("accessGateSecondary");
    const gateStatus = document.getElementById("accessGateStatus");

    function showAccessGate(title, message, primaryText, secondaryText, status) {
      accessGate.style.display = "flex";
      gateTitle.textContent = title;
      gateMessage.textContent = message;
      gatePrimary.textContent = primaryText || "";
      gateSecondary.textContent = secondaryText || "";
      gateSecondary.style.display = secondaryText ? "block" : "none";
      gateStatus.textContent = status || "";
    }

    async function verifyChannelMembership(silentBackground = false) {
      if (!silentBackground) {
        gatePrimary.disabled = true;
        gateSecondary.disabled = true;
        gateStatus.textContent = "Checking membership...";
      }
      try {
        if (!tgApp || !tgApp.initData) throw new Error("Please open this Mini App inside Telegram.");
        const response = await fetch("/api/channel-check", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Tg-Init-Data": tgApp.initData },
          body: JSON.stringify({})
        });
        const data = await response.json();
        if (response.ok && data.ok && data.member === true) {
          try { sessionStorage.setItem(CHANNEL_OK_KEY, String(Date.now())); } catch {}
          accessGate.style.display = "none";
          if (!appBooted) startExistingApp();
          return;
        }
        try { sessionStorage.removeItem(CHANNEL_OK_KEY); } catch {}
        throw new Error(data.error || "Please join the channel first.");
      } catch (error) {
        if (silentBackground) {
          try { sessionStorage.removeItem(CHANNEL_OK_KEY); } catch {}
        }
        showAccessGate("Join Our Telegram Channel", "Join our official channel and then verify your membership.", "Join Channel", "Verify Membership", error.message || "Verification failed.");
      } finally {
        gatePrimary.disabled = false;
        gateSecondary.disabled = false;
      }
    }

    gatePrimary.addEventListener("click", () => {
      if (!ageConfirmed) {
        ageConfirmed = true;
        localStorage.setItem(AGE_STORAGE_KEY, "yes");
        showAccessGate("Join Our Telegram Channel", "Please join our official channel to continue.", "Join Channel", "Verify Membership", "");
        return;
      }
      openExternalSafe(REQUIRED_CHANNEL);
    });
    gateSecondary.addEventListener("click", () => verifyChannelMembership(false));

    function startAccessGate() {
      if (!ageConfirmed) {
        showAccessGate("Age Confirmation", "This platform is intended only for adults aged 18 or above. Are you 18 years or older?", "I am 18 or older", "", "");
        return;
      }
      let cachedTs = 0;
      try { cachedTs = Number(sessionStorage.getItem(CHANNEL_OK_KEY) || 0); } catch {}
      if (tgApp && tgApp.initData && cachedTs && Date.now() - cachedTs < 10 * 60 * 1000) {
        accessGate.style.display = "none";
        startExistingApp();
        verifyChannelMembership(true);
        return;
      }
      verifyChannelMembership(false);
    }

    function formatIstTime(ms) {
      if (!ms) return "";
      try {
        return new Date(ms).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric",
          hour: "2-digit", minute: "2-digit", hour12: true,
        }) + " IST";
      } catch {
        return new Date(ms + 19800000).toISOString().replace("T", " ").slice(0, 16) + " IST";
      }
    }

    document.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("dragstart", (e) => e.preventDefault());
    document.addEventListener("keydown", (e) => {
      const k = (e.key || "").toLowerCase();
      if (e.key === "F12" || e.keyCode === 123 || ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === "i" || k === "j" || k === "c")) || ((e.ctrlKey || e.metaKey) && (k === "u" || k === "s"))) {
        e.preventDefault();
        return false;
      }
      if (e.key === "Escape") {
        if (shareEarnModal.classList.contains("open")) closeShareEarnModal();
        else if (broadcastPopup.classList.contains("open")) closeBroadcastPopup();
        else if (adminModal.classList.contains("open")) closeAdminModal();
        else if (premiumModal.classList.contains("open")) closePremiumModal();
        else if (catDrawer.classList.contains("open")) closeCatDrawer();
        else closePlayer();
      }
    });

    const TOP_TABS = ${tabsJson};
    const CATEGORIES = ${catsJson};
    const INITIAL_DATA = ${initialJson};
    const SHARED_VIDEO = ${sharedJson};

    const toolbar = document.getElementById("toolbar");
    const feedSection = document.getElementById("feedSection");
    const shortsView = document.getElementById("shortsView");
    const meView = document.getElementById("meView");
    const vipSectionBanner = document.getElementById("vipSectionBanner");
    const vsbIcon = document.getElementById("vsbIcon");
    const vsbTitle = document.getElementById("vsbTitle");
    const vsbSub = document.getElementById("vsbSub");
    const vsbBuyBtn = document.getElementById("vsbBuyBtn");
    const quickCatsStrip = document.getElementById("quickCatsStrip");
    const recentStripWrap = document.getElementById("recentStripWrap");
    const recentStrip = document.getElementById("recentStrip");
    const clearRecentBtn = document.getElementById("clearRecentBtn");
    const grid = document.getElementById("videoGrid");
    const pageTitle = document.getElementById("pageTitle");
    const statusText = document.getElementById("statusText");
    const topTabsEl = document.getElementById("topTabs");
    const catGrid = document.getElementById("catGrid");
    const catDrawer = document.getElementById("catDrawer");
    const catBackdrop = document.getElementById("catBackdrop");
    const catCloseBtn = document.getElementById("catCloseBtn");
    const catFilterInput = document.getElementById("catFilterInput");
    const catCountBadge = document.getElementById("catCountBadge");
    const menuBtn = document.getElementById("menuBtn");
    const menuBtnLabel = document.getElementById("menuBtnLabel");
    const shareRewardTopBtn = document.getElementById("shareRewardTopBtn");
    const adminTopBtn = document.getElementById("adminTopBtn");
    const vipTopBtn = document.getElementById("vipTopBtn");
    const searchInput = document.getElementById("searchInput");
    const searchClearBtn = document.getElementById("searchClearBtn");
    const moreBtn = document.getElementById("moreBtn");
    const homeBtn = document.getElementById("homeBtn");

    const shareEarnBar = document.getElementById("shareEarnBar");
    const seBarTitle = document.getElementById("seBarTitle");
    const seBarSub = document.getElementById("seBarSub");
    const seBarBtn = document.getElementById("seBarBtn");
    const shareEarnModal = document.getElementById("shareEarnModal");
    const shareEarnModalBody = document.getElementById("shareEarnModalBody");
    const closeShareEarnModalBtn = document.getElementById("closeShareEarnModal");

    const broadcastBanner = document.getElementById("broadcastBanner");
    const bcBannerTitle = document.getElementById("bcBannerTitle");
    const bcBannerMsg = document.getElementById("bcBannerMsg");
    const bcBannerBtn = document.getElementById("bcBannerBtn");
    const bcBannerClose = document.getElementById("bcBannerClose");
    const broadcastPopup = document.getElementById("broadcastPopup");
    const bcPopupTitle = document.getElementById("bcPopupTitle");
    const bcPopupMsg = document.getElementById("bcPopupMsg");
    const bcPopupBtn = document.getElementById("bcPopupBtn");
    const bcPopupClose = document.getElementById("bcPopupClose");
    const bcPopupOkBtn = document.getElementById("bcPopupOkBtn");

    const premiumModal = document.getElementById("premiumModal");
    const premiumModalBody = document.getElementById("premiumModalBody");
    const closePremiumModalBtn = document.getElementById("closePremiumModal");
    const adminModal = document.getElementById("adminModal");
    const adminModalBody = document.getElementById("adminModalBody");
    const closeAdminModalBtn = document.getElementById("closeAdminModal");

    const modal = document.getElementById("playerModal");
    const videoPlayer = document.getElementById("videoPlayer");
    const playerPoster = document.getElementById("playerPoster");
    const bufferingOverlay = document.getElementById("bufferingOverlay");
    const modalTitle = document.getElementById("modalTitle");
    const descToggleWrap = document.getElementById("descToggleWrap");
    const descToggleBtn = document.getElementById("descToggleBtn");
    const modalDesc = document.getElementById("modalDesc");
    const playerUpNext = document.getElementById("playerUpNext");
    const playerAdSlot = document.getElementById("playerAdSlot");
    const playerSaveBtn = document.getElementById("playerSaveBtn");
    const shareModalBtn = document.getElementById("shareModalBtn");
    const fsBtn = document.getElementById("fsBtn");
    const backModal = document.getElementById("backModal");
    const toast = document.getElementById("toast");
    const skipBackBtn = document.getElementById("skipBackBtn");
    const playPauseBtn = document.getElementById("playPauseBtn");
    const skipForwardBtn = document.getElementById("skipForwardBtn");
    const nextVideoBtn = document.getElementById("nextVideoBtn");
    const playbackSpeed = document.getElementById("playbackSpeed");
    const pipBtn = document.getElementById("pipBtn");

    const urlParams = new URLSearchParams(window.location.search);
    let activeNav = "home";
    let activeTab = "random";
    let activeCatId = urlParams.get("cat") || "";
    let activeVipCat = "";
    let vipCategories = [];
    let showingSavedOnly = false;
    let searchTimer = null;
    let loadedItems = [];
    let loadedKeys = new Set();
    let currentPlayingItem = null;
    let toastTimer = null;
    let isPseudoFullscreen = false;
    let loadingMore = false;
    let openingInProgress = false;

    let meState = { access: null, plans: [] };
    let adminData = { settings: {}, plans: [], premiumUsers: [], premiumVideos: [], botStats: { total: 0, active: 0 }, istDate: "" };
    let activeAdminTab = "settings";
    let botBcRunning = false;
    let botBcStopRequested = false;

    let shortsItems = [];
    let shortsLoading = false;
    let shortsMuted = false;

    catCountBadge.textContent = String(CATEGORIES.length);

    /* ---------------- SHARE & EARN + VIP BANNER ---------------- */

    function getShareRewardInfo() {
      const sr = meState.access && meState.access.shareReward;
      return {
        enabled: sr ? Boolean(sr.enabled) : false,
        perShare: (sr && sr.perShare) || 5,
        credits: (sr && sr.credits) || 0,
        totalShares: (sr && sr.totalShares) || 0,
        refCode: (sr && sr.refCode) || "",
        shareTag: (sr && sr.shareTag) || "",
      };
    }

    function buildInviteUrl() {
      const sr = getShareRewardInfo();
      if (sr.refCode) return TG_BOT_URL + "?startapp=" + encodeURIComponent(sr.refCode);
      return TG_BOT_URL;
    }

    function shareInviteOnTelegram() {
      const sr = getShareRewardInfo();
      const inviteUrl = buildInviteUrl();
      const shareText = "🔥 Watch Latest Desi & Viral HD Videos Free! Tap to open:";
      const tgShareUrl = "https://t.me/share/url?url=" + encodeURIComponent(inviteUrl) + "&text=" + encodeURIComponent(shareText);
      openExternalSafe(tgShareUrl);
      showToast("Share to friends! +" + sr.perShare + " ad-free videos per friend");
    }

    async function copyTextSafe(text, msg) {
      try {
        await navigator.clipboard.writeText(text);
        showToast(msg || "Copied!");
      } catch {
        const tmp = document.createElement("input");
        tmp.value = text;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
        showToast(msg || "Copied!");
      }
    }

    function renderShareEarnUi() {
      const acc = meState.access;
      const sr = getShareRewardInfo();
      const showForUser = acc && sr.enabled && !acc.isAdmin && !acc.isPremium;

      shareRewardTopBtn.classList.toggle("show", Boolean(showForUser));
      shareEarnBar.classList.toggle("show", Boolean(showForUser && activeNav !== "vip"));

      if (showForUser) {
        shareRewardTopBtn.textContent = sr.credits > 0 ? "🎁 Free (" + sr.credits + ")" : "🎁 +" + sr.perShare + " Free";
        seBarTitle.textContent = "Invite & Get " + sr.perShare + " Ad-Free Videos!";
        seBarSub.textContent = "Credits Left: " + sr.credits + " • Friends Joined: " + sr.totalShares;
      }

      if (activeNav === "vip") {
        vipSectionBanner.classList.add("show");
        const isVip = Boolean(acc && (acc.isAdmin || acc.isPremium));
        if (isVip) {
          vsbIcon.textContent = "💎";
          vsbTitle.textContent = "VIP Unlocked • Exclusive Access";
          vsbSub.textContent = "Watch all Premium Videos 100% Ad-Free!";
          vsbBuyBtn.style.display = "none";
        } else {
          vsbIcon.textContent = "🔒";
          vsbTitle.textContent = "VIP Exclusive Collection";
          vsbSub.textContent = "Buy VIP to unlock all Premium Videos + Ad-Free!";
          vsbBuyBtn.style.display = "inline-flex";
        }
      } else {
        vipSectionBanner.classList.remove("show");
      }
    }

    vsbBuyBtn.addEventListener("click", () => openPremiumModal(meState.access || {}, meState.plans || []));

    function openShareEarnModal() {
      const sr = getShareRewardInfo();
      const inviteUrl = buildInviteUrl();
      shareEarnModalBody.innerHTML = "";

      const statGrid = document.createElement("div");
      statGrid.className = "se-stat-grid";
      statGrid.innerHTML =
        '<div class="se-stat-box"><div class="se-stat-num">' + sr.credits + '</div><div class="se-stat-lbl">Ad-Free Credits Left</div></div>' +
        '<div class="se-stat-box"><div class="se-stat-num">' + sr.totalShares + '</div><div class="se-stat-lbl">Friends Joined</div></div>';

      const howBox = document.createElement("div");
      howBox.className = "se-how";
      howBox.style.whiteSpace = "pre-line";
      howBox.textContent = [
        "1. Neeche apna Invite Link share karein (ya kisi bhi video ka Share button dabayein).",
        "2. Jab aapka friend link par click karke app open karega, aapko turant +" + sr.perShare + " Ad-Free Videos milenge!",
        "3. Aap bina kisi Ad ke smoothly videos dekh payenge (1 credit = 1 full ad-free video)."
      ].join(String.fromCharCode(10));

      const linkBox = document.createElement("div");
      linkBox.className = "se-link-box";
      linkBox.textContent = inviteUrl;

      const btnRow = document.createElement("div");
      btnRow.style.display = "flex";
      btnRow.style.gap = "9px";

      const tgBtn = document.createElement("button");
      tgBtn.className = "btn active se-btn";
      tgBtn.style.flex = "1";
      tgBtn.textContent = "🚀 Share on Telegram";
      tgBtn.addEventListener("click", shareInviteOnTelegram);

      const cpBtn = document.createElement("button");
      cpBtn.className = "btn";
      cpBtn.style.flex = "1";
      cpBtn.textContent = "📋 Copy Invite Link";
      cpBtn.addEventListener("click", () => copyTextSafe(inviteUrl, "✓ Invite link copied! +" + sr.perShare + " videos per friend"));

      btnRow.appendChild(tgBtn);
      btnRow.appendChild(cpBtn);

      shareEarnModalBody.appendChild(statGrid);
      shareEarnModalBody.appendChild(howBox);
      shareEarnModalBody.appendChild(linkBox);
      shareEarnModalBody.appendChild(btnRow);
      shareEarnModal.classList.add("open");
    }

    function closeShareEarnModal() { shareEarnModal.classList.remove("open"); }
    shareRewardTopBtn.addEventListener("click", openShareEarnModal);
    shareEarnBar.addEventListener("click", openShareEarnModal);
    seBarBtn.addEventListener("click", (e) => { e.stopPropagation(); openShareEarnModal(); });
    closeShareEarnModalBtn.addEventListener("click", closeShareEarnModal);
    shareEarnModal.addEventListener("click", (e) => { if (e.target === shareEarnModal) closeShareEarnModal(); });

    /* ---------------- SAVED & RECENTLY WATCHED (LOCALSTORAGE) ---------------- */

    function itemIdentity(item) {
      if (!item) return "";
      if (item.isPremiumVideo) return "vip_" + item.id;
      return item.id || item.startParam || item.sharePath || item.title || "";
    }

    function getSavedList() {
      try {
        const arr = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
        return Array.isArray(arr) ? arr : [];
      } catch { return []; }
    }

    function isItemSaved(item) {
      const id = String(itemIdentity(item));
      if (!id) return false;
      return getSavedList().some((x) => String(itemIdentity(x)) === id);
    }

    function toggleSaveItem(item) {
      if (!item) return false;
      const list = getSavedList();
      const id = String(itemIdentity(item));
      const idx = list.findIndex((x) => String(itemIdentity(x)) === id);
      let savedNow = false;
      if (idx >= 0) {
        list.splice(idx, 1);
        showToast("Removed from Saved");
      } else {
        list.unshift({
          id: item.id || null, isPremiumVideo: Boolean(item.isPremiumVideo), category: item.category || "",
          title: item.title, desc: item.desc || "", duration: item.duration || 0,
          date: item.date || "", thumbPath: item.thumbPath || "",
          watchKey: item.watchKey || "", sharePath: item.sharePath || "", startParam: item.startParam || "",
        });
        if (list.length > 60) list.length = 60;
        savedNow = true;
        showToast("🔖 Saved to Favorites!");
      }
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch {}
      renderQuickCategories();
      if (showingSavedOnly) renderSavedFeed();
      updatePlayerSaveBtn();
      return savedNow;
    }

    function updatePlayerSaveBtn() {
      if (!playerSaveBtn || !currentPlayingItem) return;
      const saved = isItemSaved(currentPlayingItem);
      playerSaveBtn.textContent = saved ? "🔖 Saved" : "🔖 Save";
      playerSaveBtn.classList.toggle("active", saved);
    }

    function getRecentList() {
      try {
        const arr = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
        return Array.isArray(arr) ? arr : [];
      } catch { return []; }
    }

    function pushRecentItem(item) {
      if (!item || !item.title || item.isPremiumVideo) return;
      const id = String(itemIdentity(item));
      const list = getRecentList().filter((x) => String(itemIdentity(x)) !== id);
      list.unshift({
        id: item.id || null, title: item.title, desc: item.desc || "", duration: item.duration || 0,
        date: item.date || "", thumbPath: item.thumbPath || "",
        watchKey: item.watchKey || "", sharePath: item.sharePath || "", startParam: item.startParam || "",
      });
      if (list.length > 12) list.length = 12;
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch {}
      renderRecentStrip();
    }

    function renderRecentStrip() {
      const list = getRecentList();
      if (!list.length || activeNav !== "home" || showingSavedOnly || searchInput.value.trim()) {
        recentStripWrap.classList.remove("show");
        return;
      }
      recentStrip.innerHTML = "";
      list.slice(0, 10).forEach((item) => {
        const card = document.createElement("div");
        card.className = "recent-item";
        card.addEventListener("click", () => openItem(item));
        const tw = document.createElement("div");
        tw.className = "recent-thumb";
        if (item.thumbPath) {
          const im = document.createElement("img");
          im.src = item.thumbPath;
          im.loading = "lazy";
          im.alt = item.title;
          tw.appendChild(im);
        }
        const tt = document.createElement("div");
        tt.className = "recent-title";
        tt.textContent = item.title;
        card.appendChild(tw);
        card.appendChild(tt);
        recentStrip.appendChild(card);
      });
      recentStripWrap.classList.add("show");
    }

    clearRecentBtn.addEventListener("click", () => {
      try { localStorage.removeItem(RECENT_KEY); } catch {}
      renderRecentStrip();
      showToast("Watch history cleared");
    });

    /* ---------------- WEBSITE BROADCAST BANNER / POPUP ---------------- */

    function closeBroadcastPopup() {
      broadcastPopup.classList.remove("open");
      const bc = meState.access && meState.access.broadcast;
      if (bc && bc.updatedAt) {
        try { localStorage.setItem(BC_DISMISS_KEY, String(bc.updatedAt)); } catch {}
      }
    }

    bcPopupClose.addEventListener("click", closeBroadcastPopup);
    bcPopupOkBtn.addEventListener("click", closeBroadcastPopup);
    broadcastPopup.addEventListener("click", (e) => {
      if (e.target === broadcastPopup) closeBroadcastPopup();
    });

    bcBannerClose.addEventListener("click", () => {
      broadcastBanner.classList.remove("show");
      const bc = meState.access && meState.access.broadcast;
      if (bc && bc.updatedAt) {
        try { localStorage.setItem(BC_DISMISS_KEY, String(bc.updatedAt)); } catch {}
      }
    });

    function renderWebsiteBroadcast() {
      const bc = meState.access && meState.access.broadcast;
      if (!bc || !bc.active || !bc.message) {
        broadcastBanner.classList.remove("show");
        broadcastPopup.classList.remove("open");
        return;
      }

      let dismissedAt = "";
      try { dismissedAt = localStorage.getItem(BC_DISMISS_KEY) || ""; } catch {}
      if (dismissedAt && dismissedAt === String(bc.updatedAt)) {
        broadcastBanner.classList.remove("show");
        return;
      }

      const validLink = isSafeUrl(bc.btnUrl) ? bc.btnUrl : "";
      if (bc.style === "popup") {
        broadcastBanner.classList.remove("show");
        bcPopupTitle.textContent = "📢 " + (bc.title || "Announcement");
        bcPopupMsg.textContent = bc.message;
        if (validLink && bc.btnText) {
          bcPopupBtn.textContent = bc.btnText;
          bcPopupBtn.href = validLink;
          bcPopupBtn.style.display = "inline-flex";
          bcPopupBtn.onclick = (e) => { e.preventDefault(); openExternalSafe(validLink); };
        } else {
          bcPopupBtn.style.display = "none";
        }
        broadcastPopup.classList.add("open");
      } else {
        broadcastPopup.classList.remove("open");
        bcBannerTitle.textContent = bc.title || "Announcement";
        bcBannerMsg.textContent = bc.message;
        if (validLink && bc.btnText) {
          bcBannerBtn.textContent = bc.btnText;
          bcBannerBtn.href = validLink;
          bcBannerBtn.classList.add("show");
          bcBannerBtn.onclick = (e) => { e.preventDefault(); openExternalSafe(validLink); };
        } else {
          bcBannerBtn.classList.remove("show");
        }
        broadcastBanner.classList.add("show");
      }
    }

    /* ---------------- DRAWER, TOAST, SHARE ---------------- */

    function openCatDrawer() {
      catDrawer.classList.add("open");
      catBackdrop.classList.add("open");
      menuBtn.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    }
    function closeCatDrawer() {
      catDrawer.classList.remove("open");
      catBackdrop.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
      if (!modal.classList.contains("open") && activeNav !== "shorts") document.body.style.overflow = "";
    }
    menuBtn.addEventListener("click", () => {
      if (catDrawer.classList.contains("open")) closeCatDrawer();
      else openCatDrawer();
    });
    catCloseBtn.addEventListener("click", closeCatDrawer);
    catBackdrop.addEventListener("click", closeCatDrawer);
    vipTopBtn.addEventListener("click", () => openPremiumModal(meState.access || {}, meState.plans || []));

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
    }

    function buildShareUrl(item) {
      if (item && item.startParam) {
        let param = item.startParam;
        const sr = getShareRewardInfo();
        if (sr.enabled && sr.shareTag && /^(vk_|vks_)/i.test(param) && !/_u[0-9]+_/i.test(param)) {
          param = param + "_" + sr.shareTag;
        }
        return TG_BOT_URL + "?startapp=" + encodeURIComponent(param);
      }
      return window.location.origin + ((item && item.sharePath) || "/");
    }

    async function sharePost(item) {
      const fullUrl = buildShareUrl(item);
      const sr = getShareRewardInfo();
      const msg = sr.enabled
        ? "✓ Link copied! Share to get +" + sr.perShare + " ad-free videos!"
        : "✓ Telegram Mini App link copied!";
      await copyTextSafe(fullUrl, msg);
      if (navigator.share) {
        navigator.share({ title: item.title, url: fullUrl }).catch(() => {});
      }
    }

    /* ---------------- ADSTERRA PLAYER BANNER SLOT ---------------- */

    function clearPlayerBannerAd() {
      if (playerAdSlot) playerAdSlot.innerHTML = "";
    }

    function loadPlayerBannerAd() {
      if (!playerAdSlot) return;
      playerAdSlot.innerHTML = "";
      const frame = document.createElement("iframe");
      frame.width = "300";
      frame.height = "250";
      frame.frameBorder = "0";
      frame.scrolling = "no";
      frame.style.cssText = "width:300px;max-width:100%;height:250px;border:0;overflow:hidden;border-radius:12px;background:transparent;display:block;margin:0 auto;";
      frame.srcdoc =
        "<!DOCTYPE html><html><head><meta charset='utf-8'></head>" +
        "<body style='margin:0;padding:0;background:transparent;display:flex;align-items:center;justify-content:center;overflow:hidden;'>" +
        "<script>atOptions={'key':'f6d71b33b548a23b325332bae957d639','format':'iframe','height':250,'width':300,'params':{}};</scr" + "ipt>" +
        "<script data-cfasync='false' src='https://carwheelcn.com/22/f6d71b33b548a23b325332bae957d639'></scr" + "ipt>" +
        "</body></html>";
      playerAdSlot.appendChild(frame);
    }

    /* ---------------- HLS + VIDEO SOURCE ATTACHMENT & AUTO-RETRY ---------------- */

    function cleanupVideoElement(videoEl) {
      if (!videoEl) return;
      if (videoEl._hls) {
        try { videoEl._hls.destroy(); } catch {}
        videoEl._hls = null;
      }
    }

    function attachVideoSource(videoEl, item, onFatalError) {
      if (!videoEl || !item || !item.playPath) return;
      cleanupVideoElement(videoEl);
      const useHls = Boolean(item.isHls);
      if (useHls && window.Hls && window.Hls.isSupported()) {
        const hls = new window.Hls({ enableWorker: true, lowLatencyMode: false, backBufferLength: 30 });
        videoEl._hls = hls;
        hls.on(window.Hls.Events.ERROR, (_evt, data) => {
          if (data && data.fatal) {
            if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
              try { hls.recoverMediaError(); return; } catch {}
            }
            cleanupVideoElement(videoEl);
            if (typeof onFatalError === "function") onFatalError();
          }
        });
        hls.loadSource(item.playPath);
        hls.attachMedia(videoEl);
        return;
      }
      if (videoEl.getAttribute("src") !== item.playPath) {
        videoEl.src = item.playPath;
        try { videoEl.load(); } catch {}
      }
    }

    async function refreshItemStream(item) {
      if (!item || !item.watchKey || item._retried) return false;
      item._retried = true;
      try {
        const res = await fetch("/api/watch", {
          method: "POST",
          headers: tgHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ watchKey: item.watchKey, forceRefresh: true }),
        });
        const data = await res.json();
        if (data && data.allowed && data.playPath) {
          item.playPath = data.playPath;
          item.isHls = Boolean(data.isHls);
          if (data.thumbPath) item.thumbPath = data.thumbPath;
          return true;
        }
      } catch {}
      return false;
    }

    /* ---------------- ACCOUNT / ACCESS / WATCH UNLOCK ---------------- */

    function applyMeData(data) {
      if (!data) return;
      meState = data;
      if (data.access && data.access.adsgramBlockId) initAdsgram(data.access.adsgramBlockId);
      if (data.access && data.access.isAdmin) adminTopBtn.classList.add("show");
      if (data.access && (data.access.isAdmin || data.access.isPremium)) {
        vipTopBtn.textContent = data.access.isAdmin ? "👑 Admin" : "💎 VIP Active";
      }
      renderShareEarnUi();
      renderWebsiteBroadcast();
      if (activeNav === "me") renderMeProfile();
    }

    function hydrateCachedMeState() {
      try {
        const raw = localStorage.getItem(ME_CACHE_KEY);
        if (raw) applyMeData(JSON.parse(raw));
      } catch {}
    }

    async function fetchMeState() {
      try {
        const res = await fetch("/api/me", { headers: tgHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        try { localStorage.setItem(ME_CACHE_KEY, JSON.stringify(data)); } catch {}
        applyMeData(data);
      } catch {}
    }

    function willNeedAdBeforeWatch(item) {
      if (item && item.isPremiumVideo) return false;
      const acc = meState.access;
      if (!acc || acc.isAdmin || acc.isPremium) return false;
      if ((acc.usedToday || 0) < (acc.freeLimit ?? 5)) return false;
      if (acc.shareReward && acc.shareReward.enabled && (acc.shareReward.credits || 0) > 0) return false;
      return true;
    }

    function getAdsPerVideoCount(overrideCount) {
      const raw = overrideCount || (meState.access && meState.access.adsPerVideo) || 1;
      return Math.max(1, Math.min(10, Number(raw) || 1));
    }

    async function unlockVideoForWatch(item) {
      if (item.playPath) return { allowed: true, showAd: false, adsPerVideo: 0, item };

      if (item.startParam && !item.watchKey) {
        try {
          const sr = await fetch("/api/start?p=" + encodeURIComponent(item.startParam), { headers: tgHeaders() });
          const sd = await sr.json();
          if (sd && sd.item && sd.item.watchKey) item.watchKey = sd.item.watchKey;
        } catch {}
      }

      if (!item.watchKey) {
        showToast("Video link expired");
        return { allowed: false };
      }

      try {
        let res = await fetch("/api/watch", {
          method: "POST",
          headers: tgHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ watchKey: item.watchKey }),
        });
        let data = await res.json().catch(() => ({}));

        if (!data.allowed && res.status === 403 && item.startParam) {
          const sr = await fetch("/api/start?p=" + encodeURIComponent(item.startParam), { headers: tgHeaders() });
          const sd = await sr.json().catch(() => ({}));
          if (sd && sd.item && sd.item.watchKey) {
            item.watchKey = sd.item.watchKey;
            res = await fetch("/api/watch", {
              method: "POST",
              headers: tgHeaders({ "Content-Type": "application/json" }),
              body: JSON.stringify({ watchKey: item.watchKey }),
            });
            data = await res.json().catch(() => ({}));
          }
        }

        if (data.access) {
          meState.access = data.access;
          try { localStorage.setItem(ME_CACHE_KEY, JSON.stringify(meState)); } catch {}
          renderShareEarnUi();
        }
        if (data.plans) meState.plans = data.plans;

        if (data.requirePremium) {
          showToast(data.error || "💎 VIP Membership required!");
          openPremiumModal(meState.access || {}, meState.plans || []);
          return { allowed: false };
        }

        if (!data.allowed || !data.playPath) {
          showToast(data.error || ("Video error (" + res.status + ")"));
          return { allowed: false };
        }
        if (data.usedShareCredit) {
          const left = data.access && data.access.shareReward ? data.access.shareReward.credits : 0;
          showToast("🎁 Share credit used! (" + left + " left)");
        }
        item.playPath = data.playPath;
        item.isHls = Boolean(data.isHls);
        if (data.thumbPath) item.thumbPath = data.thumbPath;
        if (data.startParam) item.startParam = data.startParam;
        return { allowed: true, showAd: Boolean(data.showAd), adsPerVideo: Number(data.adsPerVideo || 1), item };
      } catch {
        showToast("Network error, please try again");
        return { allowed: false };
      }
    }

    function renderPlansAndQrHtml(access, plans) {
      const container = document.createElement("div");
      const plansBox = document.createElement("div");
      plansBox.className = "section-box";
      const pTitle = document.createElement("div");
      pTitle.className = "section-title";
      pTitle.textContent = "💎 VIP Plans (All VIP Videos + Ad-Free)";
      plansBox.appendChild(pTitle);

      if (plans && plans.length) {
        const pGrid = document.createElement("div");
        pGrid.className = "plans-grid";
        plans.forEach((pl) => {
          const card = document.createElement("div");
          card.className = "plan-card";
          const top = document.createElement("div");
          top.className = "plan-top";
          const t = document.createElement("div");
          t.className = "plan-title";
          t.textContent = pl.title;
          const pr = document.createElement("div");
          pr.className = "plan-price";
          pr.textContent = pl.price;
          top.appendChild(t);
          top.appendChild(pr);
          const dur = document.createElement("div");
          dur.className = "plan-dur";
          dur.textContent = "Validity: " + pl.duration_value + " " + pl.duration_unit;
          card.appendChild(top);
          card.appendChild(dur);
          if (pl.description) {
            const desc = document.createElement("div");
            desc.className = "plan-desc";
            desc.textContent = pl.description;
            card.appendChild(desc);
          }
          pGrid.appendChild(card);
        });
        plansBox.appendChild(pGrid);
      } else {
        const emptyP = document.createElement("div");
        emptyP.className = "plan-desc";
        emptyP.textContent = "No plans added yet. Contact Admin Support below.";
        plansBox.appendChild(emptyP);
      }
      container.appendChild(plansBox);

      if (access && access.qrCode) {
        const qrBox = document.createElement("div");
        qrBox.className = "section-box";
        qrBox.style.textAlign = "center";
        const qTitle = document.createElement("div");
        qTitle.className = "section-title";
        qTitle.style.justifyContent = "center";
        qTitle.textContent = "📱 Scan & Pay QR Code";
        const qrWrap = document.createElement("div");
        qrWrap.className = "qr-wrap";
        const qImg = document.createElement("img");
        qImg.src = access.qrCode;
        qImg.alt = "Payment QR Code";
        qrWrap.appendChild(qImg);
        const qNote = document.createElement("div");
        qNote.className = "plan-desc";
        qNote.textContent = "Pay via UPI / QR and send screenshot + your Telegram ID to Admin Support.";
        qrBox.appendChild(qTitle);
        qrBox.appendChild(qrWrap);
        qrBox.appendChild(qNote);
        container.appendChild(qrBox);
      }

      const supBox = document.createElement("div");
      supBox.className = "section-box";
      const sTitle = document.createElement("div");
      sTitle.className = "section-title";
      sTitle.textContent = "💬 Admin Support";
      supBox.appendChild(sTitle);
      const supCard = document.createElement("div");
      supCard.className = "support-card";
      const supInfo = document.createElement("div");
      supInfo.className = "support-info";
      const sLbl = document.createElement("div");
      sLbl.className = "support-lbl";
      sLbl.textContent = "Send payment screenshot & Telegram ID to:";
      const sUname = document.createElement("div");
      sUname.className = "support-uname";
      const cleanU = access && access.supportUsername ? access.supportUsername.replace(/^@+/, "") : "";
      sUname.textContent = cleanU ? "@" + cleanU : "Not set yet";
      supInfo.appendChild(sLbl);
      supInfo.appendChild(sUname);
      supCard.appendChild(supInfo);
      if (cleanU) {
        const msgBtn = document.createElement("a");
        msgBtn.className = "btn active";
        msgBtn.style.textDecoration = "none";
        msgBtn.href = "https://t.me/" + encodeURIComponent(cleanU);
        msgBtn.target = "_blank";
        msgBtn.rel = "noopener noreferrer";
        msgBtn.textContent = "Message Admin";
        supCard.appendChild(msgBtn);
      }
      supBox.appendChild(supCard);
      container.appendChild(supBox);
      return container;
    }

    function openPremiumModal(access, plans) {
      premiumModalBody.innerHTML = "";
      premiumModalBody.appendChild(renderPlansAndQrHtml(access, plans));
      premiumModal.classList.add("open");
    }
    function closePremiumModal() { premiumModal.classList.remove("open"); }
    closePremiumModalBtn.addEventListener("click", closePremiumModal);
    premiumModal.addEventListener("click", (e) => { if (e.target === premiumModal) closePremiumModal(); });

    /* ---------------- ADMIN PANEL (SETTINGS / VIP UPLOAD / BROADCAST / PLANS / USERS) ---------------- */

    function resizeQrImage(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxDim = 380;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.85));
          };
          img.onerror = reject;
          img.src = reader.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    async function openAdminModal() {
      adminModal.classList.add("open");
      adminModalBody.innerHTML = '<div class="plan-desc">Loading Admin Panel...</div>';
      try {
        const res = await fetch("/api/admin/overview", { headers: tgHeaders() });
        const data = await res.json();
        if (!res.ok) {
          adminModalBody.innerHTML = '<div class="plan-desc">' + (data.error || "Access denied") + "</div>";
          return;
        }
        adminData = data;
        renderAdminModal();
      } catch {
        adminModalBody.innerHTML = '<div class="plan-desc">Failed to load admin data.</div>';
      }
    }
    function closeAdminModal() { adminModal.classList.remove("open"); }
    adminTopBtn.addEventListener("click", openAdminModal);
    closeAdminModalBtn.addEventListener("click", closeAdminModal);
    adminModal.addEventListener("click", (e) => { if (e.target === adminModal) closeAdminModal(); });

    function renderAdminModal() {
      adminModalBody.innerHTML = "";
      const tabsWrap = document.createElement("div");
      tabsWrap.className = "adm-tabs";
      const tabDefs = [
        { id: "settings", label: "⚙️ Settings" },
        { id: "vip", label: "🎬 VIP Upload (" + (adminData.premiumVideos?.length || 0) + ")" },
        { id: "broadcast", label: "📢 Broadcast" },
        { id: "plans", label: "💎 Plans (" + (adminData.plans?.length || 0) + ")" },
        { id: "premium", label: "👑 Users" },
      ];
      tabDefs.forEach((td) => {
        const b = document.createElement("button");
        b.className = "btn" + (activeAdminTab === td.id ? " active" : "");
        b.textContent = td.label;
        b.addEventListener("click", () => {
          activeAdminTab = td.id;
          renderAdminModal();
        });
        tabsWrap.appendChild(b);
      });
      adminModalBody.appendChild(tabsWrap);

      if (activeAdminTab === "settings") {
        const s = adminData.settings || {};
        const pane = document.createElement("div");
        pane.innerHTML =
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Free No-Ad / Day (IST ' + (adminData.istDate || "") + ')</label><input type="number" min="0" max="1000" class="form-input" id="admFreeLimit" value="' + Number(s.free_daily_limit ?? 5) + '"></div>' +
          '<div class="form-group"><label class="form-label">Ads Per Video (1-10)</label><input type="number" min="1" max="10" class="form-input" id="admAdsPerVideo" value="' + Number(s.ads_per_video ?? 1) + '"></div>' +
          "</div>" +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">🎁 Share & Earn System</label><select class="form-select" id="admShareEnabled"><option value="1"' + (s.share_reward_enabled !== "0" ? " selected" : "") + '>ON (Enabled)</option><option value="0"' + (s.share_reward_enabled === "0" ? " selected" : "") + '>OFF (Disabled)</option></select></div>' +
          '<div class="form-group"><label class="form-label">Free Videos Per Share</label><input type="number" min="1" max="100" class="form-input" id="admShareVideos" value="' + Number(s.share_reward_videos ?? 5) + '"></div>' +
          "</div>" +
          '<div class="form-group"><label class="form-label">AdsGram Block ID</label><input type="text" class="form-input" id="admAdsgramBlock" value="' + (s.adsgram_block_id || DEFAULT_ADSGRAM_BLOCK).replace(/"/g, "&quot;") + '"></div>' +
          '<div class="form-group"><label class="form-label">Support Telegram Username (without @)</label><input type="text" class="form-input" id="admSupportUname" placeholder="Indianvdosprtbot" value="' + (s.support_username || "").replace(/"/g, "&quot;") + '"></div>' +
          '<div class="form-group"><label class="form-label">Upload Payment QR Code Image</label><input type="file" accept="image/*" class="form-input" id="admQrFile"></div>' +
          '<div class="form-group"><label class="form-label">Or QR Code URL / Data</label><input type="text" class="form-input" id="admQrUrl" placeholder="https://..." value="' + (s.qr_code || "").replace(/"/g, "&quot;") + '"></div>' +
          '<div id="admQrPreviewWrap" style="text-align:center;margin-bottom:12px;"></div>' +
          '<div style="display:flex;gap:8px;"><button class="btn active" id="admSaveSettingsBtn" style="flex:1;">💾 Save Settings</button><button class="btn danger" id="admClearQrBtn">Clear QR</button></div>';
        adminModalBody.appendChild(pane);

        const qrInput = document.getElementById("admQrUrl");
        const qrFile = document.getElementById("admQrFile");
        const previewWrap = document.getElementById("admQrPreviewWrap");
        function updatePreview() {
          const val = qrInput.value.trim();
          previewWrap.innerHTML = val
            ? '<div class="qr-wrap"><img src="' + val.replace(/"/g, "&quot;") + '" alt="QR Preview"></div>'
            : '<div class="plan-desc">No QR code set</div>';
        }
        updatePreview();
        qrInput.addEventListener("input", updatePreview);
        qrFile.addEventListener("change", async (e) => {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          try { qrInput.value = await resizeQrImage(f); updatePreview(); showToast("✓ QR image ready!"); } catch { showToast("Could not read image"); }
        });
        document.getElementById("admClearQrBtn").addEventListener("click", () => { qrInput.value = ""; updatePreview(); });
        document.getElementById("admSaveSettingsBtn").addEventListener("click", async () => {
          const payload = {
            free_daily_limit: document.getElementById("admFreeLimit").value,
            ads_per_video: document.getElementById("admAdsPerVideo").value,
            share_reward_enabled: document.getElementById("admShareEnabled").value,
            share_reward_videos: document.getElementById("admShareVideos").value,
            adsgram_block_id: document.getElementById("admAdsgramBlock").value.trim() || DEFAULT_ADSGRAM_BLOCK,
            support_username: document.getElementById("admSupportUname").value,
            qr_code: qrInput.value.trim(),
          };
          const res = await fetch("/api/admin/settings", { method: "POST", headers: tgHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(payload) });
          const out = await res.json();
          if (out.ok) {
            adminData.settings = Object.assign({}, adminData.settings, {
              free_daily_limit: String(payload.free_daily_limit), ads_per_video: String(payload.ads_per_video),
              share_reward_enabled: String(payload.share_reward_enabled), share_reward_videos: String(payload.share_reward_videos),
              adsgram_block_id: payload.adsgram_block_id, support_username: payload.support_username.replace(/^@+/, ""), qr_code: payload.qr_code,
            });
            initAdsgram(payload.adsgram_block_id);
            fetchMeState();
            showToast("✓ Settings Saved!");
          } else showToast(out.error || "Save failed");
        });
      }

      if (activeAdminTab === "vip") {
        const pane = document.createElement("div");
        const catNames = ["VIP Exclusive", "Uncut Webseries", "Desi Exclusive", "Hindi Audio VIP"].concat(CATEGORIES.map((c) => c.name));
        let dlOpts = "";
        catNames.forEach((cn) => {
          dlOpts += '<option value="' + cn.replace(/"/g, "&quot;") + '"></option>';
        });

        pane.innerHTML =
          '<div class="adm-card">' +
          '<div class="adm-card-title"><span>🎬 Upload Manual VIP Video</span><span class="adm-stat-pill">VIP Only</span></div>' +
          '<div class="form-group"><label class="form-label">Video Title *</label><input type="text" class="form-input" id="admVipTitle" placeholder="Exclusive VIP Full Video"></div>' +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Category *</label><input type="text" list="vipCatSuggestions" class="form-input" id="admVipCat" value="VIP Exclusive"><datalist id="vipCatSuggestions">' + dlOpts + '</datalist></div>' +
          '<div class="form-group"><label class="form-label">Duration (Minutes, Optional)</label><input type="number" min="0" step="0.5" class="form-input" id="admVipDur" placeholder="e.g. 12"></div>' +
          "</div>" +
          '<div class="form-group"><label class="form-label">Video Link (.mp4 / .m3u8 / Stream URL) *</label><input type="url" class="form-input" id="admVipUrl" placeholder="https://.../video.mp4"></div>' +
          '<div class="form-group"><label class="form-label">Thumbnail Image URL (Optional)</label><input type="url" class="form-input" id="admVipThumb" placeholder="https://.../thumb.jpg"></div>' +
          '<div class="form-group"><label class="form-label">Description (Optional)</label><textarea class="form-textarea" id="admVipDesc" placeholder="Short description for VIP users..."></textarea></div>' +
          '<button class="btn active vsb-btn" id="admAddVipBtn" style="width:100%;">➕ Upload to VIP Section</button>' +
          "</div>" +
          '<div class="adm-list" id="admVipList"></div>';
        adminModalBody.appendChild(pane);

        const list = document.getElementById("admVipList");
        if (!adminData.premiumVideos || !adminData.premiumVideos.length) {
          list.innerHTML = '<div class="plan-desc">No VIP videos uploaded yet.</div>';
        } else {
          adminData.premiumVideos.forEach((pv) => {
            const row = document.createElement("div");
            row.className = "adm-row";
            const main = document.createElement("div");
            main.className = "adm-row-main";
            const t = document.createElement("div");
            t.className = "adm-row-title";
            t.textContent = "💎 " + pv.title;
            const s = document.createElement("div");
            s.className = "adm-row-sub";
            s.textContent = (pv.category || "VIP Exclusive") + " • " + (pv.video_url || "").slice(0, 60);
            main.appendChild(t);
            main.appendChild(s);
            const del = document.createElement("button");
            del.className = "btn danger";
            del.textContent = "Delete";
            del.addEventListener("click", async () => {
              const r = await fetch("/api/admin/premium-videos?id=" + pv.id, { method: "DELETE", headers: tgHeaders() });
              const d = await r.json();
              if (d.ok) {
                adminData.premiumVideos = d.premiumVideos;
                renderAdminModal();
                if (activeNav === "vip") loadContent(false);
                showToast("✓ VIP video deleted");
              }
            });
            row.appendChild(main);
            row.appendChild(del);
            list.appendChild(row);
          });
        }

        document.getElementById("admAddVipBtn").addEventListener("click", async () => {
          const btn = document.getElementById("admAddVipBtn");
          btn.disabled = true;
          try {
            const body = {
              title: document.getElementById("admVipTitle").value.trim(),
              category: document.getElementById("admVipCat").value.trim() || "VIP Exclusive",
              duration_minutes: document.getElementById("admVipDur").value,
              video_url: document.getElementById("admVipUrl").value.trim(),
              thumb: document.getElementById("admVipThumb").value.trim(),
              description: document.getElementById("admVipDesc").value.trim(),
            };
            const r = await fetch("/api/admin/premium-videos", {
              method: "POST",
              headers: tgHeaders({ "Content-Type": "application/json" }),
              body: JSON.stringify(body),
            });
            const d = await r.json();
            if (d.ok) {
              adminData.premiumVideos = d.premiumVideos;
              renderAdminModal();
              if (activeNav === "vip") loadContent(false);
              showToast("💎 VIP Video Uploaded!");
            } else {
              showToast(d.error || "Upload failed");
            }
          } finally {
            btn.disabled = false;
          }
        });
      }

      if (activeAdminTab === "broadcast") {
        const s = adminData.settings || {};
        const stats = adminData.botStats || { total: 0, active: 0 };
        const pane = document.createElement("div");

        const webCard = document.createElement("div");
        webCard.className = "adm-card";
        webCard.innerHTML =
          '<div class="adm-card-title"><span>🌐 Website / Mini App Broadcast</span><span class="adm-stat-pill">' +
          (s.broadcast_active === "1" ? "LIVE NOW" : "OFF") +
          "</span></div>" +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Display Mode</label><select class="form-select" id="admBcStyle"><option value="banner"' + (s.broadcast_style !== "popup" ? " selected" : "") + '>Top Banner</option><option value="popup"' + (s.broadcast_style === "popup" ? " selected" : "") + '>Center Popup</option></select></div>' +
          '<div class="form-group"><label class="form-label">Title</label><input type="text" class="form-input" id="admBcTitle" placeholder="Important Update" value="' + (s.broadcast_title || "").replace(/"/g, "&quot;") + '"></div>' +
          "</div>" +
          '<div class="form-group"><label class="form-label">Broadcast Message (Shows on Mini App)</label><textarea class="form-textarea" id="admBcWebMsg" placeholder="New HD collection added today! Check it out..."></textarea></div>' +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Button Text (Optional)</label><input type="text" class="form-input" id="admBcWebBtnTxt" placeholder="Join Channel" value="' + (s.broadcast_btn_text || "").replace(/"/g, "&quot;") + '"></div>' +
          '<div class="form-group"><label class="form-label">Button URL (Optional)</label><input type="url" class="form-input" id="admBcWebBtnUrl" placeholder="https://t.me/..." value="' + (s.broadcast_btn_url || "").replace(/"/g, "&quot;") + '"></div>' +
          "</div>" +
          '<div style="display:flex;gap:8px;"><button class="btn active" id="admBcWebPublish" style="flex:1;">📢 Publish on Website</button><button class="btn danger" id="admBcWebClear">Hide / Clear</button></div>';

        const botCard = document.createElement("div");
        botCard.className = "adm-card";
        botCard.innerHTML =
          '<div class="adm-card-title"><span>🤖 Bot Personal DM Broadcast</span><span class="adm-stat-pill">Active: ' + stats.active + " / Total: " + stats.total + "</span></div>" +
          '<div class="form-group"><label class="form-label">Personal Message for All Bot Users</label><textarea class="form-textarea" id="admBcBotMsg" placeholder="🔥 Hey! New viral videos uploaded. Tap below to watch now!"></textarea></div>' +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Extra Button Text (Optional)</label><input type="text" class="form-input" id="admBcBotBtnTxt" placeholder="Join Channel"></div>' +
          '<div class="form-group"><label class="form-label">Extra Button URL (Optional)</label><input type="url" class="form-input" id="admBcBotBtnUrl" placeholder="https://t.me/..."></div>' +
          "</div>" +
          '<label class="adm-check-row"><input type="checkbox" id="admBcIncludeApp" checked> Include "⚡ Open Indianvideos" Mini App button</label>' +
          '<div style="display:flex;gap:8px;"><button class="btn active" id="admBcBotSend" style="flex:1;">🚀 Send to All Bot Users</button><button class="btn danger" id="admBcBotStop" style="display:none;">⏹ Stop</button></div>' +
          '<div class="bc-progress" id="admBcProgress"></div>';

        pane.appendChild(webCard);
        pane.appendChild(botCard);
        adminModalBody.appendChild(pane);

        document.getElementById("admBcWebMsg").value = s.broadcast_message || "";

        document.getElementById("admBcWebPublish").addEventListener("click", async () => {
          const payload = {
            active: true,
            style: document.getElementById("admBcStyle").value,
            title: document.getElementById("admBcTitle").value.trim() || "Announcement",
            message: document.getElementById("admBcWebMsg").value.trim(),
            btn_text: document.getElementById("admBcWebBtnTxt").value.trim(),
            btn_url: document.getElementById("admBcWebBtnUrl").value.trim(),
          };
          const res = await fetch("/api/admin/broadcast/website", {
            method: "POST",
            headers: tgHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload),
          });
          const out = await res.json();
          if (out.ok) {
            try { localStorage.removeItem(BC_DISMISS_KEY); } catch {}
            adminData.settings.broadcast_active = "1";
            adminData.settings.broadcast_style = payload.style;
            adminData.settings.broadcast_title = payload.title;
            adminData.settings.broadcast_message = payload.message;
            adminData.settings.broadcast_btn_text = payload.btn_text;
            adminData.settings.broadcast_btn_url = payload.btn_url;
            await fetchMeState();
            renderAdminModal();
            showToast("📢 Website broadcast is LIVE!");
          } else showToast(out.error || "Failed to publish");
        });

        document.getElementById("admBcWebClear").addEventListener("click", async () => {
          const res = await fetch("/api/admin/broadcast/website", {
            method: "POST",
            headers: tgHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ active: false, message: "" }),
          });
          const out = await res.json();
          if (out.ok) {
            adminData.settings.broadcast_active = "0";
            adminData.settings.broadcast_message = "";
            await fetchMeState();
            renderAdminModal();
            showToast("Website broadcast hidden");
          }
        });

        const sendBtn = document.getElementById("admBcBotSend");
        const stopBtn = document.getElementById("admBcBotStop");
        const progBox = document.getElementById("admBcProgress");

        stopBtn.addEventListener("click", () => {
          botBcStopRequested = true;
          stopBtn.disabled = true;
        });

        sendBtn.addEventListener("click", async () => {
          if (botBcRunning) return;
          const message = document.getElementById("admBcBotMsg").value.trim();
          if (!message) { showToast("Enter bot message first"); return; }

          botBcRunning = true;
          botBcStopRequested = false;
          sendBtn.disabled = true;
          stopBtn.style.display = "inline-flex";
          stopBtn.disabled = false;
          progBox.classList.add("show");
          progBox.textContent = "Starting broadcast...";

          let afterId = "";
          let totalSent = 0;
          let totalFailed = 0;
          let done = false;

          try {
            while (!done && !botBcStopRequested) {
              const res = await fetch("/api/admin/broadcast/bot", {
                method: "POST",
                headers: tgHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({
                  message,
                  btn_text: document.getElementById("admBcBotBtnTxt").value.trim(),
                  btn_url: document.getElementById("admBcBotBtnUrl").value.trim(),
                  include_app_btn: document.getElementById("admBcIncludeApp").checked,
                  after_id: afterId,
                }),
              });
              const out = await res.json();
              if (!res.ok || !out.ok) {
                progBox.textContent = "❌ Error: " + (out.error || "Failed");
                break;
              }
              totalSent += out.sent || 0;
              totalFailed += out.failed || 0;
              afterId = out.nextAfterId || "";
              done = Boolean(out.done);
              progBox.textContent = (done ? "✅ Complete! " : "⏳ Sending... ") + "Sent: " + totalSent + " • Skipped/Blocked: " + totalFailed;
            }
            if (botBcStopRequested) {
              progBox.textContent = "⏹ Stopped. Sent: " + totalSent + " • Skipped/Blocked: " + totalFailed;
            }
          } catch {
            progBox.textContent = "❌ Network error. Sent so far: " + totalSent;
          } finally {
            botBcRunning = false;
            sendBtn.disabled = false;
            stopBtn.style.display = "none";
          }
        });
      }

      if (activeAdminTab === "plans") {
        const pane = document.createElement("div");
        pane.innerHTML =
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Plan Title</label><input type="text" class="form-input" id="admPlanTitle" placeholder="Weekly VIP"></div>' +
          '<div class="form-group"><label class="form-label">Price</label><input type="text" class="form-input" id="admPlanPrice" placeholder="₹99"></div>' +
          "</div>" +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Duration Value</label><input type="number" min="1" class="form-input" id="admPlanDurVal" value="7"></div>' +
          '<div class="form-group"><label class="form-label">Duration Unit</label><select class="form-select" id="admPlanDurUnit"><option value="minutes">Minutes</option><option value="days" selected>Days</option><option value="weeks">Weeks</option><option value="months">Months</option></select></div>' +
          "</div>" +
          '<div class="form-group"><label class="form-label">Description (Optional)</label><input type="text" class="form-input" id="admPlanDesc" placeholder="All VIP Videos • No Ads"></div>' +
          '<button class="btn active" id="admAddPlanBtn" style="width:100%;">➕ Add Plan</button>' +
          '<div class="adm-list" id="admPlansList"></div>';
        adminModalBody.appendChild(pane);

        const list = document.getElementById("admPlansList");
        if (!adminData.plans || !adminData.plans.length) {
          list.innerHTML = '<div class="plan-desc">No plans added yet.</div>';
        } else {
          adminData.plans.forEach((pl) => {
            const row = document.createElement("div");
            row.className = "adm-row";
            const main = document.createElement("div");
            main.className = "adm-row-main";
            const t = document.createElement("div"); t.className = "adm-row-title"; t.textContent = pl.title + " — " + pl.price;
            const s = document.createElement("div"); s.className = "adm-row-sub"; s.textContent = pl.duration_value + " " + pl.duration_unit + (pl.description ? " • " + pl.description : "");
            main.appendChild(t); main.appendChild(s);
            const del = document.createElement("button");
            del.className = "btn danger";
            del.textContent = "Delete";
            del.addEventListener("click", async () => {
              const r = await fetch("/api/admin/plans?id=" + pl.id, { method: "DELETE", headers: tgHeaders() });
              const d = await r.json();
              if (d.ok) { adminData.plans = d.plans; fetchMeState(); renderAdminModal(); showToast("✓ Plan deleted"); }
            });
            row.appendChild(main);
            row.appendChild(del);
            list.appendChild(row);
          });
        }

        document.getElementById("admAddPlanBtn").addEventListener("click", async () => {
          const body = {
            title: document.getElementById("admPlanTitle").value, price: document.getElementById("admPlanPrice").value,
            duration_value: document.getElementById("admPlanDurVal").value, duration_unit: document.getElementById("admPlanDurUnit").value,
            description: document.getElementById("admPlanDesc").value,
          };
          const r = await fetch("/api/admin/plans", { method: "POST", headers: tgHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(body) });
          const d = await r.json();
          if (d.ok) { adminData.plans = d.plans; fetchMeState(); renderAdminModal(); showToast("✓ Plan Added!"); }
          else showToast(d.error || "Failed");
        });
      }

      if (activeAdminTab === "premium") {
        const pane = document.createElement("div");
        let planOpts = '<option value="">-- Custom Duration --</option>';
        (adminData.plans || []).forEach((pl, idx) => { planOpts += '<option value="' + idx + '">' + pl.title + " (" + pl.duration_value + " " + pl.duration_unit + ")</option>"; });

        pane.innerHTML =
          '<div class="form-group"><label class="form-label">User Telegram ID</label><input type="text" inputmode="numeric" class="form-input" id="admPremUid" placeholder="e.g. 123456789"></div>' +
          '<div class="form-group"><label class="form-label">Quick Select Plan (Optional)</label><select class="form-select" id="admPremPlanSelect">' + planOpts + "</select></div>" +
          '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">Duration Value</label><input type="number" min="1" class="form-input" id="admPremDurVal" value="7"></div>' +
          '<div class="form-group"><label class="form-label">Duration Unit</label><select class="form-select" id="admPremDurUnit"><option value="minutes">Minutes</option><option value="days" selected>Days</option><option value="weeks">Weeks</option><option value="months">Months</option></select></div>' +
          "</div>" +
          '<div class="form-group"><label class="form-label">Plan Label</label><input type="text" class="form-input" id="admPremLabel" value="7 Days VIP"></div>' +
          '<button class="btn active" id="admGrantPremBtn" style="width:100%;">✅ Activate No-Ad VIP (IST Auto-Expire)</button>' +
          '<div class="adm-list" id="admPremList"></div>';
        adminModalBody.appendChild(pane);

        const sel = document.getElementById("admPremPlanSelect");
        sel.addEventListener("change", () => {
          if (sel.value === "") return;
          const pl = adminData.plans[Number(sel.value)];
          if (!pl) return;
          document.getElementById("admPremDurVal").value = pl.duration_value;
          document.getElementById("admPremDurUnit").value = pl.duration_unit;
          document.getElementById("admPremLabel").value = pl.title;
        });

        function drawPremList() {
          const list = document.getElementById("admPremList");
          list.innerHTML = "";
          if (!adminData.premiumUsers || !adminData.premiumUsers.length) {
            list.innerHTML = '<div class="plan-desc">No premium users yet.</div>';
            return;
          }
          const now = Date.now();
          adminData.premiumUsers.forEach((u) => {
            const isActive = Number(u.expires_at) > now;
            const row = document.createElement("div");
            row.className = "adm-row";
            const main = document.createElement("div");
            main.className = "adm-row-main";
            const t = document.createElement("div"); t.className = "adm-row-title"; t.textContent = "ID: " + u.user_id + " • " + (u.plan_label || "Premium");
            const s = document.createElement("div"); s.className = "adm-row-sub";
            s.innerHTML = '<span class="' + (isActive ? "badge-exp-ok" : "badge-exp-no") + '">' + (isActive ? "ACTIVE" : "EXPIRED") + "</span> • Exp: " + formatIstTime(Number(u.expires_at));
            main.appendChild(t); main.appendChild(s);
            const rev = document.createElement("button");
            rev.className = "btn danger";
            rev.textContent = "Remove";
            rev.addEventListener("click", async () => {
              const r = await fetch("/api/admin/premium?user_id=" + encodeURIComponent(u.user_id), { method: "DELETE", headers: tgHeaders() });
              const d = await r.json();
              if (d.ok) { adminData.premiumUsers = d.premiumUsers; drawPremList(); fetchMeState(); showToast("✓ Premium removed"); }
            });
            row.appendChild(main);
            row.appendChild(rev);
            list.appendChild(row);
          });
        }
        drawPremList();

        document.getElementById("admGrantPremBtn").addEventListener("click", async () => {
          const body = {
            user_id: document.getElementById("admPremUid").value.trim(),
            duration_value: document.getElementById("admPremDurVal").value,
            duration_unit: document.getElementById("admPremDurUnit").value,
            plan_label: document.getElementById("admPremLabel").value.trim(),
          };
          const r = await fetch("/api/admin/premium", { method: "POST", headers: tgHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(body) });
          const d = await r.json();
          if (d.ok) { adminData.premiumUsers = d.premiumUsers; drawPremList(); fetchMeState(); showToast("✓ Premium activated!"); }
          else showToast(d.error || "Failed");
        });
      }
    }

    /* ---------------- 5-TAB BAR (HOME / TREND / VIP / SHORTS / ME) ---------------- */

    function pauseAllShorts() {
      shortsView.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch {} });
    }

    function switchNav(nav) {
      activeNav = nav;
      showingSavedOnly = false;
      document.querySelectorAll("[data-nav]").forEach((btn) => btn.classList.toggle("active", btn.dataset.nav === nav));
      document.body.classList.toggle("shorts-mode", nav === "shorts");
      toolbar.classList.toggle("hidden", nav === "shorts" || nav === "me");
      topTabsEl.classList.toggle("hidden", nav === "vip");
      feedSection.classList.toggle("hidden", nav === "shorts" || nav === "me");
      shortsView.classList.toggle("active", nav === "shorts");
      meView.classList.toggle("active", nav === "me");

      renderShareEarnUi();
      if (nav !== "shorts") pauseAllShorts();

      if (nav === "home") {
        if (activeTab === "newest" && !activeCatId) activeTab = "random";
        updateActiveButtons();
        loadContent(false);
      } else if (nav === "trending") {
        activeTab = "newest";
        activeCatId = "";
        updateActiveButtons();
        loadContent(false);
      } else if (nav === "vip") {
        updateActiveButtons();
        loadContent(false);
      } else if (nav === "shorts") {
        if (shortsItems.length === 0) loadMoreShorts();
        else playVisibleShort();
      } else if (nav === "me") {
        renderMeProfile();
        fetchMeState();
      }
    }

    document.querySelectorAll("[data-nav]").forEach((btn) => btn.addEventListener("click", () => switchNav(btn.dataset.nav)));

    /* ---------------- INSTAGRAM-STYLE SHORTS PLAYER ---------------- */

    const shortsObserver = new IntersectionObserver(
      (entries) => {
        if (activeNav !== "shorts") return;
        entries.forEach((entry) => {
          const slide = entry.target;
          const vid = slide.querySelector("video");
          if (!vid) return;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) activateShortSlide(slide);
          else vid.pause();
        });
      },
      { root: shortsView, threshold: [0.6] }
    );

    function preloadNextShort(nextIdx) {
      const nextSlide = shortsView.querySelector('.short-slide[data-idx="' + nextIdx + '"]');
      const nextItem = shortsItems[nextIdx];
      if (!nextSlide || !nextItem || !nextItem.playPath || nextItem.isHls) return;
      const nextVid = nextSlide.querySelector("video");
      if (nextVid) {
        nextVid.preload = "auto";
        if (nextVid.getAttribute("src") !== nextItem.playPath) nextVid.src = nextItem.playPath;
      }
    }

    async function activateShortSlide(slide) {
      const idx = Number(slide.dataset.idx);
      const item = shortsItems[idx];
      const vid = slide.querySelector("video");
      if (!item || !vid) return;
      shortsView.querySelectorAll("video").forEach((other) => { if (other !== vid) other.pause(); });

      if (!item.playPath) {
        slide.classList.add("loading");
        const needsAdNow = willNeedAdBeforeWatch(item);
        let res;
        if (needsAdNow) {
          const [, unlockRes] = await Promise.all([showAdsgramSequence(getAdsPerVideoCount()), unlockVideoForWatch(item)]);
          res = unlockRes;
        } else {
          res = await unlockVideoForWatch(item);
          if (res.allowed && res.showAd) await showAdsgramSequence(getAdsPerVideoCount(res.adsPerVideo));
        }
        slide.classList.remove("loading");
        if (!res || !res.allowed) { slide.classList.add("paused"); return; }
      }

      if (item.playPath) {
        vid.preload = "auto";
        attachVideoSource(vid, item, async () => {
          const refreshed = await refreshItemStream(item);
          if (refreshed) { attachVideoSource(vid, item); vid.play().catch(() => {}); }
          else { slide.classList.remove("loading"); slide.classList.add("paused"); }
        });
      }

      vid.muted = shortsMuted;
      try {
        await vid.play();
        slide.classList.remove("paused");
      } catch {
        vid.muted = true; shortsMuted = true; updateShortsMuteIcons();
        vid.play().catch(() => {});
        slide.classList.remove("paused");
      }

      preloadNextShort(idx + 1);
      preloadNextShort(idx + 2);
      if (idx >= shortsItems.length - 3) loadMoreShorts();
    }

    function playVisibleShort() {
      const first = shortsView.querySelector(".short-slide");
      if (first) activateShortSlide(first);
    }

    function updateShortsMuteIcons() {
      shortsView.querySelectorAll(".short-mute-btn").forEach((b) => { b.textContent = shortsMuted ? "🔇" : "🔊"; });
    }

    function createShortSlide(item, idx) {
      const slide = document.createElement("div");
      slide.className = "short-slide";
      slide.dataset.idx = String(idx);

      const vid = document.createElement("video");
      vid.className = "short-video";
      vid.playsInline = true;
      vid.loop = true;
      vid.preload = item.playPath && idx < 2 ? "auto" : "metadata";
      if (item.thumbPath) vid.poster = item.thumbPath;
      if (item.playPath && !item.isHls) vid.src = item.playPath;
      vid.setAttribute("oncontextmenu", "return false;");

      vid.addEventListener("waiting", () => slide.classList.add("loading"));
      vid.addEventListener("playing", () => slide.classList.remove("loading", "paused"));
      vid.addEventListener("canplay", () => slide.classList.remove("loading"));
      vid.addEventListener("error", async () => {
        if (!vid.getAttribute("src") && !vid._hls) return;
        const refreshed = await refreshItemStream(item);
        if (refreshed) { attachVideoSource(vid, item); vid.play().catch(() => {}); }
        else { slide.classList.remove("loading"); slide.classList.add("paused"); }
      });

      vid.addEventListener("click", async () => {
        if (!item.playPath) { await activateShortSlide(slide); return; }
        if (vid.paused) { vid.play().catch(() => {}); slide.classList.remove("paused"); }
        else { vid.pause(); slide.classList.add("paused"); }
      });

      const scrim = document.createElement("div"); scrim.className = "short-scrim";
      const playBadge = document.createElement("div"); playBadge.className = "short-play-badge"; playBadge.textContent = "▶";
      const spinWrap = document.createElement("div"); spinWrap.className = "short-spinner"; spinWrap.innerHTML = '<div class="spinner"></div>';
      const actions = document.createElement("div"); actions.className = "short-actions";

      const muteBtn = document.createElement("button");
      muteBtn.className = "short-act-btn short-mute-btn";
      muteBtn.textContent = shortsMuted ? "🔇" : "🔊";
      muteBtn.addEventListener("click", (e) => { e.stopPropagation(); shortsMuted = !shortsMuted; vid.muted = shortsMuted; updateShortsMuteIcons(); });

      const shareBtn = document.createElement("button");
      shareBtn.className = "short-act-btn";
      shareBtn.textContent = "🔗";
      shareBtn.addEventListener("click", (e) => { e.stopPropagation(); sharePost(item); });

      const expandBtn = document.createElement("button");
      expandBtn.className = "short-act-btn";
      expandBtn.textContent = "⛶";
      expandBtn.addEventListener("click", (e) => { e.stopPropagation(); vid.pause(); openItem(item); });

      actions.appendChild(muteBtn); actions.appendChild(shareBtn); actions.appendChild(expandBtn);

      const info = document.createElement("div"); info.className = "short-info";
      const title = document.createElement("div"); title.className = "short-title"; title.textContent = item.title;
      const sub = document.createElement("div"); sub.className = "short-sub";
      const dur = formatDuration(item.duration);
      sub.textContent = (dur ? dur + " • " : "") + (item.date ? new Date(item.date).toLocaleDateString() : "Indianvideos Shorts");
      info.appendChild(title); info.appendChild(sub);

      slide.appendChild(vid); slide.appendChild(scrim); slide.appendChild(playBadge);
      slide.appendChild(spinWrap); slide.appendChild(actions); slide.appendChild(info);
      return slide;
    }

    async function loadMoreShorts() {
      if (shortsLoading) return;
      shortsLoading = true;
      try {
        const ex = shortsItems.map((x) => x.id).filter((id) => id > 0).slice(-140).join(",");
        const res = await fetch("/api/videos?tab=random&limit=12&exclude=" + encodeURIComponent(ex) + "&_t=" + Date.now(), { headers: tgHeaders() });
        const data = await res.json();
        const existingKeys = new Set(shortsItems.map((x) => String(itemIdentity(x))));
        (data.items || []).forEach((item) => {
          const k = String(itemIdentity(item));
          if (k && existingKeys.has(k)) return;
          if (k) existingKeys.add(k);
          const idx = shortsItems.length;
          shortsItems.push(item);
          const slide = createShortSlide(item, idx);
          shortsView.appendChild(slide);
          shortsObserver.observe(slide);
        });
      } catch {}
      shortsLoading = false;
    }

    /* ---------------- ME PROFILE ---------------- */

    function renderMeProfile() {
      const user = getTelegramUser();
      const access = meState.access || {};
      const sr = getShareRewardInfo();
      const plans = meState.plans || [];
      const fullName = user ? [user.first_name, user.last_name].filter(Boolean).join(" ") || "Telegram User" : "Guest User";
      const initials = fullName.trim().slice(0, 1).toUpperCase() || "T";
      const usernameText = user && user.username ? "@" + user.username : user ? "Telegram Member" : "Not opened in Telegram";
      const tgIdText = user && user.id ? String(user.id) : "Not Detected";

      meView.innerHTML = "";
      const card = document.createElement("div");
      card.className = "me-card";

      const avatar = document.createElement("div");
      avatar.className = "me-avatar";
      if (user && user.photo_url) {
        const img = document.createElement("img"); img.src = user.photo_url; img.alt = fullName; avatar.appendChild(img);
      } else { avatar.textContent = initials; }

      const nameEl = document.createElement("div"); nameEl.className = "me-name"; nameEl.textContent = fullName;
      const unameEl = document.createElement("div"); unameEl.className = "me-username"; unameEl.textContent = usernameText;
      const badge = document.createElement("div");
      if (access.isAdmin) { badge.className = "status-badge admin"; badge.textContent = "👑 ADMIN • VIP + NO ADS"; }
      else if (access.isPremium && access.premium) { badge.className = "status-badge premium"; badge.textContent = "💎 " + access.premium.planLabel + " • VIP UNLOCKED • Exp: " + formatIstTime(access.premium.expiresAt); }
      else { badge.className = "status-badge free"; badge.textContent = "🆓 FREE PLAN (AD + UNLIMITED)"; }

      const idBox = document.createElement("div"); idBox.className = "me-id-box";
      const idLeft = document.createElement("div");
      idLeft.innerHTML = '<div class="me-id-label">Telegram User ID</div><div class="me-id-val">' + tgIdText + "</div>";
      idBox.appendChild(idLeft);
      if (user && user.id) {
        const copyBtn = document.createElement("button"); copyBtn.className = "btn active"; copyBtn.textContent = "Copy ID";
        copyBtn.addEventListener("click", () => copyTextSafe(String(user.id), "✓ Telegram ID copied!"));
        idBox.appendChild(copyBtn);
      }

      card.appendChild(avatar); card.appendChild(nameEl); card.appendChild(unameEl); card.appendChild(badge); card.appendChild(idBox);

      if (access.isAdmin) {
        const admBtn = document.createElement("button");
        admBtn.className = "btn active"; admBtn.style.width = "100%"; admBtn.style.marginTop = "12px"; admBtn.style.padding = "10px";
        admBtn.textContent = "⚙️ Open Admin Panel (VIP Upload & Broadcast)";
        admBtn.addEventListener("click", openAdminModal);
        card.appendChild(admBtn);
      } else if (!access.isPremium && typeof access.freeLimit === "number") {
        const used = access.usedToday || 0, lim = access.freeLimit, adsCnt = getAdsPerVideoCount(access.adsPerVideo);
        const pct = lim > 0 ? Math.min(100, Math.round((used / lim) * 100)) : 100;
        const uBox = document.createElement("div"); uBox.className = "usage-box";
        uBox.innerHTML = '<div class="usage-head"><span>Free No-Ad Views Today (IST)</span><span>' + used + " / " + lim + '</span></div><div class="usage-bar"><div class="usage-fill" style="width:' + pct + '%"></div></div><div class="usage-sub">After ' + lim + " free no-ad videos, watch " + adsCnt + " ad" + (adsCnt > 1 ? "s" : "") + " per video — or buy VIP for Exclusive Videos + Ad-Free!</div>";
        card.appendChild(uBox);
      }

      if (!user || !user.id) {
        const openTgBtn = document.createElement("a");
        openTgBtn.className = "btn active"; openTgBtn.style.display = "inline-block"; openTgBtn.style.marginTop = "14px"; openTgBtn.style.textDecoration = "none";
        openTgBtn.href = TG_MINIAPP_DIRECT; openTgBtn.target = "_blank"; openTgBtn.rel = "noopener noreferrer";
        openTgBtn.textContent = "Open in Telegram Mini App";
        card.appendChild(openTgBtn);
      }

      meView.appendChild(card);

      if (sr.enabled && !access.isAdmin && !access.isPremium) {
        const seBox = document.createElement("div");
        seBox.className = "section-box";
        seBox.innerHTML =
          '<div class="section-title">🎁 Invite & Get Ad-Free Videos</div>' +
          '<div class="se-stat-grid">' +
          '<div class="se-stat-box"><div class="se-stat-num">' + sr.credits + '</div><div class="se-stat-lbl">Ad-Free Credits</div></div>' +
          '<div class="se-stat-box"><div class="se-stat-num">' + sr.totalShares + '</div><div class="se-stat-lbl">Friends Joined</div></div>' +
          "</div>" +
          '<div class="plan-desc" style="margin-bottom:10px;">1 Friend = <b>' + sr.perShare + ' Ad-Free Videos</b>! Share your invite link below.</div>';
        const row = document.createElement("div");
        row.style.display = "flex"; row.style.gap = "8px";
        const b1 = document.createElement("button"); b1.className = "btn active se-btn"; b1.style.flex = "1"; b1.textContent = "🚀 Share on Telegram";
        b1.addEventListener("click", shareInviteOnTelegram);
        const b2 = document.createElement("button"); b2.className = "btn"; b2.style.flex = "1"; b2.textContent = "📋 Copy Link";
        b2.addEventListener("click", () => copyTextSafe(buildInviteUrl(), "✓ Invite link copied!"));
        row.appendChild(b1); row.appendChild(b2);
        seBox.appendChild(row);
        meView.appendChild(seBox);
      }

      meView.appendChild(renderPlansAndQrHtml(access, plans));
    }

    /* ---------------- QUICK CATEGORIES + TABS + DRAWER ---------------- */

    TOP_TABS.forEach((tab) => {
      const btn = document.createElement("button");
      btn.className = "btn" + (tab.id === activeTab ? " active" : "");
      btn.textContent = tab.name;
      btn.dataset.tab = tab.id;
      btn.addEventListener("click", () => {
        showingSavedOnly = false;
        activeTab = tab.id;
        updateActiveButtons();
        loadContent(false);
      });
      topTabsEl.appendChild(btn);
    });

    function renderQuickCategories() {
      quickCatsStrip.innerHTML = "";
      if (activeNav === "vip") {
        const allVip = document.createElement("button");
        allVip.className = "qcat-chip vip-chip" + (!activeVipCat ? " active" : "");
        allVip.textContent = "💎 All VIP";
        allVip.addEventListener("click", () => { activeVipCat = ""; renderQuickCategories(); loadContent(false); });
        quickCatsStrip.appendChild(allVip);

        vipCategories.forEach((catName) => {
          const chip = document.createElement("button");
          chip.className = "qcat-chip vip-chip" + (activeVipCat === catName ? " active" : "");
          chip.textContent = catName;
          chip.addEventListener("click", () => { activeVipCat = catName; renderQuickCategories(); loadContent(false); });
          quickCatsStrip.appendChild(chip);
        });
        return;
      }

      const savedCount = getSavedList().length;

      const allChip = document.createElement("button");
      allChip.className = "qcat-chip" + (!activeCatId && !showingSavedOnly ? " active" : "");
      allChip.textContent = "🔥 All";
      allChip.addEventListener("click", () => { showingSavedOnly = false; selectCategory(""); });
      quickCatsStrip.appendChild(allChip);

      const vipChip = document.createElement("button");
      vipChip.className = "qcat-chip vip-chip";
      vipChip.textContent = "💎 VIP Videos";
      vipChip.addEventListener("click", () => switchNav("vip"));
      quickCatsStrip.appendChild(vipChip);

      const savedChip = document.createElement("button");
      savedChip.className = "qcat-chip" + (showingSavedOnly ? " active" : "");
      savedChip.textContent = "🔖 Saved (" + savedCount + ")";
      savedChip.addEventListener("click", () => {
        showingSavedOnly = true;
        activeCatId = "";
        updateActiveButtons();
        renderSavedFeed();
      });
      quickCatsStrip.appendChild(savedChip);

      const featuredIds = ["bhabhi", "desi-sex-mms", "with-hindi-audio", "indian-sex-mms", "village-gaon", "uncut-webseries", "married-couple", "girl-friend-boyfriend"];
      featuredIds.forEach((cid) => {
        const catObj = CATEGORIES.find((c) => c.id === cid);
        if (!catObj) return;
        const chip = document.createElement("button");
        chip.className = "qcat-chip" + (!showingSavedOnly && activeCatId === catObj.id ? " active" : "");
        chip.textContent = catObj.name;
        chip.addEventListener("click", () => { showingSavedOnly = false; selectCategory(catObj.id); });
        quickCatsStrip.appendChild(chip);
      });

      const moreChip = document.createElement("button");
      moreChip.className = "qcat-chip";
      moreChip.textContent = "📂 More (" + CATEGORIES.length + ") ›";
      moreChip.addEventListener("click", openCatDrawer);
      quickCatsStrip.appendChild(moreChip);
    }

    function buildCategoryItem(id, name) {
      const btn = document.createElement("button");
      btn.className = "cat-item" + (!showingSavedOnly && activeCatId === id ? " active" : "");
      btn.dataset.cat = id;
      const left = document.createElement("span"); left.className = "cat-item-left";
      left.innerHTML = '<span class="cat-item-dot"></span>';
      const label = document.createElement("span"); label.className = "cat-item-name"; label.textContent = name;
      left.appendChild(label);
      const arrow = document.createElement("span"); arrow.textContent = "›";
      btn.appendChild(left); btn.appendChild(arrow);
      btn.addEventListener("click", () => { showingSavedOnly = false; selectCategory(id); closeCatDrawer(); });
      return btn;
    }

    function renderCategoryList(filterText = "") {
      catGrid.innerHTML = "";
      const q = filterText.trim().toLowerCase();
      if (!q || "home all videos".includes(q)) catGrid.appendChild(buildCategoryItem("", "Home • All Videos"));
      let count = 0;
      CATEGORIES.forEach((cat) => {
        if (!q || cat.name.toLowerCase().includes(q)) { catGrid.appendChild(buildCategoryItem(cat.id, cat.name)); count++; }
      });
      if (count === 0 && q && !"home all videos".includes(q)) {
        catGrid.innerHTML = '<div class="cat-empty">No matching category found</div>';
      }
    }
    catFilterInput.addEventListener("input", () => renderCategoryList(catFilterInput.value));

    function selectCategory(catId) {
      activeCatId = catId;
      if (activeNav !== "home" && activeNav !== "trending") {
        activeNav = "home";
        document.querySelectorAll("[data-nav]").forEach((b) => b.classList.toggle("active", b.dataset.nav === "home"));
        document.body.classList.remove("shorts-mode");
        toolbar.classList.remove("hidden");
        topTabsEl.classList.remove("hidden");
        feedSection.classList.remove("hidden");
        shortsView.classList.remove("active");
        meView.classList.remove("active");
        pauseAllShorts();
      }
      renderShareEarnUi();
      updateActiveButtons();
      loadContent(false);
    }

    function updateActiveButtons() {
      document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", !showingSavedOnly && b.dataset.tab === activeTab));
      document.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("active", !showingSavedOnly && b.dataset.cat === activeCatId));
      const activeCatObj = CATEGORIES.find((c) => c.id === activeCatId);
      menuBtn.classList.toggle("has-cat", Boolean(activeCatObj));
      menuBtnLabel.textContent = activeCatObj ? activeCatObj.name : "Categories";
      renderQuickCategories();
    }

    renderCategoryList();
    updateActiveButtons();

    /* ---------------- GRID FEED & FAST CINEMA PLAYER ---------------- */

    function showSkeletons(count = 12) {
      grid.innerHTML = "";
      for (let i = 0; i < count; i++) {
        const sk = document.createElement("div");
        sk.className = "skeleton";
        sk.innerHTML = '<div class="skel-thumb"></div><div class="skel-line"></div><div class="skel-line short"></div>';
        grid.appendChild(sk);
      }
    }

    function formatDuration(sec) {
      if (!sec || sec <= 0) return "";
      const m = Math.floor(sec / 60), s = sec % 60;
      return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }

    function renderUpNextInPlayer(currentItem) {
      playerUpNext.innerHTML = "";
      const curKey = String(itemIdentity(currentItem));
      const pool = loadedItems.filter((x) => String(itemIdentity(x)) !== curKey).slice(0, 8);
      if (!pool.length) return;
      const hd = document.createElement("div");
      hd.className = "upnext-heading";
      hd.textContent = "🔥 Up Next";
      const row = document.createElement("div");
      row.className = "upnext-row";
      pool.forEach((it) => {
        const c = document.createElement("div");
        c.className = "upnext-card";
        c.addEventListener("click", () => openItem(it));
        if (it.thumbPath) {
          const im = document.createElement("img"); im.src = it.thumbPath; im.loading = "lazy"; im.alt = it.title; c.appendChild(im);
        }
        const t = document.createElement("div"); t.className = "upnext-title"; t.textContent = it.title;
        c.appendChild(t);
        row.appendChild(c);
      });
      playerUpNext.appendChild(hd);
      playerUpNext.appendChild(row);
    }

    function tryPlayModalVideo() {
      videoPlayer.muted = false;
      videoPlayer.play().catch(() => {
        videoPlayer.muted = true;
        videoPlayer.play().then(() => showToast("🔊 Tap video to unmute")).catch(() => {});
      });
    }

    async function handleModalVideoFatalError() {
      const item = currentPlayingItem;
      if (!item || !item.playPath) return;
      bufferingOverlay.classList.add("show");
      const refreshed = await refreshItemStream(item);
      if (refreshed && currentPlayingItem === item) {
        attachVideoSource(videoPlayer, item, () => { bufferingOverlay.classList.remove("show"); showToast("⚠️ Video stream unavailable"); });
        tryPlayModalVideo();
      } else {
        bufferingOverlay.classList.remove("show");
        showToast("⚠️ Video stream unavailable");
      }
    }

    function resetDescriptionState(descText) {
      const clean = (descText || "").trim();
      modalDesc.classList.remove("open");
      modalDesc.textContent = clean;
      if (clean) {
        descToggleWrap.classList.add("show");
        descToggleBtn.textContent = "📝 Show Description ▾";
      } else {
        descToggleWrap.classList.remove("show");
      }
    }

    descToggleBtn.addEventListener("click", () => {
      const isOpen = modalDesc.classList.toggle("open");
      descToggleBtn.textContent = isOpen ? "📝 Hide Description ▴" : "📝 Show Description ▾";
    });

    function playInModal(item) {
      currentPlayingItem = item;
      pushRecentItem(item);
      updatePlayerSaveBtn();
      modalTitle.textContent = item.title;
      resetDescriptionState(item.desc);
      renderUpNextInPlayer(item);
      playerPoster.src = item.thumbPath || "";
      playerPoster.classList.remove("hidden");
      bufferingOverlay.classList.add("show");
      videoPlayer.poster = item.thumbPath || "";
      videoPlayer.preload = "auto";
      shareModalBtn.style.display = item.isPremiumVideo ? "none" : "inline-flex";
      attachVideoSource(videoPlayer, item, handleModalVideoFatalError);
      modal.classList.add("open");
      document.body.style.overflow = "hidden";
      loadPlayerBannerAd();
      if (item.sharePath && !tgApp && !item.isPremiumVideo) {
        try { history.replaceState(null, "", item.sharePath); } catch {}
      }
      tryPlayModalVideo();
    }

    playerSaveBtn.addEventListener("click", () => {
      if (currentPlayingItem) toggleSaveItem(currentPlayingItem);
    });

    if (nextVideoBtn) {
      nextVideoBtn.addEventListener("click", () => {
        if (!loadedItems.length) return;
        const curKey = String(itemIdentity(currentPlayingItem));
        const idx = loadedItems.findIndex((x) => String(itemIdentity(x)) === curKey);
        const nextIdx = idx >= 0 ? (idx + 1) % loadedItems.length : 0;
        const nextItem = loadedItems[nextIdx];
        if (nextItem) openItem(nextItem);
      });
    }

    videoPlayer.addEventListener("waiting", () => bufferingOverlay.classList.add("show"));
    videoPlayer.addEventListener("loadedmetadata", () => bufferingOverlay.classList.remove("show"));
    videoPlayer.addEventListener("canplay", () => { playerPoster.classList.add("hidden"); bufferingOverlay.classList.remove("show"); });
    videoPlayer.addEventListener("loadeddata", () => { playerPoster.classList.add("hidden"); bufferingOverlay.classList.remove("show"); });
    videoPlayer.addEventListener("playing", () => { playerPoster.classList.add("hidden"); bufferingOverlay.classList.remove("show"); });
    videoPlayer.addEventListener("pause", () => bufferingOverlay.classList.remove("show"));
    videoPlayer.addEventListener("ended", () => bufferingOverlay.classList.remove("show"));
    videoPlayer.addEventListener("error", () => {
      if (!currentPlayingItem || (!videoPlayer.getAttribute("src") && !videoPlayer._hls)) return;
      handleModalVideoFatalError();
    });

    if (playPauseBtn) {
      playPauseBtn.addEventListener("click", () => {
        if (videoPlayer.paused) videoPlayer.play().catch(() => showToast("Unable to play video"));
        else videoPlayer.pause();
      });
      videoPlayer.addEventListener("play", () => { playPauseBtn.textContent = "⏸ Pause"; });
      videoPlayer.addEventListener("pause", () => { playPauseBtn.textContent = "▶ Play"; });
    }
    if (skipBackBtn) skipBackBtn.addEventListener("click", () => { videoPlayer.currentTime = Math.max(0, videoPlayer.currentTime - 10); });
    if (skipForwardBtn) skipForwardBtn.addEventListener("click", () => { if (Number.isFinite(videoPlayer.duration)) videoPlayer.currentTime = Math.min(videoPlayer.duration, videoPlayer.currentTime + 10); });
    if (playbackSpeed) playbackSpeed.addEventListener("change", () => { videoPlayer.playbackRate = Number(playbackSpeed.value) || 1; });
    if (pipBtn) {
      pipBtn.addEventListener("click", async () => {
        try {
          if (!document.pictureInPictureEnabled) { showToast("PiP is not supported"); return; }
          if (document.pictureInPictureElement) await document.exitPictureInPicture();
          else await videoPlayer.requestPictureInPicture();
        } catch { showToast("PiP is unavailable"); }
      });
    }

    function setPseudoFullscreen(enable) {
      isPseudoFullscreen = Boolean(enable);
      modal.classList.toggle("pseudo-fs", isPseudoFullscreen);
      document.body.classList.toggle("video-fs-active", isPseudoFullscreen);
    }

    if (fsBtn) {
      fsBtn.addEventListener("click", async () => {
        try {
          const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
          if (fsEl) {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
            setPseudoFullscreen(false);
            return;
          }
          if (isPseudoFullscreen) { setPseudoFullscreen(false); return; }
          if (typeof videoPlayer.webkitEnterFullscreen === "function") { videoPlayer.webkitEnterFullscreen(); return; }
          const target = videoPlayer.parentElement || videoPlayer;
          if (typeof target.requestFullscreen === "function") { await target.requestFullscreen(); return; }
          setPseudoFullscreen(true);
        } catch { setPseudoFullscreen(!isPseudoFullscreen); }
      });
    }

    async function openItem(item) {
      if (!item) return;

      if (item.isPremiumVideo) {
        const acc = meState.access;
        if (acc && !acc.isAdmin && !acc.isPremium) {
          showToast("💎 VIP Membership required to watch Premium Videos!");
          openPremiumModal(acc, meState.plans || []);
          return;
        }
      }

      if (item.playPath) {
        playInModal(item);
        return;
      }
      if (openingInProgress) return;
      openingInProgress = true;

      try {
        const needsAdNow = willNeedAdBeforeWatch(item);
        let res;
        if (needsAdNow) {
          const [, unlockRes] = await Promise.all([
            showAdsgramSequence(getAdsPerVideoCount()),
            unlockVideoForWatch(item),
          ]);
          res = unlockRes;
        } else {
          showToast("⏳ Loading video...");
          res = await unlockVideoForWatch(item);
          if (res && res.allowed && res.showAd) {
            await showAdsgramSequence(getAdsPerVideoCount(res.adsPerVideo));
          }
        }

        if (res && res.allowed && item.playPath) {
          playInModal(item);
        }
      } finally {
        openingInProgress = false;
      }
    }

    function closePlayer() {
      setPseudoFullscreen(false);
      modal.classList.remove("open");
      bufferingOverlay.classList.remove("show");
      playerPoster.classList.remove("hidden");
      clearPlayerBannerAd();
      cleanupVideoElement(videoPlayer);
      videoPlayer.pause();
      videoPlayer.removeAttribute("src");
      currentPlayingItem = null;
      if (!catDrawer.classList.contains("open") && activeNav !== "shorts") document.body.style.overflow = "";
      try { if (window.location.pathname.startsWith("/v/")) history.replaceState(null, "", "/"); } catch {}
    }

    shareModalBtn.addEventListener("click", () => { if (currentPlayingItem) sharePost(currentPlayingItem); });

    function createCard(item, idx = 99) {
      const card = document.createElement("article");
      card.className = "card" + (item.isPremiumVideo ? " vip-card" : "");
      const thumbWrap = document.createElement("div");
      thumbWrap.className = "thumb-wrap";
      thumbWrap.addEventListener("click", () => openItem(item));

      if (item.thumbPath) {
        const img = document.createElement("img");
        img.loading = idx < 4 ? "eager" : "lazy";
        if (idx < 4) img.fetchPriority = "high";
        img.decoding = "async";
        img.draggable = false;
        img.alt = item.title;
        img.src = item.thumbPath;
        thumbWrap.appendChild(img);
      } else {
        const ph = document.createElement("div");
        ph.className = "thumb-placeholder";
        ph.textContent = item.isPremiumVideo ? "💎" : "🎬";
        thumbWrap.appendChild(ph);
      }

      const scrim = document.createElement("div"); scrim.className = "thumb-scrim"; thumbWrap.appendChild(scrim);
      const badge = document.createElement("span");
      if (item.isPremiumVideo) {
        badge.className = "vip-badge";
        badge.textContent = "💎 VIP";
      } else {
        badge.className = "hd-badge";
        badge.textContent = "HD";
      }
      thumbWrap.appendChild(badge);

      if (item.isPremiumVideo && item.locked) {
        const lockPill = document.createElement("span");
        lockPill.className = "vip-lock-pill";
        lockPill.textContent = "🔒 VIP";
        thumbWrap.appendChild(lockPill);
      }

      const playCircle = document.createElement("div");
      playCircle.className = "play-circle";
      playCircle.textContent = item.isPremiumVideo && item.locked ? "🔒" : "▶";
      thumbWrap.appendChild(playCircle);

      const durText = formatDuration(item.duration);
      if (durText) {
        const dur = document.createElement("span"); dur.className = "duration"; dur.textContent = durText; thumbWrap.appendChild(dur);
      }

      const body = document.createElement("div"); body.className = "card-body";
      const title = document.createElement("div"); title.className = "card-title"; title.textContent = item.title;
      title.addEventListener("click", () => openItem(item));

      const metaRow = document.createElement("div"); metaRow.className = "card-meta-row";
      const meta = document.createElement("span"); meta.className = "card-meta";
      meta.textContent = item.isPremiumVideo
        ? (item.category || "VIP Exclusive")
        : (item.date ? new Date(item.date).toLocaleDateString() : "HD Video");

      const acts = document.createElement("div"); acts.className = "card-actions";
      const saveBtn = document.createElement("button");
      saveBtn.className = "share-mini" + (isItemSaved(item) ? " saved" : "");
      saveBtn.title = "Save";
      saveBtn.textContent = "🔖";
      saveBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const saved = toggleSaveItem(item);
        saveBtn.classList.toggle("saved", saved);
      });
      acts.appendChild(saveBtn);

      if (!item.isPremiumVideo) {
        const shareBtn = document.createElement("button");
        shareBtn.className = "share-mini";
        shareBtn.title = "Share";
        shareBtn.textContent = "🔗";
        shareBtn.addEventListener("click", (e) => { e.stopPropagation(); sharePost(item); });
        acts.appendChild(shareBtn);
      }

      metaRow.appendChild(meta); metaRow.appendChild(acts);
      body.appendChild(title); body.appendChild(metaRow);
      card.appendChild(thumbWrap); card.appendChild(body);
      return card;
    }

    function renderSavedFeed() {
      const saved = getSavedList();
      recentStripWrap.classList.remove("show");
      grid.innerHTML = "";
      moreBtn.style.display = "none";
      pageTitle.textContent = "🔖 Saved Favorites";
      statusText.textContent = saved.length + " saved";
      if (!saved.length) {
        grid.innerHTML = '<div class="plan-desc" style="grid-column:1/-1;text-align:center;padding:30px 12px;">No saved videos yet. Tap 🔖 on any video!</div>';
        return;
      }
      saved.forEach((it, idx) => grid.appendChild(createCard(it, idx)));
    }

    function renderItems(items, categoryName, append) {
      showingSavedOnly = false;
      if (!append) {
        grid.innerHTML = "";
        loadedItems = [];
        loadedKeys = new Set();
      }

      if (!append && items.length === 0 && activeNav === "vip") {
        grid.innerHTML = '<div class="plan-desc" style="grid-column:1/-1;text-align:center;padding:34px 12px;">No VIP videos uploaded yet.</div>';
        moreBtn.style.display = "none";
        pageTitle.textContent = activeVipCat ? "💎 VIP • " + activeVipCat : "💎 VIP Exclusive Videos";
        statusText.textContent = "0 videos";
        return 0;
      }

      const baseIdx = loadedItems.length;
      const frag = document.createDocumentFragment();
      let addedCount = 0;

      items.forEach((it, idx) => {
        const key = String(itemIdentity(it));
        if (key && loadedKeys.has(key)) return;
        if (key) loadedKeys.add(key);
        loadedItems.push(it);
        frag.appendChild(createCard(it, baseIdx + idx));
        addedCount++;
      });

      grid.appendChild(frag);
      renderRecentStrip();

      moreBtn.style.display = items.length < 24 && activeNav === "vip" ? "none" : (items.length === 0 ? "none" : "inline-block");
      moreBtn.textContent = "Load More Videos";
      moreBtn.disabled = false;

      const heading =
        activeNav === "vip"
          ? (activeVipCat ? "💎 VIP • " + activeVipCat : "💎 VIP Exclusive Videos")
          : activeNav === "trending"
          ? "Trending • Latest Videos"
          : categoryName || (TOP_TABS.find((t) => t.id === activeTab)?.name || "Trending") + " Videos";
      pageTitle.textContent = heading;
      statusText.textContent = loadedItems.length + " videos";
      return addedCount;
    }

    async function loadContent(append = false, retryAttempt = 0) {
      if (showingSavedOnly) { renderSavedFeed(); return; }
      if (append && loadingMore) return;

      if (!append && retryAttempt === 0) {
        loadedItems = [];
        loadedKeys = new Set();
        showSkeletons(activeNav === "vip" ? 6 : 12);
        statusText.textContent = "Loading...";
      }
      if (append) {
        loadingMore = true;
        moreBtn.disabled = true;
        moreBtn.textContent = "Loading...";
      }

      const q = encodeURIComponent(searchInput.value.trim());
      const offsetVal = append ? loadedItems.length : 0;

      let apiUrl = "";
      if (activeNav === "vip") {
        apiUrl =
          "/api/premium-videos?cat=" + encodeURIComponent(activeVipCat) +
          "&q=" + q +
          "&limit=24&offset=" + offsetVal +
          "&_t=" + Date.now();
      } else {
        const excludeVal = append
          ? loadedItems.map((x) => x.id).filter((id) => id > 0).slice(-140).join(",")
          : "";
        apiUrl =
          "/api/videos?tab=" + encodeURIComponent(activeTab) +
          "&cat=" + encodeURIComponent(activeCatId) +
          "&q=" + q +
          "&limit=24&offset=" + offsetVal +
          (excludeVal ? "&exclude=" + encodeURIComponent(excludeVal) : "") +
          "&_t=" + Date.now();
      }

      try {
        const res = await fetch(apiUrl, { headers: tgHeaders() });
        if (!res.ok) throw new Error("retry");
        const data = await res.json();
        const items = data.items || [];
        if (activeNav === "vip" && Array.isArray(data.categories)) {
          vipCategories = data.categories;
          renderQuickCategories();
        }
        if (!items.length && !append && activeNav !== "vip" && retryAttempt < 2) {
          setTimeout(() => loadContent(false, retryAttempt + 1), 350);
          return;
        }
        renderItems(items, data.category, append);
      } catch {
        if (retryAttempt < 2) {
          setTimeout(() => loadContent(append, retryAttempt + 1), 450);
        } else if (!append) {
          grid.innerHTML = "";
          statusText.textContent = "Updating feed...";
        }
      } finally {
        loadingMore = false;
        moreBtn.disabled = false;
        moreBtn.textContent = "Load More Videos";
      }
    }

    homeBtn.addEventListener("click", () => {
      showingSavedOnly = false;
      activeTab = "random";
      activeCatId = "";
      activeVipCat = "";
      searchInput.value = "";
      searchClearBtn.classList.remove("show");
      catFilterInput.value = "";
      renderCategoryList();
      updateActiveButtons();
      closeCatDrawer();
      closePlayer();
      switchNav("home");
    });

    moreBtn.addEventListener("click", () => loadContent(true));

    searchInput.addEventListener("input", () => {
      showingSavedOnly = false;
      searchClearBtn.classList.toggle("show", Boolean(searchInput.value.trim()));
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadContent(false), 300);
    });

    searchClearBtn.addEventListener("click", () => {
      searchInput.value = "";
      searchClearBtn.classList.remove("show");
      loadContent(false);
    });

    backModal.addEventListener("click", closePlayer);
    modal.addEventListener("click", (e) => { if (e.target === modal) closePlayer(); });

    function startExistingApp() {
      if (appBooted) return;
      appBooted = true;

      hydrateCachedMeState();
      const meReadyPromise = fetchMeState();

      if (INITIAL_DATA && INITIAL_DATA.items && INITIAL_DATA.items.length) {
        renderItems(INITIAL_DATA.items, INITIAL_DATA.category, false);
      } else {
        loadContent(false);
      }

      if (SHARED_VIDEO) {
        meReadyPromise.finally(() => openItem(SHARED_VIDEO));
      } else {
        const startParam =
          (tgApp && tgApp.initDataUnsafe && tgApp.initDataUnsafe.start_param) ||
          urlParams.get("tgWebAppStartParam") ||
          "";
        if (startParam) {
          Promise.all([
            meReadyPromise,
            fetch("/api/start?p=" + encodeURIComponent(startParam), { headers: tgHeaders() }).then((r) => r.json()),
          ]).then(([, d]) => {
            fetchMeState();
            if (d && d.item) openItem(d.item);
          }).catch(() => {});
        }
      }
    }

    startAccessGate();
  `;
}
