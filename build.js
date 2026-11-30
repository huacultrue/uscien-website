/* USCIEN 静态网站构建脚本（零依赖）
 * 用法: node build.js   输出: dist/
 * 内容源: content/*.json  静态资源: src/static, uploads, admin
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

/* ---------- 基础工具 ---------- */
function readJSON(rel) { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
function readDirJSON(rel) {
  const dir = path.join(ROOT, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json'))
    .map(f => { const d = readJSON(path.join(rel, f)); d._file = f.replace(/\.json$/, ''); return d; });
}
function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function ensure(p) { fs.mkdirSync(p, { recursive: true }); }
function copyDir(src, dst) {
  ensure(dst);
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function telHref(t) { return 'tel:' + String(t || '').replace(/[^+\d]/g, ''); }
function fmtDate(s) { if (!s) return ''; return String(s).slice(0, 10); }
function fmtDateCN(s) {
  if (!s) return '';
  const m = String(s).slice(0, 10).split('-');
  return m.length === 3 ? `${m[0]} 年 ${Number(m[1])} 月 ${Number(m[2])} 日` : m.join('-');
}

/* ---------- 极简 Markdown 渲染（支持标题/列表/粗斜体/链接/图片/段落） ---------- */
function inlineMd(s) {
  return esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
function md(src) {
  const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
  const out = []; let para = []; let list = null;
  const flushPara = () => { if (para.length) { out.push('<p>' + inlineMd(para.join(' ')) + '</p>'); para = []; } };
  const flushList = () => { if (list) { out.push('<' + list.t + '>' + list.items.map(i => '<li>' + inlineMd(i) + '</li>').join('') + '</' + list.t + '>'); list = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd(); let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { flushPara(); flushList(); const l = m[1].length; out.push(`<h${l}>${inlineMd(m[2])}</h${l}>`); continue; }
    if ((m = line.match(/^[-*]\s+(.*)$/))) { flushPara(); if (!list || list.t !== 'ul') { flushList(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^\d+[.)]\s+(.*)$/))) { flushPara(); if (!list || list.t !== 'ol') { flushList(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    if (line.trim() === '') { flushPara(); flushList(); continue; }
    flushList(); para.push(line.trim());
  }
  flushPara(); flushList();
  return out.join('\n');
}

/* ---------- 数据 ---------- */
const site = readJSON('content/site.json');
const services = readJSON('content/services.json').services;
const about = readJSON('content/about.json');
const byDateDesc = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));
const products = readDirJSON('content/products').map(p => ({ ...p, slug: p.slug || p._file })).sort(byDateDesc);
const news = readDirJSON('content/news').map(p => ({ ...p, slug: p.slug || p._file })).sort(byDateDesc);
const categories = [...new Set(products.map(p => p.category).filter(Boolean))];

const NAV = [
  { href: '/', label: '首页' },
  { href: '/services', label: '服务项目' },
  { href: '/products', label: '案例作品' },
  { href: '/news', label: '外贸资讯' },
  { href: '/about', label: '关于我们' },
  { href: '/contact', label: '联系我们' }
];
/* ---------- 图标（内联 SVG，线性风格） ---------- */
const ICONS = {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14 0 18M12 3c-3 3.5-3 14 0 18"/>',
  storefront: '<path d="M4 9h16v11H4z"/><path d="M3 9l2-5h14l2 5"/><path d="M9 20v-6h6v6"/><path d="M3 9c0 1.5 1.5 2.5 3 2.5S9 10.5 9 9c0 1.5 1.5 2.5 3 2.5s3-1 3-2.5c0 1.5 1.5 2.5 3 2.5s3-1 3-2.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  megaphone: '<path d="M4 10v4a1 1 0 0 0 1 1h3l6 4V5L8 9H5a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/><path d="M8 15v5h3v-4"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wechat: '<path d="M9 4C5 4 2 6.6 2 9.8c0 1.8 1 3.4 2.6 4.5L4 17l3-1.5c.6.1 1.3.2 2 .2h.5"/><path d="M22 14.5c0-2.8-2.7-5-6-5s-6 2.2-6 5 2.7 5 6 5c.7 0 1.3-.1 1.9-.3L20.5 21l-.5-2.3c1.2-.9 2-2.1 2-4.2z"/><circle cx="14" cy="14" r=".8" fill="currentColor" stroke="none"/><circle cx="18" cy="14" r=".8" fill="currentColor" stroke="none"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  quote: '<path d="M7 7h4v6a4 4 0 0 1-4 4V7zm8 0h4v6a4 4 0 0 1-4 4V7z"/>'
};
function icon(name, cls) {
  return `<svg class="icon ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.check}</svg>`;
}

/* ---------- 布局 ---------- */
function layout({ title, description, pagePath, body, jsonld = [] }) {
  const canonical = site.domain.replace(/\/$/, '') + pagePath;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Organization',
    name: site.name, url: site.domain, logo: site.domain + '/uploads/logo.svg',
    email: site.email, telephone: site.phone, description: site.description,
    contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: site.email, telephone: site.phone, availableLanguage: ['zh-CN', 'en'] }
  }, ...jsonld];
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="${esc(site.keywords)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(site.domain)}/uploads/og-cover.svg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="stylesheet" href="/styles.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${header(pagePath)}
<main>
${body}
</main>
${footer()}
<script src="/main.js" defer></script>
</body>
</html>`;
}

function header(pagePath) {
  const navItems = NAV.map(n => {
    const active = n.href === '/' ? pagePath === '/' : pagePath.startsWith(n.href);
    return `<li><a href="${n.href}"${active ? ' class="active" aria-current="page"' : ''}>${n.label}</a></li>`;
  }).join('');
  return `<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/">
      <img src="/uploads/logo.svg" alt="${esc(site.short_name)} 标志" width="36" height="36">
      <span class="brand-text"><strong>USCIEN</strong><em>U科技 · 外贸建站</em></span>
    </a>
    <button class="nav-toggle" aria-label="打开导航菜单" aria-expanded="false" aria-controls="mainNav"><span></span><span></span><span></span></button>
    <nav class="main-nav" id="mainNav" aria-label="主导航">
      <ul>${navItems}</ul>
      <a class="btn btn-primary nav-cta" href="/contact">免费获取方案</a>
    </nav>
  </div>
</header>`;
}

function footer() {
  const year = new Date().getFullYear();
  const svcLinks = services.slice(0, 5).map(s => `<li><a href="/services">${esc(s.title)}</a></li>`).join('');
  const navLinks = NAV.map(n => `<li><a href="${n.href}">${n.label}</a></li>`).join('');
  const icp = site.icp ? `<span class="icp">${esc(site.icp)}</span>` : '';
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-col footer-brand">
      <a class="brand" href="/"><img src="/uploads/logo.svg" alt="" width="36" height="36"><span class="brand-text"><strong>USCIEN</strong><em>U科技</em></span></a>
      <p>${esc(site.tagline)}</p>
      <p class="footer-slogan">懂外贸的网站团队，交付能带来询盘的网站。</p>
    </div>
    <div class="footer-col">
      <h3>服务项目</h3>
      <ul>${svcLinks}</ul>
    </div>
    <div class="footer-col">
      <h3>快速链接</h3>
      <ul>${navLinks}</ul>
    </div>
    <div class="footer-col">
      <h3>联系我们</h3>
      <ul class="contact-list">
        <li>${icon('mail')}<a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>
        <li>${icon('phone')}<a href="${telHref(site.phone)}">${esc(site.phone)}</a></li>
        <li>${icon('wechat')}<span>微信：${esc(site.wechat)}</span></li>
        <li>${icon('pin')}<span>${esc(site.address)}</span></li>
      </ul>
    </div>
  </div>
  <div class="footer-bottom">
    <div class="container footer-bottom-inner">
      <span>&copy; ${year} ${esc(site.name)} 保留所有权利</span>${icp}
      <a class="admin-link" href="/admin/" rel="nofollow">内容管理</a>
    </div>
  </div>
</footer>`;
}

function pageHero(title, subtitle, pagePath) {
  const crumbs = [`<li><a href="/">首页</a></li>`];
  const seg = pagePath.split('/').filter(Boolean);
  let acc = '';
  for (const s of seg) {
    acc += '/' + s;
    const nav = NAV.find(n => n.href === acc);
    crumbs.push(`<li><a href="${acc}">${nav ? nav.label : esc(decodeURIComponent(s))}</a></li>`);
  }
  return `<section class="page-hero">
  <div class="container">
    <nav aria-label="面包屑"><ol class="breadcrumb">${crumbs.join('')}</ol></nav>
    <h1>${esc(title)}</h1>
    ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
  </div>
</section>`;
}

function ctaBand() {
  return `<section class="cta-band">
  <div class="container cta-inner">
    <div>
      <h2>有建站或推广需求？先聊聊你的产品和目标市场</h2>
      <p>把想法发给我们，1-2 个工作日内给你一份免费的初步评估和建议。</p>
    </div>
    <div class="cta-actions">
      <a class="btn btn-light" href="/contact">填写需求表单</a>
      <a class="btn btn-outline-light" href="mailto:${esc(site.email)}">${esc(site.email)}</a>
    </div>
  </div>
</section>`;
}
/* ---------- 组件 ---------- */
function serviceCard(s) {
  return `<article class="service-card">
    <div class="icon-box">${icon(s.icon)}</div>
    <h3>${esc(s.title)}</h3>
    <p>${esc(s.summary)}</p>
    <ul>${(s.points || []).map(p => `<li>${icon('check')}${esc(p)}</li>`).join('')}</ul>
  </article>`;
}
function caseCard(p) {
  return `<article class="case-card" data-cat="${esc(p.category || '')}">
    <a class="case-thumb" href="/products/${esc(p.slug)}"><img src="${esc(p.image || '/uploads/og-cover.svg')}" alt="${esc(p.title)}" loading="lazy" width="800" height="500"></a>
    <div class="case-body">
      <div class="case-meta"><span class="cat">${esc(p.category || '')}</span>${p.date ? `<time datetime="${esc(fmtDate(p.date))}">${esc(fmtDate(p.date))}</time>` : ''}</div>
      <h3><a href="/products/${esc(p.slug)}">${esc(p.title)}</a></h3>
      <p>${esc(p.summary || '')}</p>
      <div class="tags">${(p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    </div>
  </article>`;
}
function newsItem(n) {
  return `<article class="news-item">
    <time datetime="${esc(fmtDate(n.date))}">${esc(fmtDate(n.date))}</time>
    <div>
      <h3><a href="/news/${esc(n.slug)}">${esc(n.title)}</a></h3>
      <p>${esc(n.summary || '')}</p>
    </div>
    <a class="read-more" href="/news/${esc(n.slug)}" aria-label="阅读 ${esc(n.title)}">${icon('arrow')}</a>
  </article>`;
}
function heroVisual() {
  return `<svg class="hero-svg" viewBox="0 0 560 420" role="img" aria-label="外贸网站示意插画" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="hgw" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eef5f9"/>
      </linearGradient>
    </defs>
    <circle cx="410" cy="110" r="92" fill="none" stroke="#0e4f6e" stroke-width="1.5" opacity="0.25"/>
    <circle cx="410" cy="110" r="62" fill="none" stroke="#0e4f6e" stroke-width="1.5" opacity="0.25"/>
    <circle cx="410" cy="110" r="30" fill="#e8912d" opacity="0.15"/>
    <path d="M348 110h124M410 48c20 20 20 104 0 124M410 48c-20 20-20 104 0 124" fill="none" stroke="#0e4f6e" stroke-width="1.5" opacity="0.3"/>
    <rect x="40" y="70" width="360" height="250" rx="14" fill="url(#hgw)" stroke="#d5e2ea" stroke-width="1.5"/>
    <path d="M40 84a14 14 0 0 1 14-14h332a14 14 0 0 1 14 14v26H40z" fill="#0e4f6e" opacity="0.08"/>
    <circle cx="62" cy="90" r="5" fill="#e8912d"/><circle cx="80" cy="90" r="5" fill="#0e4f6e" opacity="0.3"/><circle cx="98" cy="90" r="5" fill="#0e4f6e" opacity="0.18"/>
    <rect x="64" y="132" width="150" height="14" rx="4" fill="#0e4f6e" opacity="0.85"/>
    <rect x="64" y="158" width="230" height="8" rx="3" fill="#0e4f6e" opacity="0.25"/>
    <rect x="64" y="174" width="190" height="8" rx="3" fill="#0e4f6e" opacity="0.25"/>
    <rect x="64" y="200" width="96" height="30" rx="6" fill="#e8912d"/>
    <rect x="172" y="200" width="96" height="30" rx="6" fill="none" stroke="#0e4f6e" stroke-width="1.5" opacity="0.4"/>
    <rect x="64" y="252" width="96" height="48" rx="8" fill="#0e4f6e" opacity="0.1"/>
    <rect x="172" y="252" width="96" height="48" rx="8" fill="#0e4f6e" opacity="0.1"/>
    <rect x="280" y="252" width="96" height="48" rx="8" fill="#0e4f6e" opacity="0.1"/>
    <rect x="230" y="240" width="270" height="150" rx="12" fill="#ffffff" stroke="#d5e2ea" stroke-width="1.5"/>
    <rect x="252" y="262" width="120" height="10" rx="3" fill="#0e4f6e" opacity="0.6"/>
    <rect x="252" y="336" width="22" height="32" rx="3" fill="#0e4f6e" opacity="0.35"/>
    <rect x="284" y="316" width="22" height="52" rx="3" fill="#0e4f6e" opacity="0.5"/>
    <rect x="316" y="296" width="22" height="72" rx="3" fill="#0e4f6e" opacity="0.65"/>
    <rect x="348" y="276" width="22" height="92" rx="3" fill="#e8912d"/>
    <path d="M392 300l28-30 26 16 30-40" fill="none" stroke="#2f8f6b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="476" cy="246" r="5" fill="#2f8f6b"/>
    <rect x="404" y="330" width="76" height="30" rx="15" fill="#eef5f9" stroke="#d5e2ea"/>
    <text x="442" y="350" text-anchor="middle" font-size="13" fill="#0e4f6e" font-family="Segoe UI, PingFang SC, Microsoft YaHei, sans-serif">询盘 +35%</text>
  </svg>`;
}

/* ---------- 页面：首页 ---------- */
function buildHome() {
  const featured = products.filter(p => p.featured).concat(products.filter(p => !p.featured)).slice(0, 4);
  const body = `
<section class="hero">
  <div class="container hero-grid">
    <div class="hero-copy">
      <p class="eyebrow">外贸建站 · 国际站装修 · 海外推广</p>
      <h1>${esc(site.hero_title)}</h1>
      <p class="hero-sub">${esc(site.hero_subtitle)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/contact">免费获取建站方案</a>
        <a class="btn btn-ghost" href="/products">看看案例作品${icon('arrow')}</a>
      </div>
      <ul class="hero-chips">
        <li>${icon('check')}源码交付 · 不绑定平台</li>
        <li>${icon('check')}多语言站点支持</li>
        <li>${icon('check')}上线即提交搜索引擎收录</li>
      </ul>
    </div>
    <div class="hero-visual">${heroVisual()}</div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">我们能做什么</p>
      <h2>围绕“海外订单”这一件事，提供全套线上服务</h2>
      <p>从官网到平台店铺，从 SEO 到宣传物料，一个团队负责到底，不用你多头对接。</p>
    </div>
    <div class="services-grid">
      ${services.map(serviceCard).join('\n      ')}
    </div>
    <p class="section-more"><a class="btn btn-ghost" href="/services">查看服务详情${icon('arrow')}</a></p>
  </div>
</section>

<section class="stats-band">
  <div class="container stats-grid">
    ${site.stats.map(s => `<div class="stat"><span class="num">${esc(s.num)}</span><span class="label">${esc(s.label)}</span></div>`).join('\n    ')}
  </div>
</section>

<section class="section section-alt">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">案例作品</p>
      <h2>他们把生意做到了海外</h2>
      <p>机械、电子、纺织、汽配……不同行业的出海路径，我们走过很多遍。</p>
    </div>
    <div class="cases-grid">
      ${featured.map(caseCard).join('\n      ')}
    </div>
    <p class="section-more"><a class="btn btn-ghost" href="/products">全部案例${icon('arrow')}</a></p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">合作流程</p>
      <h2>六步走完，从需求到上线</h2>
    </div>
    <ol class="process-steps">
      ${about.process.map((p, i) => `<li class="step"><span class="step-num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p></li>`).join('\n      ')}
    </ol>
  </div>
</section>

<section class="section section-alt">
  <div class="container news-home-grid">
    <div class="section-head">
      <p class="eyebrow">外贸资讯</p>
      <h2>建站与推广的实战经验</h2>
      <p class="section-more"><a class="btn btn-ghost" href="/news">更多资讯${icon('arrow')}</a></p>
    </div>
    <div class="news-list">
      ${news.slice(0, 3).map(newsItem).join('\n      ')}
    </div>
  </div>
</section>

${ctaBand()}`;
  return layout({
    title: `${site.name} - ${site.tagline}`,
    description: site.description,
    pagePath: '/',
    body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: site.domain, inLanguage: 'zh-CN' }]
  });
}

/* ---------- 页面：服务项目 ---------- */
const FAQ = [
  { q: '做一个外贸网站大概多少钱？', a: '费用取决于页面数量、语言版本和功能需求。常规英文企业官网的报价区间我们会在需求沟通后 1-2 个工作日内给出明细，按节点付款，验收合格后再付尾款。' },
  { q: '网站做好后，内容我能自己改吗？', a: '可以。我们交付带可视化后台的网站，产品上新、新闻发布、联系方式修改都能在后台完成，交付时提供一对一培训，并附操作说明。' },
  { q: '源码和域名归谁？', a: '全部归客户所有。源码完整交付，域名、服务器、邮箱账号都用客户自己的信息注册，我们不绑定任何平台。' },
  { q: '只做阿里巴巴国际站装修可以吗？', a: '可以。国际站旺铺装修、详情页设计、关键词规划可以单独委托，也可以和官网建设打包，费用更划算。' }
];
function buildServices() {
  const body = `
${pageHero('服务项目', '官网、平台店铺、海外推广——围绕外贸获客的全套线上服务。', '/services')}
<section class="section">
  <div class="container service-detail-list">
    ${services.map((s, i) => `<article class="service-detail" id="s${i + 1}">
      <div class="service-detail-head">
        <div class="icon-box">${icon(s.icon)}</div>
        <div>
          <h2>${String(i + 1).padStart(2, '0')} / ${esc(s.title)}</h2>
          <p>${esc(s.summary)}</p>
        </div>
      </div>
      <ul class="service-points">${(s.points || []).map(p => `<li>${icon('check')}${esc(p)}</li>`).join('')}</ul>
    </article>`).join('\n    ')}
  </div>
</section>

<section class="section section-alt">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">常见问题</p>
      <h2>合作前，你可能想问</h2>
    </div>
    <div class="faq-list">
      ${FAQ.map(f => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n      ')}
    </div>
  </div>
</section>

${ctaBand()}`;
  return layout({
    title: `服务项目 - 外贸网站建设/阿里巴巴国际站装修/Google SEO_${site.short_name}`,
    description: '提供外贸网站建设、阿里巴巴国际站装修、Google SEO 与海外推广、产品宣传物料、网站维护、企业邮箱部署等全套外贸线上服务。',
    pagePath: '/services',
    body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
    }]
  });
}
/* ---------- 页面：关于我们 ---------- */
function buildAbout() {
  const body = `
${pageHero('关于我们', '一支懂外贸的网站团队，只做能带来询盘的东西。', '/about')}
<section class="section">
  <div class="container about-intro">
    ${about.intro.map(p => `<p>${esc(p)}</p>`).join('\n    ')}
  </div>
</section>
<section class="section section-alt">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">为什么选择我们</p>
      <h2>四条实在的合作理由</h2>
    </div>
    <div class="adv-grid">
      ${about.advantages.map((a, i) => `<article class="adv-card"><span class="step-num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(a.title)}</h3><p>${esc(a.desc)}</p></article>`).join('\n      ')}
    </div>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">合作流程</p>
      <h2>六步走完，从需求到上线</h2>
    </div>
    <ol class="process-steps">
      ${about.process.map((p, i) => `<li class="step"><span class="step-num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p></li>`).join('\n      ')}
    </ol>
  </div>
</section>
${ctaBand()}`;
  return layout({
    title: `关于我们 - ${site.name}`,
    description: 'USCIEN U科技专注外贸行业网站建设与海外推广，服务 200 多家外贸企业，源码交付、不绑定平台、按节点付款。',
    pagePath: '/about',
    body
  });
}

/* ---------- 页面：联系我们 ---------- */
function buildContact() {
  const body = `
${pageHero('联系我们', '把产品和目标市场告诉我们，1-2 个工作日内给你免费评估。', '/contact')}
<section class="section">
  <div class="container contact-grid">
    <div class="contact-info">
      <h2>直接联系</h2>
      <ul class="contact-list contact-list-lg">
        <li>${icon('mail')}<div><span class="lbl">邮箱</span><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></div></li>
        <li>${icon('phone')}<div><span class="lbl">电话 / WhatsApp</span><a href="${telHref(site.phone)}">${esc(site.phone)}</a></div></li>
        <li>${icon('wechat')}<div><span class="lbl">微信</span><span>${esc(site.wechat)}</span></div></li>
        <li>${icon('pin')}<div><span class="lbl">地址</span><span>${esc(site.address)}</span></div></li>
        <li>${icon('clock')}<div><span class="lbl">工作时间</span><span>${esc(site.work_time)}</span></div></li>
      </ul>
      <div class="contact-note">
        <h3>更习惯邮件沟通？</h3>
        <p>把产品资料、目标市场发至 <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>，邮件标题注明“建站咨询”，我们会在 24 小时内回复。</p>
      </div>
    </div>
    <div class="contact-form-wrap">
      <h2>填写需求表单</h2>
      <form class="contact-form" id="contactForm" novalidate>
        <input type="text" name="_honey" class="honey" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="form-row">
          <div class="form-field">
            <label for="f-name">称呼 <em>*</em></label>
            <input id="f-name" name="name" type="text" required placeholder="您怎么称呼">
          </div>
          <div class="form-field">
            <label for="f-email">邮箱 <em>*</em></label>
            <input id="f-email" name="email" type="email" required placeholder="方便我们回复您">
          </div>
        </div>
        <div class="form-row">
          <div class="form-field">
            <label for="f-phone">电话 / WhatsApp</label>
            <input id="f-phone" name="phone" type="tel" placeholder="选填">
          </div>
          <div class="form-field">
            <label for="f-type">需求类型</label>
            <select id="f-type" name="type">
              <option>外贸网站建设</option>
              <option>阿里巴巴国际站装修</option>
              <option>Google SEO 与海外推广</option>
              <option>产品宣传物料</option>
              <option>网站维护与安全</option>
              <option>邮箱与办公部署</option>
              <option>其他</option>
            </select>
          </div>
        </div>
        <div class="form-field">
          <label for="f-msg">需求描述 <em>*</em></label>
          <textarea id="f-msg" name="message" rows="5" required placeholder="简单介绍您的产品、目标市场和预算范围，有助于我们给出更准的建议"></textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">提交需求</button>
        <p class="form-status" id="formStatus" role="status" aria-live="polite"></p>
        <p class="form-tip">提交即表示同意我们通过上述联系方式与您沟通。信息仅用于本次咨询。</p>
      </form>
    </div>
  </div>
</section>`;
  return layout({
    title: `联系我们 - 免费获取建站方案_${site.short_name}`,
    description: `联系 ${site.name}：邮箱 ${site.email}，电话 ${site.phone}。外贸网站建设、阿里巴巴国际站装修、Google SEO 推广，免费需求评估。`,
    pagePath: '/contact',
    body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'ContactPage', name: '联系我们', url: site.domain + '/contact',
      mainEntity: { '@type': 'Organization', name: site.name, email: site.email, telephone: site.phone }
    }]
  });
}

/* ---------- 页面：案例列表与详情 ---------- */
function buildProductsIndex() {
  const filterBtns = ['<button class="filter-btn active" data-filter="all">全部</button>']
    .concat(categories.map(c => `<button class="filter-btn" data-filter="${esc(c)}">${esc(c)}</button>`)).join('');
  const body = `
${pageHero('案例作品', '不同行业、不同目标市场的真实项目。案例名称与数据经客户同意后展示。', '/products')}
<section class="section">
  <div class="container">
    <div class="filter-bar" role="tablist" aria-label="案例分类筛选">${filterBtns}</div>
    <div class="cases-grid" id="casesGrid">
      ${products.map(caseCard).join('\n      ')}
    </div>
    <p class="empty-tip" id="emptyTip" hidden>该分类下暂无案例，看看其他分类吧。</p>
  </div>
</section>
${ctaBand()}`;
  return layout({
    title: `案例作品 - 外贸网站建设与国际站装修案例_${site.short_name}`,
    description: '外贸网站建设、阿里巴巴国际站装修、Google SEO 推广案例集：机械、电子、纺织、汽配等行业的出海项目展示。',
    pagePath: '/products',
    body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'ItemList', name: '案例作品',
      itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: site.domain + '/products/' + p.slug, name: p.title }))
    }]
  });
}

function buildProductDetail(p, idx) {
  const prev = products[idx + 1], next = products[idx - 1];
  const pager = [];
  if (prev) pager.push(`<a class="pager-link" href="/products/${esc(prev.slug)}"><span>上一个案例</span><strong>${esc(prev.title)}</strong></a>`);
  if (next) pager.push(`<a class="pager-link" href="/products/${esc(next.slug)}"><span>下一个案例</span><strong>${esc(next.title)}</strong></a>`);
  const body = `
${pageHero(p.title, p.summary, '/products/' + p.slug)}
<section class="section">
  <div class="container detail-layout">
    <article class="detail-main">
      <div class="detail-meta">
        ${p.category ? `<span class="cat">${esc(p.category)}</span>` : ''}
        ${p.date ? `<time datetime="${esc(fmtDate(p.date))}">${esc(fmtDateCN(p.date))}</time>` : ''}
      </div>
      ${p.image ? `<figure class="detail-figure"><img src="${esc(p.image)}" alt="${esc(p.title)}" width="800" height="500"></figure>` : ''}
      <div class="prose">${md(p.description)}</div>
      ${(p.tags && p.tags.length) ? `<div class="tags detail-tags">${p.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
    </article>
    <aside class="detail-side">
      <div class="side-card">
        <h3>需要类似的项目？</h3>
        <p>告诉我们你的产品和目标市场，给你看同行业的完整案例和报价方案。</p>
        <a class="btn btn-primary btn-block" href="/contact">免费获取方案</a>
        <a class="btn btn-ghost btn-block" href="mailto:${esc(site.email)}">${esc(site.email)}</a>
      </div>
      <div class="side-card">
        <h3>相关服务</h3>
        <ul class="side-links">${services.slice(0, 4).map(s => `<li><a href="/services">${esc(s.title)}</a></li>`).join('')}</ul>
      </div>
    </aside>
  </div>
  ${pager.length ? `<div class="container pager">${pager.join('')}</div>` : ''}
</section>`;
  return layout({
    title: `${p.title} - 案例作品_${site.short_name}`,
    description: p.summary || p.title,
    pagePath: '/products/' + p.slug,
    body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: site.domain + '/' },
        { '@type': 'ListItem', position: 2, name: '案例作品', item: site.domain + '/products' },
        { '@type': 'ListItem', position: 3, name: p.title, item: site.domain + '/products/' + p.slug }
      ]
    }]
  });
}

/* ---------- 页面：资讯列表与详情 ---------- */
function buildNewsIndex() {
  const body = `
${pageHero('外贸资讯', '建站、平台运营与海外推广的实战笔记，不定期更新。', '/news')}
<section class="section">
  <div class="container">
    <div class="news-list news-list-page">
      ${news.map(newsItem).join('\n      ')}
    </div>
  </div>
</section>
${ctaBand()}`;
  return layout({
    title: `外贸资讯 - 建站与海外推广实战笔记_${site.short_name}`,
    description: '外贸网站建设避坑指南、阿里巴巴国际站装修实操、Google 与百度收录技巧等一线经验分享。',
    pagePath: '/news',
    body
  });
}

function buildNewsDetail(n, idx) {
  const prev = news[idx + 1], next = news[idx - 1];
  const pager = [];
  if (prev) pager.push(`<a class="pager-link" href="/news/${esc(prev.slug)}"><span>上一篇</span><strong>${esc(prev.title)}</strong></a>`);
  if (next) pager.push(`<a class="pager-link" href="/news/${esc(next.slug)}"><span>下一篇</span><strong>${esc(next.title)}</strong></a>`);
  const body = `
${pageHero(n.title, n.summary, '/news/' + n.slug)}
<section class="section">
  <div class="container detail-layout">
    <article class="detail-main">
      <div class="detail-meta"><time datetime="${esc(fmtDate(n.date))}">${esc(fmtDateCN(n.date))}</time><span class="cat">外贸资讯</span></div>
      <div class="prose">${md(n.body)}</div>
    </article>
    <aside class="detail-side">
      <div class="side-card">
        <h3>把问题交给我们</h3>
        <p>网站建设、国际站装修、Google 推广，免费做一次需求评估。</p>
        <a class="btn btn-primary btn-block" href="/contact">免费获取方案</a>
      </div>
      <div class="side-card">
        <h3>更多资讯</h3>
        <ul class="side-links">${news.filter(x => x.slug !== n.slug).slice(0, 4).map(x => `<li><a href="/news/${esc(x.slug)}">${esc(x.title)}</a></li>`).join('')}</ul>
      </div>
    </aside>
  </div>
  ${pager.length ? `<div class="container pager">${pager.join('')}</div>` : ''}
</section>`;
  return layout({
    title: `${n.title}_${site.short_name}`,
    description: n.summary || n.title,
    pagePath: '/news/' + n.slug,
    body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'Article', headline: n.title,
      datePublished: fmtDate(n.date), dateModified: fmtDate(n.date),
      author: { '@type': 'Organization', name: site.name }, publisher: { '@type': 'Organization', name: site.name },
      description: n.summary || '', mainEntityOfPage: site.domain + '/news/' + n.slug
    }, {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: site.domain + '/' },
        { '@type': 'ListItem', position: 2, name: '外贸资讯', item: site.domain + '/news' },
        { '@type': 'ListItem', position: 3, name: n.title, item: site.domain + '/news/' + n.slug }
      ]
    }]
  });
}

