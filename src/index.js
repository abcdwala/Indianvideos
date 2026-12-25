import { ADMIN_IDS, SITEMAP_INDEX_URL, VIDEO_SITEMAPS, TOP_TABS, CATEGORIES } from "./text.js";
import { renderHtml } from "./ui/html.js";

let dbSchemaReady = false;
let cachedHmacKey = null;
const MEM_CACHE = new Map();
const SHARE_MEM = new Map();
let MEM_POOL = [];
let VIDEO_ID_CACHE = { ids: [], readyIds: [], ts: 0 };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Telegram Bot Webhook
    if (url.pathname === "/telegram/webhook" && request.method === "POST") {
      return handleTelegramWebhook(request, env, url);
    }

    // Home Page ya Shared Post URL (/v/123, /v/s/token, ya ?tgWebAppStartParam=...)
    if (url.pathname === "/" || url.pathname.startsWith("/v/")) {
      let sharedVideo = null;
      const startParam = url.searchParams.get("tgWebAppStartParam") || "";
      if (startParam) {
        sharedVideo = await resolveSharedStartParam(startParam, env, false, "");
      } else if (url.pathname.startsWith("/v/")) {
        sharedVideo = await resolveSharedPostFromPath(url.pathname, env, false);
      }

      const initialData = await getFastInitialData(url, env, ctx);
      return new Response(renderHtml(url.origin, initialData, sharedVideo), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // Social Share Thumbnail Route
    if (url.pathname.startsWith("/og-img/") && url.pathname.endsWith(".jpg")) {
      const idOrToken = url.pathname.slice(8, -4);
      return handleOgImage(idOrToken, env, ctx);
    }

    if (url.pathname === "/robots.txt") {
      return new Response(
        `User-agent: *\nAllow: /\nAllow: /v/\nDisallow: /api/\nDisallow: /m/\nSitemap: ${url.origin}/sitemap.xml\n`,
        { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } }
      );
    }

    if (url.pathname === "/sitemap.xml") {
      const catUrls = CATEGORIES.map(
        (c) => `  <url><loc>${url.origin}/?cat=${encodeURIComponent(c.id)}</loc><changefreq>hourly</changefreq></url>`
      ).join("\n");
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url.origin}/</loc><changefreq>always</changefreq><priority>1.0</priority></url>\n${catUrls}\n</urlset>`;
      return new Response(xml, {
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }

    // Mandatory Telegram Channel Membership Verification
    if (url.pathname === "/api/channel-check" && request.method === "POST") {
      if (!isSameSiteRequest(request, url)) {
        return new Response("Forbidden", { status: 403 });
      }
      return handleChannelCheck(request, env);
    }

    // Protected Website APIs
    if (url.pathname === "/api/videos") {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      return handleApiVideos(request, url, env, ctx);
    }

    if (url.pathname === "/api/premium-videos") {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      return handleApiPremiumVideos(request, url, env);
    }

    if (url.pathname === "/api/start") {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      const p = (url.searchParams.get("p") || "").trim();
      const reqUser = await resolveRequestUser(request, env);
      const access = await getUserAccessState(env.DB, reqUser, env);
      const item = p
        ? await resolveSharedStartParam(p, env, access.isAdmin || access.isPremium, reqUser.verifiedUser?.id ? String(reqUser.verifiedUser.id) : "")
        : null;
      return jsonResponse({ item }, 200, { "Cache-Control": "no-store" });
    }

    if (url.pathname === "/api/me") {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      return handleApiMe(request, env);
    }

    if (url.pathname === "/api/watch" && request.method === "POST") {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      return handleApiWatch(request, env);
    }

    // Admin Panel APIs
    if (url.pathname.startsWith("/api/admin/")) {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      return handleAdminRoutes(request, url, env);
    }

    // Media Streams
    if (url.pathname === "/m/t") {
      if (!isSameSiteRequest(request, url, "image")) return new Response("Forbidden", { status: 403 });
      return handleSignedThumb(url, env, ctx);
    }

    if (url.pathname === "/m/v") {
      if (!isSameSiteRequest(request, url, "video")) return new Response("Forbidden", { status: 403 });
      return handleSignedStream(url, request, env);
    }

    if (url.pathname === "/m/r") {
      if (!isSameSiteRequest(request, url)) return new Response("Forbidden", { status: 403 });
      return handleSignedResolve(url, env);
    }

    if (url.pathname === "/api/sync") {
      const result = await syncLatestVideoSitemaps(env, true);
      return jsonResponse(result);
    }

    return new Response("Not Found", { status: 404 });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(syncLatestVideoSitemaps(env, false));
  },
};

/* ---------------- INDIA TIMEZONE + USER / ADMIN AUTH ---------------- */

function getIstDateStr(nowMs = Date.now()) {
  return new Date(nowMs + 19800000).toISOString().slice(0, 10);
}

function computeExpiryTimestamp(baseMs, value, unit) {
  const v = Math.max(1, Number(value) || 1);
  if (unit === "minutes") return baseMs + v * 60 * 1000;
  if (unit === "days") return baseMs + v * 24 * 60 * 60 * 1000;
  if (unit === "weeks") return baseMs + v * 7 * 24 * 60 * 60 * 1000;
  if (unit === "months") {
    const d = new Date(baseMs);
    d.setUTCMonth(d.getUTCMonth() + v);
    return d.getTime();
  }
  return baseMs + v * 24 * 60 * 60 * 1000;
}

function isAdminId(userId, env) {
  if (!userId) return false;
  const set = new Set(ADMIN_IDS.map((x) => String(x).trim()));
  if (env?.ADMIN_IDS) {
    for (const part of String(env.ADMIN_IDS).split(",")) {
      if (part.trim()) set.add(part.trim());
    }
  }
  return set.has(String(userId).trim());
}

async function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return null;
    params.delete("hash");
    const pairs = Array.from(params.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => `${k}=${v}`)
      .join("\n");

    const encoder = new TextEncoder();
    const secretKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode("WebAppData"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const tokenHash = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(botToken));
    const checkKey = await crypto.subtle.importKey(
      "raw",
      tokenHash,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign("HMAC", checkKey, encoder.encode(pairs));
    const sigHex = Array.from(new Uint8Array(sigBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (sigHex !== hash) return null;

    const userRaw = params.get("user");
    return userRaw ? JSON.parse(userRaw) : null;
  } catch {
    return null;
  }
}

async function resolveRequestUser(request, env) {
  const initData = request.headers.get("X-Tg-Init-Data") || "";
  const headerUid = (request.headers.get("X-Tg-User-Id") || "").trim();
  const guestId = (request.headers.get("X-Guest-Id") || "").trim();

  let tgUserId = "";
  let verifiedUser = null;

  if (env.BOT_TOKEN && initData) {
    verifiedUser = await verifyTelegramInitData(initData, env.BOT_TOKEN);
    if (verifiedUser?.id) tgUserId = String(verifiedUser.id);
  } else {
    if (initData) {
      try {
        const u = JSON.parse(new URLSearchParams(initData).get("user") || "{}");
        if (u?.id) tgUserId = String(u.id);
      } catch {}
    }
    if (!tgUserId && /^\d+$/.test(headerUid)) {
      tgUserId = headerUid;
    }
  }

  const ip = request.headers.get("CF-Connecting-IP") || "anon";
  const userKey = tgUserId ? `tg:${tgUserId}` : guestId ? `g:${guestId}` : `ip:${ip}`;
  return { tgUserId, userKey, verifiedUser };
}

async function getAppSettings(db) {
  const defaults = {
    free_daily_limit: "5",
    ads_per_video: "1",
    qr_code: "",
    support_username: "",
    adsgram_block_id: "int-64351",
    share_reward_enabled: "1",
    share_reward_videos: "5",
    broadcast_active: "0",
    broadcast_title: "",
    broadcast_message: "",
    broadcast_style: "banner",
    broadcast_btn_text: "",
    broadcast_btn_url: "",
    broadcast_updated_at: "0",
  };
  if (!db) return defaults;
  try {
    await ensureSchema(db);
    const { results } = await db.prepare(`SELECT key, value FROM app_settings`).all();
    for (const r of results || []) {
      defaults[r.key] = r.value;
    }
  } catch {}
  return defaults;
}

async function getPlans(db) {
  if (!db) return [];
  try {
    await ensureSchema(db);
    const { results } = await db
      .prepare(`SELECT id, title, price, duration_value, duration_unit, description FROM plans ORDER BY id ASC`)
      .all();
    return results || [];
  } catch {
    return [];
  }
}

async function getUserAccessState(db, reqUser, env) {
  const now = Date.now();
  const dateIst = getIstDateStr(now);
  const settings = await getAppSettings(db);
  const freeLimit = Math.max(0, Number(settings.free_daily_limit ?? 5));
  const adsPerVideo = Math.max(1, Math.min(10, Number(settings.ads_per_video ?? 1) || 1));
  const shareRewardEnabled = settings.share_reward_enabled !== "0";
  const shareRewardPerShare = Math.max(1, Math.min(100, Number(settings.share_reward_videos ?? 5) || 5));
  const isAdmin = isAdminId(reqUser.tgUserId, env);

  let premiumRow = null;
  let usedToday = 0;
  let shareCredits = 0;
  let totalShares = 0;

  if (db) {
    try {
      await ensureSchema(db);
      const queries = [
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM watched_videos WHERE user_key = ? AND date_ist = ?`)
          .bind(reqUser.userKey, dateIst)
          .first(),
      ];
      if (reqUser.tgUserId) {
        queries.push(
          db
            .prepare(`SELECT user_id, plan_label, granted_at, expires_at FROM premium_users WHERE user_id = ? LIMIT 1`)
            .bind(reqUser.tgUserId)
            .first(),
          db
            .prepare(`SELECT bonus_credits, total_shares FROM share_rewards WHERE user_id = ? LIMIT 1`)
            .bind(reqUser.tgUserId)
            .first()
        );
      }
      const [usageRow, pRow, rewardRow] = await Promise.all(queries);
      usedToday = Number(usageRow?.cnt || 0);
      premiumRow = pRow || null;
      shareCredits = Math.max(0, Number(rewardRow?.bonus_credits || 0));
      totalShares = Math.max(0, Number(rewardRow?.total_shares || 0));
    } catch {}
  }

  let refCode = "";
  let shareTag = "";
  if (reqUser.tgUserId && /^\d+$/.test(reqUser.tgUserId)) {
    const [refSig, uSig] = await Promise.all([
      shortHashHex(`ref:${reqUser.tgUserId}:${env.APP_SECRET || ""}`, 8),
      shortHashHex(`u:${reqUser.tgUserId}:${env.APP_SECRET || ""}`, 6),
    ]);
    refCode = `ref_${reqUser.tgUserId}_${refSig}`;
    shareTag = `u${reqUser.tgUserId}_${uSig}`;
  }

  const isPremium = Boolean(premiumRow && Number(premiumRow.expires_at) > now);

  return {
    tgUserId: reqUser.tgUserId || "",
    isAdmin,
    isPremium,
    premium: isPremium
      ? {
          planLabel: premiumRow.plan_label || "Premium",
          expiresAt: Number(premiumRow.expires_at),
        }
      : null,
    freeLimit,
    adsPerVideo,
    usedToday,
    dateIst,
    qrCode: settings.qr_code || "",
    supportUsername: settings.support_username || "",
    adsgramBlockId: settings.adsgram_block_id || "int-64351",
    shareReward: {
      enabled: shareRewardEnabled,
      perShare: shareRewardPerShare,
      credits: shareCredits,
      totalShares,
      refCode,
      shareTag,
    },
    broadcast: {
      active: settings.broadcast_active === "1" && Boolean((settings.broadcast_message || "").trim()),
      title: settings.broadcast_title || "Announcement",
      message: settings.broadcast_message || "",
      style: settings.broadcast_style === "popup" ? "popup" : "banner",
      btnText: settings.broadcast_btn_text || "",
      btnUrl: settings.broadcast_btn_url || "",
      updatedAt: settings.broadcast_updated_at || "0",
    },
  };
}

