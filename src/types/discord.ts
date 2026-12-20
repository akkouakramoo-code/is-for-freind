export type CameraMode = 'hero' | 'top' | 'rim' | 'warp';

export interface DiscordInviteData {
  code: string;
  inviteUrl: string;
  expiresAt: string;
  guildId: string;
  guildName: string;
  arabicTitle: string;
  latinTag: string;
  features: string[];
  verificationLevel: number;
  boostCount: number;
  boostTier: number;
  memberCount: number;
  onlineCount: number;
  channelId: string;
  channelName: string;
  channelType: number;
  inviterUsername: string;
  inviterDisplayName: string;
  isLive: boolean;
  updatedAt?: string;
}

export const DISCORD_INVITE_URL = 'https://discord.gg/HzdgGjT44';
export const DISCORD_INVITE_CODE = 'HzdgGjT44';

export const REALM_IMAGES = {
  serverIcon: '/src/assets/images/server_icon.png',
  founderAvatar: '/src/assets/images/founder_avatar.png',
  gamingOrbit: '/src/assets/images/realm_gaming_orbit_1797725745292.jpg',
  soundboardWave: '/src/assets/images/realm_soundboard_wave_1797725743672.jpg',
  starLounge: '/src/assets/images/realm_star_lounge_1797725745906.jpg',
} as const;

export const INITIAL_DISCORD_DATA: DiscordInviteData = {
  code: DISCORD_INVITE_CODE,
  inviteUrl: DISCORD_INVITE_URL,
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
