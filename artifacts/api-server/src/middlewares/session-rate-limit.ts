import type { RequestHandler } from "express";

type RateWindow = {
  count: number;
  expiresAt: number;
};

const windows = new Map<string, RateWindow>();
const WINDOW_MS = 60_000;
const SESSION_LIMIT = 12;
const IP_LIMIT = 60;

function rateWindow(key: string, now: number): RateWindow {
  const existing = windows.get(key);
  if (existing && existing.expiresAt > now) return existing;

  const next = { count: 0, expiresAt: now + WINDOW_MS };
  windows.set(key, next);
  return next;
}

export const chatRateLimit: RequestHandler = (req, res, next) => {
  const now = Date.now();
  const limits = [
    { key: `session:${String(res.locals.ownerId ?? "unknown")}`, max: SESSION_LIMIT },
    { key: `ip:${req.ip ?? "unknown"}`, max: IP_LIMIT },
  ];
  const currentWindows = limits.map((limit) => ({
    ...limit,
    window: rateWindow(limit.key, now),
  }));
  const blocked = currentWindows.find((limit) => limit.window.count >= limit.max);

  if (blocked) {
    res.setHeader(
      "Retry-After",
      String(Math.max(1, Math.ceil((blocked.window.expiresAt - now) / 1000))),
    );
    res.status(429).json({
      error: "Você atingiu o limite temporário. Aguarde um minuto e tente novamente.",
      code: "RATE_LIMITED",
    });
    return;
  }

  currentWindows.forEach(({ window }) => {
    window.count += 1;
  });

  if (windows.size > 1000) {
    for (const [entryKey, entry] of windows) {
      if (entry.expiresAt <= now) windows.delete(entryKey);
    }
  }

  next();
};
