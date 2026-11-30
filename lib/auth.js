"use strict";
const crypto = require("node:crypto");

const COOKIE = "us_admin";
const secret = () => process.env.SESSION_SECRET || process.env.GH_TOKEN || "uscien-dev-secret";
const pin = () => process.env.ADMIN_PIN || "uscien-admin-2026";

function sign(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${mac}`;
}

function verify(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [data, mac] = token.split(".");
  const expect = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!payload || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function isAdmin(req) {
  return Boolean(verify(parseCookies(req)[COOKIE]));
}

function loginPin(value) {
  const a = Buffer.from(String(value || ""));
  const b = Buffer.from(pin());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sessionCookie(res, token, maxAge) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`
  );
}

function clearCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

function makeSession() {
  const exp = Date.now() + 7 * 86400 * 1000;
  return { token: sign({ role: "admin", exp }), maxAge: 7 * 86400 };
}

module.exports = { isAdmin, loginPin, sessionCookie, clearCookie, makeSession };
