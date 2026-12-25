/* 文章右下角 · 不记名留言板（只保留最新 10 条）
 * 数据走本机 8787 的 /api/guestbook（经 cloudflared 隧道暴露）
 * 端点地址从 /data/guestbook-endpoint.json 读取
 */
(function () {
  if (window.__jin888GB) return;
  window.__jin888GB = true;

  var MAXLEN = 200;
  var state = { base: null, open: false, msgs: [] };

  function isArticle() {
    return !!document.querySelector('#article-container, .post-content');
  }

  function loadBase() {
    return fetch('/data/guestbook-endpoint.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return (j && j.base) ? j.base.replace(/\/$/, '') : null; })
      .catch(function () { return null; });
  }

  function fetchMsgs() {
    if (!state.base) return Promise.resolve();
    return fetch(state.base + '/api/guestbook?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        state.msgs = (j && j.messages) || [];
        render();
      })
      .catch(function () { /* 忽略 */ });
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
    var foot = document.createElement('div');
    foot.className = 'gb-foot';
    foot.textContent = '只保留最新 ' + state.msgs.length + '/10 条';
    box.appendChild(foot);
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

    doSend(v)
      .catch(function () {
        // 端点可能因为隧道换 URL 过期了：重新拉一次再试
        return loadBase().then(function (nb) {
          if (nb && nb !== state.base) {
            state.base = nb;
            return doSend(v);
          }
          throw new Error('retry failed');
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

  function openPanel() {
    var panel = document.getElementById('gb-panel');
    if (!panel) return;
    state.open = true;
    panel.hidden = false;
    loadBase().then(function (b) { if (b) state.base = b; fetchMsgs(); });
  }

  function closePanel() {
    var panel = document.getElementById('gb-panel');
    if (!panel) return;
    state.open = false;
    panel.hidden = true;
  }

  function build() {
    var css = document.createElement('style');
    css.textContent = [
      '#gb-toggle{position:fixed;right:18px;bottom:120px;z-index:98;border:none;border-radius:99px;',
      'padding:9px 14px;background:#49b1f5;color:#fff;font-size:13px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18)}',
      '#gb-toggle:hover{filter:brightness(1.06)}',
      '#gb-panel{position:fixed;right:18px;bottom:168px;z-index:98;width:290px;max-width:calc(100vw - 36px);',
      'background:#fff;border-radius:14px;box-shadow:0 10px 34px rgba(0,0,0,.22);overflow:hidden;font-size:13px}',
      '#gb-panel header{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;',
      'background:#49b1f5;color:#fff;font-weight:600}',
      '#gb-panel header button{background:none;border:none;color:#fff;font-size:16px;cursor:pointer;line-height:1}',
      '#gb-list{max-height:240px;overflow:auto;padding:8px 12px}',
      '.gb-item{padding:7px 0;border-bottom:1px dashed #e6e9f4}',
      '.gb-item:last-child{border-bottom:none}',
      '.gb-text{white-space:pre-wrap;word-break:break-word;color:#1e2233}',
      '.gb-meta{margin-top:3px;font-size:11px;color:#9aa1bb}',
      '.gb-empty{padding:16px 0;text-align:center;color:#9aa1bb}',
      '.gb-foot{padding:4px 0 2px;font-size:11px;color:#b1b7ca;text-align:right}',
      '#gb-form{display:flex;gap:6px;padding:8px 10px;border-top:1px solid #eef0f8;background:#fafbff}',
      '#gb-input{flex:1;resize:none;height:38px;border:1px solid #e3e8f7;border-radius:8px;padding:6px 8px;font:inherit}',
      '#gb-send{border:none;border-radius:8px;background:#49b1f5;color:#fff;padding:0 12px;cursor:pointer}',
      '#gb-send:disabled{opacity:.6;cursor:default}'
    ].join('');
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.id = 'gb-toggle';
    btn.type = 'button';
    btn.textContent = '留言板';
    btn.addEventListener('click', function () {
      state.open ? closePanel() : openPanel();
    });

    var panel = document.createElement('div');
    panel.id = 'gb-panel';
    panel.hidden = true;
    panel.innerHTML =
      '<header><span>不记名留言板</span><button id="gb-close" type="button" title="关闭">×</button></header>' +
      '<div id="gb-list"></div>' +
      '<div id="gb-form">' +
      '<textarea id="gb-input" maxlength="200" placeholder="说点什么（匿名，200 字内）"></textarea>' +
      '<button id="gb-send" type="button">发送</button>' +
      '</div>';

    document.body.appendChild(btn);
    document.body.appendChild(panel);

    panel.querySelector('#gb-close').addEventListener('click', closePanel);
    var sendBtn = panel.querySelector('#gb-send');
    sendBtn.addEventListener('click', send);
    panel.querySelector('#gb-input').addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
    });
  }

  function boot() {
    if (!isArticle()) return;
    loadBase().then(function (base) {
      if (!base) return;           // 端点未发布就不显示
      state.base = base;
      build();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
