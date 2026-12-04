import type { RequestHandler } from "express";

const allowedOrigins = new Set([
  "https://site-stormex.pages.dev",
  "https://site-stormex.onrender.com",
]);

export const sameOriginWrite: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");

  if (!origin) {
    res.status(403).json({
      error: "Origem da solicitação não permitida.",
      code: "ORIGIN_REQUIRED",
    });
    return;
  }

  let originHost: string;

  try {
    originHost = new URL(origin).host;
  } catch {
    res.status(403).json({
      error: "Origem da solicitação não permitida.",
      code: "ORIGIN_NOT_ALLOWED",
    });
    return;
  }

  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || req.get("host");

  const isSameOrigin = Boolean(requestHost && originHost === requestHost);
  const isAllowedExternalOrigin = allowedOrigins.has(origin);

  if (!isSameOrigin && !isAllowedExternalOrigin) {
    res.status(403).json({
      error: "Origem da solicitação não permitida.",
      code: "ORIGIN_NOT_ALLOWED",
    });
    return;
  }

  next();
};
