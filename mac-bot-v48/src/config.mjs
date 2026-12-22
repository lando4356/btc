// Settings merge + hard caps, shared by the Mac bot (bot.mjs) and the Cloudflare Worker (cloudflare/worker.mjs).
export function buildConfig(example, user = {}, warn = console.error) {
  const cfg = { ...example, ...user, limits: { ...example.limits, ...(user.limits || {}) }, strategy: { ...example.strategy, ...(user.strategy || {}) }, feeds: { ...example.feeds, ...(user.feeds || {}) } };
  if (cfg.mode === "real") warn("v48 trades fake money only: the real-order code was removed. Staying in PAPER mode.");
  cfg.mode = "paper";
  // hard caps the config cannot loosen
  cfg.limits.minSecondsLeft = Math.max(Number(cfg.limits.minSecondsLeft) || 60, 30);
  cfg.limits.maxSlipCents = Math.min(Math.max(Number(cfg.limits.maxSlipCents) || 0, 0), 3);
  return cfg;
}
