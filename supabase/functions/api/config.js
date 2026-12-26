const MB = 1_000_000, MIN = 60, HOUR = 60 * MIN, DAY = 24 * HOUR;

/* Everything here can be overridden through createApp(), which is how the tests get small limits and fast hashing. Times are in seconds. */
export const defaults = {
  origins: ['https://mxxaxx.github.io'], dev: false, signups: 'open',
  dbUrl: '', storageUrl: '', storageKey: '', after: () => {},
  /* The free plan has 50 MB per file and 1 GB in all. A little is left free, because uploads under way are only estimated. */
  maxFile: 50 * MB, quota: 950 * MB,
  /* Anyone may sign up, so families that the owner of the site did not create get a share: each, and all of them together */
  guestQuota: 100 * MB, guestsQuota: 400 * MB, guestFamilies: 3,
  maxJson: 64 * 1024, maxChanges: 10 * MB, maxRecords: 20_000, maxState: 10 * MB, /* people, couples and items of one family together, and their text */
  scrypt: [2 ** 15, 8, 3], maxWaiting: 10,
  sessionTtl: 60 * DAY, resetTtl: HOUR, inviteTtl: 14 * DAY, declineTtl: 7 * DAY, maxRequests: 10, orphanTtl: 7 * DAY, orphanMin: HOUR, uploadTtl: 2 * HOUR, urlTtl: 6 * HOUR,
  sweepEvery: HOUR, sweepLook: 10 * MIN,
  /* [tries, seconds]. hash: password checks per address, right or wrong, because each costs much computing time */
  limits: {hash: [300, 15 * MIN], login: [50, 15 * MIN], loginEmail: [10, 15 * MIN], password: [10, 15 * MIN], signup: [20, HOUR], reset: [20, HOUR], look: [60, 15 * MIN], link: [30, HOUR],
    /* Looking for people by username, and asking to join: per account and per address */
    find: [60, HOUR], findIp: [200, HOUR], request: [20, DAY], requestIp: [60, DAY]},
};

/* Supabase sets SUPABASE_* itself. The others are optional. */
export function fromEnv(get) {
  const config = {dbUrl: get('SUPABASE_DB_URL'), storageUrl: get('SUPABASE_URL')};
  /* Projects have the old key, the new ones (JSON: {"default": "sb_secret_..."}), or both. */
  config.storageKey = get('SUPABASE_SERVICE_ROLE_KEY');
  if (!config.storageKey) { const keys = JSON.parse(get('SUPABASE_SECRET_KEYS') || '{}'); config.storageKey = keys.default ?? Object.values(keys)[0]; }
  if (get('ALLOWED_ORIGINS')) config.origins = get('ALLOWED_ORIGINS').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  if (get('DEV') === '1') config.dev = true;
  if (['open', 'invite'].includes(get('SIGNUPS'))) config.signups = get('SIGNUPS');
  return config;
}
