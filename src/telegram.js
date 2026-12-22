import {
  escapeHtml,
  formatDateShort,
  isValidHttpUrl,
  isValidUuid,
  jsonResponse,
  recordAdminLog,
  sanitizeText,
  slugify,
} from './utils.js';
import { parseIdSet, verifyTelegramWebhook } from './security.js';
import { parseVideoParts, syncVideoTags } from './admin.js';
import { runSitemapSync } from './sitemap.js';

async function tgCall(env, method, payload) {
  if (!env.TELEGRAM_BOT_TOKEN) return null;
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json().catch(() => null);
}

async function sendMsg(env, chatId, htmlText, replyMarkup = null) {
  return tgCall(env, 'sendMessage', {
    chat_id: chatId,
    text: htmlText,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function editMsg(env, chatId, messageId, htmlText, replyMarkup = null) {
  return tgCall(env, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: htmlText,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function answerCb(env, callbackQueryId, text = '', showAlert = false) {
  return tgCall(env, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text: text.slice(0, 180),
    show_alert: showAlert,
  });
}

export async function notifyTelegramAdmins(env, htmlText, replyMarkup = null) {
  const owners = parseIdSet(env.OWNER_IDS);
  const admins = parseIdSet(env.ADMIN_IDS);
  const allIds = new Set([...owners, ...admins]);
  await Promise.all(
    Array.from(allIds).map((tgId) => sendMsg(env, tgId, htmlText, replyMarkup).catch(() => null))
  );
}

function getAdminRole(tgId, env) {
  const idStr = String(tgId);
  const owners = parseIdSet(env.OWNER_IDS);
  const admins = parseIdSet(env.ADMIN_IDS);
  if (owners.has(idStr)) return 'owner';
  if (admins.has(idStr)) return 'admin';
  return null;
}

async function getSession(db, tgUser, role) {
  const tgId = Number(tgUser.id);
  const { data } = await db.selectOne('telegram_admins', {
    filters: { telegram_id: `eq.${tgId}` },
  });
  if (data) return data.session_state || {};

  await db.upsert(
    'telegram_admins',
    {
      telegram_id: tgId,
      username: tgUser.username || '',
      full_name: [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' '),
      role,
      is_active: true,
      session_state: {},
    },
    'telegram_id'
  );
  return {};
}

async function setSession(db, tgId, sessionState) {
  await db.update('telegram_admins', { telegram_id: `eq.${tgId}` }, { session_state: sessionState });
}

function panelKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '📊 Stats', callback_data: 'nav:stats' },
        { text: '💳 Pending Payments', callback_data: 'nav:requests:0' },
      ],
      [
        { text: '🎬 Add Video', callback_data: 'nav:addvideo' },
        { text: '📦 Bulk / Multi-Part', callback_data: 'nav:bulkpost' },
      ],
      [
        { text: '🎞️ Manage Videos', callback_data: 'nav:videos:0' },
        { text: '🔄 Sitemap Sync', callback_data: 'nav:sitemap' },
      ],
      [
        { text: '🗂️ Categories', callback_data: 'nav:categories' },
        { text: '👥 Users', callback_data: 'nav:users:0' },
      ],
      [
        { text: '💎 Plans', callback_data: 'nav:plans' },
        { text: '📢 Broadcast', callback_data: 'nav:broadcast' },
      ],
      [
        { text: '⚙️ Settings', callback_data: 'nav:settings' },
        { text: '📜 Activity Logs', callback_data: 'nav:logs' },
      ],
    ],
  };
}

function helpText() {
  return (
    `🤖 <b>AVX 18+ Telegram Control Center</b>\n\n` +
    `<b>Core Commands:</b>\n` +
    `/start — Welcome & quick check\n` +
    `/panel — Interactive control dashboard\n` +
    `/stats — Website & membership stats\n\n` +
    `<b>Video Management:</b>\n` +
    `/addvideo — 10-step video publishing wizard\n` +
    `/bulkpost — Publish Multi-Part or Bulk videos\n` +
    `/syncsitemap — Sitemap Auto-Importer controls\n` +
    `/videos — Browse & manage videos\n` +
    `/editvideo &lt;id&gt; — Edit a video\n` +
    `/deletevideo &lt;id&gt; — Delete a video\n` +
    `/categories — View & add categories\n\n` +
    `<b>Users &amp; Premium:</b>\n` +
    `/users [email/username] — Search or list users\n` +
    `/premium &lt;email_or_id&gt; [days] — Grant/extend premium\n` +
    `/ban &lt;email_or_id&gt; [reason] — Ban account\n` +
    `/unban &lt;email_or_id&gt; — Unban account\n\n` +
    `<b>Payments &amp; Platform:</b>\n` +
    `/requests — Pending payment verifications\n` +
    `/approve &lt;payment_id&gt; — Approve payment\n` +
    `/reject &lt;payment_id&gt; [reason] — Reject payment\n` +
    `/plans — View/toggle membership plans\n` +
    `/broadcast Title | Message — Publish site announcement\n` +
    `/settings — Site &amp; payment settings\n` +
    `/logs — Recent admin logs\n` +
    `/cancel — Cancel current wizard\n` +
    `/help — Show this guide`
  );
}

async function buildStatsMessage(db) {
  await db.rpc('expire_overdue_memberships', {});
  const [uTotal, uFree, uPrem, mAct, mExp, pPend, pApp, vids, reps] = await Promise.all([
    db.select('profiles', { select: 'id', countExact: true, limit: 1 }),
    db.select('profiles', { select: 'id', filters: { role: 'eq.user' }, countExact: true, limit: 1 }),
    db.select('profiles', { select: 'id', filters: { role: 'eq.premium' }, countExact: true, limit: 1 }),
    db.select('memberships', { select: 'id', filters: { status: 'eq.active' }, countExact: true, limit: 1 }),
    db.select('memberships', { select: 'id', filters: { status: 'eq.expired' }, countExact: true, limit: 1 }),
    db.select('payment_requests', { select: 'id', filters: { status: 'eq.pending' }, countExact: true, limit: 1 }),
    db.select('payment_requests', { select: 'id', filters: { status: 'eq.approved' }, countExact: true, limit: 1 }),
    db.select('videos', { select: 'id', countExact: true, limit: 1 }),
    db.select('reports', { select: 'id', filters: { status: 'eq.open' }, countExact: true, limit: 1 }),
  ]);

  return (
    `📊 <b>AVX 18+ LIVE STATISTICS</b>\n\n` +
    `👥 Total Users: <b>${uTotal.count}</b>\n` +
    `🆓 Free Users: <b>${uFree.count}</b> | 💎 Premium Users: <b>${uPrem.count}</b>\n` +
    `✅ Active Memberships: <b>${mAct.count}</b> | ⌛ Expired: <b>${mExp.count}</b>\n` +
    `⏳ Pending Payments: <b>${pPend.count}</b> | ✔️ Approved: <b>${pApp.count}</b>\n` +
    `🎬 Total Videos: <b>${vids.count}</b>\n` +
    `🚨 Open Reports/Tickets: <b>${reps.count}</b>`
  );
}

