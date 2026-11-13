import type { RequestHandler } from "express";

export const sameOriginWrite: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");
  if (!origin) {
    res.status(403).json({
      error: "Envie a solicitação pelo aplicativo STORMEX AI.",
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
  if (!requestHost || originHost !== requestHost) {
    res.status(403).json({
      error: "Origem da solicitação não permitida.",
      code: "ORIGIN_NOT_ALLOWED",
    });
    return;
  }

  next();
};
