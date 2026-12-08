import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

type ChannelDeliveryStatus = 'sent' | 'not_configured' | 'failed';

interface NotifyOrderItemInput {
  gameName: string;
  packageLabel: string;
  quantity: number;
  uid: string;
  zoneOrServer?: string;
}

interface NotifyOrderPayload {
  orderId: string;
  createdAt: string;
  items: NotifyOrderItemInput[];
  paymentMethodName: string;
  subtotal: number;
  discount: number;
  total: number;
  promoCodeApplied?: string;
}

interface ChannelDispatchResult {
  facebook: ChannelDeliveryStatus;
  discord: ChannelDeliveryStatus;
  telegram: ChannelDeliveryStatus;
}

const PORT = Number(process.env.PORT) || 3000;
const REQUEST_TIMEOUT_MS = 8000;

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function readBoundedString(
  raw: unknown,
  maxLength: number,
  required = true
): string | null {
  if (typeof raw !== 'string') {
    return required ? null : '';
  }
  const cleaned = stripControlChars(raw);
  if (required && cleaned.length === 0) {
    return null;
  }
  if (cleaned.length > maxLength) {
    return null;
  }
  return cleaned;
}

function readBoundedNumber(raw: unknown, max: number): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return null;
  }
  if (raw < 0 || raw > max) {
    return null;
  }
  return Math.round(raw * 100) / 100;
}

function parseOrderPayload(body: unknown): NotifyOrderPayload | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }
  const data = body as Record<string, unknown>;

  const orderId = readBoundedString(data.orderId, 40, true);
  if (!orderId || !/^[A-Za-z0-9_-]{3,40}$/.test(orderId)) {
    return null;
  }

  const createdAt = readBoundedString(data.createdAt, 64, true);
  const paymentMethodName = readBoundedString(data.paymentMethodName, 64, true);
  if (!createdAt || !paymentMethodName) {
    return null;
  }

  const subtotal = readBoundedNumber(data.subtotal, 1_000_000);
  const discount = readBoundedNumber(data.discount, 1_000_000);
  const total = readBoundedNumber(data.total, 1_000_000);
  if (subtotal === null || discount === null || total === null) {
    return null;
  }

  let promoCodeApplied: string | undefined;
  if (data.promoCodeApplied !== undefined && data.promoCodeApplied !== null) {
    const promo = readBoundedString(data.promoCodeApplied, 32, false);
    if (promo === null || (promo.length > 0 && !/^[A-Za-z0-9_-]{1,32}$/.test(promo))) {
      return null;
    }
    if (promo.length > 0) {
      promoCodeApplied = promo;
    }
  }

  if (!Array.isArray(data.items) || data.items.length === 0 || data.items.length > 30) {
    return null;
  }

  const items: NotifyOrderItemInput[] = [];
  for (const rawItem of data.items) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      return null;
    }
    const item = rawItem as Record<string, unknown>;
    const gameName = readBoundedString(item.gameName, 80, true);
    const packageLabel = readBoundedString(item.packageLabel, 120, true);
    const uid = readBoundedString(item.uid, 80, true);
    const zoneOrServerRaw = readBoundedString(item.zoneOrServer, 60, false);

    if (
      !gameName ||
      !packageLabel ||
      !uid ||
      zoneOrServerRaw === null ||
      typeof item.quantity !== 'number' ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      return null;
    }

    items.push({
      gameName,
      packageLabel,
      quantity: item.quantity,
      uid,
      zoneOrServer: zoneOrServerRaw || undefined,
    });
  }

  return {
    orderId,
    createdAt,
    items,
    paymentMethodName,
    subtotal,
    discount,
    total,
    promoCodeApplied,
  };
}

function formatThaiBaht(amount: number): string {
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return `฿${amount.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimals ? 1 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatNotificationText(order: NotifyOrderPayload): string {
  const itemLines = order.items.map((item) => {
    const serverText = item.zoneOrServer ? ` / ${item.zoneOrServer}` : '';
    return `• ${item.gameName} — ${item.packageLabel} × ${item.quantity} (UID: ${item.uid}${serverText})`;
  });

  const lines = [
    `[แจ้งคำสั่งซื้อ PLAYCRED]`,
    `เลขที่ออเดอร์: ${order.orderId}`,
    `วันเวลา: ${order.createdAt}`,
    `รายการเติมเกม:`,
    ...itemLines,
    `ช่องทางชำระเงิน: ${order.paymentMethodName}`,
    `ยอดรวม: ${formatThaiBaht(order.subtotal)}`,
  ];

  if (order.discount > 0) {
    const promoSuffix = order.promoCodeApplied ? ` (${order.promoCodeApplied})` : '';
    lines.push(`ส่วนลด: -${formatThaiBaht(order.discount)}${promoSuffix}`);
  }

  lines.push(`ยอดชำระสุทธิ: ${formatThaiBaht(order.total)}`);
  return lines.join('\n').slice(0, 1900);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function sendFacebookPageNotification(
  messageText: string
): Promise<ChannelDeliveryStatus> {
  const pageToken = process.env.FB_PAGE_ACCESS_TOKEN?.trim() ?? '';
  const recipientPsid = process.env.FB_RECIPIENT_PSID?.trim() ?? '';

  if (!pageToken || !recipientPsid) {
    return 'not_configured';
  }

  if (!/^[0-9]{5,32}$/.test(recipientPsid)) {
    return 'failed';
  }

  try {
    const response = await fetchWithTimeout(
      'https://graph.facebook.com/v21.0/me/messages',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pageToken}`,
        },
        body: JSON.stringify({
          recipient: { id: recipientPsid },
          messaging_type: 'UPDATE',
          message: { text: messageText },
        }),
      }
    );
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

function isAllowedDiscordWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    const allowedHosts = new Set(['discord.com', 'discordapp.com']);
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
      return false;
    }
    return parsed.pathname.startsWith('/api/webhooks/');
  } catch {
    return false;
  }
}

async function sendDiscordNotification(
  order: NotifyOrderPayload,
  messageText: string
): Promise<ChannelDeliveryStatus> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim() ?? '';
  if (!webhookUrl) {
    return 'not_configured';
  }

  if (!isAllowedDiscordWebhookUrl(webhookUrl)) {
    return 'failed';
  }

  try {
    const response = await fetchWithTimeout(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: `คำสั่งซื้อใหม่ ${order.orderId}`,
            description: messageText,
            color: 0x2563eb,
          },
        ],
      }),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

async function sendTelegramNotification(
  messageText: string
): Promise<ChannelDeliveryStatus> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? '';

  if (!botToken || !chatId) {
    return 'not_configured';
  }

  if (
    !/^[0-9]{5,16}:[A-Za-z0-9_-]{20,80}$/.test(botToken) ||
    !/^(-?[0-9]{4,24}|@[A-Za-z0-9_]{5,32})$/.test(chatId)
  ) {
    return 'failed';
  }

  try {
    const response = await fetchWithTimeout(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: messageText,
          disable_web_page_preview: true,
        }),
      }
    );
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

interface SeoGameEntry {
  slug: string;
  name: string;
  currencyName: string;
  description: string;
  imagePath: string;
}

const SEO_GAMES: SeoGameEntry[] = [
  {
    slug: 'free-fire',
    name: 'Free Fire',
    currencyName: 'เพชร (Diamonds)',
    description:
      'เติมเพชร Free Fire เซิร์ฟเวอร์ไทยด้วย Player ID ไม่ต้องใช้รหัสผ่าน เพชรเข้าเกมทันทีภายใน 30 วินาที',
    imagePath: '/assets/aistudio/__________2026-12-07_210026_1656f4b2.png',
  },
  {
    slug: 'rov',
    name: 'RoV (Arena of Valor)',
    currencyName: 'คูปอง (Coupons)',
    description:
      'เติมคูปอง RoV เซิร์ฟเวอร์ไทยด้วย Open ID ตัวเลข 14–16 หลัก ไม่ต้องใช้รหัสผ่าน คูปองเข้าบัญชีภายใน 30 วินาที',
    imagePath: '/assets/aistudio/__________2026-12-07_210421_31334d8e.png',
  },
  {
    slug: 'roblox',
    name: 'Roblox',
    currencyName: 'Robux',
    description:
      'เติม Robux เข้าบัญชี Roblox สำหรับไอดีอายุ 5–15 ปีขึ้นไป ต้องเปิด 2-Step Verification และยืนยันอีเมลก่อนสั่งซื้อ',
    imagePath: '/assets/aistudio/__________2026-12-07_205022_34fa570d.png',
  },
  {
    slug: 'valorant',
    name: 'VALORANT (TH)',
    currencyName: 'Valorant Points (VP)',
    description:
      'เติม Valorant Points (VP) เฉพาะไอดีเซิร์ฟเวอร์ไทย (TH) โปรดคัดลอก Riot ID แบบตัวพิมพ์เล็ก-ใหญ่ให้ตรงทุกตัวอักษร',
    imagePath: '/assets/aistudio/image_51885827.png',
  },
  {
    slug: 'genshin-impact',
    name: 'Genshin Impact',
    currencyName: 'Genesis Crystals & Chronal Nexus',
    description:
      'เติม Genesis Crystals, Chronal Nexus และพรแห่งดวงจันทร์ ผ่าน UID พร้อมรองรับโบนัสคูณสองรอบแรกตามสิทธิ์ในเกม',
    imagePath: '/assets/aistudio/5d2ba4371115d26de4c574b28311aed8_3908500551050520494_8926d600.jpeg',
  },
  {
    slug: 'pubg-mobile',
    name: 'PUBG Mobile',
    currencyName: 'Unknown Cash (UC)',
    description:
      'เติม UC, Prime และ Prime Plus เกม PUBG Mobile รองรับไอดีเซิร์ฟเวอร์ TH และ Global (ยกเว้น ญี่ปุ่น, เวียดนาม, เกาหลี)',
    imagePath: '/assets/aistudio/2dd45753f54e348d37f021dbaaed5cc9c775a15efed5ac0ae1d965daba21cf2b_800_3529b30f.webp',
  },
];