async function sendWizardStep(env, db, chatId, session, messageId = null) {
  const step = session.step || 1;
  const d = session.draft || {};
  const navRow = [];
  if (step > 1 && step <= 9) navRow.push({ text: '⬅️ Back', callback_data: 'wiz:back' });
  navRow.push({ text: '❌ Cancel', callback_data: 'wiz:cancel' });

  let text = '';
  let keyboard = { inline_keyboard: [navRow] };

  if (step === 1) {
    text = `🎬 <b>Add Video Wizard (Step 1/10)</b>\n\nSend the <b>Video Title</b>:`;
    keyboard = { inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'wiz:cancel' }]] };
  } else if (step === 2) {
    text = `🎬 <b>Step 2/10 — Description</b>\nTitle: <b>${escapeHtml(d.title)}</b>\n\nSend the <b>Video Description</b> (or tap Skip):`;
    keyboard = {
      inline_keyboard: [
        [{ text: '⏭ Skip Description', callback_data: 'wiz:skip_desc' }],
        navRow,
      ],
    };
  } else if (step === 3) {
    const { data: cats } = await db.select('categories', {
      filters: { is_active: 'eq.true' },
      order: 'sort_order.asc,name.asc',
      limit: 20,
    });
    const catButtons = [];
    for (let i = 0; i < (cats || []).length; i += 2) {
      const row = [{ text: cats[i].name, callback_data: `wiz_cat:${cats[i].id}` }];
      if (cats[i + 1]) row.push({ text: cats[i + 1].name, callback_data: `wiz_cat:${cats[i + 1].id}` });
      catButtons.push(row);
    }
    catButtons.push([{ text: 'No Category (Uncategorized)', callback_data: 'wiz_cat:none' }]);
    catButtons.push(navRow);
    text = `🎬 <b>Step 3/10 — Select Category</b>\nChoose a category below:`;
    keyboard = { inline_keyboard: catButtons };
  } else if (step === 4) {
    text = `🎬 <b>Step 4/10 — Thumbnail URL</b>\n\nSend a valid <code>https://...</code> <b>Thumbnail Image URL</b>:`;
  } else if (step === 5) {
    text = `🎬 <b>Step 5/10 — Streaming URL</b>\n\nSend a valid <code>https://...</code> <b>Video Streaming / Embed URL</b>:`;
  } else if (step === 6) {
    text = `🎬 <b>Step 6/10 — Download URL</b>\n\nSend the <b>Download URL</b> (for Premium members) or tap Skip:`;
    keyboard = {
      inline_keyboard: [
        [{ text: '⏭ Skip Download URL', callback_data: 'wiz:skip_dl' }],
        navRow,
      ],
    };
  } else if (step === 7) {
    text = `🎬 <b>Step 7/10 — Tags</b>\n\nSend comma-separated tags (e.g. <code>hd, exclusive, trending</code>) or tap Skip:`;
    keyboard = {
      inline_keyboard: [
        [{ text: '⏭ Skip Tags', callback_data: 'wiz:skip_tags' }],
        navRow,
      ],
    };
  } else if (step === 8) {
    text = `🎬 <b>Step 8/10 — Access Level</b>\n\nShould this video be <b>Free</b> or <b>Premium Only</b>?`;
    keyboard = {
      inline_keyboard: [
        [
          { text: '🆓 Free Video', callback_data: 'wiz_acc:free' },
          { text: '💎 Premium Only', callback_data: 'wiz_acc:premium' },
        ],
        navRow,
      ],
    };
  } else if (step >= 9) {
    text =
      `👁 <b>Step 9/10 — Preview Before Publishing</b>\n\n` +
      `📌 <b>Title:</b> ${escapeHtml(d.title)}\n` +
      `📝 <b>Desc:</b> ${escapeHtml((d.description || 'None').slice(0, 200))}\n` +
      `🗂️ <b>Category:</b> ${escapeHtml(d.category_name || 'Uncategorized')}\n` +
      `🖼 <b>Thumbnail:</b> ${escapeHtml(d.thumbnail_url)}\n` +
      `▶️ <b>Stream:</b> ${escapeHtml(d.streaming_url)}\n` +
      `⬇️ <b>Download:</b> ${escapeHtml(d.download_url || 'None')}\n` +
      `🏷 <b>Tags:</b> ${escapeHtml(d.tags || 'None')}\n` +
      `🔐 <b>Access:</b> ${d.access_level === 'premium' ? '💎 PREMIUM' : '🆓 FREE'}\n\n` +
      `Step 10/10: Tap <b>Confirm &amp; Publish</b> to go live!`;
    keyboard = {
      inline_keyboard: [
        [{ text: '✅ Confirm & Publish', callback_data: 'wiz:confirm' }],
        [
          { text: '⬅️ Back', callback_data: 'wiz:back' },
          { text: '❌ Cancel', callback_data: 'wiz:cancel' },
        ],
      ],
    };
  }

  if (messageId) {
    await editMsg(env, chatId, messageId, text, keyboard);
  } else {
    await sendMsg(env, chatId, text, keyboard);
  }
}

