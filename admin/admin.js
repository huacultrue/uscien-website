const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const root = $("#admin-root");
let state = {
  tab: "dash",
  site: null,
  services: null,
  about: null,
  products: [],
  news: [],
  editing: null
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error(data.error || `请求失败 (${response.status})`);
  return data;
}

function toast(text, isError = false) {
  const old = $(".toast");
  if (old) old.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.style.background = isError ? "#8e332b" : "#163f53";
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function showMessage(el, text, isError = false) {
  if (!el) return;
  el.className = `status ${isError ? "err" : "ok"}`;
  el.textContent = text;
}

function loginView() {
  root.innerHTML = `
    <div class="login-wrap">
      <div class="login-card">
        <div class="brand">
          <img src="/uploads/logo.svg" alt="">
          <div><strong>USCIEN</strong><div style="font-size:12px;color:#647985">U科技 · 内容管理</div></div>
        </div>
        <h1>登录后台</h1>
        <p>请输入管理员口令。登录后可修改电话、邮箱、案例和文章。</p>
        <form id="login-form">
          <label for="pin">管理口令</label>
          <input id="pin" type="password" autocomplete="current-password" placeholder="请输入 ADMIN_PIN" required>
          <button type="submit">进入后台</button>
          <div id="login-msg" class="msg"></div>
        </form>
        <p class="back"><a href="/">← 返回网站首页</a></p>
      </div>
    </div>`;
  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const msg = $("#login-msg");
    try {
      await api("/api/admin-session?action=login", {
        method: "POST",
        body: JSON.stringify({ pin: $("#pin").value })
      });
      boot();
    } catch (error) {
      msg.textContent = error.message;
    }
  });
}

function shellView() {
  const tabs = [
    ["dash", "概览"],
    ["site", "站点信息"],
    ["services", "服务项目"],
    ["about", "关于我们"],
    ["products", "案例作品"],
    ["news", "外贸资讯"]
  ];
  root.innerHTML = `
    <div class="admin-shell">
      <aside class="side">
        <div class="brand">
          <img src="/uploads/logo.svg" alt="">
          <div><b>USCIEN</b><span>U科技 · 内容管理</span></div>
        </div>
        <nav>${tabs.map(([key, label]) => `<button data-tab="${key}" class="${state.tab === key ? "on" : ""}">${label}</button>`).join("")}</nav>
        <div class="bottom"><button id="logout">退出登录</button></div>
      </aside>
      <main class="main" id="main"></main>
    </div>`;
  $$(".side nav button").forEach((button) => {
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      state.editing = null;
      $$(".side nav button").forEach((item) => item.classList.toggle("on", item === button));
      render();
    });
  });
  $("#logout").addEventListener("click", async () => {
    await api("/api/admin-session?action=logout", { method: "POST", body: "{}" }).catch(() => {});
    loginView();
  });
  render();
}

function pageHead(title, note) {
  return `<div class="main-head"><h2>${title}</h2><p>${note || ""}</p></div>`;
}

function render() {
  if (state.tab === "dash") return renderDash();
  if (state.tab === "site") return renderSite();
  if (state.tab === "services") return renderJson("服务项目", "services", state.services, "可直接修改服务列表 JSON；保存后站点约 1 分钟重新构建。");
  if (state.tab === "about") return renderJson("关于我们", "about", state.about, "修改公司介绍、优势和合作流程。");
  if (state.tab === "products") return renderProducts();
  if (state.tab === "news") return renderNews();
}

function renderDash() {
  const main = $("#main");
  main.innerHTML = `
    ${pageHead("概览", "内容保存在 GitHub，保存后 Vercel 自动重新部署")}
    <div class="card">
      <h3>当前内容</h3>
      <p>服务项目：${Array.isArray(state.services?.services) ? state.services.services.length : 0} 项</p>
      <p>案例作品：${state.products.length} 个</p>
      <p>外贸资讯：${state.news.length} 篇</p>
      <p class="hint">修改站点信息后，电话、邮箱、地址会在全站页脚和联系页同步更新。</p>
    </div>
    <div class="card">
      <h3>快捷入口</h3>
      <div class="actions">
        <button class="btn" data-go="site">修改联系方式</button>
        <button class="btn ghost" data-go="products">新增案例</button>
        <button class="btn ghost" data-go="news">发布文章</button>
      </div>
    </div>`;
  $$("[data-go]", main).forEach((button) => button.addEventListener("click", () => {
    state.tab = button.dataset.go;
    state.editing = null;
    $$(".side nav button").forEach((item) => item.classList.toggle("on", item.dataset.tab === state.tab));
    render();
  }));
}

