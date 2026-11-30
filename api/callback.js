/* GitHub OAuth 第二步：用 code 换 token，并通过 postMessage 交还给 Decap CMS 弹窗 */
module.exports = async function handler(req, res) {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  const code = req.query && req.query.code;
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const redirectUri = proto + '://' + host + '/api/callback';

  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (!clientId || !clientSecret || !code) {
    res.end(failPage('缺少必要参数（code / 环境变量未配置）'));
    return;
  }
  try {
    const resp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri })
    });
    const data = await resp.json();
    if (data.access_token) {
      res.end(successPage(data.access_token));
    } else {
      res.end(failPage(data.error_description || data.error || 'GitHub 授权失败'));
    }
  } catch (err) {
    res.end(failPage(String(err && err.message || err)));
  }
};

function successPage(token) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>授权成功</title></head><body style="font-family:sans-serif;padding:40px;text-align:center"><h3>授权成功，正在返回后台管理…</h3><p>若窗口未自动关闭，请手动关闭本窗口。</p><script>\n' +
    '  var token = ' + JSON.stringify(token) + ';\n' +
    '  function receive(e) {\n' +
    '    if (e.data === "authorizing") {\n' +
    '      window.opener.postMessage({ action: "success", token: token, provider_url: "https://api.github.com" }, e.origin);\n' +
    '      window.removeEventListener("message", receive);\n' +
    '      setTimeout(function(){ window.close(); }, 300);\n' +
    '    }\n' +
    '  }\n' +
    '  window.addEventListener("message", receive);\n' +
    '  window.opener.postMessage("authorizing", "*");\n' +
    '</script></body></html>';
}

function failPage(msg) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>授权失败</title></head><body style="font-family:sans-serif;padding:40px;text-align:center"><h3>授权失败</h3><p>' + String(msg).replace(/[<>&]/g, '') + '</p><script>\n' +
    '  window.opener.postMessage({ action: "error", error: "access_denied" }, "*");\n' +
    '  setTimeout(function(){ window.close(); }, 3000);\n' +
    '</script></body></html>';
}