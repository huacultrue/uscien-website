"use strict";
const { sendJson, readBody, query, str } = require("../lib/http.js");
const { isAdmin } = require("../lib/auth.js");
const gh = require("../lib/github.js");

const SIMPLE_FILES = {
  site: "content/site.json",
  services: "content/services.json",
  about: "content/about.json"
};

function resolveFile(value) {
  const key = String(value || "").trim();
  if (SIMPLE_FILES[key]) return SIMPLE_FILES[key];
  const match = key.match(/^(products|news)\/([a-z0-9-]+)$/);
  if (match) return `content/${match[1]}/${match[2]}.json`;
  return null;
}

function publicFile(rel) {
  return rel.replace(/^content\//, "").replace(/\.json$/, "");
}

module.exports = async function handler(req, res) {
  try {
    const q = query(req);
    if (req.method === "GET") {
      if (!isAdmin(req)) return sendJson(res, 401, { error: "需要管理员登录" });
      const list = q.get("list");
      if (list === "products" || list === "news") {
        const files = await gh.listJson(`content/${list}`);
        const items = [];
        for (const file of files) {
          const data = await gh.readJson(file, null);
          if (data) items.push({ file: publicFile(file), data });
        }
        return sendJson(res, 200, { items });
      }
      const rel = resolveFile(q.get("file"));
      if (!rel) return sendJson(res, 400, { error: "无效的文件名" });
      const data = await gh.readJson(rel, null);
      if (data == null) return sendJson(res, 404, { error: "内容不存在" });
      return sendJson(res, 200, { file: publicFile(rel), data });
    }

    if (!isAdmin(req)) return sendJson(res, 401, { error: "需要管理员登录" });

    if (req.method === "DELETE") {
      const body = await readBody(req);
      const rel = resolveFile(body.file || q.get("file"));
      if (!rel || !/^content\/(products|news)\//.test(rel)) {
        return sendJson(res, 400, { error: "只能删除案例或文章" });
      }
      const result = await gh.deleteFile(rel, `content: delete ${publicFile(rel)}`);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (req.method !== "POST") return sendJson(res, 405, { error: "method not allowed" });
    const body = await readBody(req);
    const rel = resolveFile(body.file);
    if (!rel) return sendJson(res, 400, { error: "无效的文件名" });
    if (!body.data || typeof body.data !== "object") {
      return sendJson(res, 400, { error: "内容格式错误" });
    }
    const slug = str(body.data.slug, 80);
    if (rel.includes("/products/") || rel.includes("/news/")) {
      if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
        return sendJson(res, 400, { error: "网址标识只能使用小写字母、数字和连字符" });
      }
      if (rel !== `content/${rel.includes("/products/") ? "products" : "news"}/${slug}.json`) {
        return sendJson(res, 400, { error: "文件标识与 slug 不一致" });
      }
    }
    await gh.writeJson(rel, body.data, `content: update ${publicFile(rel)}`);
    return sendJson(res, 200, { ok: true });
  } catch (error) {
    return sendJson(res, error.status || 500, { error: String(error.message || error) });
  }
};
