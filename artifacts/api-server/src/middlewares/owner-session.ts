import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

const COOKIE_NAME = "stormex_owner";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export const ownerSession: RequestHandler = (req, res, next) => {
  const savedOwnerId = req.signedCookies?.[COOKIE_NAME];
  const ownerId =
    typeof savedOwnerId === "string" && UUID_PATTERN.test(savedOwnerId)
      ? savedOwnerId
      : randomUUID();

  if (ownerId !== savedOwnerId) {
    res.cookie(COOKIE_NAME, ownerId, {
      httpOnly: true,
      maxAge: SESSION_MAX_AGE,
      path: "/api",
      sameSite: req.secure ? "none" : "lax",
      secure: req.secure,
      signed: true,
    });
  }

  res.locals.ownerId = ownerId;
  next();
};