const PRODUCTION_ORIGIN = 'https://playcredvercel-six.vercel.app';

function resolveSiteOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured) && !configured.includes('MY_APP_URL')) {
    return configured.replace(/\/+$/, '');
  }
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || '';
  if (host.includes('playcredvercel-six.vercel.app')) {
    return PRODUCTION_ORIGIN;
  }
  return PRODUCTION_ORIGIN;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectSeoIntoHtml(html: string, req: Request, origin: string): string {
  const pathname = req.path === '/' ? '/' : req.path.replace(/\/+$/, '');
  const canonicalUrl = `${origin}${pathname}`;
  const gameMatch = pathname.match(/^\/games\/([^/]+)$/);
  const matchedGame = gameMatch
    ? SEO_GAMES.find((g) => g.slug === decodeURIComponent(gameMatch[1]))
    : undefined;

  const title = matchedGame
    ? `เติม ${matchedGame.name} (${matchedGame.currencyName}) | PLAYCRED`
    : 'PLAYCRED | ร้านเติมเกมออนไลน์ 24 ชม.';
  const description = matchedGame
    ? matchedGame.description
    : 'PLAYCRED ร้านเติมเกมออนไลน์อัตโนมัติ 24 ชม. เติมเพชร Free Fire, คูปอง RoV, Robux Roblox, VP VALORANT, Genshin และ PUBG ผ่าน UID เข้าทันที รองรับ PromptPay';
  const imageUrl = `${origin}${
    matchedGame ? matchedGame.imagePath : '/src/assets/images/hero_gaming_setup_1796645147175.jpg'
  }`;

  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(description);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const safeImage = escapeHtmlAttr(imageUrl);

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" content="${safeImage}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" content="${safeImage}" />`
    );

  if (/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i.test(updated)) {
    updated = updated.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeCanonical}" />`
    );
  } else {
    updated = updated.replace('</head>', `    <link rel="canonical" href="${safeCanonical}" />\n  </head>`);
  }

  if (/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i.test(updated)) {
    updated = updated.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${safeCanonical}" />`
    );
  } else {
    updated = updated.replace('</head>', `    <meta property="og:url" content="${safeCanonical}" />\n  </head>`);
  }

  return updated;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    const body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      '',
      `Sitemap: ${origin}/sitemap.xml`,
    ].join('\n');
    res.type('text/plain').send(body);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    const today = new Date().toISOString().split('T')[0];
    const urls = [
      { loc: `${origin}/`, priority: '1.0', changefreq: 'daily' },
      ...SEO_GAMES.map((game) => ({
        loc: `${origin}/games/${game.slug}`,
        priority: '0.9',
        changefreq: 'daily',
      })),
    ];

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map(
        (entry) =>
          `  <url>\n    <loc>${escapeHtmlAttr(entry.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
      ),
      '</urlset>',
    ].join('\n');

    res.type('application/xml').send(xml);
  });

  app.post('/api/orders/notify', async (req: Request, res: Response) => {
    const order = parseOrderPayload(req.body);
    if (!order) {
      res.status(400).json({
        ok: false,
        error: 'ข้อมูลคำสั่งซื้อไม่ถูกต้องหรือรูปแบบไม่ครบถ้วน',
      });
      return;
    }

    const messageText = formatNotificationText(order);

    const [fbResult, discordResult, telegramResult] = await Promise.allSettled([
      sendFacebookPageNotification(messageText),
      sendDiscordNotification(order, messageText),
      sendTelegramNotification(messageText),
    ]);

    const channels: ChannelDispatchResult = {
      facebook: fbResult.status === 'fulfilled' ? fbResult.value : 'failed',
      discord: discordResult.status === 'fulfilled' ? discordResult.value : 'failed',
      telegram: telegramResult.status === 'fulfilled' ? telegramResult.value : 'failed',
    };

    res.json({
      ok: true,
      channels,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'ไม่พบปลายทางที่ร้องขอ' });
        return;
      }
      if (fs.existsSync(indexHtmlPath)) {
        const rawHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
        const origin = resolveSiteOrigin(req);
        res.type('text/html').send(injectSeoIntoHtml(rawHtml, req, origin));
        return;
      }
      res.status(404).send('Not Found');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PLAYCRED server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