/* ---------- 页面：404 ---------- */
function build404() {
  const body = `
<section class="section error-page">
  <div class="container error-inner">
    <p class="error-code">404</p>
    <h1>页面不存在或已被移动</h1>
    <p>检查一下网址是否正确，或者从下面的入口继续浏览。</p>
    <div class="error-actions">
      <a class="btn btn-primary" href="/">返回首页</a>
      <a class="btn btn-ghost" href="/products">案例作品</a>
      <a class="btn btn-ghost" href="/contact">联系我们</a>
    </div>
  </div>
</section>`;
  return layout({ title: `404 - 页面未找到_${site.short_name}`, description: '页面不存在', pagePath: '/404', body });
}
/* ---------- 构建主流程 ---------- */
function writeOut(rel, content) {
  const p = path.join(DIST, rel);
  ensure(path.dirname(p));
  fs.writeFileSync(p, content, 'utf8');
  console.log('  +', rel.replace(/\\/g, '/'));
}
function buildSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: '/', lastmod: today, priority: '1.0' },
    { loc: '/services', lastmod: today, priority: '0.9' },
    { loc: '/products', lastmod: today, priority: '0.9' },
    { loc: '/news', lastmod: today, priority: '0.8' },
    { loc: '/about', lastmod: today, priority: '0.7' },
    { loc: '/contact', lastmod: today, priority: '0.8' },
    ...products.map(p => ({ loc: '/products/' + p.slug, lastmod: fmtDate(p.date) || today, priority: '0.7' })),
    ...news.map(n => ({ loc: '/news/' + n.slug, lastmod: fmtDate(n.date) || today, priority: '0.6' }))
  ];
  const base = site.domain.replace(/\/$/, '');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(u => `  <url><loc>${base}${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`).join('\n')
    + '\n</urlset>\n';
}

