/* USCIEN 官网交互脚本（零依赖） */
(function () {
  'use strict';

  /* 移动端导航 */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('mainNav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* 案例分类筛选 */
  var filterBar = document.querySelector('.filter-bar');
  var grid = document.getElementById('casesGrid');
  var emptyTip = document.getElementById('emptyTip');
  if (filterBar && grid) {
    filterBar.addEventListener('click', function (e) {
      var btn = e.target.closest('.filter-btn');
      if (!btn) return;
      filterBar.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var f = btn.getAttribute('data-filter');
      var visible = 0;
      grid.querySelectorAll('.case-card').forEach(function (card) {
        var show = f === 'all' || card.getAttribute('data-cat') === f;
        card.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      if (emptyTip) emptyTip.hidden = visible > 0;
    });
  }

  /* 联系表单（FormSubmit 免费转发服务，无需服务器） */
  var form = document.getElementById('contactForm');
  var status = document.getElementById('formStatus');
  if (form && status) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        status.className = 'form-status err';
        status.textContent = '请完整填写带 * 的必填项。';
        form.reportValidity();
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = '提交中…';
      status.className = 'form-status';
      status.textContent = '';
      var email = (document.querySelector('.contact-info a[href^="mailto:"]') || { textContent: '' }).textContent.trim();
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      data._subject = '【官网询盘】' + (data.type || '') + ' - ' + (data.name || '');
      data._template = 'table';
      fetch('https://formsubmit.co/ajax/' + encodeURIComponent(email || '38308953@qq.com'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          btn.disabled = false;
          btn.textContent = '提交需求';
          if (res.ok && res.j && res.j.success === 'true') {
            status.className = 'form-status ok';
            status.textContent = '提交成功！我们会在 1-2 个工作日内与您联系。';
            form.reset();
          } else {
            status.className = 'form-status err';
            status.textContent = '提交未成功，请直接发邮件至 ' + (email || '38308953@qq.com') + '，或稍后重试。';
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = '提交需求';
          status.className = 'form-status err';
          status.textContent = '网络异常，请直接发邮件至 ' + (email || '38308953@qq.com') + '。';
        });
    });
  }
})();