function renderSite() {
  const site = state.site || {};
  const main = $("#main");
  main.innerHTML = `
    ${pageHead("站点信息", "修改后保存，Vercel 会自动重新构建")}
    <div class="card">
      <div class="grid-2">
        <div class="field"><label>网站名称</label><input id="s-name" value="${escapeAttr(site.name)}"></div>
        <div class="field"><label>简短名称</label><input id="s-short" value="${escapeAttr(site.short_name)}"></div>
      </div>
      <div class="field"><label>一句话定位</label><input id="s-tagline" value="${escapeAttr(site.tagline)}"></div>
      <div class="grid-2">
        <div class="field"><label>联系邮箱</label><input id="s-email" value="${escapeAttr(site.email)}"></div>
        <div class="field"><label>联系电话 / WhatsApp</label><input id="s-phone" value="${escapeAttr(site.phone)}"></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>微信号</label><input id="s-wechat" value="${escapeAttr(site.wechat)}"></div>
        <div class="field"><label>地址</label><input id="s-address" value="${escapeAttr(site.address)}"></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>工作时间</label><input id="s-time" value="${escapeAttr(site.work_time)}"></div>
        <div class="field"><label>站点域名</label><input id="s-domain" value="${escapeAttr(site.domain)}"></div>
      </div>
      <div class="field"><label>首页大标题</label><input id="s-hero" value="${escapeAttr(site.hero_title)}"></div>
      <div class="field"><label>首页副标题</label><textarea id="s-sub" rows="3">${escapeHtml(site.hero_subtitle)}</textarea></div>
      <div class="field"><label>SEO 描述</label><textarea id="s-desc" rows="3">${escapeHtml(site.description)}</textarea></div>
      <div class="actions"><button class="btn" id="save-site">保存站点信息</button><span id="site-status" class="status"></span></div>
    </div>`;
  $("#save-site").addEventListener("click", async () => {
    const button = $("#save-site");
    button.disabled = true;
    try {
      const data = {
        ...site,
        name: $("#s-name").value.trim(),
        short_name: $("#s-short").value.trim(),
        tagline: $("#s-tagline").value.trim(),
        email: $("#s-email").value.trim(),
        phone: $("#s-phone").value.trim(),
        wechat: $("#s-wechat").value.trim(),
        address: $("#s-address").value.trim(),
        work_time: $("#s-time").value.trim(),
        domain: $("#s-domain").value.trim(),
        hero_title: $("#s-hero").value.trim(),
        hero_subtitle: $("#s-sub").value.trim(),
        description: $("#s-desc").value.trim()
      };
      await api("/api/content", { method: "POST", body: JSON.stringify({ file: "site", data }) });
      state.site = data;
      showMessage($("#site-status"), "保存成功，约 1 分钟后生效");
      toast("站点信息已保存");
    } catch (error) {
      showMessage($("#site-status"), error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

function renderJson(title, file, data, hint) {
  const main = $("#main");
  main.innerHTML = `
    ${pageHead(title, "JSON 内容编辑")}
    <div class="card">
      <p class="hint">${hint}</p>
      <div class="field"><textarea id="json-editor" class="json-editor" rows="24">${escapeHtml(JSON.stringify(data, null, 2))}</textarea></div>
      <div class="actions"><button class="btn" id="save-json">保存</button><span id="json-status" class="status"></span></div>
    </div>`;
  $("#save-json").addEventListener("click", async () => {
    try {
      const parsed = JSON.parse($("#json-editor").value);
      await api("/api/content", { method: "POST", body: JSON.stringify({ file, data: parsed }) });
      if (file === "services") state.services = parsed;
      if (file === "about") state.about = parsed;
      showMessage($("#json-status"), "保存成功，约 1 分钟后生效");
      toast(`${title}已保存`);
    } catch (error) {
      showMessage($("#json-status"), error.message, true);
    }
  });
}

function renderProducts() {
  const main = $("#main");
  if (state.editing) return renderProductEditor();
  main.innerHTML = `
    ${pageHead("案例作品", "编辑后保存，Vercel 会自动生成静态页面")}
    <div class="actions" style="margin-bottom:18px"><button class="btn" id="new-product">新增案例</button></div>
    <div class="list">${state.products.length ? state.products.map(({ file, data }) => `
      <div class="list-row">
        <div class="meta"><b>${escapeHtml(data.title)}</b><span><span class="pill">${escapeHtml(data.category || "")}</span>${escapeHtml(data.date || "")}</span></div>
        <div class="row-actions">
          <button class="btn ghost small" data-edit="${escapeAttr(file)}">编辑</button>
          <button class="btn danger small" data-delete="${escapeAttr(file)}">删除</button>
        </div>
      </div>`).join("") : `<div class="empty">还没有案例，点“新增案例”开始。</div>`}</div>`;
  $("#new-product").addEventListener("click", () => { state.editing = { file: "", data: { category: "外贸网站建设", featured: false } }; render(); });
  $$("[data-edit]", main).forEach((button) => button.addEventListener("click", () => {
    const item = state.products.find((entry) => entry.file === button.dataset.edit);
    if (item) { state.editing = { file: item.file, data: item.data }; render(); }
  }));
  $$("[data-delete]", main).forEach((button) => button.addEventListener("click", async () => {
    if (!confirm("确定删除这个案例吗？删除后需要重新提交才能恢复。")) return;
    try {
      await api("/api/content", { method: "DELETE", body: JSON.stringify({ file: button.dataset.delete }) });
      state.products = state.products.filter((entry) => entry.file !== button.dataset.delete);
      toast("案例已删除");
      render();
    } catch (error) { toast(error.message, true); }
  }));
}

function renderProductEditor() {
  const { file, data } = state.editing;
  const isNew = !file;
  const main = $("#main");
  main.innerHTML = `
    ${pageHead(isNew ? "新增案例" : "编辑案例", "保存后 Vercel 约 1 分钟重新生成页面")}
    <div class="card">
      <div class="grid-2">
        <div class="field"><label>案例标题</label><input id="p-title" value="${escapeAttr(data.title)}"></div>
        <div class="field"><label>网址标识（小写字母/数字/连字符）</label><input id="p-slug" value="${escapeAttr(data.slug)}" ${isNew ? "" : "disabled"}></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>分类</label><select id="p-category">${["外贸网站建设","阿里巴巴国际站","海外推广","网站维护"].map((v) => `<option ${data.category === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        <div class="field"><label>完成日期</label><input id="p-date" type="date" value="${escapeAttr(data.date)}"></div>
      </div>
      <div class="field"><label>摘要</label><input id="p-summary" value="${escapeAttr(data.summary)}"></div>
      <div class="grid-2">
        <div class="field"><label>封面图路径</label><input id="p-image" value="${escapeAttr(data.image)}" placeholder="/uploads/case-xxx.svg"></div>
        <div class="field"><label>标签（逗号分隔）</label><input id="p-tags" value="${escapeAttr((data.tags || []).join(", "))}"></div>
      </div>
      <div class="field"><label>详细内容（Markdown）</label><textarea id="p-description" rows="14">${escapeHtml(data.description)}</textarea></div>
      <label style="font-size:13px"><input id="p-featured" type="checkbox" ${data.featured ? "checked" : ""}> 首页推荐</label>
      <div class="actions" style="margin-top:18px"><button class="btn" id="save-product">保存案例</button><button class="btn ghost" id="cancel-product">返回列表</button><span id="product-status" class="status"></span></div>
    </div>`;
  $("#cancel-product").addEventListener("click", () => { state.editing = null; render(); });
  $("#save-product").addEventListener("click", async () => {
    const slug = isNew ? $("#p-slug").value.trim() : data.slug;
    if (!/^[a-z0-9-]+$/.test(slug)) return showMessage($("#product-status"), "网址标识只能使用小写字母、数字和连字符", true);
    const payload = {
      ...data,
      title: $("#p-title").value.trim(),
      slug,
      category: $("#p-category").value,
      date: $("#p-date").value,
      featured: $("#p-featured").checked,
      image: $("#p-image").value.trim(),
      summary: $("#p-summary").value.trim(),
      tags: $("#p-tags").value.split(/[,，]/).map((v) => v.trim()).filter(Boolean),
      description: $("#p-description").value
    };
    try {
      await api("/api/content", { method: "POST", body: JSON.stringify({ file: `products/${slug}`, data: payload }) });
      state.editing = null;
      await loadLists();
      state.tab = "products";
      toast("案例已保存，约 1 分钟后生效");
      render();
    } catch (error) { showMessage($("#product-status"), error.message, true); }
  });
}

function renderNews() {
  const main = $("#main");
  if (state.editing) return renderNewsEditor();
  main.innerHTML = `
    ${pageHead("外贸资讯", "发布后 Vercel 会自动重新生成文章页")}
    <div class="actions" style="margin-bottom:18px"><button class="btn" id="new-news">发布文章</button></div>
    <div class="list">${state.news.length ? state.news.map(({ file, data }) => `
      <div class="list-row">
        <div class="meta"><b>${escapeHtml(data.title)}</b><span>${escapeHtml(data.date || "")}</span></div>
        <div class="row-actions">
          <button class="btn ghost small" data-edit="${escapeAttr(file)}">编辑</button>
          <button class="btn danger small" data-delete="${escapeAttr(file)}">删除</button>
        </div>
      </div>`).join("") : `<div class="empty">还没有文章，点“发布文章”开始。</div>`}</div>`;
  $("#new-news").addEventListener("click", () => { state.editing = { file: "", data: {} }; render(); });
  $$("[data-edit]", main).forEach((button) => button.addEventListener("click", () => {
    const item = state.news.find((entry) => entry.file === button.dataset.edit);
    if (item) { state.editing = { file: item.file, data: item.data }; render(); }
  }));
  $$("[data-delete]", main).forEach((button) => button.addEventListener("click", async () => {
    if (!confirm("确定删除这篇文章吗？")) return;
    try {
      await api("/api/content", { method: "DELETE", body: JSON.stringify({ file: button.dataset.delete }) });
      state.news = state.news.filter((entry) => entry.file !== button.dataset.delete);
      toast("文章已删除");
      render();
    } catch (error) { toast(error.message, true); }
  }));
}

function renderNewsEditor() {
  const { file, data } = state.editing;
  const isNew = !file;
  const main = $("#main");
  main.innerHTML = `
    ${pageHead(isNew ? "发布文章" : "编辑文章", "正文支持 Markdown：## 小标题、- 列表、**加粗**")}
    <div class="card">
      <div class="grid-2">
        <div class="field"><label>文章标题</label><input id="n-title" value="${escapeAttr(data.title)}"></div>
        <div class="field"><label>网址标识（小写字母/数字/连字符）</label><input id="n-slug" value="${escapeAttr(data.slug)}" ${isNew ? "" : "disabled"}></div>
      </div>
      <div class="field"><label>发布日期</label><input id="n-date" type="date" value="${escapeAttr(data.date)}"></div>
      <div class="field"><label>摘要</label><input id="n-summary" value="${escapeAttr(data.summary)}"></div>
      <div class="field"><label>正文（Markdown）</label><textarea id="n-body" rows="18">${escapeHtml(data.body)}</textarea></div>
      <div class="actions"><button class="btn" id="save-news">保存文章</button><button class="btn ghost" id="cancel-news">返回列表</button><span id="news-status" class="status"></span></div>
    </div>`;
  $("#cancel-news").addEventListener("click", () => { state.editing = null; render(); });
  $("#save-news").addEventListener("click", async () => {
    const slug = isNew ? $("#n-slug").value.trim() : data.slug;
    if (!/^[a-z0-9-]+$/.test(slug)) return showMessage($("#news-status"), "网址标识只能使用小写字母、数字和连字符", true);
    const payload = {
      ...data,
      title: $("#n-title").value.trim(),
      slug,
      date: $("#n-date").value,
      summary: $("#n-summary").value.trim(),
      body: $("#n-body").value
    };
    try {
      await api("/api/content", { method: "POST", body: JSON.stringify({ file: `news/${slug}`, data: payload }) });
      state.editing = null;
      await loadLists();
      state.tab = "news";
      toast("文章已保存，约 1 分钟后生效");
      render();
    } catch (error) { showMessage($("#news-status"), error.message, true); }
  });
}

async function loadLists() {
  const [products, news] = await Promise.all([
    api("/api/content?list=products"),
    api("/api/content?list=news")
  ]);
  state.products = products.items || [];
  state.news = news.items || [];
}

async function boot() {
  const session = await api("/api/admin-session");
  if (!session.admin) return loginView();
  const [site, services, about] = await Promise.all([
    api("/api/content?file=site"),
    api("/api/content?file=services"),
    api("/api/content?file=about")
  ]);
  state.site = site.data;
  state.services = services.data;
  state.about = about.data;
  await loadLists();
  shellView();
}

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function escapeAttr(value) { return escapeHtml(value); }

boot().catch(() => loginView());