function build() {
  console.log('构建开始 ->', DIST);
  rmrf(DIST);
  ensure(DIST);

  writeOut('index.html', buildHome());
  writeOut('services.html', buildServices());
  writeOut('about.html', buildAbout());
  writeOut('contact.html', buildContact());
  writeOut('products.html', buildProductsIndex());
  writeOut('news.html', buildNewsIndex());
  writeOut('404.html', build404());
  products.forEach((p, i) => writeOut(path.join('products', p.slug + '.html'), buildProductDetail(p, i)));
  news.forEach((n, i) => writeOut(path.join('news', n.slug + '.html'), buildNewsDetail(n, i)));

  writeOut('sitemap.xml', buildSitemap());
  writeOut('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${site.domain}/sitemap.xml\n`);

  copyDir(path.join(ROOT, 'src', 'static'), DIST);
  copyDir(path.join(ROOT, 'uploads'), path.join(DIST, 'uploads'));
  copyDir(path.join(ROOT, 'admin'), path.join(DIST, 'admin'));
  // Vercel cleanUrls 会把 /admin/ 重定向到 /admin；
  // Decap CMS 会从站点根目录请求 config.yml，因此额外生成一份根目录配置。
  writeOut('config.yml', fs.readFileSync(path.join(ROOT, 'admin', 'config.yml'), 'utf8'));

  const pages = 7 + products.length + news.length;
  console.log(`构建完成：${pages} 个页面，${products.length} 个案例，${news.length} 篇资讯。`);
}

build();
