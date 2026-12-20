import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const INVITE_CODE = 'HzdgGjT44';
const DISCORD_API_URL = `https://discord.com/api/v10/invites/${INVITE_CODE}?with_counts=true&with_expiration=true`;
const CACHE_TTL_MS = 60_000;

interface CachedInvitePayload {
  fetchedAt: number;
  data: Record<string, unknown>;
}

const FALLBACK_INVITE_DATA = {
  code: INVITE_CODE,
  inviteUrl: `https://discord.gg/${INVITE_CODE}`,
  expiresAt: '2027-01-09T13:07:40+00:00',
  guildId: '1535049947022499871',
  guildName: "moh.ashr:) | كوكب نجوم أشرف's server",
  arabicTitle: 'كوكب نجوم أشرف',
  latinTag: 'moh.ashr:)',
  features: ['SOUNDBOARD'],
  verificationLevel: 0,
  boostCount: 0,
  boostTier: 0,
  memberCount: 9,
  onlineCount: 1,
  channelId: '1535049947668291601',
  channelName: 'Gaming',
  channelType: 2,
  inviterUsername: 'moh.ashraf1_75250',
  inviterDisplayName: 'moh.ashr:) | كوكب نجوم أشرف',
  isLive: false,
};

let cache: CachedInvitePayload | null = null;

function mapDiscordResponse(raw: Record<string, unknown>) {
  const guild = (raw.guild ?? {}) as Record<string, unknown>;
  const channel = (raw.channel ?? {}) as Record<string, unknown>;
  const inviter = (raw.inviter ?? {}) as Record<string, unknown>;
  const profile = (raw.profile ?? {}) as Record<string, unknown>;

  const memberCount =
    typeof raw.approximate_member_count === 'number'
      ? raw.approximate_member_count
      : typeof profile.member_count === 'number'
        ? profile.member_count
        : FALLBACK_INVITE_DATA.memberCount;

  const onlineCount =
    typeof raw.approximate_presence_count === 'number'
      ? raw.approximate_presence_count
      : typeof profile.online_count === 'number'
        ? profile.online_count
        : FALLBACK_INVITE_DATA.onlineCount;

  const features = Array.isArray(guild.features)
    ? guild.features.filter((f): f is string => typeof f === 'string')
    : FALLBACK_INVITE_DATA.features;

  return {
    code: typeof raw.code === 'string' ? raw.code : INVITE_CODE,
    inviteUrl: `https://discord.gg/${typeof raw.code === 'string' ? raw.code : INVITE_CODE}`,
    expiresAt: typeof raw.expires_at === 'string' ? raw.expires_at : FALLBACK_INVITE_DATA.expiresAt,
    guildId: typeof guild.id === 'string' ? guild.id : FALLBACK_INVITE_DATA.guildId,
    guildName: typeof guild.name === 'string' ? guild.name : FALLBACK_INVITE_DATA.guildName,
    arabicTitle: 'كوكب نجوم أشرف',
    latinTag: 'moh.ashr:)',
    features,
    verificationLevel:
      typeof guild.verification_level === 'number'
        ? guild.verification_level
        : FALLBACK_INVITE_DATA.verificationLevel,
    boostCount:
      typeof guild.premium_subscription_count === 'number'
        ? guild.premium_subscription_count
        : FALLBACK_INVITE_DATA.boostCount,
    boostTier:
      typeof guild.premium_tier === 'number'
        ? guild.premium_tier
        : FALLBACK_INVITE_DATA.boostTier,
    memberCount,
    onlineCount,
    channelId: typeof channel.id === 'string' ? channel.id : FALLBACK_INVITE_DATA.channelId,
    channelName: typeof channel.name === 'string' ? channel.name : FALLBACK_INVITE_DATA.channelName,
    channelType: typeof channel.type === 'number' ? channel.type : FALLBACK_INVITE_DATA.channelType,
    inviterUsername:
      typeof inviter.username === 'string'
        ? inviter.username
        : FALLBACK_INVITE_DATA.inviterUsername,
    inviterDisplayName:
      typeof inviter.global_name === 'string'
        ? inviter.global_name
        : FALLBACK_INVITE_DATA.inviterDisplayName,
    isLive: true,
    updatedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/discord-invite', async (_req: Request, res: Response) => {
    const now = Date.now();
    if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json(cache.data);
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const response = await fetch(DISCORD_API_URL, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`Discord API responded with ${response.status}`);
      }

      const raw = (await response.json()) as Record<string, unknown>;
      const mapped = mapDiscordResponse(raw);
      cache = { fetchedAt: now, data: mapped };
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json(mapped);
    } catch {
      const fallback = cache?.data ?? {
        ...FALLBACK_INVITE_DATA,
        updatedAt: new Date().toISOString(),
      };
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(fallback);
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