async function handleChannelCheck(request, env) {
  if (!env.BOT_TOKEN) {
    return jsonResponse({ ok: false, member: false, error: "Bot configuration missing" }, 503);
  }

  const initData = request.headers.get("X-Tg-Init-Data") || "";
  if (!initData) {
    return jsonResponse({ ok: false, member: false, error: "Telegram authentication required" }, 401);
  }

  const user = await verifyTelegramInitData(initData, env.BOT_TOKEN);
  if (!user || !user.id || !/^\d+$/.test(String(user.id))) {
    return jsonResponse({ ok: false, member: false, error: "Invalid Telegram authentication" }, 401);
  }

  const params = new URLSearchParams(initData);
  const authDate = Number(params.get("auth_date") || 0);
  const now = Math.floor(Date.now() / 1000);

  if (!authDate || authDate > now + 60 || now - authDate > 86400) {
    return jsonResponse(
      { ok: false, member: false, error: "Telegram session expired. Reopen the Mini App." },
      401
    );
  }

  try {
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${env.BOT_TOKEN}/getChatMember`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: "@indianbackupbot", user_id: user.id }),
        signal: AbortSignal.timeout(7000),
      }
    );

    const result = await telegramResponse.json();
    if (!telegramResponse.ok || !result.ok || !result.result) {
      return jsonResponse(
        { ok: false, member: false, error: "Membership verification unavailable. Please try again." },
        503
      );
    }

    const memberData = result.result;
    const status = memberData.status;
    const isMember =
      status === "creator" ||
      status === "administrator" ||
      status === "member" ||
      (status === "restricted" && memberData.is_member === true);

    if (isMember && user?.id) {
      await saveBotUser(env.DB, user.id, user.username || "", user.first_name || "", false);
    }

    return jsonResponse({ ok: true, member: isMember }, 200, { "Cache-Control": "no-store" });
  } catch {
    return jsonResponse(
      { ok: false, member: false, error: "Could not verify membership. Please try again." },
      503
    );
  }
}

async function handleApiMe(request, env) {
  const reqUser = await resolveRequestUser(request, env);
  if (reqUser.verifiedUser?.id) {
    await saveBotUser(
      env.DB,
      reqUser.verifiedUser.id,
      reqUser.verifiedUser.username || "",
      reqUser.verifiedUser.first_name || "",
      false
    );
  }
  const [access, plans] = await Promise.all([
    getUserAccessState(env.DB, reqUser, env),
    getPlans(env.DB),
  ]);
  return jsonResponse({ access, plans }, 200, { "Cache-Control": "no-store" });
}

/* ---------------- UNIVERSAL EMBED HOST CONVERTER ---------------- */

function toEmbedPlayerUrl(rawUrl) {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return "";
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const path = u.pathname;

    // Already an embed/preview path on any host
    if (/^\/(?:e|embed|preview)\//i.test(path) || /^\/embed-[a-z0-9]+/i.test(path)) {
      return rawUrl;
    }

    // Streamtape & mirrors
    if (/(?:streamtape|stape|streamta\.pe|watchadsontape|shavetape|tapeblocker|adblocktape|strtape|strcloud)/i.test(host)) {
      const m = path.match(/^\/(?:v|e|embed)\/([a-zA-Z0-9_-]+)/);
      if (m) return `https://${u.hostname}/e/${m[1]}`;
    }

    // DoodStream & mirrors
    if (/(?:dood|d000d|d0o0d|do0od|ds2play|ds2video|vidply|myvidplay|doodstream)/i.test(host)) {
      const m = path.match(/^\/(?:d|e|f)\/([a-zA-Z0-9_-]+)/);
      if (m) return `https://${u.hostname}/e/${m[1]}`;
    }

    // Streamwish / Filemoon / Mixdrop / Vidhide / LuluStream / Filelions / Upstream / Streamhub / Earnvids
    if (/(?:streamwish|wishembed|awish|dwish|mwish|sfastwish|flaswish|obeywish|cdnwish|playerwish|filemoon|moonmov|kerapoxy|mixdrop|mixdroop|vidhide|dhtpre|peytonepre|lulu|filelions|streamhub|upstream|earnvid|streamlare|dingtezuni)/i.test(host)) {
      const m = path.match(/^\/(?:f|d|v|e|w)\/([a-zA-Z0-9_-]+)/);
      if (m) return `https://${u.hostname}/e/${m[1]}`;
    }

    // VOE
    if (/(?:^|\.)voe\./i.test(host)) {
      const m = path.match(/^\/(?:e\/)?([a-zA-Z0-9_-]+)/);
      if (m) return `https://${u.hostname}/e/${m[1]}`;
    }

    // Vidoza / Videzz
    if (/(?:vidoza|videzz)\./i.test(host)) {
      const m = path.match(/^\/(?:embed-)?([a-zA-Z0-9_-]+)(?:\.html)?/);
      if (m) return `https://${u.hostname}/embed-${m[1]}.html`;
    }

    // Google Drive
    if (host.includes("drive.google.com")) {
      const m = path.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const id = m ? m[1] : u.searchParams.get("id");
      if (id) return `https://drive.google.com/file/d/${id}/preview`;
    }

    // YouTube
    if (host.includes("youtube.com") || host === "youtu.be") {
      let vid = u.searchParams.get("v") || "";
      if (!vid && host === "youtu.be") vid = path.replace(/^\/+/, "").split("/")[0];
      if (!vid) {
        const sm = path.match(/^\/(?:shorts|live|embed)\/([a-zA-Z0-9_-]+)/);
        if (sm) vid = sm[1];
      }
      if (vid) return `https://www.youtube.com/embed/${vid}?autoplay=1&rel=0`;
    }

    // Vimeo
    if (host.includes("vimeo.com")) {
      const m = path.match(/^\/(\d+)/);
      if (m) return `https://player.vimeo.com/video/${m[1]}`;
    }

    // Dailymotion
    if (host.includes("dailymotion.com") || host === "dai.ly") {
      const m = host === "dai.ly" ? path.match(/^\/([a-zA-Z0-9]+)/) : path.match(/^\/video\/([a-zA-Z0-9]+)/);
      if (m) return `https://www.dailymotion.com/embed/video/${m[1]}`;
    }

    // OK.ru
    if (host === "ok.ru" || host.endsWith(".ok.ru")) {
      const m = path.match(/^\/(?:video|videoembed)\/(\d+)/);
      if (m) return `https://ok.ru/videoembed/${m[1]}`;
    }
  } catch {}
  return "";
}

/* ---------------- PREMIUM VIDEOS FEED (VIP SECTION) ---------------- */

async function handleApiPremiumVideos(request, url, env) {
  const reqUser = await resolveRequestUser(request, env);
  const access = await getUserAccessState(env.DB, reqUser, env);
  const isUnlocked = access.isAdmin || access.isPremium;

  if (!env.DB) {
    return jsonResponse({ items: [], categories: [], isUnlocked }, 200, { "Cache-Control": "no-store" });
  }
  await ensureSchema(env.DB);

  const catFilter = (url.searchParams.get("cat") || "").trim();
  const qFilter = (url.searchParams.get("q") || "").trim();
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 24, 6), 60);
  const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10) || 0);

  const conds = [];
  const params = [];
  if (catFilter) {
    conds.push(`category = ?`);
    params.push(catFilter);
  }
  if (qFilter) {
    conds.push(`(title LIKE ? OR description LIKE ? OR category LIKE ?)`);
    params.push(`%${qFilter}%`, `%${qFilter}%`, `%${qFilter}%`);
  }
  const whereSql = conds.length ? `WHERE ${conds.join(" AND ")}` : "";

  const [rowsRes, catsRes] = await Promise.all([
    env.DB.prepare(
      `SELECT id, title, category, video_url, thumb, description, duration, created_at
       FROM premium_videos ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`
    )
      .bind(...params, limit, offset)
      .all(),
    env.DB.prepare(`SELECT DISTINCT category FROM premium_videos ORDER BY category ASC`).all(),
  ]);

  const secret = env.APP_SECRET;
  const items = await Promise.all(
    (rowsRes?.results || []).map(async (row) => {
      const cleanUrl = normalizeVideoUrl(row.video_url || "");
      const embedUrl = toEmbedPlayerUrl(cleanUrl);
      const isDirect = !embedUrl && isLikelyDirectVideo(cleanUrl);

      const [thumbTok, playTok, watchKey] = await Promise.all([
        row.thumb ? signMediaToken(row.thumb, "t", secret) : Promise.resolve(""),
        isUnlocked && isDirect ? signMediaToken(cleanUrl, "v", secret, "") : Promise.resolve(""),
        signPayload(
          {
            t: "wp",
            id: row.id,
            mp4: cleanUrl,
            thumb: row.thumb || "",
            title: row.title || "VIP Video",
            desc: (row.description || "").slice(0, 300),
            dur: Number(row.duration || 0),
            exp: Date.now() + 12 * 60 * 60 * 1000,
          },
          secret
        ),
      ]);

      return {
        id: row.id,
        isPremiumVideo: true,
        locked: !isUnlocked,
        category: row.category || "VIP Exclusive",
        title: row.title,
        desc: row.description || "",
        duration: Number(row.duration || 0),
        date: row.created_at ? new Date(Number(row.created_at)).toISOString() : "",
        thumbPath: thumbTok ? `/m/t?k=${encodeURIComponent(thumbTok)}` : "",
        playPath: playTok ? `/m/v?k=${encodeURIComponent(playTok)}` : "",
        embedUrl: isUnlocked && embedUrl ? embedUrl : "",
        isEmbed: Boolean(embedUrl),
        isHls: isDirect && isHlsUrl(cleanUrl),
        watchKey,
      };
    })
  );

  const categories = (catsRes?.results || []).map((c) => c.category).filter(Boolean);
  return jsonResponse({ items, categories, isUnlocked }, 200, { "Cache-Control": "no-store" });
}

