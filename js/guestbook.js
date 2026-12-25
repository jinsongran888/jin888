/* 全站右下角 · 不记名留言板（只保留最新 10 条）
 * 数据走本机 8787 的 /api/guestbook（经隧道暴露）
 * 端点地址从 /data/guestbook-endpoint.json 读取（变了会自动刷新重试）
 */
(function () {
  if (window.__jin888GB) return;
  window.__jin888GB = true;

  var MAXLEN = 200;
  var state = { base: null, msgs: [] };

  function loadBase() {
    return fetch('/data/guestbook-endpoint.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return (j && j.base) ? j.base.replace(/\/$/, '') : null; })
      .catch(function () { return null; });
  }

  function fetchMsgs() {
    if (!state.base) return Promise.resolve();
    return fetch(state.base + '/api/guestbook?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && j.messages) {
          state.msgs = j.messages;
          render();
        }
      })
      .catch(function () {});
  }

  function fmt(ts) {
    var d = new Date(ts * 1000), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function render() {
    var box = document.getElementById('gb-list');
    if (!box) return;
    box.textContent = '';
    if (!state.msgs.length) {
      var e = document.createElement('div');
      e.className = 'gb-empty';
      e.textContent = '还没有留言，来说第一句吧。';
      box.appendChild(e);
      return;
    }
    state.msgs.slice().reverse().forEach(function (it) {
      var row = document.createElement('div');
      row.className = 'gb-item';
      var txt = document.createElement('div');
      txt.className = 'gb-text';
      txt.textContent = it.m;
      var meta = document.createElement('div');
      meta.className = 'gb-meta';
      meta.textContent = '匿名 · ' + fmt(it.t);
      row.appendChild(txt);
      row.appendChild(meta);
      box.appendChild(row);
    });
  }

  function doSend(v) {
    return fetch(state.base + '/api/guestbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ m: v })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function send() {
    var ta = document.getElementById('gb-input');
    var btn = document.getElementById('gb-send');
    var v = (ta.value || '').trim();
    if (!v) { ta.focus(); return; }
    if (v.length > MAXLEN) v = v.slice(0, MAXLEN);
    btn.disabled = true;
    btn.textContent = '发送中…';

    var p = state.base ? doSend(v) : Promise.reject(new Error('no base'));
    p.catch(function () {
      // 端点可能因隧道换 URL 过期了：重新拉一次再试
      return loadBase().then(function (nb) {
        if (nb) state.base = nb;
        if (!nb) throw new Error('no base');
        return doSend(v);
      });
    })
      .then(function (j) {
        if (j && j.messages) { state.msgs = j.messages; ta.value = ''; render(); }
        else if (j && j.error) { alert(j.error); throw new Error('rejected'); }
      })
      .catch(function (e) {
        if (!e || e.message !== 'rejected') alert('发送失败：留言板服务暂时连不上');
      })
      .then(function () { btn.disabled = false; btn.textContent = '发送'; });
  }

  function build() {
    var css = document.createElement('style');
    css.textContent = [
      '#gb-panel{position:fixed;right:12px;bottom:12px;z-index:999;width:272px;max-width:calc(100vw - 24px);',
      'background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.2);overflow:hidden;font-size:13px;',
      'border:1px solid #e6e9f4}',
      '#gb-panel header{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;',
      'background:#49b1f5;color:#fff;font-weight:600;font-size:13px}',
      '#gb-panel header span{font-weight:400;opacity:.85;font-size:11px}',
      '#gb-list{max-height:190px;overflow:auto;padding:6px 12px}',
      '.gb-item{padding:6px 0;border-bottom:1px dashed #e6e9f4}',
      '.gb-item:last-child{border-bottom:none}',
      '.gb-text{white-space:pre-wrap;word-break:break-word;color:#1e2233;line-height:1.5}',
      '.gb-meta{margin-top:2px;font-size:11px;color:#9aa1bb}',
      '.gb-empty{padding:14px 0;text-align:center;color:#9aa1bb}',
      '#gb-form{display:flex;gap:6px;padding:8px;border-top:1px solid #eef0f8;background:#fafbff}',
      '#gb-input{flex:1;resize:none;height:36px;border:1px solid #e3e8f7;border-radius:8px;padding:5px 8px;font:inherit;line-height:1.4}',
      '#gb-send{border:none;border-radius:8px;background:#49b1f5;color:#fff;padding:0 11px;cursor:pointer;font-size:12px}',
      '#gb-send:disabled{opacity:.6;cursor:default}',
      /* 把主题右下角那组小按钮往上让位 */
      '#rightside{bottom:300px !important}',
      '#gb-clear{display:none}'
    ].join('');
    document.head.appendChild(css);

    var panel = document.createElement('div');
    panel.id = 'gb-panel';
    panel.innerHTML =
      '<header><b>不记名留言板</b><span>只留最新 10 条</span></header>' +
      '<div id="gb-list"></div>' +
      '<div id="gb-form">' +
      '<textarea id="gb-input" maxlength="200" placeholder="匿名说点什么…"></textarea>' +
      '<button id="gb-send" type="button">发送</button>' +
      '</div>';
    document.body.appendChild(panel);

    panel.querySelector('#gb-send').addEventListener('click', send);
    panel.querySelector('#gb-input').addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
    });
  }

  function boot() {
    build();
    loadBase().then(function (base) {
      state.base = base;
      fetchMsgs();
      // 定时刷新列表（别人发的也能看到）
      setInterval(fetchMsgs, 30000);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
