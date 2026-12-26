const MB = 1024 * 1024, MIN = 60_000, HOUR = 60 * MIN;

/* Everything here can be overridden through createApp(), which is how the tests get small limits and fast hashing. */
export const defaults = {
  port: 3000, host: '0.0.0.0', dataDir: './data', publicUrl: '', trustProxy: 0, signups: 'open',
  maxFile: 2000 * MB, quota: 20000 * MB, maxJson: 64 * 1024, maxChanges: 20 * MB,
  maxRecords: 50_000, maxState: 40 * MB, /* people, couples and items of one family together, and their text */
  smtpUrl: '', mailFrom: '', mailer: null, /* mailer: {sendMail(message)}, replaces SMTP */
  scryptN: 2 ** 17, sessionTtl: 60 * 24 * HOUR, resetTtl: HOUR, inviteTtl: 14 * 24 * HOUR, orphanTtl: 7 * 24 * HOUR,
  sweepEvery: 6 * HOUR, drain: 10 * MIN,
  /* [tries, window in ms] */
  /* hash: password checks per address, right or wrong, because each costs much computing time */
  limits: {hash: [300, 15 * MIN], login: [50, 15 * MIN], loginEmail: [10, 15 * MIN], password: [10, 15 * MIN], signup: [20, HOUR],
    forgot: [10, HOUR], forgotEmail: [3, HOUR], reset: [20, HOUR], look: [60, 15 * MIN]},
};

export function fromEnv(env = process.env) {
  const config = {...defaults};
  const number = (name, key, min, scale = 1) => {
    if (!env[name]) return;
    const v = Number(env[name]);
    if (!Number.isFinite(v) || v < min || (scale === 1 && !Number.isInteger(v))) throw new Error(`${name} must be a number of at least ${min}`);
    config[key] = Math.round(v * scale);
  };
  number('PORT', 'port', 0); number('TRUST_PROXY', 'trustProxy', 0);
  number('MAX_FILE_MB', 'maxFile', 0, MB); number('FAMILY_QUOTA_MB', 'quota', 0, MB);
  if (env.HOST) config.host = env.HOST;
  if (env.DATA_DIR) config.dataDir = env.DATA_DIR;
  if (env.SIGNUPS) config.signups = env.SIGNUPS;
  if (!['open', 'invite'].includes(config.signups)) throw new Error('SIGNUPS must be open or invite');
  if (env.PUBLIC_URL) {
    const url = URL.parse(env.PUBLIC_URL);
    if (!url || !/^https?:$/.test(url.protocol)) throw new Error('PUBLIC_URL must look like https://archive.example.org');
    config.publicUrl = url.origin;
  }
  config.smtpUrl = env.SMTP_URL || '';
  config.mailFrom = env.MAIL_FROM || '';
  return config;
}