async function showBulkPostMenu(env, chatId, messageId = null) {
  const text =
    `📦 <b>Bulk &amp; Multi-Part Publisher</b>\n\n` +
    `Choose how you want to publish:\n` +
    `• <b>Multi-Part Post:</b> 1 video post with Part 1, Part 2, Part 3 buttons\n` +
    `• <b>Bulk Videos:</b> Publish up to 50 separate videos in one message`;
  const kb = {
    inline_keyboard: [
      [{ text: '🎞 Create Multi-Part Post', callback_data: 'bp:multi' }],
      [{ text: '📚 Bulk Publish Multiple Videos', callback_data: 'bp:bulk' }],
      [{ text: '🏠 Main Panel', callback_data: 'nav:panel' }],
    ],
  };
  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function showSitemapPanel(env, db, chatId, messageId = null) {
  const { data: cfgRow } = await db.selectOne('site_settings', { filters: { key: 'eq.sitemap_config' } });
  const cfg = cfgRow?.value || {};
  const list = Array.isArray(cfg.video_sitemaps) ? cfg.video_sitemaps : [];
  const text =
    `🔄 <b>Sitemap Auto-Indexer</b>\n\n` +
    `⚙️ <b>Auto-Sync (Cron):</b> ${cfg.enabled ? '✅ ENABLED' : '🚫 DISABLED'}\n` +
    `🔐 <b>Default Access:</b> ${(cfg.default_access || 'free').toUpperCase()}\n` +
    `🗂 <b>Index URL:</b> ${escapeHtml(cfg.sitemap_index_url || 'Not set')}\n` +
    `📄 <b>Video Sitemaps:</b> ${list.length} configured\n` +
    `🕒 <b>Last Sync:</b> ${formatDateShort(cfg.last_synced_at)}\n` +
    `📝 <b>Last Result:</b> ${escapeHtml(cfg.last_result || 'Never synced')}\n\n` +
    `<i>Only connect sitemaps of legally authorized 18+ content.</i>`;

  const kb = {
    inline_keyboard: [
      [{ text: '🔄 Sync Now', callback_data: 'sm:sync' }],
      [
        { text: cfg.enabled ? '🚫 Disable Auto-Sync' : '✅ Enable Auto-Sync', callback_data: 'sm:tog_en' },
        { text: cfg.default_access === 'premium' ? '🆓 Default: Free' : '💎 Default: VIP', callback_data: 'sm:tog_acc' },
      ],
      [{ text: '🔗 Set Sitemap URLs', callback_data: 'sm:set_urls' }],
      [{ text: '🏠 Main Panel', callback_data: 'nav:panel' }],
    ],
  };
  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function showRequestsPage(env, db, chatId, offset = 0, messageId = null) {
  const { data: requests } = await db.select('payment_requests', {
    select: '*,profiles!payment_requests_user_id_fkey(email,username,display_name),membership_plans(name,duration_days)',
    filters: { status: 'eq.pending' },
    order: 'created_at.asc',
    limit: 1,
    offset,
  });

  if (!requests || requests.length === 0) {
    const emptyMsg = '✅ <b>No pending payment requests!</b>';
    const kb = { inline_keyboard: [[{ text: '🏠 Back to Panel', callback_data: 'nav:panel' }]] };
    return messageId ? editMsg(env, chatId, messageId, emptyMsg, kb) : sendMsg(env, chatId, emptyMsg, kb);
  }

  const p = requests[0];
  let proofLink = p.proof_url || '';
  if (proofLink.startsWith('storage://payment-proofs/')) {
    const { data: signed } = await db.storageSignedUrl(
      'payment-proofs',
      proofLink.replace('storage://payment-proofs/', ''),
      3600
    );
    if (signed) proofLink = signed;
  }

  const text =
    `💳 <b>Pending Payment Request (#${offset + 1})</b>\n\n` +
    `👤 <b>User:</b> ${escapeHtml(p.profiles?.display_name || p.profiles?.username || 'N/A')} (${escapeHtml(p.profiles?.email || '')})\n` +
    `💎 <b>Plan:</b> ${escapeHtml(p.membership_plans?.name || 'N/A')} (${p.membership_plans?.duration_days || '?'} days)\n` +
    `💰 <b>Amount:</b> ${p.currency} ${p.expected_amount}\n` +
    `🔖 <b>Ref:</b> <code>${escapeHtml(p.transaction_reference)}</code>\n` +
    `🕒 <b>Date:</b> ${formatDateShort(p.created_at)}\n` +
    (p.user_note ? `📝 <b>Note:</b> ${escapeHtml(p.user_note)}\n` : '') +
    (proofLink ? `🖼 <a href="${escapeHtml(proofLink)}">View Proof Screenshot</a>\n` : '') +
    `\n🆔 <code>${p.id}</code>`;

  const kb = {
    inline_keyboard: [
      [
        { text: '✅ Approve', callback_data: `pay_approve:${p.id}` },
        { text: '❌ Reject', callback_data: `pay_reject:${p.id}` },
      ],
      [
        ...(offset > 0 ? [{ text: '⬅️ Prev', callback_data: `nav:requests:${offset - 1}` }] : []),
        { text: '➡️ Next', callback_data: `nav:requests:${offset + 1}` },
      ],
      [{ text: '🏠 Main Panel', callback_data: 'nav:panel' }],
    ],
  };

  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function showVideosPage(env, db, chatId, page = 0, messageId = null) {
  const limit = 5;
  const { data: videos, count } = await db.select('videos', {
    select: 'id,title,access_level,is_published,is_featured,views_count,parts',
    order: 'created_at.desc',
    limit,
    offset: page * limit,
    countExact: true,
  });

  if (!videos || videos.length === 0) {
    const kb = {
      inline_keyboard: [
        [{ text: '🎬 Add First Video', callback_data: 'nav:addvideo' }],
        [{ text: '🏠 Main Panel', callback_data: 'nav:panel' }],
      ],
    };
    const msg = '🎞️ <b>No videos found.</b>';
    return messageId ? editMsg(env, chatId, messageId, msg, kb) : sendMsg(env, chatId, msg, kb);
  }

  let text = `🎞️ <b>Videos (${count} total) — Page ${page + 1}</b>\nTap a video to edit or delete:\n\n`;
  const rows = videos.map((v, idx) => {
    const badge = `${v.access_level === 'premium' ? '💎' : '🆓'}${v.is_published ? '✅' : '🚫'}`;
    const pCount = Array.isArray(v.parts) && v.parts.length > 1 ? ` [${v.parts.length} parts]` : '';
    text += `${page * limit + idx + 1}. ${badge} <b>${escapeHtml(v.title.slice(0, 36))}</b>${pCount} (${v.views_count} views)\n`;
    return [{ text: `${badge} ${v.title.slice(0, 32)}`, callback_data: `vid_view:${v.id}` }];
  });

  const nav = [];
  if (page > 0) nav.push({ text: '⬅️ Prev', callback_data: `nav:videos:${page - 1}` });
  if ((page + 1) * limit < count) nav.push({ text: '➡️ Next', callback_data: `nav:videos:${page + 1}` });
  if (nav.length) rows.push(nav);
  rows.push([{ text: '🏠 Main Panel', callback_data: 'nav:panel' }]);

  return messageId ? editMsg(env, chatId, messageId, text, { inline_keyboard: rows }) : sendMsg(env, chatId, text, { inline_keyboard: rows });
}

async function showVideoDetail(env, db, chatId, videoId, messageId = null) {
  const { data: v } = await db.selectOne('videos', {
    select: '*,categories(name)',
    filters: { id: `eq.${videoId}` },
  });
  if (!v) return sendMsg(env, chatId, '❌ Video not found.');

  const partsCount = Array.isArray(v.parts) ? v.parts.length : 0;
  const text =
    `🎬 <b>${escapeHtml(v.title)}</b>\n\n` +
    `🆔 <code>${v.id}</code>\n` +
    `🗂️ Category: ${escapeHtml(v.categories?.name || 'Uncategorized')}\n` +
    `🔐 Access: <b>${v.access_level.toUpperCase()}</b>${partsCount > 1 ? ` | 📚 Parts: <b>${partsCount}</b>` : ''}\n` +
    `📢 Published: <b>${v.is_published ? 'Yes' : 'No'}</b> | ⭐ Featured: <b>${v.is_featured ? 'Yes' : 'No'}</b>\n` +
    `👁 Views: ${v.views_count} | ❤️ Likes: ${v.likes_count}\n` +
    `📝 ${escapeHtml((v.description || '').slice(0, 200))}`;

  const kb = {
    inline_keyboard: [
      [
        { text: v.is_published ? '🚫 Unpublish' : '✅ Publish', callback_data: `vid_tog_pub:${v.id}` },
        { text: v.access_level === 'premium' ? '🆓 Make Free' : '💎 Make Premium', callback_data: `vid_tog_acc:${v.id}` },
      ],
      [
        { text: v.is_featured ? '☆ Unfeature' : '⭐ Feature', callback_data: `vid_tog_feat:${v.id}` },
        { text: '✏️ Edit Fields', callback_data: `vid_edit:${v.id}` },
      ],
      [
        { text: '🗑 Delete Video', callback_data: `vid_del:${v.id}` },
        { text: '⬅️ Back to Videos', callback_data: 'nav:videos:0' },
      ],
    ],
  };

  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function showUsersPage(env, db, chatId, page = 0, query = '', messageId = null) {
  const limit = 6;
  const { data: users, count } = await db.select('profiles', {
    or: query ? `(email.ilike.*${query}*,username.ilike.*${query}*)` : '',
    order: 'created_at.desc',
    limit,
    offset: page * limit,
    countExact: true,
  });

  if (!users || users.length === 0) {
    const kb = { inline_keyboard: [[{ text: '🏠 Main Panel', callback_data: 'nav:panel' }]] };
    return messageId ? editMsg(env, chatId, messageId, '👥 No users found.', kb) : sendMsg(env, chatId, '👥 No users found.', kb);
  }

  let text = `👥 <b>Users (${count} total)</b>\nTap a user to manage:\n\n`;
  const rows = users.map((u) => {
    const badge = u.status !== 'active' ? '🚫' : u.role === 'premium' ? '💎' : ['admin', 'owner'].includes(u.role) ? '👑' : '👤';
    text += `${badge} ${escapeHtml(u.email)} (${u.role})\n`;
    return [{ text: `${badge} ${u.email.slice(0, 34)}`, callback_data: `usr_view:${u.id}` }];
  });

  const nav = [];
  if (page > 0) nav.push({ text: '⬅️ Prev', callback_data: `nav:users:${page - 1}` });
  if ((page + 1) * limit < count) nav.push({ text: '➡️ Next', callback_data: `nav:users:${page + 1}` });
  if (nav.length) rows.push(nav);
  rows.push([{ text: '🏠 Main Panel', callback_data: 'nav:panel' }]);

  return messageId ? editMsg(env, chatId, messageId, text, { inline_keyboard: rows }) : sendMsg(env, chatId, text, { inline_keyboard: rows });
}

async function showUserDetail(env, db, chatId, userId, messageId = null) {
  const { data: u } = await db.selectOne('profiles', { filters: { id: `eq.${userId}` } });
  if (!u) return sendMsg(env, chatId, '❌ User not found.');

  const { data: mem } = await db.selectOne('memberships', {
    filters: { user_id: `eq.${u.id}`, status: 'eq.active' },
    order: 'expires_at.desc',
  });

  const text =
    `👤 <b>User Details</b>\n\n` +
    `📧 <b>Email:</b> ${escapeHtml(u.email)}\n` +
    `🏷 <b>Username:</b> ${escapeHtml(u.username || 'N/A')}\n` +
    `🎭 <b>Role:</b> ${u.role.toUpperCase()} | <b>Status:</b> ${u.status.toUpperCase()}\n` +
    `🔞 <b>Age Verified:</b> ${u.is_age_verified ? 'Yes' : 'No'}\n` +
    `💎 <b>Active Membership:</b> ${mem ? `Until ${formatDateShort(mem.expires_at)}` : 'None'}\n` +
    `🆔 <code>${u.id}</code>`;

  const kb = {
    inline_keyboard: [
      [
        { text: '💎 Grant 30d Premium', callback_data: `usr_prem30:${u.id}` },
        { text: '⛔ Revoke Premium', callback_data: `usr_rev:${u.id}` },
      ],
      [
        u.status === 'banned'
          ? { text: '✅ Unban User', callback_data: `usr_unban:${u.id}` }
          : { text: '🚫 Ban User', callback_data: `usr_ban:${u.id}` },
        { text: '⬅️ Users List', callback_data: 'nav:users:0' },
      ],
    ],
  };
  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function showCategoriesPanel(env, db, chatId, messageId = null) {
  const { data: cats } = await db.select('categories', { order: 'sort_order.asc,name.asc' });
  let text = `🗂️ <b>Categories (${(cats || []).length})</b>\n\n`;
  for (const c of cats || []) {
    text += `• <b>${escapeHtml(c.name)}</b> (<code>${escapeHtml(c.slug)}</code>) ${c.is_premium_only ? '💎' : '🆓'} ${c.is_active ? '✅' : '🚫'}\n`;
  }
  const kb = {
    inline_keyboard: [
      [{ text: '➕ Add New Category', callback_data: 'cat:add' }],
      [{ text: '🏠 Main Panel', callback_data: 'nav:panel' }],
    ],
  };
  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function showPlansPanel(env, db, chatId, messageId = null) {
  const { data: plans } = await db.select('membership_plans', { order: 'sort_order.asc,price_amount.asc' });
  let text = `💎 <b>Membership Plans</b>\n\n`;
  const rows = [];
  for (const p of plans || []) {
    text += `• <b>${escapeHtml(p.name)}</b> — ${p.currency} ${p.price_amount} / ${p.duration_days}d [${p.is_active ? 'ACTIVE' : 'INACTIVE'}]\n`;
    rows.push([{ text: `${p.is_active ? '🚫 Deactivate' : '✅ Activate'}: ${p.name}`, callback_data: `pln_tog:${p.id}` }]);
  }
  rows.push([{ text: '➕ Add Plan', callback_data: 'pln:add' }]);
  rows.push([{ text: '🏠 Main Panel', callback_data: 'nav:panel' }]);
  return messageId ? editMsg(env, chatId, messageId, text, { inline_keyboard: rows }) : sendMsg(env, chatId, text, { inline_keyboard: rows });
}

async function showSettingsPanel(env, db, chatId, messageId = null) {
  const [{ data: siteCfg }, { data: payCfg }] = await Promise.all([
    db.selectOne('site_settings', { filters: { key: 'eq.site_config' } }),
    db.selectOne('site_settings', { filters: { key: 'eq.payment_instructions' } }),
  ]);

  const sc = siteCfg?.value || {};
  const pc = payCfg?.value || {};

  const text =
    `⚙️ <b>Website Settings</b>\n\n` +
    `🔞 Age Gate: <b>${sc.age_gate_enabled ? 'ENABLED' : 'DISABLED'}</b>\n` +
    `🛠 Maintenance Mode: <b>${sc.maintenance_mode ? 'ON' : 'OFF'}</b>\n` +
    `🏦 Payment ID / UPI: <code>${escapeHtml(pc.upi_id || 'Not set')}</code>\n` +
    `📧 Support Email: ${escapeHtml(sc.support_email || 'Not set')}`;

  const kb = {
    inline_keyboard: [
      [
        { text: sc.maintenance_mode ? '✅ Turn Maintenance OFF' : '🛠 Turn Maintenance ON', callback_data: 'set:tog_maint' },
        { text: sc.age_gate_enabled ? '🔓 Age Gate OFF' : '🔞 Age Gate ON', callback_data: 'set:tog_age' },
      ],
      [{ text: '🏦 Update UPI / Payment ID', callback_data: 'set:edit_upi' }],
      [{ text: '🏠 Main Panel', callback_data: 'nav:panel' }],
    ],
  };

  return messageId ? editMsg(env, chatId, messageId, text, kb) : sendMsg(env, chatId, text, kb);
}

async function findProfileByQuery(db, target) {
  const clean = sanitizeText(target, 160);
  if (!clean) return null;
  if (isValidUuid(clean)) {
    const { data } = await db.selectOne('profiles', { filters: { id: `eq.${clean}` } });
    return data;
  }
  const { data } = await db.selectOne('profiles', {
    or: `(email.eq.${clean},username.eq.${clean})`,
  });
  return data;
}

export function registerTelegramRoutes(router) {
  router.post('/telegram/webhook', async (request, ctx) => {
    if (!verifyTelegramWebhook(request, ctx.env)) {
      return jsonResponse({ ok: false, error: 'Unauthorized webhook' }, 403);
    }

    const update = await request.json().catch(() => null);
    if (!update) return jsonResponse({ ok: true });

    try {
      if (update.callback_query) {
        const cb = update.callback_query;
        const tgUser = cb.from;
        const role = getAdminRole(tgUser.id, ctx.env);
        if (!role) {
          await answerCb(ctx.env, cb.id, 'Unauthorized Telegram account.', true);
          return jsonResponse({ ok: true });
        }

        const chatId = cb.message.chat.id;
        const messageId = cb.message.message_id;
        const data = cb.data || '';
        const session = await getSession(ctx.db, tgUser, role);

        await answerCb(ctx.env, cb.id);

        if (data === 'nav:panel') {
          await setSession(ctx.db, tgUser.id, {});
          await editMsg(ctx.env, chatId, messageId, '🎛 <b>AVX 18+ Admin Control Panel</b>\nChoose an action:', panelKeyboard());
        } else if (data === 'nav:stats') {
          const msg = await buildStatsMessage(ctx.db);
          await editMsg(ctx.env, chatId, messageId, msg, {
            inline_keyboard: [[{ text: '🔄 Refresh', callback_data: 'nav:stats' }, { text: '🏠 Panel', callback_data: 'nav:panel' }]],
          });
        } else if (data === 'nav:addvideo') {
          const newSession = { mode: 'addvideo', step: 1, draft: {} };
          await setSession(ctx.db, tgUser.id, newSession);
          await sendWizardStep(ctx.env, ctx.db, chatId, newSession);
        } else if (data === 'nav:bulkpost') {
          await showBulkPostMenu(ctx.env, chatId, messageId);
        } else if (data === 'nav:sitemap') {
          await showSitemapPanel(ctx.env, ctx.db, chatId, messageId);
        } else if (data.startsWith('nav:videos:')) {
          const page = Number.parseInt(data.split(':')[2] || '0', 10) || 0;
          await showVideosPage(ctx.env, ctx.db, chatId, page, messageId);
        } else if (data.startsWith('nav:requests:')) {
          const offset = Number.parseInt(data.split(':')[2] || '0', 10) || 0;
          await showRequestsPage(ctx.env, ctx.db, chatId, offset, messageId);
        } else if (data === 'nav:categories') {
          await showCategoriesPanel(ctx.env, ctx.db, chatId, messageId);
        } else if (data.startsWith('nav:users:')) {
          const page = Number.parseInt(data.split(':')[2] || '0', 10) || 0;
          await showUsersPage(ctx.env, ctx.db, chatId, page, '', messageId);
        } else if (data === 'nav:plans') {
          await showPlansPanel(ctx.env, ctx.db, chatId, messageId);
        } else if (data === 'nav:settings') {
          await showSettingsPanel(ctx.env, ctx.db, chatId, messageId);
        } else if (data === 'nav:broadcast') {
          await setSession(ctx.db, tgUser.id, { mode: 'broadcast' });
          await sendMsg(ctx.env, chatId, '📢 Send your announcement in format:\n<code>Title | Message</code>\n\nOr /cancel to abort.');
        } else if (data === 'nav:logs') {
          const { data: logs } = await ctx.db.select('admin_logs', { order: 'created_at.desc', limit: 12 });
          let txt = '📜 <b>Recent Admin Logs</b>\n\n';
          for (const l of logs || []) {
            txt += `• <b>${escapeHtml(l.action)}</b> (${escapeHtml(l.actor_role)}) — ${formatDateShort(l.created_at)}\n`;
          }
          await editMsg(ctx.env, chatId, messageId, txt, {
            inline_keyboard: [[{ text: '🏠 Main Panel', callback_data: 'nav:panel' }]],
          });
        } else if (data === 'bp:multi') {
          await setSession(ctx.db, tgUser.id, { mode: 'bulk_multipart' });
          await sendMsg(
            ctx.env,
            chatId,
            `🎞 <b>Multi-Part Post</b>\n\nSend 1 message in this format:\n` +
              `<code>Video Title | Thumbnail URL | free</code>\n` +
              `<code>Part 1 | https://stream-part1</code>\n` +
              `<code>Part 2 | https://stream-part2</code>\n` +
              `<code>Part 3 | https://stream-part3</code>\n\n` +
              `<i>(Or write <code>premium</code> instead of <code>free</code>. Send /cancel to abort.)</i>`
          );
        } else if (data === 'bp:bulk') {
          await setSession(ctx.db, tgUser.id, { mode: 'bulk_videos' });
          await sendMsg(
            ctx.env,
            chatId,
            `📚 <b>Bulk Separate Videos</b>\n\nSend up to 50 lines in this format (1 video per line):\n` +
              `<code>Title 1 | Thumbnail URL 1 | Stream URL 1 | free</code>\n` +
              `<code>Title 2 | Thumbnail URL 2 | Stream URL 2 | premium</code>\n\n` +
              `Send /cancel to abort.`
          );
        } else if (data === 'sm:sync') {
          await sendMsg(ctx.env, chatId, '⏳ Syncing sitemaps, please wait...');
          const res = await runSitemapSync(ctx.db, { force: true });
          await recordAdminLog(ctx.db, {
            actorTelegramId: Number(tgUser.id),
            actorRole: `telegram_${role}`,
            action: 'telegram_sitemap_sync',
            targetType: 'sitemap',
            details: res,
          });
          await sendMsg(
            ctx.env,
            chatId,
            res.ok ? `✅ <b>Sync Complete!</b>\n${escapeHtml(res.summary)}` : `❌ ${escapeHtml(res.error || 'Sync failed')}`
          );
          await showSitemapPanel(ctx.env, ctx.db, chatId);
        } else if (data === 'sm:tog_en' || data === 'sm:tog_acc') {
          const { data: cfgRow } = await ctx.db.selectOne('site_settings', { filters: { key: 'eq.sitemap_config' } });
          const cfg = { ...(cfgRow?.value || {}) };
          if (data === 'sm:tog_en') cfg.enabled = !cfg.enabled;
          if (data === 'sm:tog_acc') cfg.default_access = cfg.default_access === 'premium' ? 'free' : 'premium';
          await ctx.db.upsert('site_settings', { key: 'sitemap_config', value: cfg, is_public: false }, 'key');
          await showSitemapPanel(ctx.env, ctx.db, chatId, messageId);
        } else if (data === 'sm:set_urls') {
          await setSession(ctx.db, tgUser.id, { mode: 'set_sitemaps' });
          await sendMsg(
            ctx.env,
            chatId,
            `🔗 Send your authorized XML Video Sitemap URLs (1 per line).\nExample:\n<code>https://yoursite.com/video-sitemap1.xml\nhttps://yoursite.com/video-sitemap2.xml</code>\n\nSend /cancel to abort.`
          );
        } else if (data === 'wiz:cancel') {
          await setSession(ctx.db, tgUser.id, {});
          await editMsg(ctx.env, chatId, messageId, '❌ Video creation cancelled.', {
            inline_keyboard: [[{ text: '🏠 Main Panel', callback_data: 'nav:panel' }]],
          });
        } else if (data === 'wiz:back' && session.mode === 'addvideo') {
          session.step = Math.max(1, (session.step || 2) - 1);
          await setSession(ctx.db, tgUser.id, session);
          await sendWizardStep(ctx.env, ctx.db, chatId, session, messageId);
        } else if (data === 'wiz:skip_desc' && session.mode === 'addvideo') {
          session.draft.description = '';
          session.step = 3;
          await setSession(ctx.db, tgUser.id, session);
          await sendWizardStep(ctx.env, ctx.db, chatId, session, messageId);
        } else if (data.startsWith('wiz_cat:') && session.mode === 'addvideo') {
          const catId = data.split(':')[1];
          if (catId === 'none') {
            session.draft.category_id = null;
            session.draft.category_name = 'Uncategorized';
          } else {
            const { data: cat } = await ctx.db.selectOne('categories', { filters: { id: `eq.${catId}` } });
            session.draft.category_id = cat?.id || null;
            session.draft.category_name = cat?.name || 'Uncategorized';
          }
          session.step = 4;
          await setSession(ctx.db, tgUser.id, session);
          await sendWizardStep(ctx.env, ctx.db, chatId, session, messageId);
        } else if (data === 'wiz:skip_dl' && session.mode === 'addvideo') {
          session.draft.download_url = '';
          session.step = 7;
          await setSession(ctx.db, tgUser.id, session);
          await sendWizardStep(ctx.env, ctx.db, chatId, session, messageId);
        } else if (data === 'wiz:skip_tags' && session.mode === 'addvideo') {
          session.draft.tags = '';
          session.step = 8;
          await setSession(ctx.db, tgUser.id, session);
          await sendWizardStep(ctx.env, ctx.db, chatId, session, messageId);
        } else if (data.startsWith('wiz_acc:') && session.mode === 'addvideo') {
          session.draft.access_level = data.split(':')[1] === 'premium' ? 'premium' : 'free';
          session.step = 9;
          await setSession(ctx.db, tgUser.id, session);
          await sendWizardStep(ctx.env, ctx.db, chatId, session, messageId);
        } else if (data === 'wiz:confirm' && session.mode === 'addvideo') {
          const d = session.draft || {};
          const { data: inserted, error } = await ctx.db.insert('videos', {
            title: d.title,
            slug: slugify(d.title, true),
            description: d.description || '',
            category_id: d.category_id || null,
            thumbnail_url: d.thumbnail_url,
            streaming_url: d.streaming_url,
            download_url: d.download_url || '',
            access_level: d.access_level === 'premium' ? 'premium' : 'free',
            is_published: true,
            parts: [],
          });
          if (error) {
            await sendMsg(ctx.env, chatId, `❌ Error saving video: ${escapeHtml(error.message)}`);
          } else {
            const vid = inserted[0];
            if (d.tags) await syncVideoTags(ctx.db, vid.id, d.tags);
            await recordAdminLog(ctx.db, {
              actorTelegramId: Number(tgUser.id),
              actorRole: `telegram_${role}`,
              action: 'telegram_add_video',
              targetType: 'video',
              targetId: vid.id,
              details: { title: vid.title, access_level: vid.access_level },
            });
            await setSession(ctx.db, tgUser.id, {});
            await editMsg(
              ctx.env,
              chatId,
              messageId,
              `✅ <b>Video Published Successfully!</b>\n\n🎬 ${escapeHtml(vid.title)}\n🆔 <code>${vid.id}</code>`,
              { inline_keyboard: [[{ text: '🎬 Add Another', callback_data: 'nav:addvideo' }, { text: '🏠 Panel', callback_data: 'nav:panel' }]] }
            );
          }
        } else if (data.startsWith('pay_approve:')) {
          const payId = data.split(':')[1];
          const { error } = await ctx.db.rpc('approve_payment_request', {
            p_payment_id: payId,
            p_reviewer_user_id: null,
            p_reviewer_tg_id: Number(tgUser.id),
            p_note: `Approved via Telegram by @${tgUser.username || tgUser.id}`,
          });
          if (error) {
            await sendMsg(ctx.env, chatId, `⚠️ ${escapeHtml(error.message)}`);
          } else {
            await editMsg(ctx.env, chatId, messageId, `✅ <b>Payment Approved &amp; Membership Activated!</b>\n🆔 <code>${payId}</code>\nApproved by @${escapeHtml(tgUser.username || String(tgUser.id))}`, {
              inline_keyboard: [[{ text: '💳 Next Pending', callback_data: 'nav:requests:0' }, { text: '🏠 Panel', callback_data: 'nav:panel' }]],
            });
          }
        } else if (data.startsWith('pay_reject:')) {
          const payId = data.split(':')[1];
          const { error } = await ctx.db.rpc('reject_payment_request', {
            p_payment_id: payId,
            p_reviewer_user_id: null,
            p_reviewer_tg_id: Number(tgUser.id),
            p_reason: `Rejected via Telegram by @${tgUser.username || tgUser.id}`,
          });
          if (error) {
            await sendMsg(ctx.env, chatId, `⚠️ ${escapeHtml(error.message)}`);
          } else {
            await editMsg(ctx.env, chatId, messageId, `❌ <b>Payment Rejected</b>\n🆔 <code>${payId}</code>`, {
              inline_keyboard: [[{ text: '💳 Next Pending', callback_data: 'nav:requests:0' }, { text: '🏠 Panel', callback_data: 'nav:panel' }]],
            });
          }
        } else if (data.startsWith('vid_view:')) {
          await showVideoDetail(ctx.env, ctx.db, chatId, data.split(':')[1], messageId);
        } else if (data.startsWith('vid_tog_pub:')) {
          const vidId = data.split(':')[1];
          const { data: v } = await ctx.db.selectOne('videos', { filters: { id: `eq.${vidId}` } });
          if (v) {
            await ctx.db.update('videos', { id: `eq.${vidId}` }, { is_published: !v.is_published });
            await showVideoDetail(ctx.env, ctx.db, chatId, vidId, messageId);
          }
        } else if (data.startsWith('vid_tog_acc:')) {
          const vidId = data.split(':')[1];
          const { data: v } = await ctx.db.selectOne('videos', { filters: { id: `eq.${vidId}` } });
          if (v) {
            await ctx.db.update('videos', { id: `eq.${vidId}` }, { access_level: v.access_level === 'premium' ? 'free' : 'premium' });
            await showVideoDetail(ctx.env, ctx.db, chatId, vidId, messageId);
          }
        } else if (data.startsWith('vid_tog_feat:')) {
          const vidId = data.split(':')[1];
          const { data: v } = await ctx.db.selectOne('videos', { filters: { id: `eq.${vidId}` } });
          if (v) {
            await ctx.db.update('videos', { id: `eq.${vidId}` }, { is_featured: !v.is_featured });
            await showVideoDetail(ctx.env, ctx.db, chatId, vidId, messageId);
          }
        } else if (data.startsWith('vid_edit:')) {
          const vidId = data.split(':')[1];
          await editMsg(ctx.env, chatId, messageId, `✏️ <b>Edit Video Field</b>\nChoose which field to update:`, {
            inline_keyboard: [
              [
                { text: 'Title', callback_data: `vef:title:${vidId}` },
                { text: 'Description', callback_data: `vef:description:${vidId}` },
              ],
              [
                { text: 'Thumbnail URL', callback_data: `vef:thumbnail_url:${vidId}` },
                { text: 'Streaming URL', callback_data: `vef:streaming_url:${vidId}` },
              ],
              [
                { text: 'Download URL', callback_data: `vef:download_url:${vidId}` },
                { text: '⬅️ Back', callback_data: `vid_view:${vidId}` },
              ],
            ],
          });
        } else if (data.startsWith('vef:')) {
          const [, field, vidId] = data.split(':');
          await setSession(ctx.db, tgUser.id, { mode: 'edit_video_field', video_id: vidId, field });
          await sendMsg(ctx.env, chatId, `✏️ Send the new value for <b>${escapeHtml(field)}</b> (or /cancel):`);
        } else if (data.startsWith('vid_del:')) {
          const vidId = data.split(':')[1];
          await editMsg(ctx.env, chatId, messageId, `⚠️ Are you sure you want to permanently delete this video?`, {
            inline_keyboard: [
              [
                { text: '🗑 Yes, Delete', callback_data: `vid_del_yes:${vidId}` },
                { text: '❌ Cancel', callback_data: `vid_view:${vidId}` },
              ],
            ],
          });
        } else if (data.startsWith('vid_del_yes:')) {
          const vidId = data.split(':')[1];
          await ctx.db.remove('videos', { id: `eq.${vidId}` });
          await recordAdminLog(ctx.db, {
            actorTelegramId: Number(tgUser.id),
            actorRole: `telegram_${role}`,
            action: 'telegram_delete_video',
            targetType: 'video',
            targetId: vidId,
          });
          await showVideosPage(ctx.env, ctx.db, chatId, 0, messageId);
        } else if (data.startsWith('usr_view:')) {
          await showUserDetail(ctx.env, ctx.db, chatId, data.split(':')[1], messageId);
        } else if (data.startsWith('usr_ban:')) {
          const uid = data.split(':')[1];
          await ctx.db.update('profiles', { id: `eq.${uid}` }, { status: 'banned', ban_reason: 'Banned via Telegram admin' });
          await recordAdminLog(ctx.db, { actorTelegramId: Number(tgUser.id), actorRole: `telegram_${role}`, action: 'ban_user', targetType: 'profile', targetId: uid });
          await showUserDetail(ctx.env, ctx.db, chatId, uid, messageId);
        } else if (data.startsWith('usr_unban:')) {
          const uid = data.split(':')[1];
          await ctx.db.update('profiles', { id: `eq.${uid}` }, { status: 'active', ban_reason: null });
          await recordAdminLog(ctx.db, { actorTelegramId: Number(tgUser.id), actorRole: `telegram_${role}`, action: 'unban_user', targetType: 'profile', targetId: uid });
          await showUserDetail(ctx.env, ctx.db, chatId, uid, messageId);
        } else if (data.startsWith('usr_prem30:')) {
          const uid = data.split(':')[1];
          const exp = new Date(Date.now() + 30 * 86400_000).toISOString();
          await ctx.db.update('memberships', { user_id: `eq.${uid}`, status: 'eq.active' }, { status: 'expired' });
          await ctx.db.insert('memberships', { user_id: uid, status: 'active', starts_at: new Date().toISOString(), expires_at: exp, notes: 'Granted 30d via Telegram' });
          await ctx.db.update('profiles', { id: `eq.${uid}`, role: 'eq.user' }, { role: 'premium' });
          await recordAdminLog(ctx.db, { actorTelegramId: Number(tgUser.id), actorRole: `telegram_${role}`, action: 'grant_premium', targetType: 'profile', targetId: uid, details: { days: 30 } });
          await showUserDetail(ctx.env, ctx.db, chatId, uid, messageId);
        } else if (data.startsWith('usr_rev:')) {
          const uid = data.split(':')[1];
          await ctx.db.update('memberships', { user_id: `eq.${uid}`, status: 'eq.active' }, { status: 'revoked' });
          await ctx.db.update('profiles', { id: `eq.${uid}`, role: 'eq.premium' }, { role: 'user' });
          await showUserDetail(ctx.env, ctx.db, chatId, uid, messageId);
        } else if (data === 'cat:add') {
          await setSession(ctx.db, tgUser.id, { mode: 'add_category' });
          await sendMsg(ctx.env, chatId, '🗂️ Send the new category name (e.g. <code>Exclusive Originals</code>), or /cancel:');
        } else if (data === 'pln:add') {
          await setSession(ctx.db, tgUser.id, { mode: 'add_plan' });
          await sendMsg(ctx.env, chatId, '💎 Send plan in format:\n<code>Plan Name | Price | Currency | Days | Description</code>\nExample: <code>Monthly VIP | 299 | INR | 30 | Full 4K access</code>');
        } else if (data.startsWith('pln_tog:')) {
          const pid = data.split(':')[1];
          const { data: p } = await ctx.db.selectOne('membership_plans', { filters: { id: `eq.${pid}` } });
          if (p) {
            await ctx.db.update('membership_plans', { id: `eq.${pid}` }, { is_active: !p.is_active });
            await showPlansPanel(ctx.env, ctx.db, chatId, messageId);
          }
        } else if (data === 'set:tog_maint' || data === 'set:tog_age') {
          const { data: scRow } = await ctx.db.selectOne('site_settings', { filters: { key: 'eq.site_config' } });
          const val = { ...(scRow?.value || {}) };
          if (data === 'set:tog_maint') val.maintenance_mode = !val.maintenance_mode;
          if (data === 'set:tog_age') val.age_gate_enabled = !val.age_gate_enabled;
          await ctx.db.upsert('site_settings', { key: 'site_config', value: val, is_public: true }, 'key');
          await showSettingsPanel(ctx.env, ctx.db, chatId, messageId);
        } else if (data === 'set:edit_upi') {
          await setSession(ctx.db, tgUser.id, { mode: 'edit_upi' });
          await sendMsg(ctx.env, chatId, '🏦 Send the new <b>UPI / Payment ID</b> to display on the checkout page (or /cancel):');
        }

        return jsonResponse({ ok: true });
      }

      if (update.message) {
        const msg = update.message;
        const tgUser = msg.from;
        const chatId = msg.chat.id;
        const text = (msg.text || '').trim();

        const role = getAdminRole(tgUser.id, ctx.env);
        if (!role) {
          await sendMsg(
            ctx.env,
            chatId,
            `⛔ <b>Access Denied.</b>\nYour Telegram ID is <code>${tgUser.id}</code>. Only configured Owner/Admin IDs can control AVX 18+.`
          );
          return jsonResponse({ ok: true });
        }

        const session = await getSession(ctx.db, tgUser, role);

        if (text === '/cancel') {
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, '❌ Operation cancelled.', panelKeyboard());
          return jsonResponse({ ok: true });
        }

        if (text.startsWith('/')) {
          const [cmdRaw, ...rest] = text.split(/\s+/);
          const cmd = cmdRaw.toLowerCase().split('@')[0];
          const argStr = rest.join(' ').trim();

          if (cmd !== '/addvideo') await setSession(ctx.db, tgUser.id, {});

          if (cmd === '/start' || cmd === '/panel') {
            await sendMsg(
              ctx.env,
              chatId,
              `🔥 <b>Welcome to AVX 18+ Control Bot</b>\nRole: <b>${role.toUpperCase()}</b> | Telegram ID: <code>${tgUser.id}</code>\n\nSelect an option below:`,
              panelKeyboard()
            );
          } else if (cmd === '/help') {
            await sendMsg(ctx.env, chatId, helpText());
          } else if (cmd === '/stats') {
            await sendMsg(ctx.env, chatId, await buildStatsMessage(ctx.db), panelKeyboard());
          } else if (cmd === '/addvideo') {
            const newSess = { mode: 'addvideo', step: 1, draft: {} };
            await setSession(ctx.db, tgUser.id, newSess);
            await sendWizardStep(ctx.env, ctx.db, chatId, newSess);
          } else if (cmd === '/bulkpost') {
            await showBulkPostMenu(ctx.env, chatId);
          } else if (cmd === '/syncsitemap') {
            await showSitemapPanel(ctx.env, ctx.db, chatId);
          } else if (cmd === '/videos') {
            await showVideosPage(ctx.env, ctx.db, chatId, 0);
          } else if (cmd === '/editvideo') {
            if (!argStr || !isValidUuid(argStr)) {
              await sendMsg(ctx.env, chatId, 'Usage: <code>/editvideo &lt;video_uuid&gt;</code> — or use /videos and tap a video.');
            } else {
              await showVideoDetail(ctx.env, ctx.db, chatId, argStr);
            }
          } else if (cmd === '/deletevideo') {
            if (!argStr || !isValidUuid(argStr)) {
              await sendMsg(ctx.env, chatId, 'Usage: <code>/deletevideo &lt;video_uuid&gt;</code>');
            } else {
              await sendMsg(ctx.env, chatId, `⚠️ Confirm deleting video <code>${argStr}</code>?`, {
                inline_keyboard: [[{ text: '🗑 Yes, Delete', callback_data: `vid_del_yes:${argStr}` }, { text: '❌ Cancel', callback_data: 'nav:panel' }]],
              });
            }
          } else if (cmd === '/categories') {
            await showCategoriesPanel(ctx.env, ctx.db, chatId);
          } else if (cmd === '/users') {
            await showUsersPage(ctx.env, ctx.db, chatId, 0, argStr);
          } else if (cmd === '/premium') {
            const [target, daysRaw] = rest;
            if (!target) {
              await sendMsg(ctx.env, chatId, 'Usage: <code>/premium &lt;email_or_username_or_uuid&gt; [days=30]</code>');
            } else {
              const prof = await findProfileByQuery(ctx.db, target);
              if (!prof) {
                await sendMsg(ctx.env, chatId, '❌ User not found.');
              } else {
                const days = Math.max(1, Number.parseInt(daysRaw || '30', 10) || 30);
                const exp = new Date(Date.now() + days * 86400_000).toISOString();
                await ctx.db.update('memberships', { user_id: `eq.${prof.id}`, status: 'eq.active' }, { status: 'expired' });
                await ctx.db.insert('memberships', { user_id: prof.id, status: 'active', starts_at: new Date().toISOString(), expires_at: exp, notes: `Granted via /premium (${days}d)` });
                if (prof.role === 'user') await ctx.db.update('profiles', { id: `eq.${prof.id}` }, { role: 'premium' });
                await sendMsg(ctx.env, chatId, `💎 Granted <b>${days} days</b> Premium to ${escapeHtml(prof.email)} (until ${formatDateShort(exp)}).`);
              }
            }
          } else if (cmd === '/ban') {
            const target = rest[0];
            const reason = rest.slice(1).join(' ') || 'Banned by Telegram admin';
            if (!target) {
              await sendMsg(ctx.env, chatId, 'Usage: <code>/ban &lt;email_or_uuid&gt; [reason]</code>');
            } else {
              const prof = await findProfileByQuery(ctx.db, target);
              if (!prof) await sendMsg(ctx.env, chatId, '❌ User not found.');
              else {
                await ctx.db.update('profiles', { id: `eq.${prof.id}` }, { status: 'banned', ban_reason: reason });
                await sendMsg(ctx.env, chatId, `🚫 Banned ${escapeHtml(prof.email)}.`);
              }
            }
          } else if (cmd === '/unban') {
            const target = rest[0];
            if (!target) await sendMsg(ctx.env, chatId, 'Usage: <code>/unban &lt;email_or_uuid&gt;</code>');
            else {
              const prof = await findProfileByQuery(ctx.db, target);
              if (!prof) await sendMsg(ctx.env, chatId, '❌ User not found.');
              else {
                await ctx.db.update('profiles', { id: `eq.${prof.id}` }, { status: 'active', ban_reason: null });
                await sendMsg(ctx.env, chatId, `✅ Unbanned ${escapeHtml(prof.email)}.`);
              }
            }
          } else if (cmd === '/requests') {
            await showRequestsPage(ctx.env, ctx.db, chatId, 0);
          } else if (cmd === '/approve') {
            if (!isValidUuid(argStr)) await sendMsg(ctx.env, chatId, 'Usage: <code>/approve &lt;payment_uuid&gt;</code>');
            else {
              const { error } = await ctx.db.rpc('approve_payment_request', {
                p_payment_id: argStr,
                p_reviewer_user_id: null,
                p_reviewer_tg_id: Number(tgUser.id),
                p_note: 'Approved via /approve command',
              });
              await sendMsg(ctx.env, chatId, error ? `❌ ${escapeHtml(error.message)}` : `✅ Payment <code>${argStr}</code> approved!`);
            }
          } else if (cmd === '/reject') {
            const payId = rest[0];
            const reason = rest.slice(1).join(' ') || 'Verification failed';
            if (!isValidUuid(payId)) await sendMsg(ctx.env, chatId, 'Usage: <code>/reject &lt;payment_uuid&gt; [reason]</code>');
            else {
              const { error } = await ctx.db.rpc('reject_payment_request', {
                p_payment_id: payId,
                p_reviewer_user_id: null,
                p_reviewer_tg_id: Number(tgUser.id),
                p_reason: reason,
              });
              await sendMsg(ctx.env, chatId, error ? `❌ ${escapeHtml(error.message)}` : `❌ Payment <code>${payId}</code> rejected.`);
            }
          } else if (cmd === '/plans') {
            await showPlansPanel(ctx.env, ctx.db, chatId);
          } else if (cmd === '/broadcast') {
            if (!argStr.includes('|')) {
              await setSession(ctx.db, tgUser.id, { mode: 'broadcast' });
              await sendMsg(ctx.env, chatId, '📢 Send announcement as: <code>Title | Message</code>');
            } else {
              const [title, ...msgParts] = argStr.split('|');
              await ctx.db.insert('announcements', { title: sanitizeText(title, 120), message: sanitizeText(msgParts.join('|'), 1000), type: 'info', is_active: true });
              await sendMsg(ctx.env, chatId, '📢 Announcement published on the website!');
            }
          } else if (cmd === '/settings') {
            await showSettingsPanel(ctx.env, ctx.db, chatId);
          } else if (cmd === '/logs') {
            const { data: logs } = await ctx.db.select('admin_logs', { order: 'created_at.desc', limit: 15 });
            let txt = '📜 <b>Latest Admin Logs</b>\n\n';
            for (const l of logs || []) txt += `• <b>${escapeHtml(l.action)}</b> — ${formatDateShort(l.created_at)}\n`;
            await sendMsg(ctx.env, chatId, txt);
          } else {
            await sendMsg(ctx.env, chatId, '❓ Unknown command. Tap /help or /panel.');
          }
          return jsonResponse({ ok: true });
        }

        if (session.mode === 'addvideo') {
          const step = session.step || 1;
          if (step === 1) {
            if (text.length < 2) {
              await sendMsg(ctx.env, chatId, '⚠️ Title must be at least 2 characters.');
            } else {
              session.draft.title = sanitizeText(text, 180);
              session.step = 2;
              await setSession(ctx.db, tgUser.id, session);
              await sendWizardStep(ctx.env, ctx.db, chatId, session);
            }
          } else if (step === 2) {
            session.draft.description = sanitizeText(text, 3000);
            session.step = 3;
            await setSession(ctx.db, tgUser.id, session);
            await sendWizardStep(ctx.env, ctx.db, chatId, session);
          } else if (step === 4) {
            if (!isValidHttpUrl(text)) {
              await sendMsg(ctx.env, chatId, '⚠️ Please send a valid <code>https://...</code> Thumbnail URL.');
            } else {
              session.draft.thumbnail_url = text;
              session.step = 5;
              await setSession(ctx.db, tgUser.id, session);
              await sendWizardStep(ctx.env, ctx.db, chatId, session);
            }
          } else if (step === 5) {
            if (!isValidHttpUrl(text)) {
              await sendMsg(ctx.env, chatId, '⚠️ Please send a valid <code>https://...</code> Streaming URL.');
            } else {
              session.draft.streaming_url = text;
              session.step = 6;
              await setSession(ctx.db, tgUser.id, session);
              await sendWizardStep(ctx.env, ctx.db, chatId, session);
            }
          } else if (step === 6) {
            if (!isValidHttpUrl(text)) {
              await sendMsg(ctx.env, chatId, '⚠️ Please send a valid <code>https://...</code> Download URL or tap Skip.');
            } else {
              session.draft.download_url = text;
              session.step = 7;
              await setSession(ctx.db, tgUser.id, session);
              await sendWizardStep(ctx.env, ctx.db, chatId, session);
            }
          } else if (step === 7) {
            session.draft.tags = sanitizeText(text, 300);
            session.step = 8;
            await setSession(ctx.db, tgUser.id, session);
            await sendWizardStep(ctx.env, ctx.db, chatId, session);
          }
        } else if (session.mode === 'bulk_multipart') {
          const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (lines.length < 2) {
            await sendMsg(ctx.env, chatId, '⚠️ Send header line + at least 1 Part URL line.');
            return jsonResponse({ ok: true });
          }
          const [titleRaw, thumbRaw, accRaw = 'free'] = lines[0].split('|').map((s) => s.trim());
          if (!titleRaw || !isValidHttpUrl(thumbRaw)) {
            await sendMsg(ctx.env, chatId, '⚠️ First line must be: <code>Title | https://thumb.jpg | free</code>');
            return jsonResponse({ ok: true });
          }
          const parts = parseVideoParts(lines.slice(1).join('\n'));
          if (parts.length === 0) {
            await sendMsg(ctx.env, chatId, '⚠️ No valid Part URLs found.');
            return jsonResponse({ ok: true });
          }
          const { data: ins, error } = await ctx.db.insert('videos', {
            title: sanitizeText(titleRaw, 180),
            slug: slugify(titleRaw, true),
            description: '',
            thumbnail_url: sanitizeText(thumbRaw, 800),
            streaming_url: parts[0].streaming_url,
            download_url: parts[0].download_url || '',
            access_level: accRaw.toLowerCase() === 'premium' ? 'premium' : 'free',
            is_published: true,
            parts,
          });
          if (error) {
            await sendMsg(ctx.env, chatId, `❌ ${escapeHtml(error.message)}`);
          } else {
            await setSession(ctx.db, tgUser.id, {});
            await sendMsg(
              ctx.env,
              chatId,
              `✅ <b>Multi-Part Post Published!</b>\n🎬 ${escapeHtml(ins[0].title)}\n📚 Parts: <b>${parts.length}</b>`,
              panelKeyboard()
            );
          }
        } else if (session.mode === 'bulk_videos') {
          const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 50);
          const payloads = [];
          for (const line of lines) {
            const segs = line.split('|').map((s) => s.trim());
            if (segs.length < 3) continue;
            const [t, th, st, ac = 'free'] = segs;
            if (t && isValidHttpUrl(th) && isValidHttpUrl(st)) {
              payloads.push({
                title: sanitizeText(t, 180),
                slug: slugify(t, true),
                description: '',
                thumbnail_url: sanitizeText(th, 800),
                streaming_url: sanitizeText(st, 1000),
                download_url: '',
                access_level: ac.toLowerCase() === 'premium' ? 'premium' : 'free',
                is_published: true,
                parts: [],
              });
            }
          }
          if (payloads.length === 0) {
            await sendMsg(ctx.env, chatId, '⚠️ No valid lines found. Use: <code>Title | Thumb URL | Stream URL | free</code>');
          } else {
            const { data: ins, error } = await ctx.db.insert('videos', payloads);
            if (error) await sendMsg(ctx.env, chatId, `❌ ${escapeHtml(error.message)}`);
            else {
              await setSession(ctx.db, tgUser.id, {});
              await sendMsg(ctx.env, chatId, `✅ Bulk published <b>${(ins || []).length}</b> videos!`, panelKeyboard());
            }
          }
        } else if (session.mode === 'set_sitemaps') {
          const urls = text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((u) => isValidHttpUrl(u));
          if (urls.length === 0) {
            await sendMsg(ctx.env, chatId, '⚠️ Send at least 1 valid <code>https://...</code> XML sitemap URL.');
            return jsonResponse({ ok: true });
          }
          const { data: cfgRow } = await ctx.db.selectOne('site_settings', { filters: { key: 'eq.sitemap_config' } });
          const cfg = { ...(cfgRow?.value || {}), video_sitemaps: urls };
          await ctx.db.upsert('site_settings', { key: 'sitemap_config', value: cfg, is_public: false }, 'key');
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, `✅ Saved <b>${urls.length}</b> sitemap URLs!`);
          await showSitemapPanel(ctx.env, ctx.db, chatId);
        } else if (session.mode === 'edit_video_field') {
          const { video_id: vidId, field } = session;
          if (['thumbnail_url', 'streaming_url'].includes(field) && !isValidHttpUrl(text)) {
            await sendMsg(ctx.env, chatId, '⚠️ Please send a valid http(s) URL.');
            return jsonResponse({ ok: true });
          }
          await ctx.db.update('videos', { id: `eq.${vidId}` }, { [field]: sanitizeText(text, 1500) });
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, `✅ Updated <b>${escapeHtml(field)}</b>!`);
          await showVideoDetail(ctx.env, ctx.db, chatId, vidId);
        } else if (session.mode === 'add_category') {
          const name = sanitizeText(text, 80);
          await ctx.db.insert('categories', { name, slug: slugify(name, false), is_active: true });
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, `✅ Category <b>${escapeHtml(name)}</b> created!`);
          await showCategoriesPanel(ctx.env, ctx.db, chatId);
        } else if (session.mode === 'add_plan') {
          const parts = text.split('|').map((s) => s.trim());
          if (parts.length < 4) {
            await sendMsg(ctx.env, chatId, '⚠️ Format: <code>Name | Price | Currency | Days | Description</code>');
            return jsonResponse({ ok: true });
          }
          const [name, priceStr, currency, daysStr, desc = ''] = parts;
          const price = Number.parseFloat(priceStr);
          const days = Number.parseInt(daysStr, 10);
          if (!name || !Number.isFinite(price) || !Number.isFinite(days) || days <= 0) {
            await sendMsg(ctx.env, chatId, '⚠️ Invalid price or days.');
            return jsonResponse({ ok: true });
          }
          await ctx.db.insert('membership_plans', {
            name: sanitizeText(name, 80),
            slug: slugify(name, true),
            price_amount: price,
            currency: sanitizeText(currency || 'INR', 10).toUpperCase(),
            duration_days: days,
            description: sanitizeText(desc, 400),
            benefits: ['Full Premium Video Access', 'Exclusive Categories', 'Priority Downloads'],
            is_active: true,
          });
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, `✅ Plan <b>${escapeHtml(name)}</b> created!`);
          await showPlansPanel(ctx.env, ctx.db, chatId);
        } else if (session.mode === 'broadcast') {
          const [title, ...rest] = text.includes('|') ? text.split('|') : ['Announcement', text];
          await ctx.db.insert('announcements', {
            title: sanitizeText(title, 120),
            message: sanitizeText(rest.join('|'), 1000),
            type: 'info',
            is_active: true,
          });
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, '📢 Announcement published live on the site!', panelKeyboard());
        } else if (session.mode === 'edit_upi') {
          const { data: row } = await ctx.db.selectOne('site_settings', { filters: { key: 'eq.payment_instructions' } });
          const val = { ...(row?.value || {}), upi_id: sanitizeText(text, 160) };
          await ctx.db.upsert('site_settings', { key: 'payment_instructions', value: val, is_public: true }, 'key');
          await setSession(ctx.db, tgUser.id, {});
          await sendMsg(ctx.env, chatId, `✅ Updated Payment ID to <code>${escapeHtml(val.upi_id)}</code>!`);
          await showSettingsPanel(ctx.env, ctx.db, chatId);
        } else {
          await sendMsg(ctx.env, chatId, 'Tap /panel to open the admin control menu.', panelKeyboard());
        }
      }
    } catch (err) {
      console.error('Telegram webhook error:', err);
    }

    return jsonResponse({ ok: true });
  });
}
