"use strict";
const { sendJson, readBody } = require("../lib/http.js");
const auth = require("../lib/auth.js");
const { cloudReady } = require("../lib/github.js");

module.exports = async function handler(req, res) {
  try {
    const url = new URL(req.url, "https://x");
    const action = url.searchParams.get("action") || (req.method === "POST" ? "login" : "me");
    if (req.method === "GET" || action === "me") {
      return sendJson(res, 200, {
        admin: auth.isAdmin(req),
        storage: cloudReady() ? "github" : "local"
      });
    }
    if (req.method !== "POST") return sendJson(res, 405, { error: "method not allowed" });
    if (action === "logout") {
      auth.clearCookie(res);
      return sendJson(res, 200, { ok: true });
    }
    const body = await readBody(req);
    if (!auth.loginPin(body.pin)) return sendJson(res, 401, { error: "口令不正确" });
    const session = auth.makeSession();
    auth.sessionCookie(res, session.token, session.maxAge);
    return sendJson(res, 200, { ok: true });
  } catch (error) {
    return sendJson(res, error.status || 500, { error: String(error.message || error) });
  }
};