async function handleApiWatch(request, env) {
  let body = {};
  try {
    body = await request.json();
  } catch {}

  const watchKey = body?.watchKey || "";
  const forceRefresh = Boolean(body?.forceRefresh);
  const payload = await verifyPayload(watchKey, env.APP_SECRET);
  if (!payload || (payload.t !== "w" && payload.t !== "wp")) {
    return jsonResponse({ allowed: false, error: "Watch token expired, refresh page" }, 403);
  }

  const reqUser = await resolveRequestUser(request, env);
  const access = await getUserAccessState(env.DB, reqUser, env);

  // Dedicated VIP / Premium-only Video Check
  if (payload.t === "wp") {
    if (!access.isAdmin && !access.isPremium) {
      const plans = await getPlans(env.DB);
      return jsonResponse(
        {
          allowed: false,
          requirePremium: true,
          error: "💎 VIP Membership required to watch Premium Videos!",
          access,
          plans,
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    const vipUrl = normalizeVideoUrl(payload.mp4 || "");
    if (!vipUrl || !/^https?:\/\//i.test(vipUrl)) {
      return jsonResponse({ allowed: false, error: "VIP video link unavailable", access }, 200);
    }

    const thumbToken = payload.thumb ? await signMediaToken(payload.thumb, "t", env.APP_SECRET) : "";
    const thumbPath = thumbToken ? `/m/t?k=${encodeURIComponent(thumbToken)}` : "";

    // 1. Check known Embed Hosts FIRST (Streamtape, DoodStream, Streamwish, Filemoon, Mixdrop, etc.)
    const embedUrl = toEmbedPlayerUrl(vipUrl);
    if (embedUrl) {
      return jsonResponse(
        {
          allowed: true,
          showAd: false,
          adsPerVideo: 0,
          isEmbed: true,
          embedUrl,
          thumbPath,
          access,
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    // 2. Direct MP4 / M3U8 / Stream URL
    if (isLikelyDirectVideo(vipUrl)) {
      const playToken = await signMediaToken(vipUrl, "v", env.APP_SECRET, "");
      return jsonResponse(
        {
          allowed: true,
          showAd: false,
          adsPerVideo: 0,
          isEmbed: false,
          playPath: `/m/v?k=${encodeURIComponent(playToken)}`,
          isHls: isHlsUrl(vipUrl),
          thumbPath,
          access,
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    // 3. Unknown Webpage -> try scraping MP4/HLS, else fallback to Embed iframe
    const resolved = await resolveFreshVideoFromLoc(vipUrl, null, { title: payload.title });
    if (resolved?.mp4) {
      const playToken = await signMediaToken(resolved.mp4, "v", env.APP_SECRET, vipUrl);
      return jsonResponse(
        {
          allowed: true,
          showAd: false,
          adsPerVideo: 0,
          isEmbed: false,
          playPath: `/m/v?k=${encodeURIComponent(playToken)}`,
          isHls: isHlsUrl(resolved.mp4),
          thumbPath,
          access,
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    return jsonResponse(
      {
        allowed: true,
        showAd: false,
        adsPerVideo: 0,
        isEmbed: true,
        embedUrl: vipUrl,
        thumbPath,
        access,
      },
      200,
      { "Cache-Control": "no-store" }
    );
  }

  // Regular Free / Share-Credit Videos
  let mp4 = forceRefresh ? "" : normalizeVideoUrl(payload.mp4 || "");
  let thumb = payload.thumb || "";
  let title = payload.title || "Video";
  let itemId = payload.id || null;

  if (mp4 && !isLikelyDirectVideo(mp4) && payload.loc) {
    mp4 = "";
  }

  if (!mp4 && payload.loc) {
    if (!forceRefresh && env.DB) {
      try {
        const row = await env.DB.prepare(`SELECT id, mp4, thumb, title FROM videos WHERE loc = ? LIMIT 1`)
          .bind(payload.loc)
          .first();
        if (row?.mp4 && isLikelyDirectVideo(row.mp4)) {
          mp4 = normalizeVideoUrl(row.mp4);
          thumb = row.thumb || thumb;
          title = row.title || title;
          itemId = row.id;
        }
      } catch {}
    }

    if (!mp4) {
      const resolved = await resolveFreshVideoFromLoc(payload.loc, env.DB, {
        title,
        desc: payload.desc || "",
        thumb,
        duration: payload.dur || 0,
      });
      if (resolved?.mp4) {
        mp4 = resolved.mp4;
        if (!thumb && resolved.thumb) thumb = resolved.thumb;
      }
    }
  }

  if (!mp4) {
    return jsonResponse({ allowed: false, error: "Video source offline, try another video", access }, 200);
  }

  const canBypass = access.isAdmin || access.isPremium;
  const mediaKey = await shortHashHex(payload.loc || payload.mp4 || payload.title || "v", 16);

  let showAd = false;
  let usedShareCredit = false;

  if (!canBypass && !forceRefresh) {
    let alreadyWatched = false;
    if (env.DB) {
      await ensureSchema(env.DB);
      const row = await env.DB.prepare(
        `SELECT 1 FROM watched_videos WHERE user_key = ? AND date_ist = ? AND media_key = ? LIMIT 1`
      )
        .bind(reqUser.userKey, access.dateIst, mediaKey)
        .first();
      alreadyWatched = Boolean(row);
    }

    if (!alreadyWatched) {
      if (access.usedToday < access.freeLimit) {
        if (env.DB) {
          await env.DB.prepare(
            `INSERT OR IGNORE INTO watched_videos (user_key, date_ist, media_key, created_at) VALUES (?, ?, ?, ?)`
          )
            .bind(reqUser.userKey, access.dateIst, mediaKey, Date.now())
            .run();
        }
        access.usedToday += 1;
        showAd = false;
      } else if (
        env.DB &&
        access.shareReward?.enabled &&
        access.shareReward.credits > 0 &&
        reqUser.tgUserId
      ) {
        const deduct = await env.DB.prepare(
          `UPDATE share_rewards SET bonus_credits = bonus_credits - 1, updated_at = ? WHERE user_id = ? AND bonus_credits > 0`
        )
          .bind(Date.now(), reqUser.tgUserId)
          .run();

        if (Number(deduct?.meta?.changes || 0) > 0) {
          await env.DB.prepare(
            `INSERT OR IGNORE INTO watched_videos (user_key, date_ist, media_key, created_at) VALUES (?, ?, ?, ?)`
          )
            .bind(reqUser.userKey, access.dateIst, mediaKey, Date.now())
            .run();
          access.shareReward.credits = Math.max(0, access.shareReward.credits - 1);
          usedShareCredit = true;
          showAd = false;
        } else {
          showAd = true;
        }
      } else {
        showAd = true;
      }
    }
  }

  const [playToken, thumbToken, sig8] = await Promise.all([
    signMediaToken(mp4, "v", env.APP_SECRET, payload.loc || ""),
    thumb ? signMediaToken(thumb, "t", env.APP_SECRET) : Promise.resolve(""),
    itemId ? shortHashHex(`${itemId}:${env.APP_SECRET || ""}`, 8) : Promise.resolve(""),
  ]);

  const playPath = `/m/v?k=${encodeURIComponent(playToken)}`;
  const thumbPath = thumbToken ? `/m/t?k=${encodeURIComponent(thumbToken)}` : "";
  const startParam = itemId ? `vk_${itemId}_${sig8}` : "";

  return jsonResponse(
    {
      allowed: true,
      showAd,
      usedShareCredit,
      adsPerVideo: showAd ? access.adsPerVideo : 0,
      isEmbed: false,
      playPath,
      isHls: isHlsUrl(mp4),
      thumbPath,
      startParam,
      access,
    },
    200,
    { "Cache-Control": "no-store" }
  );
}

/* ---------------- ADMIN PANEL API ROUTES ---------------- */

async function handleAdminRoutes(request, url, env) {
  const reqUser = await resolveRequestUser(request, env);
  if (!isAdminId(reqUser.tgUserId, env)) {
    return jsonResponse({ error: "Admin access only" }, 403);
  }
  if (!env.DB) {
    return jsonResponse({ error: "Database not configured" }, 500);
  }
  await ensureSchema(env.DB);

  if (url.pathname === "/api/admin/overview" && request.method === "GET") {
    const [settings, plans, premRes, premVidsRes, botStatsRow] = await Promise.all([
      getAppSettings(env.DB),
      getPlans(env.DB),
      env.DB.prepare(
        `SELECT user_id, plan_label, granted_by, granted_at, expires_at FROM premium_users ORDER BY granted_at DESC LIMIT 100`
      ).all(),
      env.DB.prepare(
        `SELECT id, title, category, video_url, thumb, description, duration, created_at FROM premium_videos ORDER BY id DESC LIMIT 100`
      ).all(),
      env.DB.prepare(
        `SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN is_blocked = 0 THEN 1 ELSE 0 END), 0) AS active FROM bot_users`
      )
        .first()
        .catch(() => ({ total: 0, active: 0 })),
    ]);

    return jsonResponse(
      {
        settings,
        plans,
        premiumUsers: premRes?.results || [],
        premiumVideos: premVidsRes?.results || [],
        botStats: { total: Number(botStatsRow?.total || 0), active: Number(botStatsRow?.active || 0) },
        istDate: getIstDateStr(),
      },
      200,
      { "Cache-Control": "no-store" }
    );
  }

  if (url.pathname === "/api/admin/premium-videos" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || "").trim().slice(0, 180);
    const category = String(body.category || "VIP Exclusive").trim().slice(0, 60) || "VIP Exclusive";
    const videoUrl = normalizeVideoUrl(body.video_url || "");
    const thumb = normalizeVideoUrl(body.thumb || "");
    const description = String(body.description || "").trim().slice(0, 800);
    const durMins = Number(body.duration_minutes || 0);
    const duration = Number.isFinite(durMins) && durMins > 0 ? Math.round(durMins * 60) : 0;

    if (!title || !/^https?:\/\//i.test(videoUrl)) {
      return jsonResponse({ error: "Valid Title and http/https Video Link are required" }, 400);
    }
    if (thumb && !/^https?:\/\//i.test(thumb)) {
      return jsonResponse({ error: "Thumbnail URL must start with http:// or https://" }, 400);
    }

    await env.DB.prepare(
      `INSERT INTO premium_videos (title, category, video_url, thumb, description, duration, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(title, category, videoUrl, thumb, description, duration, Date.now())
      .run();

    const { results: premiumVideos } = await env.DB.prepare(
      `SELECT id, title, category, video_url, thumb, description, duration, created_at FROM premium_videos ORDER BY id DESC LIMIT 100`
    ).all();

    return jsonResponse({ ok: true, premiumVideos: premiumVideos || [] });
  }

  if (url.pathname === "/api/admin/premium-videos" && request.method === "DELETE") {
    const id = Number(url.searchParams.get("id") || 0);
    if (!id) return jsonResponse({ error: "Invalid video ID" }, 400);
    await env.DB.prepare(`DELETE FROM premium_videos WHERE id = ?`).bind(id).run();
    const { results: premiumVideos } = await env.DB.prepare(
      `SELECT id, title, category, video_url, thumb, description, duration, created_at FROM premium_videos ORDER BY id DESC LIMIT 100`
    ).all();
    return jsonResponse({ ok: true, premiumVideos: premiumVideos || [] });
  }

  if (url.pathname === "/api/admin/settings" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const freeLimit = Math.max(0, Math.min(1000, parseInt(body.free_daily_limit, 10) || 0));
    const adsPerVideo = Math.max(1, Math.min(10, parseInt(body.ads_per_video, 10) || 1));
    const supportUsername = String(body.support_username || "").trim().replace(/^@+/, "");
    const qrCode = String(body.qr_code || "").trim();
    const adsgramBlockId = String(body.adsgram_block_id || "int-64351").trim() || "int-64351";
    const shareRewardEnabled = body.share_reward_enabled === false || body.share_reward_enabled === "0" ? "0" : "1";
    const shareRewardVideos = Math.max(1, Math.min(100, parseInt(body.share_reward_videos, 10) || 5));

    if (qrCode.length > 350000) {
      return jsonResponse({ error: "QR image too large. Please use a smaller image." }, 400);
    }

    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('free_daily_limit', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(String(freeLimit), now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('ads_per_video', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(String(adsPerVideo), now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('support_username', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(supportUsername, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('qr_code', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(qrCode, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('adsgram_block_id', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(adsgramBlockId, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('share_reward_enabled', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(shareRewardEnabled, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('share_reward_videos', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(String(shareRewardVideos), now),
    ]);

    return jsonResponse({ ok: true });
  }

  if (url.pathname === "/api/admin/broadcast/website" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const active = body.active ? "1" : "0";
    const title = String(body.title || "Announcement").trim().slice(0, 80);
    const message = String(body.message || "").trim().slice(0, 1000);
    const style = body.style === "popup" ? "popup" : "banner";
    const btnText = String(body.btn_text || "").trim().slice(0, 40);
    const rawBtnUrl = String(body.btn_url || "").trim().slice(0, 300);
    const btnUrl = /^https?:\/\/|^tg:\/\//i.test(rawBtnUrl) ? rawBtnUrl : "";

    if (active === "1" && !message) {
      return jsonResponse({ error: "Broadcast message cannot be empty" }, 400);
    }

    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_active', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(active, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_title', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(title, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_message', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(message, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_style', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(style, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_btn_text', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(btnText, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_btn_url', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(btnUrl, now),
      env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('broadcast_updated_at', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(String(now), now),
    ]);

    return jsonResponse({ ok: true });
  }

  if (url.pathname === "/api/admin/broadcast/bot" && request.method === "POST") {
    if (!env.BOT_TOKEN) return jsonResponse({ error: "BOT_TOKEN not configured" }, 500);
    const body = await request.json().catch(() => ({}));
    const message = String(body.message || "").trim();
    const btnText = String(body.btn_text || "").trim().slice(0, 40);
    const rawBtnUrl = String(body.btn_url || "").trim().slice(0, 300);
    const btnUrl = /^https?:\/\/|^tg:\/\//i.test(rawBtnUrl) ? rawBtnUrl : "";
    const includeAppBtn = body.include_app_btn !== false;
    const afterId = String(body.after_id || "").trim();

    if (!message) return jsonResponse({ error: "Bot broadcast message is required" }, 400);

    const { results: users } = await env.DB.prepare(
      `SELECT user_id FROM bot_users WHERE is_blocked = 0 AND user_id > ? ORDER BY user_id ASC LIMIT 20`
    )
      .bind(afterId)
      .all();

    const batch = users || [];
    if (!batch.length) {
      return jsonResponse({ ok: true, processed: 0, sent: 0, failed: 0, nextAfterId: afterId, done: true });
    }

    const keyboard = [];
    if (btnText && btnUrl) keyboard.push([{ text: btnText, url: btnUrl }]);
    if (includeAppBtn) keyboard.push([{ text: "⚡ Open Indianvideos", web_app: { url: url.origin } }]);

    let sent = 0;
    let failed = 0;
    const blockedIds = [];

    for (let i = 0; i < batch.length; i += 5) {
      const chunk = batch.slice(i, i + 5);
      await Promise.all(
        chunk.map(async (u) => {
          try {
            const payload = {
              chat_id: u.user_id,
              text: message,
              disable_web_page_preview: true,
            };
            if (keyboard.length) payload.reply_markup = { inline_keyboard: keyboard };

            const tgRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(7000),
            });
            const tgJson = await tgRes.json().catch(() => ({}));
            if (tgRes.ok && tgJson.ok) {
              sent++;
            } else {
              failed++;
              const desc = String(tgJson.description || "").toLowerCase();
              if (
                tgRes.status === 403 ||
                desc.includes("blocked") ||
                desc.includes("deactivated") ||
                desc.includes("not found") ||
                desc.includes("initiate")
              ) {
                blockedIds.push(u.user_id);
              }
            }
          } catch {
            failed++;
          }
        })
      );
    }

    if (blockedIds.length) {
      await env.DB.batch(
        blockedIds.map((uid) => env.DB.prepare(`UPDATE bot_users SET is_blocked = 1 WHERE user_id = ?`).bind(uid))
      ).catch(() => {});
    }

    return jsonResponse({
      ok: true,
      processed: batch.length,
      sent,
      failed,
      nextAfterId: batch[batch.length - 1].user_id,
      done: batch.length < 20,
    });
  }

  if (url.pathname === "/api/admin/plans" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || "").trim();
    const price = String(body.price || "").trim();
    const durationValue = Math.max(1, parseInt(body.duration_value, 10) || 1);
    const durationUnit = ["minutes", "days", "weeks", "months"].includes(body.duration_unit)
      ? body.duration_unit
      : "days";
    const description = String(body.description || "").trim();

    if (!title || !price) {
      return jsonResponse({ error: "Plan title and price are required" }, 400);
    }

    await env.DB.prepare(
      `INSERT INTO plans (title, price, duration_value, duration_unit, description, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(title, price, durationValue, durationUnit, description, Date.now())
      .run();

    const plans = await getPlans(env.DB);
    return jsonResponse({ ok: true, plans });
  }

  if (url.pathname === "/api/admin/plans" && request.method === "DELETE") {
    const id = Number(url.searchParams.get("id") || 0);
    if (!id) return jsonResponse({ error: "Invalid plan ID" }, 400);
    await env.DB.prepare(`DELETE FROM plans WHERE id = ?`).bind(id).run();
    const plans = await getPlans(env.DB);
    return jsonResponse({ ok: true, plans });
  }

  if (url.pathname === "/api/admin/premium" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const targetUserId = String(body.user_id || "").trim();
    const durationValue = Math.max(1, parseInt(body.duration_value, 10) || 1);
    const durationUnit = ["minutes", "days", "weeks", "months"].includes(body.duration_unit)
      ? body.duration_unit
      : "days";
    const planLabel = String(body.plan_label || `${durationValue} ${durationUnit}`).trim();

    if (!/^\d+$/.test(targetUserId)) {
      return jsonResponse({ error: "Valid numeric Telegram User ID required" }, 400);
    }

    const now = Date.now();
    const expiresAt = computeExpiryTimestamp(now, durationValue, durationUnit);

    await env.DB.prepare(
      `INSERT INTO premium_users (user_id, plan_label, granted_by, granted_at, expires_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         plan_label = excluded.plan_label,
         granted_by = excluded.granted_by,
         granted_at = excluded.granted_at,
         expires_at = excluded.expires_at`
    )
      .bind(targetUserId, planLabel, reqUser.tgUserId, now, expiresAt)
      .run();

    const { results: premiumUsers } = await env.DB.prepare(
      `SELECT user_id, plan_label, granted_by, granted_at, expires_at FROM premium_users ORDER BY granted_at DESC LIMIT 100`
    ).all();

    return jsonResponse({ ok: true, premiumUsers: premiumUsers || [], expiresAt });
  }

  if (url.pathname === "/api/admin/premium" && request.method === "DELETE") {
    const uid = String(url.searchParams.get("user_id") || "").trim();
    if (!uid) return jsonResponse({ error: "User ID required" }, 400);
    await env.DB.prepare(`DELETE FROM premium_users WHERE user_id = ?`).bind(uid).run();
    const { results: premiumUsers } = await env.DB.prepare(
      `SELECT user_id, plan_label, granted_by, granted_at, expires_at FROM premium_users ORDER BY granted_at DESC LIMIT 100`
    ).all();
    return jsonResponse({ ok: true, premiumUsers: premiumUsers || [] });
  }

  return jsonResponse({ error: "Not found" }, 404);
}

/* ---------------- SECURITY: SAME-SITE + DEST + HMAC TOKENS ---------------- */

function isSameSiteRequest(request, url, expectedDest = "") {
  const secFetchSite = request.headers.get("Sec-Fetch-Site");
  if (secFetchSite && secFetchSite !== "same-origin") return false;

  const referer = request.headers.get("Referer");
  if (referer && !referer.startsWith(url.origin + "/") && referer !== url.origin) return false;

  if (expectedDest !== "video" && expectedDest !== "image" && !secFetchSite && !referer) {
    return false;
  }

  const dest = request.headers.get("Sec-Fetch-Dest");
  if (expectedDest === "video" && dest && dest !== "video" && dest !== "audio" && dest !== "empty") {
    return false;
  }
  if (expectedDest === "image" && dest && dest !== "image" && dest !== "empty") {
    return false;
  }

  return true;
}

async function shortHashHex(str, len = 16) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, len);
}

async function getHmacKey(secret) {
  if (cachedHmacKey) return cachedHmacKey;
  const raw = secret || "vk-default-internal-secret-key-2026";
  cachedHmacKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(raw),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
  return cachedHmacKey;
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64) {
  const pad = b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function signPayload(payloadObj, secret) {
  const b64 = toBase64Url(JSON.stringify(payloadObj));
  const key = await getHmacKey(secret);
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(b64));
  const sigHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${b64}.${sigHex}`;
}

async function verifyPayload(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [b64, sigHex] = token.split(".");
  if (!b64 || !sigHex || sigHex.length !== 64) return null;
  try {
    const key = await getHmacKey(secret);
    const sigBytes = new Uint8Array(sigHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(b64));
    if (!ok) return null;
    const payload = JSON.parse(fromBase64Url(b64));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

async function signMediaToken(targetUrl, type, secret, loc = "") {
  return signPayload(
    { u: targetUrl, l: loc || "", t: type, exp: Date.now() + 2 * 60 * 60 * 1000 },
    secret
  );
}

async function verifyMediaToken(token, expectedType, secret) {
  const payload = await verifyPayload(token, secret);
  if (!payload || !payload.u || payload.t !== expectedType) return null;
  return payload.u;
}

async function verifyMediaTokenData(token, expectedType, secret) {
  const payload = await verifyPayload(token, secret);
  if (!payload || !payload.u || payload.t !== expectedType) return null;
  return { url: payload.u, loc: payload.l || "" };
}

async function signItemsForClient(items, env, ctx = null, canBypassLimit = false) {
  const secret = env.APP_SECRET;
  const unsavedShareLinks = [];

  const signed = await Promise.all(
    items.map(async (item) => {
      const cleanMp4 = normalizeVideoUrl(item.mp4 || "");
      const usableMp4 = isLikelyDirectVideo(cleanMp4) ? cleanMp4 : "";

      const [thumbTok, playTok, resolveTok, watchKey] = await Promise.all([
        item.thumb ? signMediaToken(item.thumb, "t", secret) : Promise.resolve(""),
        canBypassLimit && usableMp4 ? signMediaToken(usableMp4, "v", secret, item.loc || "") : Promise.resolve(""),
        canBypassLimit && !usableMp4 && item.loc ? signMediaToken(item.loc, "r", secret) : Promise.resolve(""),
        signPayload(
          {
            t: "w",
            id: item.id || null,
            loc: item.loc || "",
            mp4: usableMp4,
            thumb: item.thumb || "",
            title: item.title || "Video",
            desc: (item.desc || "").slice(0, 180),
            dur: item.duration || 0,
            exp: Date.now() + 12 * 60 * 60 * 1000,
          },
          secret
        ),
      ]);

      const thumbPath = thumbTok ? `/m/t?k=${encodeURIComponent(thumbTok)}` : "";
      const playPath = playTok ? `/m/v?k=${encodeURIComponent(playTok)}` : "";
      const resolvePath = resolveTok ? `/m/r?k=${encodeURIComponent(resolveTok)}` : "";

      let sharePath = "/";
      let startParam = "";

      if (item.id) {
        sharePath = `/v/${item.id}`;
        const sig8 = await shortHashHex(`${item.id}:${secret || ""}`, 8);
        startParam = `vk_${item.id}_${sig8}`;
      } else {
        const shareTok = await signPayload(
          {
            t: "share",
            title: item.title,
            desc: (item.desc || "").slice(0, 180),
            thumb: item.thumb || "",
            mp4: usableMp4,
            loc: item.loc || "",
            dur: item.duration || 0,
            exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
          },
          secret
        );
        sharePath = `/v/s/${encodeURIComponent(shareTok)}`;

        const code = `vks_${await shortHashHex(item.loc || usableMp4 || item.title, 16)}`;
        startParam = code;
        const linkRecord = {
          code,
          loc: item.loc || usableMp4 || "",
          title: item.title || "Video",
          desc: item.desc || "",
          thumb: item.thumb || "",
          mp4: usableMp4,
          duration: item.duration || 0,
        };
        SHARE_MEM.set(code, linkRecord);
        if (SHARE_MEM.size > 2000) {
          const firstKey = SHARE_MEM.keys().next().value;
          SHARE_MEM.delete(firstKey);
        }
        unsavedShareLinks.push(linkRecord);
      }

      return {
        id: item.id || null,
        title: item.title,
        desc: item.desc || "",
        duration: item.duration || 0,
        date: item.date || "",
        thumbPath,
        playPath,
        isHls: isHlsUrl(usableMp4),
        resolvePath,
        watchKey,
        sharePath,
        startParam,
      };
    })
  );

  if (unsavedShareLinks.length && env.DB) {
    const p = saveShareLinksToD1(env.DB, unsavedShareLinks).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
  }

  return signed;
}

/* ---------------- VIDEO URL HELPERS & HTML RESOLVER ---------------- */

function normalizeVideoUrl(raw) {
  if (!raw) return "";
  let s = String(raw).trim();
  s = s.replace(/\\\//g, "/").replace(/&amp;/g, "&").replace(/&#038;|&#38;/g, "&");
  if (s.startsWith("//")) s = "https:" + s;
  return s;
}

function isHlsUrl(urlStr) {
  if (!urlStr) return false;
  return /\.m3u8(?:[?#]|$)/i.test(urlStr);
}

function isLikelyDirectVideo(urlStr) {
  if (!urlStr || !/^https?:\/\//i.test(urlStr)) return false;
  if (/\.(?:jpg|jpeg|png|webp|gif|svg|css|js|ico|woff2?)(?:[?#]|$)/i.test(urlStr)) return false;
  if (/\.(?:mp4|m3u8|webm|mov|m4v|ts)(?:[?#]|$)/i.test(urlStr)) return true;
  if (/\/(?:stream|video|media|cdn|play|hls|download)\b/i.test(urlStr) && !/\.html?(?:[?#]|$)/i.test(urlStr)) {
    return true;
  }
  return false;
}

function resolveMaybeRelativeUrl(candidate, baseUrl) {
  const cleaned = normalizeVideoUrl(candidate);
  if (!cleaned) return "";
  try {
    return new URL(cleaned, baseUrl).href;
  } catch {
    return cleaned;
  }
}

function extractVideoUrlFromHtml(html, baseUrl = "") {
  if (!html) return "";
  const normalizedHtml = html
    .replace(/\\\//g, "/")
    .replace(/\\u0026/gi, "&")
    .replace(/&amp;|&#038;|&#38;/gi, "&");

  const patterns = [
    /https?:\/\/[^"'\s<>\\)]+\.mp4(?:\?[^"'\s<>\\)]*)?/gi,
    /https?:\/\/[^"'\s<>\\)]+\.m3u8(?:\?[^"'\s<>\\)]*)?/gi,
    /https?:\/\/[^"'\s<>\\)]+\.webm(?:\?[^"'\s<>\\)]*)?/gi,
    /"contentUrl"\s*:\s*"([^"]+)"/gi,
    /(?:file|src|video_url)\s*:\s*["']([^"']+\.(?:mp4|m3u8|webm)[^"']*)["']/gi,
    /<source[^>]+src=["']([^"']+)["']/gi,
    /<video[^>]+src=["']([^"']+)["']/gi,
    /<meta[^>]+property=["']og:video(?::url|:secure_url)?["'][^>]+content=["']([^"']+)["']/gi,
    /<video:content_loc>([^<]+)<\/video:content_loc>/gi,
  ];

  for (const rx of patterns) {
    let m;
    while ((m = rx.exec(normalizedHtml)) !== null) {
      const raw = m[1] || m[0];
      const abs = resolveMaybeRelativeUrl(raw, baseUrl);
      if (isLikelyDirectVideo(abs)) return abs;
    }
  }
  return "";
}

async function resolveFreshVideoFromLoc(loc, db, meta = {}) {
  try {
    const html = await fetchTextLimited(loc, 320000, 9000);
    const mp4 = extractVideoUrlFromHtml(html, loc);
    if (!mp4) return null;

    const posterMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/poster=["']([^"']+)["']/i);
    const titleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);

    const item = {
      loc,
      title: meta.title || (titleMatch ? cleanText(titleMatch[1]) : slugToTitle(loc)),
      desc: meta.desc || "",
      thumb: meta.thumb || (posterMatch ? resolveMaybeRelativeUrl(posterMatch[1], loc) : ""),
      mp4,
      duration: meta.duration || 0,
      date: meta.date || "",
    };

    if (db) {
      try {
        await ensureSchema(db);
        const upd = await db
          .prepare(`UPDATE videos SET mp4 = ?, thumb = COALESCE(NULLIF(?, ''), thumb) WHERE loc = ?`)
          .bind(mp4, item.thumb, loc)
          .run();
        if (!upd?.meta?.changes) {
          await saveItemsToD1(db, [item], "resolved", "");
        }
        await db.prepare(`UPDATE share_links SET mp4 = ? WHERE loc = ?`).bind(mp4, loc).run().catch(() => {});
      } catch {}
    }

    return item;
  } catch {
    return null;
  }
}

/* ---------------- TELEGRAM STARTAPP, SHARE REWARDS & SHARED POSTS ---------------- */

async function creditShareRewardIfValid(db, sharerId, sharerSig, visitorTgId, env) {
  if (!db || !sharerId || !sharerSig || !visitorTgId) return false;
  if (String(sharerId) === String(visitorTgId)) return false;

  try {
    const [expectedU, expectedRef] = await Promise.all([
      shortHashHex(`u:${sharerId}:${env.APP_SECRET || ""}`, 6),
      shortHashHex(`ref:${sharerId}:${env.APP_SECRET || ""}`, 8),
    ]);
    if (sharerSig.toLowerCase() !== expectedU && sharerSig.toLowerCase() !== expectedRef) {
      return false;
    }

    const settings = await getAppSettings(db);
    if (settings.share_reward_enabled === "0") return false;
    const rewardVideos = Math.max(1, Math.min(100, Number(settings.share_reward_videos ?? 5) || 5));

    await ensureSchema(db);
    const now = Date.now();
    const claim = await db
      .prepare(`INSERT OR IGNORE INTO share_claims (sharer_id, visitor_id, created_at) VALUES (?, ?, ?)`)
      .bind(String(sharerId), String(visitorTgId), now)
      .run();

    if (!claim?.meta?.changes) return false;

    await db
      .prepare(
        `INSERT INTO share_rewards (user_id, bonus_credits, total_shares, updated_at)
         VALUES (?, ?, 1, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           bonus_credits = share_rewards.bonus_credits + excluded.bonus_credits,
           total_shares = share_rewards.total_shares + 1,
           updated_at = excluded.updated_at`
      )
      .bind(String(sharerId), rewardVideos, now)
      .run();

    return true;
  } catch {
    return false;
  }
}

async function resolveSharedStartParam(startParam, env, canBypassLimit = false, visitorTgId = "") {
  try {
    if (!startParam) return null;

    const refMatch = startParam.match(/^ref_(\d+)_([0-9a-f]{8})$/i);
    if (refMatch) {
      if (visitorTgId && env.DB) {
        await creditShareRewardIfValid(env.DB, refMatch[1], refMatch[2], visitorTgId, env);
      }
      return null;
    }

    const vkMatch = startParam.match(/^vk_(\d+)_([0-9a-f]{8})(?:_u(\d+)_([0-9a-f]{6}))?$/i);
    if (vkMatch && env.DB) {
      const id = Number(vkMatch[1]);
      const expectedSig = await shortHashHex(`${id}:${env.APP_SECRET || ""}`, 8);

      if (vkMatch[2].toLowerCase() === expectedSig) {
        if (vkMatch[3] && vkMatch[4] && visitorTgId) {
          await creditShareRewardIfValid(env.DB, vkMatch[3], vkMatch[4], visitorTgId, env);
        }

        await ensureSchema(env.DB);
        const row = await env.DB.prepare(
          `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos WHERE id = ? LIMIT 1`
        )
          .bind(id)
          .first();
        if (row) {
          const [signed] = await signItemsForClient([row], env, null, canBypassLimit);
          return {
            ...signed,
            ogImagePath: row.thumb ? `/og-img/${row.id}.jpg` : "",
            canonicalPath: `/v/${row.id}`,
          };
        }
      }
    }

    const vksMatch = startParam.match(/^(vks_[0-9a-f]{16})(?:_u(\d+)_([0-9a-f]{6}))?$/i);
    if (vksMatch) {
      const code = vksMatch[1];
      if (vksMatch[2] && vksMatch[3] && visitorTgId && env.DB) {
        await creditShareRewardIfValid(env.DB, vksMatch[2], vksMatch[3], visitorTgId, env);
      }

      let row = SHARE_MEM.get(code) || null;
      if (!row && env.DB) {
        await ensureSchema(env.DB);
        row = await env.DB.prepare(
          `SELECT loc, title, description AS desc, thumb, mp4, duration FROM share_links WHERE code = ? LIMIT 1`
        )
          .bind(code)
          .first();
      }
      if (row) {
        const [signed] = await signItemsForClient([row], env, null, canBypassLimit);
        return {
          ...signed,
          ogImagePath: "",
          canonicalPath: "/",
        };
      }
    }
  } catch {}
  return null;
}

async function resolveSharedPostFromPath(pathname, env, canBypassLimit = false) {
  try {
    const idMatch = pathname.match(/^\/v\/(\d+)$/);
    if (idMatch && env.DB) {
      await ensureSchema(env.DB);
      const row = await env.DB.prepare(
        `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos WHERE id = ? LIMIT 1`
      )
        .bind(Number(idMatch[1]))
        .first();
      if (row) {
        const [signed] = await signItemsForClient([row], env, null, canBypassLimit);
        return {
          ...signed,
          ogImagePath: row.thumb ? `/og-img/${row.id}.jpg` : "",
          canonicalPath: `/v/${row.id}`,
        };
      }
    }

    if (pathname.startsWith("/v/s/")) {
      const tok = decodeURIComponent(pathname.slice(5));
      const data = await verifyPayload(tok, env.APP_SECRET);
      if (data && data.t === "share") {
        const item = {
          loc: data.loc,
          title: data.title,
          desc: data.desc || "",
          thumb: data.thumb || "",
          mp4: data.mp4 || "",
          duration: data.dur || 0,
          date: "",
        };
        const [signed] = await signItemsForClient([item], env, null, canBypassLimit);
        return {
          ...signed,
          ogImagePath: item.thumb ? `/og-img/${encodeURIComponent(tok)}.jpg` : "",
          canonicalPath: pathname,
        };
      }
    }
  } catch {}
  return null;
}

function buildRefererCandidates(targetUrl, locUrl = "") {
  const list = [];
  const add = (r) => {
    if (r !== undefined && !list.includes(r)) list.push(r);
  };
  try {
    if (locUrl) add(new URL(locUrl).origin + "/");
  } catch {}
  try {
    add(new URL(targetUrl).origin + "/");
  } catch {}
  try {
    add(new URL(SITEMAP_INDEX_URL).origin + "/");
  } catch {}
  add("https://www.viralkand.watch/");
  add("https://viralkand.com/");
  add("");
  return list;
}

async function fetchImageWithFallback(targetUrl) {
  const referers = buildRefererCandidates(targetUrl, "");
  for (const ref of referers) {
    try {
      const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      };
      if (ref) headers["Referer"] = ref;
      const upstream = await fetch(targetUrl, {
        headers,
        signal: AbortSignal.timeout(5500),
      });
      if (upstream.ok) return upstream;
      try {
        await upstream.body?.cancel();
      } catch {}
      if (upstream.status !== 401 && upstream.status !== 403) return upstream;
    } catch {}
  }
  return null;
}

async function handleOgImage(idOrToken, env, ctx) {
  let thumbUrl = "";

  if (/^\d+$/.test(idOrToken) && env.DB) {
    try {
      await ensureSchema(env.DB);
      const row = await env.DB.prepare(`SELECT thumb FROM videos WHERE id = ? LIMIT 1`)
        .bind(Number(idOrToken))
        .first();
      if (row?.thumb) thumbUrl = row.thumb;
    } catch {}
  } else {
    const data = await verifyPayload(decodeURIComponent(idOrToken), env.APP_SECRET);
    if (data?.t === "share" && data.thumb) thumbUrl = data.thumb;
  }

  if (!thumbUrl) return new Response("Not found", { status: 404 });

  const cacheKey = new Request(thumbUrl, { method: "GET" });
  try {
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
  } catch {}

  try {
    const upstream = await fetchImageWithFallback(thumbUrl);
    if (!upstream || !upstream.ok) return new Response("Not found", { status: 404 });

    const headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("content-type") || "image/jpeg");
    headers.set("Cache-Control", "public, max-age=86400");
    const res = new Response(upstream.body, { status: 200, headers });
    try {
      ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
    } catch {}
    return res;
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

/* ---------------- PROTECTED MEDIA PROXIES (FAST STREAMING + HLS + FALLBACK) ---------------- */

async function handleSignedThumb(url, env, ctx) {
  const target = await verifyMediaToken(url.searchParams.get("k"), "t", env.APP_SECRET);
  if (!target) return new Response("Forbidden", { status: 403 });

  const cacheKey = new Request(target, { method: "GET" });
  try {
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
  } catch {}

  try {
    const upstream = await fetchImageWithFallback(target);
    if (!upstream || !upstream.ok) return new Response("Not found", { status: upstream?.status || 404 });

    const headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("content-type") || "image/jpeg");
    headers.set("Cache-Control", "public, max-age=86400");

    const res = new Response(upstream.body, { status: 200, headers });
    try {
      ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
    } catch {}
    return res;
  } catch {
    return new Response("", { status: 204 });
  }
}

function isHtmlUpstream(upstream) {
  const ct = (upstream?.headers?.get("content-type") || "").toLowerCase();
  return ct.includes("text/html") || ct.includes("application/xhtml");
}

function isHlsUpstream(targetUrl, upstream) {
  const ct = (upstream?.headers?.get("content-type") || "").toLowerCase();
  return isHlsUrl(targetUrl) || isHlsUrl(upstream?.url || "") || ct.includes("mpegurl");
}

async function fetchMediaWithReferers(targetUrl, locUrl, request) {
  const referers = buildRefererCandidates(targetUrl, locUrl);
  const range = request.headers.get("Range");
  const ifRange = request.headers.get("If-Range");

  let lastUpstream = null;

  for (const ref of referers) {
    try {
      const reqHeaders = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
        Accept: "*/*",
        "Accept-Encoding": "identity",
      };
      if (ref) reqHeaders["Referer"] = ref;
      if (range) reqHeaders["Range"] = range;
      if (ifRange) reqHeaders["If-Range"] = ifRange;

      const upstream = await fetch(targetUrl, { headers: reqHeaders, redirect: "follow" });

      if (upstream.ok && !isHtmlUpstream(upstream)) {
        return upstream;
      }

      lastUpstream = upstream;
      const shouldRetry = upstream.status === 401 || upstream.status === 403 || isHtmlUpstream(upstream);
      if (!shouldRetry) {
        return upstream;
      }
      try {
        await upstream.body?.cancel();
      } catch {}
    } catch {}
  }

  return lastUpstream;
}

async function rewriteHlsPlaylist(playlistText, baseUrl, locUrl, secret) {
  const lines = playlistText.split(/\r?\n/);
  const out = await Promise.all(
    lines.map(async (line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      if (trimmed.startsWith("#")) {
        const matches = [...trimmed.matchAll(/URI=(["'])([^"']+)\1/g)];
        if (!matches.length) return line;
        let updated = line;
        for (const m of matches) {
          const abs = resolveMaybeRelativeUrl(m[2], baseUrl);
          if (abs) {
            const signed = `/m/v?k=${encodeURIComponent(await signMediaToken(abs, "v", secret, locUrl))}`;
            updated = updated.replace(m[0], `URI="${signed}"`);
          }
        }
        return updated;
      }

      const abs = resolveMaybeRelativeUrl(trimmed, baseUrl);
      if (!abs) return line;
      return `/m/v?k=${encodeURIComponent(await signMediaToken(abs, "v", secret, locUrl))}`;
    })
  );
  return out.join("\n");
}

async function handleSignedStream(url, request, env) {
  const media = await verifyMediaTokenData(url.searchParams.get("k"), "v", env.APP_SECRET);
  if (!media) return new Response("Forbidden", { status: 403 });

  let target = normalizeVideoUrl(media.url);
  const locUrl = media.loc || "";

  try {
    let upstream = await fetchMediaWithReferers(target, locUrl, request);

    if ((!upstream || !upstream.ok || isHtmlUpstream(upstream)) && locUrl) {
      const resolved = await resolveFreshVideoFromLoc(locUrl, env.DB, {});
      if (resolved?.mp4 && resolved.mp4 !== target) {
        try {
          await upstream?.body?.cancel();
        } catch {}
        target = resolved.mp4;
        upstream = await fetchMediaWithReferers(target, locUrl, request);
      }
    }

    if (!upstream) {
      return new Response("Stream unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    if (!upstream.ok || isHtmlUpstream(upstream)) {
      const status = upstream.ok ? 502 : upstream.status;
      try {
        await upstream.body?.cancel();
      } catch {}
      return new Response("Stream unavailable", { status, headers: { "Cache-Control": "no-store" } });
    }

    if (isHlsUpstream(target, upstream)) {
      const text = await upstream.text();
      const base = upstream.url || target;
      const rewritten = await rewriteHlsPlaylist(text, base, locUrl, env.APP_SECRET);
      return new Response(rewritten, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.mpegurl",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const resHeaders = new Headers();
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      const val = upstream.headers.get(h);
      if (val) resHeaders.set(h, val);
    }

    const ct = (resHeaders.get("content-type") || "").toLowerCase();
    if (!ct || ct.includes("octet-stream") || ct.startsWith("text/plain")) {
      if (/\.webm(?:[?#]|$)/i.test(target)) resHeaders.set("content-type", "video/webm");
      else if (/\.ts(?:[?#]|$)/i.test(target)) resHeaders.set("content-type", "video/mp2t");
      else resHeaders.set("content-type", "video/mp4");
    }

    if (!resHeaders.has("accept-ranges")) resHeaders.set("accept-ranges", "bytes");
    resHeaders.set("Content-Disposition", "inline");
    resHeaders.set("X-Content-Type-Options", "nosniff");
    resHeaders.set("Cache-Control", "private, max-age=3600");

    return new Response(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch {
    return new Response("Stream unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

async function handleSignedResolve(url, env) {
  const loc = await verifyMediaToken(url.searchParams.get("k"), "r", env.APP_SECRET);
  if (!loc) return jsonResponse({ error: "Forbidden" }, 403);

  if (env.DB) {
    try {
      await ensureSchema(env.DB);
      const row = await env.DB.prepare(
        `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos WHERE loc = ? LIMIT 1`
      )
        .bind(loc)
        .first();
      if (row && row.mp4 && isLikelyDirectVideo(row.mp4)) {
        const [signed] = await signItemsForClient([row], env, null, true);
        return jsonResponse({ item: signed });
      }
    } catch {}
  }

  const item = await resolveFreshVideoFromLoc(loc, env.DB, {});
  if (!item) return jsonResponse({ item: null });

  if (env.DB) {
    try {
      const saved = await env.DB.prepare(
        `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos WHERE loc = ? LIMIT 1`
      )
        .bind(loc)
        .first();
      if (saved) item.id = saved.id;
    } catch {}
  }

  const [signed] = await signItemsForClient([item], env, null, true);
  return jsonResponse({ item: signed });
}

/* ---------------- D1 DATABASE ---------------- */

async function ensureSchema(db) {
  if (!db || dbSchemaReady) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loc TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      thumb TEXT,
      mp4 TEXT NOT NULL,
      duration INTEGER DEFAULT 0,
      pub_date TEXT,
      sitemap_url TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS premium_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      video_url TEXT NOT NULL,
      thumb TEXT,
      description TEXT,
      duration INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sync_state (
      sitemap_url TEXT PRIMARY KEY,
      lastmod TEXT,
      synced_at INTEGER NOT NULL,
      item_count INTEGER DEFAULT 0
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS share_links (
      code TEXT PRIMARY KEY,
      loc TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      thumb TEXT,
      mp4 TEXT,
      duration INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      price TEXT NOT NULL,
      duration_value INTEGER NOT NULL,
      duration_unit TEXT NOT NULL,
      description TEXT,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS premium_users (
      user_id TEXT PRIMARY KEY,
      plan_label TEXT,
      granted_by TEXT,
      granted_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS watched_videos (
      user_key TEXT NOT NULL,
      date_ist TEXT NOT NULL,
      media_key TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, date_ist, media_key)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS bot_users (
      user_id TEXT PRIMARY KEY,
      username TEXT,
      first_name TEXT,
      is_blocked INTEGER DEFAULT 0,
      last_seen INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS share_rewards (
      user_id TEXT PRIMARY KEY,
      bonus_credits INTEGER DEFAULT 0,
      total_shares INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS share_claims (
      sharer_id TEXT NOT NULL,
      visitor_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (sharer_id, visitor_id)
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_videos_pub_date ON videos(pub_date)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_videos_duration ON videos(duration)`),
  ]);
  dbSchemaReady = true;
}

async function saveBotUser(db, userId, username = "", firstName = "", resetBlocked = false) {
  if (!db || !userId || !/^\d+$/.test(String(userId))) return;
  try {
    await ensureSchema(db);
    const now = Date.now();
    await db.prepare(
      `INSERT INTO bot_users (user_id, username, first_name, is_blocked, last_seen, created_at)
       VALUES (?, ?, ?, 0, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         username = COALESCE(NULLIF(excluded.username, ''), bot_users.username),
         first_name = COALESCE(NULLIF(excluded.first_name, ''), bot_users.first_name),
         is_blocked = CASE WHEN ? = 1 THEN 0 ELSE bot_users.is_blocked END,
         last_seen = excluded.last_seen`
    )
      .bind(String(userId), String(username || ""), String(firstName || ""), now, now, resetBlocked ? 1 : 0)
      .run();
  } catch {}
}

async function saveShareLinksToD1(db, links) {
  if (!db || !links.length) return;
  await ensureSchema(db);
  const now = Date.now();
  const stmts = links.slice(0, 30).map((l) =>
    db
      .prepare(
        `INSERT INTO share_links (code, loc, title, description, thumb, mp4, duration, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET
           mp4 = COALESCE(NULLIF(excluded.mp4, ''), share_links.mp4),
           thumb = COALESCE(NULLIF(excluded.thumb, ''), share_links.thumb)`
      )
      .bind(l.code, l.loc, l.title, l.desc || "", l.thumb || "", l.mp4 || "", l.duration || 0, now)
  );
  await db.batch(stmts);
}

async function saveItemsToD1(db, items, sitemapUrl, lastmod) {
  if (!db || !items.length) return 0;
  await ensureSchema(db);

  const now = Date.now();
  const ROWS_PER_STMT = 10;
  const STMTS_PER_BATCH = 20;

  const stmts = [];
  for (let i = 0; i < items.length; i += ROWS_PER_STMT) {
    const chunk = items.slice(i, i + ROWS_PER_STMT);
    const placeholders = chunk.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
    const params = [];

    for (const item of chunk) {
      params.push(
        item.loc || item.mp4,
        item.title,
        item.desc || "",
        item.thumb || "",
        item.mp4 || "",
        item.duration || 0,
        item.date || "",
        sitemapUrl,
        now
      );
    }

    stmts.push(
      db
        .prepare(
          `INSERT INTO videos (loc, title, description, thumb, mp4, duration, pub_date, sitemap_url, created_at)
           VALUES ${placeholders}
           ON CONFLICT(loc) DO UPDATE SET
             title = excluded.title,
             description = excluded.description,
             thumb = COALESCE(NULLIF(excluded.thumb, ''), videos.thumb),
             mp4 = COALESCE(NULLIF(excluded.mp4, ''), videos.mp4),
             duration = excluded.duration,
             pub_date = excluded.pub_date,
             sitemap_url = excluded.sitemap_url`
        )
        .bind(...params)
    );
  }

  for (let i = 0; i < stmts.length && i < STMTS_PER_BATCH * 25; i += STMTS_PER_BATCH) {
    await db.batch(stmts.slice(i, i + STMTS_PER_BATCH));
  }

  await db
    .prepare(
      `INSERT INTO sync_state (sitemap_url, lastmod, synced_at, item_count)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(sitemap_url) DO UPDATE SET
         lastmod = excluded.lastmod,
         synced_at = excluded.synced_at,
         item_count = excluded.item_count`
    )
    .bind(sitemapUrl, lastmod || "", now, items.length)
    .run();

  VIDEO_ID_CACHE.ts = 0;
  return items.length;
}

/* ---------------- FAST INITIAL SSR DATA (0ms LOAD) ---------------- */

async function getFastInitialData(url, env, ctx) {
  const catId = url.searchParams.get("cat") || "";
  const catConfig = catId ? CATEGORIES.find((c) => c.id === catId) : null;
  const limit = Number(env.ITEMS_PER_PAGE) || 24;

  if (env.DB) {
    try {
      await ensureSchema(env.DB);
      const { results } = await queryD1Videos(env.DB, "random", catConfig, "", limit, 0, []);
      if (results && results.length >= 6) {
        const signed = await signItemsForClient(results, env, ctx, false);
        ctx.waitUntil(checkAndRefreshIfStale(env, VIDEO_SITEMAPS, (Number(env.CACHE_TTL_SECONDS) || 600) * 1000));
        return { category: catConfig ? catConfig.name : "", items: signed };
      }
    } catch {}
  }

  if (MEM_POOL.length > 0) {
    const picked = shuffleArray(MEM_POOL).slice(0, limit);
    const signed = await signItemsForClient(picked, env, ctx, false);
    return { category: catConfig ? catConfig.name : "", items: signed };
  }

  return null;
}

/* ---------------- MAIN VIDEOS API (6,000+ PAGINATION + TRUE RANDOM) ---------------- */

async function handleApiVideos(request, url, env, ctx) {
  const tab = url.searchParams.get("tab") || "random";
  const catId = url.searchParams.get("cat") || "";
  const query = (url.searchParams.get("q") || "").trim();
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || Number(env.ITEMS_PER_PAGE) || 24, 6), 60);
  const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  const excludeRaw = url.searchParams.get("exclude") || "";
  const excludeIds = excludeRaw
    .split(",")
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(-150);

  const ttlMs = (Number(env.CACHE_TTL_SECONDS) || 600) * 1000;

  const reqUser = await resolveRequestUser(request, env);
  const access = await getUserAccessState(env.DB, reqUser, env);
  const canBypassLimit = access.isAdmin || access.isPremium;

  const catConfig = catId ? CATEGORIES.find((c) => c.id === catId) : null;
  const db = env.DB;

  let rawItems = [];

  if (db) {
    try {
      await ensureSchema(db);
      const { results } = await queryD1Videos(db, tab, catConfig, query, limit, offset, excludeIds);
      if (results && results.length > 0) {
        rawItems = results;
        ctx.waitUntil(checkAndRefreshIfStale(env, VIDEO_SITEMAPS, ttlMs));
      }

      if (offset === 0 && rawItems.length > 0 && rawItems.length < 8 && catConfig && !query) {
        const { results: extra } = await queryD1Videos(db, tab, null, "", limit - rawItems.length, 0, excludeIds);
        const seen = new Set(rawItems.map((r) => r.loc));
        for (const r of extra || []) {
          if (!seen.has(r.loc)) rawItems.push(r);
        }
      }
    } catch {}
  }

  if (rawItems.length === 0 && offset === 0) {
    let pool = [];
    const candidates = shuffleArray(VIDEO_SITEMAPS);

    for (const smUrl of candidates) {
      try {
        const items = await getCachedVideoSitemapFast(smUrl, ttlMs);
        if (items.length) {
          pool = items;
          addToMemPool(items);
          if (db) {
            ctx.waitUntil(saveItemsToD1(db, items, smUrl, "").catch(() => {}));
          }
          break;
        }
      } catch {}
    }

    if (!pool.length && MEM_POOL.length) pool = MEM_POOL;

    let filtered = filterItems(pool, query);
    if (catConfig && catConfig.keywords?.length && !query) {
      const kwMatched = filtered.filter((it) => {
        const hay = (it.title + " " + it.desc + " " + it.loc).toLowerCase();
        return catConfig.keywords.some((k) => hay.includes(k));
      });
      if (kwMatched.length >= 4) filtered = kwMatched;
    }

    if (tab === "newest") {
      rawItems = filtered.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, limit);
    } else if (tab === "longest") {
      rawItems = filtered.slice().sort((a, b) => (b.duration || 0) - (a.duration || 0)).slice(0, limit);
    } else {
      rawItems = shuffleArray(filtered).slice(0, limit);
    }
  }

  const signedItems = await signItemsForClient(rawItems, env, ctx, canBypassLimit);
  return jsonResponse(
    {
      tab,
      category: catConfig ? catConfig.name : "",
      items: signedItems,
    },
    200,
    { "Cache-Control": "no-store" }
  );
}

function addToMemPool(items) {
  if (!items?.length) return;
  const seen = new Set(MEM_POOL.map((x) => x.loc));
  for (const it of items) {
    if (!seen.has(it.loc)) {
      MEM_POOL.push(it);
      seen.add(it.loc);
    }
    if (MEM_POOL.length >= 1500) break;
  }
}

async function getVideoIdPool(db) {
  const now = Date.now();
  if (VIDEO_ID_CACHE.ids.length && now - VIDEO_ID_CACHE.ts < 300000) {
    return VIDEO_ID_CACHE;
  }
  const { results } = await db
    .prepare(`SELECT id, (CASE WHEN mp4 != '' THEN 1 ELSE 0 END) AS has_mp4 FROM videos ORDER BY id DESC`)
    .all();
  const ids = [];
  const readyIds = [];
  for (const r of results || []) {
    const id = Number(r.id);
    if (id > 0) {
      ids.push(id);
      if (Number(r.has_mp4) === 1) readyIds.push(id);
    }
  }
  VIDEO_ID_CACHE = { ids, readyIds, ts: now };
  return VIDEO_ID_CACHE;
}

function pickRandomIds(pool, count, excludeSet) {
  const filtered = excludeSet && excludeSet.size ? pool.filter((id) => !excludeSet.has(id)) : pool.slice();
  const len = filtered.length;
  if (!len) return [];
  const take = Math.min(count, len);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(Math.random() * (len - i));
    const tmp = filtered[i];
    filtered[i] = filtered[j];
    filtered[j] = tmp;
  }
  return filtered.slice(0, take);
}

async function queryD1Videos(db, tab, catConfig, query, limit, offset = 0, excludeIds = []) {
  const conditions = [];
  const params = [];

  if (catConfig && catConfig.keywords?.length) {
    const kwOr = catConfig.keywords.map(() => "(title LIKE ? OR description LIKE ? OR loc LIKE ?)").join(" OR ");
    conditions.push(`(${kwOr})`);
    for (const kw of catConfig.keywords) {
      const pat = `%${kw}%`;
      params.push(pat, pat, pat);
    }
  }

  if (query) {
    conditions.push("(title LIKE ? OR description LIKE ?)");
    params.push(`%${query}%`, `%${query}%`);
  }

  if (!conditions.length && tab === "random") {
    try {
      const idPool = await getVideoIdPool(db);
      const excludeSet = new Set(excludeIds);
      let sourcePool = idPool.readyIds.length >= 120 ? idPool.readyIds : idPool.ids;
      let picked = pickRandomIds(sourcePool, limit, excludeSet);
      if (picked.length < limit && sourcePool !== idPool.ids) {
        for (const id of picked) excludeSet.add(id);
        picked = picked.concat(pickRandomIds(idPool.ids, limit - picked.length, excludeSet));
      }
      if (picked.length) {
        const ph = picked.map(() => "?").join(",");
        const sql = `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos WHERE id IN (${ph})`;
        const res = await db.prepare(sql).bind(...picked).all();
        return { results: shuffleArray(res?.results || []) };
      }
    } catch {}
  }

  if (tab === "random" && excludeIds.length) {
    const ph = excludeIds.map(() => "?").join(",");
    conditions.push(`id NOT IN (${ph})`);
    for (const eid of excludeIds) params.push(eid);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  if (tab === "newest") {
    const sql = `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos ${whereClause} ORDER BY pub_date DESC, id DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);
    return db.prepare(sql).bind(...params).all();
  }
  if (tab === "longest") {
    const sql = `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos ${whereClause} ORDER BY duration DESC, id DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);
    return db.prepare(sql).bind(...params).all();
  }
  if (tab === "popular" || tab === "most-viewed") {
    const order = tab === "popular" ? "ORDER BY (CASE WHEN mp4 != '' THEN 0 ELSE 1 END), id DESC" : "ORDER BY (CASE WHEN mp4 != '' THEN 0 ELSE 1 END), duration DESC, id DESC";
    const sql = `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos ${whereClause} ${order} LIMIT ? OFFSET ?`;
    params.push(limit, offset);
    return db.prepare(sql).bind(...params).all();
  }

  const sql = `SELECT id, loc, title, description AS desc, thumb, mp4, duration, pub_date AS date FROM videos ${whereClause} ORDER BY (CASE WHEN mp4 != '' THEN 0 ELSE 1 END), RANDOM() LIMIT ?`;
  params.push(limit);
  return db.prepare(sql).bind(...params).all();
}

/* ---------------- BACKGROUND SYNC LOGIC ---------------- */

function lookupLastmod(liveIndex, smUrl) {
  return (
    liveIndex.get(smUrl) ||
    liveIndex.get(smUrl.replace("://www.", "://")) ||
    liveIndex.get(smUrl.replace("://", "://www.")) ||
    ""
  );
}

async function checkAndRefreshIfStale(env, sitemapUrls, ttlMs) {
  const db = env.DB;
  if (!db) return;

  try {
    const now = Date.now();
    const { results: states } = await db.prepare(`SELECT sitemap_url, lastmod, synced_at FROM sync_state`).all();
    const stateMap = new Map(states.map((s) => [s.sitemap_url, s]));

    const needCheck = sitemapUrls.filter((u) => {
      const st = stateMap.get(u);
      return !st || now - st.synced_at > ttlMs;
    });

    if (!needCheck.length) return;

    const liveIndex = await fetchIndexMap();
    const smUrl = needCheck[0];
    const st = stateMap.get(smUrl);
    const liveLastmod = lookupLastmod(liveIndex, smUrl);

    if (!st || !liveLastmod || st.lastmod !== liveLastmod) {
      const items = await fetchAndParseVideoSitemap(smUrl, 1200000);
      if (items.length) {
        addToMemPool(items);
        await saveItemsToD1(db, items, smUrl, liveLastmod);
      }
    } else {
      await db.prepare(`UPDATE sync_state SET synced_at = ? WHERE sitemap_url = ?`).bind(now, smUrl).run();
    }
  } catch {}
}

async function syncLatestVideoSitemaps(env, force = false) {
  if (!env.DB) return { ok: false, reason: "D1 binding (DB) not configured" };
  await ensureSchema(env.DB);

  const liveIndex = await fetchIndexMap();
  const synced = [];

  for (const smUrl of VIDEO_SITEMAPS) {
    const row = await env.DB.prepare(`SELECT lastmod FROM sync_state WHERE sitemap_url = ?`).bind(smUrl).first();
    const liveLastmod = lookupLastmod(liveIndex, smUrl);

    if (force || !row || (liveLastmod && row.lastmod !== liveLastmod)) {
      const items = await fetchAndParseVideoSitemap(smUrl, 1400000);
      if (items.length) {
        addToMemPool(items);
        const count = await saveItemsToD1(env.DB, items, smUrl, liveLastmod);
        synced.push({ sitemap: smUrl, count });
      }
      if (!force) break;
    }
  }

  return { ok: true, synced };
}

async function fetchIndexMap() {
  const map = new Map();
  try {
    const xml = await fetchTextLimited(SITEMAP_INDEX_URL, 150000, 8000);
    let pos = 0;
    while (true) {
      const start = xml.indexOf("<sitemap>", pos);
      if (start === -1) break;
      const end = xml.indexOf("</sitemap>", start);
      if (end === -1) break;
      const block = xml.slice(start, end);
      const loc = extractTag(block, "loc");
      const lastmod = extractTag(block, "lastmod");
      if (loc) map.set(loc, lastmod);
      pos = end + 10;
    }
  } catch {}
  return map;
}

/* ---------------- STREAMING XML PARSER ---------------- */

async function getCachedVideoSitemapFast(url, ttlMs) {
  const now = Date.now();
  const hit = MEM_CACHE.get(url);
  if (hit && hit.expiresAt > now && hit.items.length) return hit.items;
  const items = await fetchAndParseVideoSitemap(url, 380000);
  if (items.length) {
    MEM_CACHE.set(url, { expiresAt: now + ttlMs, items });
  }
  return items;
}

async function fetchAndParseVideoSitemap(url, maxBytes = 380000) {
  const xml = await fetchTextLimited(url, maxBytes, 12000);
  const items = [];
  let pos = 0;

  while (items.length < 1200) {
    const start = xml.indexOf("<url>", pos);
    if (start === -1) break;
    const end = xml.indexOf("</url>", start);
    if (end === -1) break;

    const block = xml.slice(start, end);
    const loc = extractTag(block, "loc");
    const rawMp4 = extractTag(block, "video:content_loc");
    const mp4 = normalizeVideoUrl(rawMp4);
    const usableMp4 = isLikelyDirectVideo(mp4) ? mp4 : "";

    if (usableMp4 || loc) {
      items.push({
        loc: loc || usableMp4,
        title: extractTag(block, "video:title") || (loc ? slugToTitle(loc) : "Video"),
        desc: extractTag(block, "video:description") || "",
        thumb: extractTag(block, "video:thumbnail_loc") || "",
        mp4: usableMp4,
        duration: Number(extractTag(block, "video:duration")) || 0,
        date: extractTag(block, "video:publication_date") || extractTag(block, "lastmod") || "",
      });
    }
    pos = end + 6;
  }

  return items;
}

async function fetchTextLimited(url, maxBytes = 380000, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "application/xml, text/xml, text/html, */*",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!res.body) return await res.text();

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: false });
    let result = "";
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      result += decoder.decode(value, { stream: true });
      if (totalBytes >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
    result += decoder.decode();
    return result;
  } finally {
    clearTimeout(timer);
  }
}

function slugToTitle(urlStr) {
  try {
    const pathname = new URL(urlStr).pathname.replace(/^\/+|\/+$/g, "");
    const last = pathname.split("/").pop() || "Video";
    return decodeURIComponent(last)
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return "Video";
  }
}

function extractTag(block, tagName) {
  let searchFrom = 0;
  const openPrefix = `<${tagName}`;
  while (true) {
    const startIdx = block.indexOf(openPrefix, searchFrom);
    if (startIdx === -1) return "";
    const nextChar = block[startIdx + openPrefix.length];
    if (nextChar !== ">" && nextChar !== " " && nextChar !== "\t" && nextChar !== "\n" && nextChar !== "\r") {
      searchFrom = startIdx + openPrefix.length;
      continue;
    }
    const closeBracket = block.indexOf(">", startIdx);
    if (closeBracket === -1 || block[closeBracket - 1] === "/") return "";
    const endTag = `</${tagName}>`;
    const endIdx = block.indexOf(endTag, closeBracket + 1);
    if (endIdx === -1) return "";
    return cleanText(block.slice(closeBracket + 1, endIdx));
  }
}

function cleanText(str) {
  if (!str) return "";
  if (!str.includes("&") && !str.includes("<![CDATA[")) return str.trim();
  if (str.startsWith("<![CDATA[")) {
    str = str.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1");
  }
  return str
    .trim()
    .replace(/&amp;|&#038;|&#38;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8217;/g, "’");
}

function filterItems(items, query) {
  if (!query) return items;
  const q = query.toLowerCase();
  return items.filter(
    (i) => i.title.toLowerCase().includes(q) || (i.desc || "").toLowerCase().includes(q)
  );
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

/* =====================================================
   INDIANVIDEOS TELEGRAM BOT WEBHOOK
   ===================================================== */

async function handleTelegramWebhook(request, env, url) {
  const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
  if (!env.WEBHOOK_SECRET || secret !== env.WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }

  if (!env.BOT_TOKEN) {
    return new Response("BOT_TOKEN not configured", { status: 500 });
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return new Response("Invalid request", { status: 400 });
  }

  const message = update?.message;
  const chatId = message?.chat?.id;
  const text = String(message?.text || "").trim();

  if (!chatId) return new Response("OK");

  if (message?.chat?.type === "private" || Number(chatId) > 0) {
    await saveBotUser(env.DB, chatId, message?.from?.username || "", message?.from?.first_name || "", true);
  }

  const startRefMatch = text.match(/^\/start(?:@\w+)?\s+(ref_\d+_[0-9a-f]{8}|vk_\d+_[0-9a-f]{8}_u\d+_[0-9a-f]{6}|vks_[0-9a-f]{16}_u\d+_[0-9a-f]{6})/i);
  if (startRefMatch && env.DB) {
    await resolveSharedStartParam(startRefMatch[1], env, false, String(chatId));
  }

  let reply = "";

  if (/^\/start(?:@\w+)?(?:\s|$)/i.test(text)) {
    reply =
      `🔞 INDIANVIDEOS\n\n` +
      `YOUR PRIVATE ENTERTAINMENT ZONE\n\n` +
      `Welcome to your exclusive entertainment zone!\n\n` +
      `🔥 Explore. Discover. Enjoy.\n\n` +
      `🔞 Sirf 18+ adults ke liye.\n\n` +
      `⚡ Ready? Enter your zone now!`;
  } else if (/^\/help(?:@\w+)?(?:\s|$)/i.test(text)) {
    reply =
      `📖 INDIANVIDEOS HELP\n\n` +
      `▶ Open Indianvideos – Launch the Mini App\n` +
      `/start – Start the bot\n` +
      `/help – Show help\n\n` +
      `Enjoy your experience! ❤️`;
  } else {
    reply = `👋 Hello!\n\nIndianvideos open karne ke liye neeche button dabayein.`;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: reply,
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [[{ text: "⚡ ENTER NOW", web_app: { url: url.origin } }]],
        },
      }),
    });

    if (!response.ok) {
      return new Response("Telegram API failed", { status: 502 });
    }
    return new Response("OK");
  } catch {
    return new Response("Internal error", { status: 500 });
  }
}
