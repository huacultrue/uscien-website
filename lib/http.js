"use strict";

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", Buffer.byteLength(body));
  res.writeHead(status);
  res.end(body);
}

function readBody(req, limit = 400 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error("body too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error("bad body"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function query(req) {
  const host = req.headers.host || "localhost";
  return new URL(req.url || "/", `https://${host}`).searchParams;
}

function str(v, max = 2000, fallback = "") {
  if (typeof v !== "string") return fallback;
  const t = v.trim();
  return t.length > max ? t.slice(0, max) : t;
}

module.exports = { sendJson, readBody, query, str };
