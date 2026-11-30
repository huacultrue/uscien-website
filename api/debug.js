"use strict";
const { sendJson } = require("../lib/http.js");
const gh = require("../lib/github.js");

module.exports = async function handler(req, res) {
  const token = process.env.GH_TOKEN || "";
  const result = {
    repo: gh.REPO,
    ref: gh.REF,
    cloudReady: gh.cloudReady(),
    tokenLength: token.length,
    tokenPrefix: token.slice(0, 11)
  };
  try {
    const text = await gh.readText("content/site.json", { maxAge: 0 });
    result.readLength = text ? text.length : null;
  } catch (error) {
    result.error = String(error.message || error);
  }
  return sendJson(res, 200, result);
};
