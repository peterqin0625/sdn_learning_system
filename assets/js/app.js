/* ==========================================================================
 * app.js —— 软件定义网络（SDN）学习系统 主程序
 * 纯前端实现：Hash 路由 + 视图渲染 + 本地持久化
 * ========================================================================== */
(function () {
  'use strict';

  var B = window.SDN_BANK, S = window.Store;
  var view = document.getElementById('view');
  var crumb = document.getElementById('crumb');
  var modal = document.getElementById('modal');
  var modalBox = document.getElementById('modalBox');

  /* ------------------------------ 工具 ------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function letter(i) { return 'ABCDEFGH'[i] || '?'; }
  function pct(n) { return (n * 100).toFixed(1).replace('.0', '') + '%'; }
  function fmtSec(s) {
    s = Math.max(0, Math.floor(s));
    var m = Math.floor(s / 60), ss = s % 60;
    return ('0' + m).slice(-2) + ':' + ('0' + ss).slice(-2);
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function equalSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort(), y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  function toast(msg, kind) {
    var wrap = document.getElementById('toastWrap');
    var d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.textContent = msg;
    wrap.appendChild(d);
    setTimeout(function () {
      d.style.transition = 'opacity .2s,transform .2s';
      d.style.opacity = '0'; d.style.transform = 'translateY(-6px)';
      setTimeout(function () { d.remove(); }, 220);
    }, 2200);
  }
  function openModal(html) { modalBox.innerHTML = html; modal.hidden = false; }
  function closeModal() { modal.hidden = true; modalBox.innerHTML = ''; }

  /* ------------------------------ 主题与字号 ------------------------------ */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    S.setSetting('theme', t);
  }
  function applyFont(f) {
    document.documentElement.setAttribute('data-fs', f || 'm');
  }
  document.getElementById('themeBtn').addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    if (currentRoute === 'analysis' || currentRoute === 'overview') render();
  });
  modal.addEventListener('click', function (e) {
    if (e.target.getAttribute && e.target.getAttribute('data-close')) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  /* ------------------------------ 侧栏计数 ------------------------------ */
  function syncNav() {
    var o = S.overall();
    $$('[data-count="wrong"]').forEach(function (n) { n.textContent = o.wrong; });
    $$('[data-count="fav"]').forEach(function (n) { n.textContent = o.fav; });
    document.getElementById('footTotal').textContent = o.total;
  }

  /* ==========================================================================
   * 路由
   * ========================================================================== */
  var currentRoute = 'overview';
  var ROUTES = {
    overview: { title: '概览', render: viewOverview },
    practice: { title: '开始练习', render: viewPracticeSetup },
    quiz: { title: '答题', render: viewQuiz },
    result: { title: '练习结果', render: viewResult },
    bank: { title: '题库浏览', render: viewBank },
    wrong: { title: '错题本', render: viewWrong },
    fav: { title: '收藏夹', render: viewFav },
    analysis: { title: '数据分析', render: viewAnalysis },
    settings: { title: '设置', render: viewSettings },
    about: { title: '关于系统', render: viewAbout }
  };

  function go(hash) {
    if (location.hash === hash) render(); else location.hash = hash;
  }

  function render() {
    var hash = location.hash.replace(/^#\/?/, '') || 'overview';
    var name = hash.split('?')[0];
    var route = ROUTES[name] || ROUTES.overview;
    currentRoute = ROUTES[name] ? name : 'overview';
    view.innerHTML = '';
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    route.render();
    // 导航高亮
    var navKey = currentRoute === 'quiz' || currentRoute === 'result' ? 'practice' : currentRoute;
    $$('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === navKey);
    });
    crumb.innerHTML = '<span>首页</span><i>/</i><b>' + esc(route.title) + '</b>';
    syncNav();
    if (currentRoute === 'quiz') startTimer();
    else stopTimer();
  }

  window.addEventListener('hashchange', render);

  /* ==========================================================================
   * 视图 1：概览
   * ========================================================================== */
  function viewOverview() {
    var o = S.overall();
    var chs = S.chapterStats();
    var session = S.state.session;

    var weakest = chs.slice().sort(function (a, b) {
      var ra = a.total ? a.right / a.total : 1, rb = b.total ? b.right / b.total : 1;
      return ra - rb;
    })[0];
    var tips = [];
    if (o.answered === 0) {
      tips.push('当前还没有练习记录，建议从「顺序练习」开始，按章节推进。');
      tips.push('先阅读对应章节教材，再做题，正确率会更稳定。');
      tips.push('遇到拿不准的题目，用「解析存疑」标记，课后统一问老师。');
    } else {
      tips.push('薄弱章节：第 ' + weakest.no + ' 章「' + esc(weakest.short) + '」，已掌握 ' +
        Math.round(weakest.total ? weakest.right / weakest.total * 100 : 0) + '%，建议优先复习。');
      if (o.wrong > 0) tips.push('错题本积压 ' + o.wrong + ' 题，建议今天完成一轮「错题重做」。');
      if (o.doubt > 0) tips.push('有 ' + o.doubt + ' 道题标记为解析存疑，可结合教材与实验再核对一遍。');
      if (o.wrong === 0 && o.answered > 0) tips.push('当前没有错题，可尝试「随机练习 30 题」检验真实水平。');
    }

    var modes = [
      { icon: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>', name: '顺序练习', desc: '从上一次进度接着做', act: 'seq' },
      { icon: '<path d="M4 7h5l3 5 3-5h5"/><path d="M4 17h16"/>', name: '随机练习', desc: '随机抽取 30 题', act: 'rand' },
      { icon: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>', name: '错题重做', desc: o.wrong + ' 题待巩固', act: 'wrong' }
    ];

    view.innerHTML =
      '<section class="hero">' +
        '<div class="hero-top">' +
          '<img class="hero-logo" src="assets/logo-white.png" alt="江西软件职业技术大学" />' +
          '<div class="hero-badge">2026 教学版</div>' +
        '</div>' +
        '<h1>软件定义网络（SDN）· 学习系统</h1>' +
        '<div class="meta">江西软件职业技术大学　网络工程学院<i>|</i>题库 ' + o.total + ' 题　·　全题带解析<i>|</i>10 个章节　·　3 类题型</div>' +
        '<div class="hero-stats">' +
          '<div class="hero-stat"><span>已练题目</span><b>' + o.answered + '</b></div>' +
          '<div class="hero-stat"><span>正确率</span><b>' + (o.attempts ? pct(o.accuracy) : '—') + '</b></div>' +
          '<div class="hero-stat"><span>错题</span><b>' + o.wrong + '</b></div>' +
          '<div class="hero-stat"><span>完成度</span><b>' + Math.round(o.completion * 100) + '%</b></div>' +
        '</div>' +
      '</section>' +

      '<div class="stat-grid">' +
        statCard('chip', '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>', '题库总量', o.total, '题') +
        statCard('chip green', '<path d="M20 6L9 17l-5-5"/>', '已掌握', o.mastered, '题') +
        statCard('chip red', '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', '待巩固', o.wrong, '题') +
        statCard('chip amber', '<path d="M12 3.5L22 20H2z"/><path d="M12 9v5M12 17.2v.1"/>', '解析存疑', o.doubt, '题') +
      '</div>' +

      (session && !session.finished ?
        '<div class="card" style="margin-top:16px;padding:14px 18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
          '<div class="chip"><svg viewBox="0 0 24 24"><polygon points="9 7 17 12 9 17"/></svg></div>' +
          '<div style="flex:1"><strong style="font-size:13.5px">存在未完成的练习</strong>' +
          '<div style="font-size:12.5px;color:var(--muted)">' + esc(session.title) + '　·　已完成 ' + session.answered + ' / ' + session.qids.length + ' 题</div></div>' +
          '<button class="btn" data-act="dropSession">放弃</button>' +
          '<button class="btn primary" data-act="resume">继续练习</button>' +
        '</div>' : '') +

      '<div class="section-head"><h2>练习模式</h2><span class="hint">题目与选项均可随机</span></div>' +
      '<div class="mode-grid">' +
        modes.map(function (m) {
          return '<div class="card mode" data-mode="' + m.act + '">' +
            '<div class="chip"><svg viewBox="0 0 24 24">' + m.icon + '</svg></div>' +
            '<h3>' + m.name + '</h3><p>' + m.desc + '</p>' +
            '<svg class="arrow" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>' +
          '</div>';
        }).join('') +
      '</div>' +

      '<div class="two-col">' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 8px"><h2>章节掌握度</h2>' +
            '<span class="link" data-act="toAnalysis">查看详情</span></div>' +
          chs.map(function (c) {
            var p = c.total ? Math.min(100, Math.round(c.right / c.total * 100)) : 0;
            return '<div class="chapter-row">' +
              '<span class="nm" title="' + esc(c.name) + '">' + c.no + '. ' + esc(c.short) + '</span>' +
              '<span class="bar"><i style="width:' + p + '%"></i></span>' +
              '<span class="pct">' + p + '%</span>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 10px"><h2>近 7 天练习</h2><span class="hint">题 / 正确</span></div>' +
          Charts.trend(S.last7(), { width: 460, height: 186 }) +
          '<div class="legend"><span><i style="background:#4f7dfb"></i>练习题量</span><span><i style="background:#34c07a"></i>答对题量</span></div>' +
          '<div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--line)">' +
            '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">学习建议</div>' +
            tips.map(function (t) {
              return '<div style="display:flex;gap:7px;font-size:12.5px;line-height:1.7;color:var(--text-2);margin-bottom:5px">' +
                '<span style="color:var(--brand)">·</span><span>' + t + '</span></div>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    $$('.mode', view).forEach(function (el) {
      el.addEventListener('click', function () {
        var m = el.getAttribute('data-mode');
        if (m === 'seq') { startSession(buildQuestions({ mode: 'sequence', count: 0 }), '顺序练习'); }
        else if (m === 'rand') { startSession(buildQuestions({ mode: 'random', count: 30 }), '随机练习 · 30 题'); }
        else { location.hash = '#/wrong'; }
      });
    });
    var resume = $('[data-act="resume"]', view);
    if (resume) resume.addEventListener('click', function () { go('#/quiz'); });
    var drop = $('[data-act="dropSession"]', view);
    if (drop) drop.addEventListener('click', function () { S.clearSession(); render(); toast('已放弃未完成的练习'); });
    var ta = $('[data-act="toAnalysis"]', view);
    if (ta) ta.addEventListener('click', function () { go('#/analysis'); });
  }

  function statCard(cls, icon, label, val, unit) {
    return '<div class="card stat">' +
      '<div class="' + cls + '"><svg viewBox="0 0 24 24">' + icon + '</svg></div>' +
      '<div class="txt"><span>' + label + '</span><b>' + val + '<em>' + (unit || '') + '</em></b></div>' +
    '</div>';
  }

  /* ==========================================================================
   * 视图 2：练习设置
   * ========================================================================== */
  var setup = { mode: 'sequence', chapter: 'all', count: 30, types: { single: true, multi: true, judge: true }, diffs: { 1: true, 2: true, 3: true }, shuffleOpt: false };

  function buildQuestions(cfg) {
    var pool = B.questions.filter(function (q) {
      if (cfg.chapter && cfg.chapter !== 'all' && q.ch !== cfg.chapter) return false;
      if (cfg.types && !cfg.types[q.type]) return false;
      if (cfg.diffs && !cfg.diffs[q.diff]) return false;
      return true;
    });
    var list;
    if (cfg.mode === 'wrong') {
      list = pool.filter(function (q) { return S.isWrong(q.id); });
    } else if (cfg.mode === 'fav') {
      list = pool.filter(function (q) { return S.isFav(q.id); });
    } else if (cfg.mode === 'random') {
      list = shuffle(pool).slice(0, cfg.count || 30);
    } else if (cfg.mode === 'sequence') {
      list = pool.slice();
      // 从第一道未作答的题目开始
      var startIdx = list.findIndex(function (q) { return !S.recOf(q.id); });
      if (startIdx > 0) list = list.slice(startIdx).concat(list.slice(0, startIdx));
    } else {
      list = pool.slice();
    }
    return list;
  }

  function viewPracticeSetup() {
    var chs = S.chapterStats();
    var session = S.state.session;

    view.innerHTML =
      '<div class="section-head" style="margin-top:0"><h2>创建练习</h2><span class="hint">可按章节、题型、难度自由组合</span></div>' +
      '<div class="setup-grid">' +
        '<div class="card panel-pad">' +
          '<div class="field"><label>练习模式</label><div class="seg" id="segMode">' +
            segBtn('sequence', '顺序练习', setup.mode) + segBtn('random', '随机练习', setup.mode) +
            segBtn('chapter', '章节练习', setup.mode) + segBtn('wrong', '错题重做', setup.mode) +
            segBtn('fav', '收藏练习', setup.mode) +
          '</div></div>' +

          '<div class="field" id="chapterField" style="' + (setup.mode === 'chapter' ? '' : 'display:none') + '">' +
            '<label>选择章节</label><select id="selChapter" style="width:100%;max-width:520px">' +
              '<option value="all">全部章节</option>' +
              B.chapters.map(function (c) {
                return '<option value="' + c.id + '"' + (setup.chapter === c.id ? ' selected' : '') + '>' +
                  c.no + '. ' + esc(c.name) + '（' + (chs.filter(function (x) { return x.id === c.id; })[0].total) + ' 题）</option>';
              }).join('') +
            '</select></div>' +

          '<div class="field"><label>题型</label><div class="chk-list">' +
            chk('single', '单选题', setup.types.single) + chk('multi', '多选题', setup.types.multi) + chk('judge', '判断题', setup.types.judge) +
          '</div></div>' +

          '<div class="field"><label>难度</label><div class="chk-list">' +
            chkD(1, '基础', setup.diffs[1]) + chkD(2, '进阶', setup.diffs[2]) + chkD(3, '挑战', setup.diffs[3]) +
          '</div></div>' +

          '<div class="field" id="countField" style="' + (setup.mode === 'random' ? '' : 'display:none') + '">' +
            '<label>题目数量</label><div class="range-wrap">' +
              '<input type="range" id="rngCount" min="5" max="100" step="5" value="' + setup.count + '" />' +
              '<span class="range-val" id="rngVal">' + setup.count + ' 题</span>' +
            '</div></div>' +

          '<div class="field" style="margin-bottom:4px"><label>作答偏好</label>' +
            '<div class="chk-list">' +
              '<label class="chk' + (setup.shuffleOpt ? ' on' : '') + '" id="chkShuffle"><input type="checkbox"' + (setup.shuffleOpt ? ' checked' : '') + ' />' +
                '<span class="box"></span>选项乱序</label>' +
            '</div></div>' +
        '</div>' +

        '<div class="card panel-pad summary-box">' +
          '<div style="font-size:12.5px;color:var(--muted);margin-bottom:2px">本次练习</div>' +
          '<div class="big" id="sumCount">—</div>' +
          '<div style="font-size:12px;color:var(--muted-2);margin-bottom:14px">道题目</div>' +
          '<div class="kv"><span>预计用时</span><b id="sumTime">—</b></div>' +
          '<div class="kv"><span>覆盖章节</span><b id="sumCh">—</b></div>' +
          '<div class="kv"><span>题型组合</span><b id="sumType">—</b></div>' +
          '<div class="kv"><span>即时判题</span><b>' + (S.getSetting('instantFeedback') ? '开启' : '关闭') + '</b></div>' +
          '<button class="btn primary" id="btnStart" style="width:100%;margin-top:16px;height:40px">开始练习</button>' +
          (session && !session.finished ? '<button class="btn" id="btnResume" style="width:100%;margin-top:9px">继续上次：' + esc(session.title) + '</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="card panel-pad" style="margin-top:16px">' +
        '<div class="section-head" style="margin:0 0 10px"><h2>练习建议</h2><span class="hint">按认知顺序推进，效果更好</span></div>' +
        '<div class="about-grid" style="gap:20px;margin-top:0">' +
          '<div>' +
            '<div style="font-size:12.5px;line-height:1.9;color:var(--text-2)">' +
              '<p><strong>第一轮（章节）：</strong>学完一章教材与实验后，选择"章节练习"，只做该章题目，正确率达到 80% 再进入下一章。</p>' +
              '<p><strong>第二轮（顺序）：</strong>全部章节学完后使用"顺序练习"，系统会从上次中断处继续，适合系统过一遍题库。</p>' +
              '<p><strong>第三轮（随机 + 错题）：</strong>随机抽题检验真实水平，再集中"错题重做"直至错题清零。</p>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div style="font-size:12.5px;line-height:1.9;color:var(--text-2)">' +
              '<p><strong>答题技巧：</strong>多选题先判断题干主体，再逐项排除；判断题注意"必须/完全/彻底"等绝对化表述。</p>' +
              '<p><strong>错题处理：</strong>错题会进入错题本，连续答对 2 次后自动移出；不确定的解析用"解析存疑"标记。</p>' +
              '<p><strong>实验结合：</strong>OpenFlow 流表、OVS 命令类题目建议在 Mininet 中动手验证，记忆更牢固。</p>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    function segBtn(v, t, cur) {
      return '<button data-v="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + t + '</button>';
    }
    function chk(v, t, on) {
      return '<label class="chk' + (on ? ' on' : '') + '" data-type="' + v + '"><input type="checkbox"' + (on ? ' checked' : '') + '/>' +
        '<span class="box"></span>' + t + '</label>';
    }
    function chkD(v, t, on) {
      return '<label class="chk' + (on ? ' on' : '') + '" data-diff="' + v + '"><input type="checkbox"' + (on ? ' checked' : '') + '/>' +
        '<span class="box"></span>' + t + '</label>';
    }

    $('#segMode', view).addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setup.mode = b.getAttribute('data-v');
      $$('#segMode button', view).forEach(function (x) { x.classList.toggle('on', x === b); });
      $('#chapterField', view).style.display = setup.mode === 'chapter' ? '' : 'none';
      $('#countField', view).style.display = setup.mode === 'random' ? '' : 'none';
      updateSummary();
    });
    var selCh = $('#selChapter', view);
    if (selCh) selCh.addEventListener('change', function () { setup.chapter = selCh.value; updateSummary(); });
    $$('[data-type]', view).forEach(function (lab) {
      lab.addEventListener('click', function (e) {
        e.preventDefault();
        var k = lab.getAttribute('data-type');
        setup.types[k] = !setup.types[k];
        lab.classList.toggle('on', setup.types[k]);
      });
    });
    $$('[data-diff]', view).forEach(function (lab) {
      lab.addEventListener('click', function (e) {
        e.preventDefault();
        var k = lab.getAttribute('data-diff');
        setup.diffs[k] = !setup.diffs[k];
        lab.classList.toggle('on', setup.diffs[k]);
      });
    });
    var rng = $('#rngCount', view);
    if (rng) rng.addEventListener('input', function () {
      setup.count = +rng.value;
      $('#rngVal', view).textContent = setup.count + ' 题';
      updateSummary();
    });
    var sh = $('#chkShuffle', view);
    if (sh) sh.addEventListener('click', function (e) {
      e.preventDefault();
      setup.shuffleOpt = !setup.shuffleOpt;
      sh.classList.toggle('on', setup.shuffleOpt);
    });

    $('#btnStart', view).addEventListener('click', function () {
      var list = buildQuestions(setup);
      if (!list.length) { toast('当前筛选条件下没有题目，请调整条件', 'bad'); return; }
      var titleMap = { sequence: '顺序练习', random: '随机练习', chapter: '章节练习', wrong: '错题重做', fav: '收藏练习' };
      var extra = setup.mode === 'chapter' && setup.chapter !== 'all'
        ? ' · ' + B.chapters.filter(function (c) { return c.id === setup.chapter; })[0].short : '';
      startSession(list, titleMap[setup.mode] + extra);
    });
    if (session && !session.finished) {
      $('#btnResume', view).addEventListener('click', function () { go('#/quiz'); });
    }

    updateSummary();

    function updateSummary() {
      var list = buildQuestions(setup);
      $('#sumCount', view).textContent = list.length;
      $('#sumTime', view).textContent = Math.max(1, Math.round(list.length * 0.9)) + ' 分钟';
      var chSet = {}; list.forEach(function (q) { chSet[q.ch] = 1; });
      var n = Object.keys(chSet).length;
      $('#sumCh', view).textContent = n ? (n + ' 个章节') : '—';
      var tName = { single: '单选', multi: '多选', judge: '判断' };
      var ts = Object.keys(setup.types).filter(function (k) { return setup.types[k]; }).map(function (k) { return tName[k]; });
      $('#sumType', view).textContent = ts.length ? ts.join(' / ') : '未选择';
    }
  }

  /* ==========================================================================
   * 练习会话
   * ========================================================================== */
  var timerId = null;

  function startSession(list, title) {
    var sess = {
      title: title,
      qids: list.map(function (q) { return q.id; }),
      idx: 0,
      sel: {},
      judged: {},
      results: {},
      order: {},
      startedAt: Date.now(),
      elapsed: 0,
      answered: 0,
      correct: 0,
      finished: false
    };
    if (setup.shuffleOpt || S.getSetting('shuffleOptions')) {
      sess.qids.forEach(function (id) {
        var q = S.QMAP[id];
        sess.order[id] = shuffle(q.opts.map(function (_, i) { return i; }));
      });
    }
    S.setSession(sess);
    go('#/quiz');
  }

  function session() { return S.state.session; }

  function startTimer() {
    stopTimer();
    timerId = setInterval(function () {
      var s = session();
      if (!s || s.finished) return;
      s.elapsed = Math.floor((Date.now() - s.startedAt) / 1000);
      var t = document.getElementById('tmr');
      if (t) t.textContent = fmtSec(s.elapsed);
    }, 1000);
  }
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

  function viewQuiz() {
    var s = session();
    if (!s || !s.qids.length) {
      view.innerHTML = '<div class="card empty"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.1"/></svg>' +
        '还没有进行中的练习<div style="margin-top:14px"><button class="btn primary" data-act="toSetup">去创建练习</button></div></div>';
      var b = $('[data-act="toSetup"]', view);
      if (b) b.addEventListener('click', function () { go('#/practice'); });
      return;
    }
    if (s.finished) { go('#/result'); return; }

    var q = S.QMAP[s.qids[s.idx]];
    if (!q) { s.idx = 0; }
    q = S.QMAP[s.qids[s.idx]];
    var judged = !!s.judged[q.id];
    var sel = s.sel[q.id] || [];
    var order = s.order[q.id] || q.opts.map(function (_, i) { return i; });
    var instant = S.getSetting('instantFeedback');
    var showEx = judged && (instant || S.getSetting('showExplain') !== 'never');

    var typeName = { single: '单选题', multi: '多选题', judge: '判断题' }[q.type];
    var diffName = { 1: '基础', 2: '进阶', 3: '挑战' }[q.diff];
    var ch = B.chapters.filter(function (c) { return c.id === q.ch; })[0];

    var optsHtml = order.map(function (oi, pos) {
      var cls = 'opt';
      if (judged) {
        if (q.ans.indexOf(oi) >= 0) cls += ' ok';
        else if (sel.indexOf(oi) >= 0) cls += ' bad';
      } else if (sel.indexOf(oi) >= 0) cls += ' sel';
      var mark = '';
      if (judged) {
        if (q.ans.indexOf(oi) >= 0) mark = '<span class="mark">正确答案</span>';
        else if (sel.indexOf(oi) >= 0) mark = '<span class="mark">你的选择</span>';
      }
      return '<div class="' + cls + '" data-oi="' + oi + '">' +
        '<span class="k">' + letter(pos) + '</span><span>' + esc(q.opts[oi]) + '</span>' + mark + '</div>';
    }).join('');

    var sheetCells = s.qids.map(function (id, i) {
      var cls = 'sq';
      if (s.judged[id]) cls += s.results[id] ? ' ok' : ' bad';
      else if (s.sel[id] && s.sel[id].length) cls += ' done';
      if (i === s.idx) cls += ' cur';
      return '<button class="' + cls + '" data-goto="' + i + '">' + (i + 1) + '</button>';
    }).join('');

    view.innerHTML =
      '<div class="practice-grid">' +
        '<div>' +
          '<div class="card q-card">' +
            '<div class="q-head">' +
              '<span class="tag">' + esc(ch ? ch.no + '. ' + ch.short : '') + '</span>' +
              '<span class="tag type">' + typeName + '</span>' +
              '<span class="tag d' + q.diff + '">' + diffName + '</span>' +
              '<span class="tag dim">' + esc(q.tag) + '</span>' +
              '<span class="q-no">' + (s.idx + 1) + ' / ' + s.qids.length + '</span>' +
            '</div>' +
            '<div class="q-stem">' + esc(q.q) + '</div>' +
            '<div class="opts" id="opts">' + optsHtml + '</div>' +
            (q.type === 'multi' && !judged && instant ?
              '<div style="margin-top:14px"><button class="btn primary" id="btnSubmit">提交答案（多选）</button>' +
              '<span style="font-size:12px;color:var(--muted-2);margin-left:10px">已选 ' + sel.length + ' 项</span></div>' : '') +
            (showEx ?
              '<div class="explain"><div class="ex-title"><svg viewBox="0 0 24 24"><path d="M12 3l2.4 5.4 5.9.6-4.4 4 1.3 5.8L12 15.9 6.8 18.8 8.1 13 3.7 9l5.9-.6z"/></svg>解析</div>' +
                esc(q.exp) + (q.ext ? '<div class="ex-ext">' + esc(q.ext) + '</div>' : '') + '</div>' : '') +
            '<div class="q-actions">' +
              '<button class="btn" id="btnPrev"' + (s.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
              '<button class="btn primary" id="btnNext">' + (s.idx === s.qids.length - 1 ? '完成练习' : '下一题') + '</button>' +
              '<button class="iconlink' + (S.isFav(q.id) ? ' on' : '') + '" id="btnFav"><svg viewBox="0 0 24 24"><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/></svg>收藏</button>' +
              '<button class="iconlink' + (S.isDoubt(q.id) ? ' on flag' : '') + '" id="btnDoubt"><svg viewBox="0 0 24 24"><path d="M12 3L22 20H2z"/><path d="M12 9v5M12 17.2v.1"/></svg>解析存疑</button>' +
              '<span class="spacer"></span>' +
              '<button class="iconlink" id="btnQuit"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>退出</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card sheet">' +
          '<div class="timer"><span>用时</span><b id="tmr">' + fmtSec(s.elapsed) + '</b></div>' +
          '<h4><span>答题卡</span><span>' + s.answered + ' / ' + s.qids.length + '</span></h4>' +
          '<div class="sheet-grid" id="sheet">' + sheetCells + '</div>' +
          '<div class="sheet-legend">' +
            '<span><i style="background:#e9f9f0"></i>正确</span>' +
            '<span><i style="background:#fef1f4"></i>错误</span>' +
            '<span><i style="background:#eef1ff"></i>已选未判</span>' +
            '<span><i style="background:#f4f6fb"></i>未作答</span>' +
          '</div>' +
          '<button class="btn primary" id="btnFinish" style="width:100%;margin-top:14px">交卷并查看结果</button>' +
        '</div>' +
      '</div>';

    /* ---- 选项交互 ---- */
    var optsEl = $('#opts', view);
    optsEl.addEventListener('click', function (e) {
      var d = e.target.closest('.opt'); if (!d) return;
      var st = session();
      if (st.judged[q.id]) return;
      var oi = +d.getAttribute('data-oi');
      var cur = st.sel[q.id] || [];
      if (q.type === 'multi') {
        var i = cur.indexOf(oi);
        if (i >= 0) cur.splice(i, 1); else cur.push(oi);
        st.sel[q.id] = cur;
        S.setSession(st);
        if (instant) {
          if (cur.length) { d.classList.toggle('sel'); }
          render();
        } else {
          d.classList.toggle('sel');
          var hint = document.querySelector('#btnSubmit + span');
          if (hint) hint.textContent = '已选 ' + cur.length + ' 项';
        }
      } else {
        st.sel[q.id] = [oi];
        judge(st, q, true);
      }
    });

    var sub = $('#btnSubmit', view);
    if (sub) sub.addEventListener('click', function () {
      var st = session();
      if (!(st.sel[q.id] || []).length) { toast('请先选择答案', 'bad'); return; }
      judge(st, q, true);
    });

    /* ---- 判题 ---- */
    function judge(st, qq, record) {
      var st2 = session();
      var sel2 = (st2.sel[qq.id] || []).slice();
      var ok = equalSet(sel2, qq.ans);
      st2.judged[qq.id] = true;
      st2.results[qq.id] = ok;
      st2.answered += 1;
      if (ok) st2.correct += 1;
      if (record) S.answer(qq.id, sel2, ok);
      S.setSession(st2);
      render();
      if (S.getSetting('autoNext') && ok && st2.idx < st2.qids.length - 1) {
        setTimeout(function () {
          var st3 = session();
          if (!st3) return;
          st3.idx += 1; S.setSession(st3); render();
        }, 520);
      }
    }

    $('#btnPrev', view).addEventListener('click', function () {
      var st = session(); if (st.idx > 0) { st.idx--; S.setSession(st); render(); }
    });
    $('#btnNext', view).addEventListener('click', function () {
      var st = session();
      if (!st.judged[q.id] && !S.getSetting('instantFeedback')) {
        // 非即时判题模式：未作答也允许跳过，但记录为未作答
      }
      if (st.idx < st.qids.length - 1) { st.idx++; S.setSession(st); render(); }
      else finishSession();
    });
    $('#btnFav', view).addEventListener('click', function () {
      var on = S.toggleFav(q.id);
      toast(on ? '已加入收藏夹' : '已取消收藏', 'ok');
      syncNav(); render();
    });
    $('#btnDoubt', view).addEventListener('click', function () {
      var on = S.toggleDoubt(q.id);
      toast(on ? '已标记解析存疑，可在概览中查看' : '已取消存疑标记', 'ok');
      syncNav(); render();
    });
    $('#btnQuit', view).addEventListener('click', function () {
      openModal('<h3>退出本次练习？</h3><p style="font-size:13px;color:var(--muted);line-height:1.8">' +
        '已作答的题目会自动保存，练习进度不会丢失，可稍后从"开始练习"页面继续。</p>' +
        '<div style="display:flex;justify-content:flex-end;gap:9px;margin-top:18px">' +
        '<button class="btn" data-close="1">取消</button><button class="btn primary" id="mQuit">退出</button></div>');
      $('#mQuit').addEventListener('click', function () { closeModal(); go('#/practice'); });
    });
    $('#btnFinish', view).addEventListener('click', finishSession);
    $('#sheet', view).addEventListener('click', function (e) {
      var b = e.target.closest('[data-goto]'); if (!b) return;
      var st = session(); st.idx = +b.getAttribute('data-goto'); S.setSession(st); render();
    });

    /* ---- 快捷键 ---- */
    document.onkeydown = function (e) {
      if (!document.getElementById('opts')) return;
      if (modal.hidden === false) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      var st = session(); if (!st) return;
      var qq = S.QMAP[st.qids[st.idx]];
      var k = e.key.toUpperCase();
      var ord = st.order[qq.id] || qq.opts.map(function (_, i) { return i; });
      if (['A', 'B', 'C', 'D', 'E'].indexOf(k) >= 0) {
        var pos = 'ABCDE'.indexOf(k);
        if (pos < ord.length && !st.judged[qq.id]) {
          e.preventDefault();
          var oi = ord[pos];
          if (qq.type === 'multi') {
            var cur = st.sel[qq.id] || [];
            var i2 = cur.indexOf(oi);
            if (i2 >= 0) cur.splice(i2, 1); else cur.push(oi);
            st.sel[qq.id] = cur; S.setSession(st); render();
          } else { st.sel[qq.id] = [oi]; judge(st, qq, true); }
        }
      } else if (e.key === 'Enter') {
        if (qq.type === 'multi' && !st.judged[qq.id]) { var b = $('#btnSubmit', view); if (b) b.click(); }
        else { var n = $('#btnNext', view); if (n) n.click(); }
      } else if (e.key === 'ArrowRight') { var n2 = $('#btnNext', view); if (n2) n2.click(); }
      else if (e.key === 'ArrowLeft') { var p = $('#btnPrev', view); if (p && !p.disabled) p.click(); }
      else if (k === 'F') { var f = $('#btnFav', view); if (f) f.click(); }
      else if (k === 'D') { var d = $('#btnDoubt', view); if (d) d.click(); }
    };
  }

  function finishSession() {
    var st = session(); if (!st) return;
    st.finished = true;
    st.elapsed = Math.floor((Date.now() - st.startedAt) / 1000);
    S.setSession(st);
    go('#/result');
  }

  /* ==========================================================================
   * 视图 3：结果
   * ========================================================================== */
  function viewResult() {
    var s = session();
    if (!s) { go('#/overview'); return; }
    var total = s.qids.length;
    var done = s.answered;
    var correct = s.correct;
    var rate = done ? correct / done : 0;
    var wrongIds = s.qids.filter(function (id) { return s.judged[id] && !s.results[id]; });

    view.innerHTML =
      '<div class="card result-hero">' +
        '<div class="ring">' + Charts.ring(rate * 100, { size: 150, stroke: 13, label: '正确率', color: rate >= 0.8 ? '#34c07a' : rate >= 0.6 ? '#f0a92e' : '#e11d48' }) + '</div>' +
        '<h2>' + (rate >= 0.9 ? '表现出色，继续保持！' : rate >= 0.75 ? '掌握良好，注意查漏补缺' : rate >= 0.6 ? '基础尚可，建议重点复习错题' : '需要加强，建议回到章节精读') + '</h2>' +
        '<p>' + esc(s.title) + '　·　用时 ' + fmtSec(s.elapsed) + '</p>' +
        '<div class="res-grid">' +
          '<div><b>' + total + '</b><span>题目总数</span></div>' +
          '<div><b>' + done + '</b><span>已作答</span></div>' +
          '<div><b>' + correct + '</b><span>答对</span></div>' +
          '<div><b>' + wrongIds.length + '</b><span>答错</span></div>' +
        '</div>' +
      '</div>' +

      (wrongIds.length ?
        '<div class="card" style="margin-top:16px"><div class="panel-pad" style="padding-bottom:6px"><div class="section-head" style="margin:0">' +
          '<h2>本次错题（' + wrongIds.length + '）</h2><span class="hint">已自动加入错题本</span></div></div>' +
          '<div style="padding:0 18px 16px">' + wrongIds.map(function (id) {
            var q = S.QMAP[id];
            return '<div style="padding:11px 0;border-bottom:1px dashed var(--line);font-size:13px;line-height:1.7">' +
              '<span class="tag d' + q.diff + '" style="margin-right:8px">' + esc(q.tag) + '</span>' + esc(q.q) +
              '<div style="color:var(--ok);font-size:12.5px;margin-top:4px">正确答案：' + q.ans.map(function (i) { return letter(i) + '. ' + q.opts[i]; }).join('　') + '</div>' +
            '</div>';
          }).join('') + '</div></div>' : '') +

      '<div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">' +
        '<button class="btn primary" id="rAgain">重新练习本组题目</button>' +
        (wrongIds.length ? '<button class="btn" id="rWrong">只练错题</button>' : '') +
        '<button class="btn" id="rBack">返回概览</button>' +
        '<button class="btn" id="rAnalysis">查看数据分析</button>' +
      '</div>';

    $('#rBack', view).addEventListener('click', function () { S.clearSession(); go('#/overview'); });
    $('#rAgain', view).addEventListener('click', function () {
      var list = s.qids.map(function (id) { return S.QMAP[id]; });
      S.clearSession();
      startSession(list, s.title + '（重做）');
    });
    if (wrongIds.length) $('#rWrong', view).addEventListener('click', function () {
      var list = wrongIds.map(function (id) { return S.QMAP[id]; });
      S.clearSession();
      startSession(list, '错题重做 · ' + list.length + ' 题');
    });
    $('#rAnalysis', view).addEventListener('click', function () { S.clearSession(); go('#/analysis'); });
  }

  /* ==========================================================================
   * 视图 4：题库浏览
   * ========================================================================== */
  var bankState = { q: '', ch: 'all', type: 'all', status: 'all', page: 1, size: 20 };

  function viewBank() {
    var list = B.questions.filter(function (q) {
      if (bankState.ch !== 'all' && q.ch !== bankState.ch) return false;
      if (bankState.type !== 'all' && q.type !== bankState.type) return false;
      if (bankState.status === 'new' && S.recOf(q.id)) return false;
      if (bankState.status === 'wrong' && !S.isWrong(q.id)) return false;
      if (bankState.status === 'fav' && !S.isFav(q.id)) return false;
      if (bankState.status === 'done' && !S.recOf(q.id)) return false;
      if (bankState.q) {
        var k = bankState.q.toLowerCase();
        if ((q.q + ' ' + q.tag + ' ' + q.opts.join(' ')).toLowerCase().indexOf(k) < 0) return false;
      }
      return true;
    });
    var pages = Math.max(1, Math.ceil(list.length / bankState.size));
    if (bankState.page > pages) bankState.page = pages;
    var pageList = list.slice((bankState.page - 1) * bankState.size, bankState.page * bankState.size);

    view.innerHTML =
      '<div class="toolbar">' +
        '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
          '<input id="qSearch" placeholder="搜索题干、知识点或选项内容…" value="' + esc(bankState.q) + '"/></div>' +
        '<select id="selCh"><option value="all">全部章节</option>' +
          B.chapters.map(function (c) { return '<option value="' + c.id + '"' + (bankState.ch === c.id ? ' selected' : '') + '>' + c.no + '. ' + esc(c.short) + '</option>'; }).join('') +
        '</select>' +
        '<select id="selType">' +
          ['all:全部题型', 'single:单选题', 'multi:多选题', 'judge:判断题'].map(function (x) {
            var v = x.split(':')[0];
            return '<option value="' + v + '"' + (bankState.type === v ? ' selected' : '') + '>' + x.split(':')[1] + '</option>';
          }).join('') +
        '</select>' +
        '<select id="selStatus">' +
          ['all:全部状态', 'new:未作答', 'done:已作答', 'wrong:错题', 'fav:已收藏'].map(function (x) {
            var v = x.split(':')[0];
            return '<option value="' + v + '"' + (bankState.status === v ? ' selected' : '') + '>' + x.split(':')[1] + '</option>';
          }).join('') +
        '</select>' +
        '<span style="margin-left:auto;font-size:12.5px;color:var(--muted-2)">共 ' + list.length + ' 题</span>' +
      '</div>' +
      '<div class="qlist" id="qlist">' +
        (pageList.length ? pageList.map(bankItem).join('') :
          '<div class="card empty"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>没有符合条件的题目</div>') +
      '</div>' +
      (pages > 1 ? '<div class="pager" id="pager">' +
        '<button data-p="' + Math.max(1, bankState.page - 1) + '"' + (bankState.page === 1 ? ' disabled' : '') + '>上一页</button>' +
        pageBtns(pages, bankState.page) +
        '<button data-p="' + Math.min(pages, bankState.page + 1) + '"' + (bankState.page === pages ? ' disabled' : '') + '>下一页</button>' +
      '</div>' : '');

    function pageBtns(pages, cur) {
      var out = '', from = Math.max(1, cur - 2), to = Math.min(pages, from + 4);
      if (to - from < 4) from = Math.max(1, to - 4);
      for (var i = from; i <= to; i++) out += '<button data-p="' + i + '"' + (i === cur ? ' class="on"' : '') + '>' + i + '</button>';
      return out;
    }

    var t = null;
    $('#qSearch', view).addEventListener('input', function (e) {
      clearTimeout(t);
      var v = e.target.value;
      t = setTimeout(function () { bankState.q = v.trim(); bankState.page = 1; viewBank(); }, 220);
    });
    $('#selCh', view).addEventListener('change', function (e) { bankState.ch = e.target.value; bankState.page = 1; viewBank(); });
    $('#selType', view).addEventListener('change', function (e) { bankState.type = e.target.value; bankState.page = 1; viewBank(); });
    $('#selStatus', view).addEventListener('change', function (e) { bankState.status = e.target.value; bankState.page = 1; viewBank(); });

    var pager = $('#pager', view);
    if (pager) pager.addEventListener('click', function (e) {
      var b = e.target.closest('[data-p]'); if (!b) return;
      bankState.page = +b.getAttribute('data-p'); viewBank();
    });

    $('#qlist', view).addEventListener('click', function (e) {
      var item = e.target.closest('.qitem');
      if (!item) return;
      var id = item.getAttribute('data-id');
      if (e.target.closest('[data-fav]')) {
        var on = S.toggleFav(id); syncNav();
        e.target.closest('[data-fav]').classList.toggle('on', on);
        if (on) toast('已加入收藏夹', 'ok');
        return;
      }
      if (e.target.closest('[data-doubt]')) {
        var on2 = S.toggleDoubt(id); syncNav();
        e.target.closest('[data-doubt]').classList.toggle('on', on2);
        if (on2) toast('已标记解析存疑', 'ok');
        return;
      }
      item.classList.toggle('open');
    });
  }

  function bankItem(q) {
    var ch = B.chapters.filter(function (c) { return c.id === q.ch; })[0];
    var rec = S.recOf(q.id);
    var st = S.statusOf(q.id);
    var typeName = { single: '单选', multi: '多选', judge: '判断' }[q.type];
    return '<div class="card qitem" data-id="' + q.id + '">' +
      '<div class="top">' +
        '<span class="tag">' + esc(ch ? ch.no + '.' + ch.short : '') + '</span>' +
        '<span class="tag type">' + typeName + '</span>' +
        '<span class="tag d' + q.diff + '">' + ({ 1: '基础', 2: '进阶', 3: '挑战' }[q.diff]) + '</span>' +
        '<span class="tag dim">' + esc(q.tag) + '</span>' +
        (st === 'mastered' ? '<span class="tag ok">已掌握</span>' : st === 'wrong' ? '<span class="tag bad">错题</span>' :
          rec ? '<span class="tag">已作答 ' + rec.n + ' 次</span>' : '<span class="tag dim">未作答</span>') +
        '<span class="q-no">' + esc(q.id) + '</span>' +
      '</div>' +
      '<div class="stem">' + esc(q.q) + '</div>' +
      '<div class="opts-mini">' + q.opts.map(function (o, i) {
        var right = q.ans.indexOf(i) >= 0;
        return '<div class="' + (right ? 'right' : '') + '">' + letter(i) + '. ' + esc(o) + '</div>';
      }).join('') + '</div>' +
      '<div class="reveal"><strong style="color:var(--brand)">解析：</strong>' + esc(q.exp) +
        (q.ext ? '<div class="ex-ext" style="margin-top:8px;font-family:var(--mono);background:var(--panel-2);padding:8px 10px;border-radius:7px">' + esc(q.ext) + '</div>' : '') + '</div>' +
      '<div class="foot">' +
        '<button class="btn sm ghost" data-fav="1" style="' + (S.isFav(q.id) ? 'color:#e0a008' : '') + '">' +
          '<svg viewBox="0 0 24 24"><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/></svg>' + (S.isFav(q.id) ? '已收藏' : '收藏') + '</button>' +
        '<button class="btn sm ghost" data-doubt="1" style="' + (S.isDoubt(q.id) ? 'color:var(--danger)' : '') + '">' +
          '<svg viewBox="0 0 24 24"><path d="M12 3L22 20H2z"/><path d="M12 9v5M12 17.2v.1"/></svg>' + (S.isDoubt(q.id) ? '已存疑' : '解析存疑') + '</button>' +
        '<span class="spacer"></span>' +
        '<span style="font-size:12px;color:var(--muted-2)">点击卡片展开解析</span>' +
      '</div>' +
    '</div>';
  }

  /* ==========================================================================
   * 视图 5：错题本
   * ========================================================================== */
  function viewWrong() {
    var ids = Object.keys(S.state.wrong).filter(function (id) { return !!S.QMAP[id]; });
    ids.sort(function (a, b) { return S.state.wrong[b].ts - S.state.wrong[a].ts; });

    view.innerHTML =
      '<div class="section-head" style="margin-top:0"><h2>错题本 · ' + ids.length + ' 题</h2>' +
        (ids.length ? '<div style="display:flex;gap:8px"><button class="btn sm" id="wRedo">全部重做</button>' +
        '<button class="btn sm danger" id="wClear">清空错题本</button></div>' : '') +
      '</div>' +
      (ids.length ? '<div class="qlist">' + ids.map(function (id) {
        var q = S.QMAP[id];
        var w = S.state.wrong[id];
        var ch = B.chapters.filter(function (c) { return c.id === q.ch; })[0];
        return '<div class="card qitem" data-id="' + id + '">' +
          '<div class="top">' +
            '<span class="tag">' + esc(ch.no + '.' + ch.short) + '</span>' +
            '<span class="tag type">' + ({ single: '单选', multi: '多选', judge: '判断' }[q.type]) + '</span>' +
            '<span class="tag d' + q.diff + '">' + ({ 1: '基础', 2: '进阶', 3: '挑战' }[q.diff]) + '</span>' +
            '<span class="tag bad">错 ' + w.n + ' 次</span>' +
            '<span class="q-no">' + esc(q.id) + '</span>' +
          '</div>' +
          '<div class="stem">' + esc(q.q) + '</div>' +
          '<div class="reveal"><strong style="color:var(--brand)">正确答案：</strong>' +
            q.ans.map(function (i) { return letter(i) + '. ' + esc(q.opts[i]); }).join('　') +
            '<div style="margin-top:6px"><strong style="color:var(--brand)">解析：</strong>' + esc(q.exp) + '</div></div>' +
          '<div class="foot"><button class="btn sm ghost" data-remove="1">移出错题本</button>' +
            '<span class="spacer"></span><span style="font-size:12px;color:var(--muted-2)">点击卡片展开答案</span></div>' +
        '</div>';
      }).join('') + '</div>' :
        '<div class="card empty"><svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>' +
        '太棒了，当前没有错题<div style="margin-top:8px;font-size:12px">答错的题目会自动进入错题本，连续答对 2 次后自动移出</div></div>');

    if (!ids.length) return;
    $('#wRedo', view).addEventListener('click', function () {
      startSession(ids.map(function (id) { return S.QMAP[id]; }), '错题重做 · ' + ids.length + ' 题');
    });
    $('#wClear', view).addEventListener('click', function () {
      openModal('<h3>清空错题本？</h3><p style="font-size:13px;color:var(--muted)">仅清空错题记录，作答历史与统计数据不受影响。</p>' +
        '<div style="display:flex;justify-content:flex-end;gap:9px;margin-top:18px">' +
        '<button class="btn" data-close="1">取消</button><button class="btn danger" id="mClear">确认清空</button></div>');
      $('#mClear').addEventListener('click', function () {
        S.state.wrong = {}; S.save(true); closeModal(); render(); toast('错题本已清空');
      });
    });
    view.addEventListener('click', function (e) {
      var item = e.target.closest('.qitem'); if (!item) return;
      if (e.target.closest('[data-remove]')) {
        e.stopPropagation();
        S.removeWrong(item.getAttribute('data-id'));
        render(); toast('已移出错题本');
        return;
      }
      item.classList.toggle('open');
    });
  }

  /* ==========================================================================
   * 视图 6：收藏夹
   * ========================================================================== */
  function viewFav() {
    var ids = Object.keys(S.state.fav).filter(function (id) { return !!S.QMAP[id]; });
    ids.sort(function (a, b) { return S.state.fav[b] - S.state.fav[a]; });

    view.innerHTML =
      '<div class="section-head" style="margin-top:0"><h2>收藏夹 · ' + ids.length + ' 题</h2>' +
        (ids.length ? '<button class="btn sm" id="fRedo">练习收藏题</button>' : '') + '</div>' +
      (ids.length ? '<div class="qlist" id="qlist">' + ids.map(function (id) { return bankItem(S.QMAP[id]); }).join('') + '</div>' :
        '<div class="card empty"><svg viewBox="0 0 24 24"><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/></svg>' +
        '还没有收藏题目<div style="margin-top:8px;font-size:12px">练习或浏览题库时点击"收藏"即可加入</div></div>');

    if (!ids.length) return;
    $('#fRedo', view).addEventListener('click', function () {
      startSession(ids.map(function (id) { return S.QMAP[id]; }), '收藏练习 · ' + ids.length + ' 题');
    });
    $('#qlist', view).addEventListener('click', function (e) {
      var item = e.target.closest('.qitem'); if (!item) return;
      if (e.target.closest('[data-fav]')) {
        S.toggleFav(item.getAttribute('data-id')); render(); toast('已取消收藏'); return;
      }
      if (e.target.closest('[data-doubt]')) {
        S.toggleDoubt(item.getAttribute('data-id')); render(); return;
      }
      item.classList.toggle('open');
    });
  }

  /* ==========================================================================
   * 视图 7：数据分析
   * ========================================================================== */
  function viewAnalysis() {
    var o = S.overall();
    var chs = S.chapterStats();
    var types = S.typeStats();
    var diffs = S.diffStats();
    var seven = S.last7();

    // 薄弱知识点：错题集中的 tag 统计
    var tagWrong = {};
    Object.keys(S.state.wrong).forEach(function (id) {
      var q = S.QMAP[id]; if (!q) return;
      tagWrong[q.tag] = (tagWrong[q.tag] || 0) + 1;
    });
    var weak = Object.keys(tagWrong).map(function (k) { return { tag: k, n: tagWrong[k] }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 8);

    var masteredPct = o.total ? o.mastered / o.total * 100 : 0;
    var total7 = seven.reduce(function (a, b) { return a + b.n; }, 0);
    var days7 = seven.filter(function (d) { return d.n > 0; }).length;

    view.innerHTML =
      '<div class="an-grid">' +
        anCard('累计答题', o.attempts, '次', '覆盖 ' + o.answered + ' 道题目') +
        anCard('总体正确率', o.attempts ? pct(o.accuracy) : '—', '', '答对 ' + o.correct + ' 次') +
        anCard('已掌握题目', o.mastered, '题', '占题库 ' + Math.round(masteredPct) + '%') +
        anCard('近 7 天练习', total7, '题', '活跃 ' + days7 + ' 天') +
      '</div>' +

      '<div class="an-two">' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 6px"><h2>掌握情况分布</h2><span class="hint">按题统计</span></div>' +
          '<div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap">' +
            Charts.donut([
              { value: o.mastered, color: '#34c07a' },
              { value: Math.max(0, o.answered - o.mastered - o.wrong), color: '#4f7dfb' },
              { value: o.wrong, color: '#f08398' },
              { value: Math.max(0, o.total - o.answered), color: 'rgba(140,155,180,.25)' }
            ], { size: 176, stroke: 18, centerValue: Math.round(masteredPct) + '%', centerLabel: '题库掌握率' }) +
            '<div style="flex:1;min-width:180px">' +
              legendRow('#34c07a', '已掌握', o.mastered) +
              legendRow('#4f7dfb', '答对未满 2 次', Math.max(0, o.answered - o.mastered - o.wrong)) +
              legendRow('#f08398', '待巩固（错题）', o.wrong) +
              legendRow('rgba(140,155,180,.4)', '未作答', Math.max(0, o.total - o.answered)) +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 10px"><h2>近 7 天练习趋势</h2><span class="hint">题量 / 正确</span></div>' +
          Charts.trend(seven, { width: 620, height: 200 }) +
          '<div class="legend"><span><i style="background:#4f7dfb"></i>练习题量</span><span><i style="background:#34c07a"></i>答对题量</span></div>' +
        '</div>' +
      '</div>' +

      '<div class="an-two">' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 4px"><h2>章节掌握度</h2><span class="hint">绿=答对 · 红=错题</span></div>' +
          Charts.barRows(chs.map(function (c) {
            return { name: c.no + '. ' + c.short, total: c.total, correct: c.right, wrong: c.wrong };
          })) +
        '</div>' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 10px"><h2>薄弱知识点</h2><span class="hint">按错题数排序</span></div>' +
          (weak.length ? weak.map(function (w) {
            var max = weak[0].n || 1;
            return '<div class="chapter-row" style="padding:7px 0">' +
              '<span class="nm" style="width:132px;flex:0 0 132px">' + esc(w.tag) + '</span>' +
              '<span class="bar"><i style="width:' + (w.n / max * 100) + '%;background:linear-gradient(90deg,#f08398,#e11d48)"></i></span>' +
              '<span class="pct">' + w.n + ' 题</span></div>';
          }).join('') : '<div class="empty" style="padding:30px 0">暂无错题，继续保持</div>') +
        '</div>' +
      '</div>' +

      '<div class="card panel-pad" style="margin-top:16px">' +
        '<div class="section-head" style="margin:0 0 10px"><h2>题型与难度表现</h2></div>' +
        '<div class="an-two" style="margin-top:0">' +
          '<table class="tb"><thead><tr><th>题型</th><th>题量</th><th>已作答</th><th>正确率</th></tr></thead><tbody>' +
            Object.keys(types).map(function (k) {
              var t = types[k];
              return '<tr><td>' + t.name + '</td><td>' + t.total + '</td><td>' + t.answered + '</td><td>' +
                (t.attempts ? pct(t.correct / t.attempts) : '—') + '</td></tr>';
            }).join('') + '</tbody></table>' +
          '<table class="tb"><thead><tr><th>难度</th><th>题量</th><th>作答次数</th><th>正确率</th></tr></thead><tbody>' +
            [1, 2, 3].map(function (d) {
              var m = diffs[d];
              return '<tr><td>' + ({ 1: '基础', 2: '进阶', 3: '挑战' }[d]) + '</td><td>' + m.total + '</td><td>' + m.attempts + '</td><td>' +
                (m.attempts ? pct(m.correct / m.attempts) : '—') + '</td></tr>';
            }).join('') + '</tbody></table>' +
        '</div>' +
      '</div>';

    function anCard(lb, vl, unit, sub) {
      return '<div class="card an-card"><div class="lb">' + lb + '</div>' +
        '<div class="vl">' + vl + '<span style="font-size:12px;font-weight:400;color:var(--muted-2);margin-left:3px">' + unit + '</span></div>' +
        '<div class="sub">' + sub + '</div></div>';
    }
    function legendRow(color, label, val) {
      return '<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;padding:5px 0;color:var(--text-2)">' +
        '<i style="width:8px;height:8px;border-radius:2px;background:' + color + '"></i>' + label +
        '<b style="margin-left:auto;font-weight:600">' + val + '</b></div>';
    }
  }

  /* ==========================================================================
   * 视图 8：设置
   * ========================================================================== */
  function viewSettings() {
    var st = S.settings;
    view.innerHTML =
      '<div class="section-head" style="margin-top:0"><h2>个性化设置</h2><span class="hint">设置项保存在本机浏览器</span></div>' +
      '<div class="card panel-pad">' +
        row('外观主题', '深色模式适合长时间练习', '<div class="pill-group" id="pgTheme">' +
          '<button data-v="light"' + (st.theme === 'light' ? ' class="on"' : '') + '>浅色</button>' +
          '<button data-v="dark"' + (st.theme === 'dark' ? ' class="on"' : '') + '>深色</button></div>') +
        row('题目字号', '影响题干与选项的显示大小', '<div class="pill-group" id="pgFont">' +
          '<button data-v="s"' + (st.fontSize === 's' ? ' class="on"' : '') + '>小</button>' +
          '<button data-v="m"' + (st.fontSize === 'm' ? ' class="on"' : '') + '>标准</button>' +
          '<button data-v="l"' + (st.fontSize === 'l' ? ' class="on"' : '') + '>大</button></div>') +
        rowSwitch('选项乱序', '每次练习随机打乱选项顺序，避免记位置', 'shuffleOptions', st.shuffleOptions) +
        rowSwitch('即时判题', '选择后立即显示对错与解析', 'instantFeedback', st.instantFeedback) +
        rowSwitch('答对自动下一题', '答对后自动跳转，适合快速刷题', 'autoNext', st.autoNext) +
        rowSwitch('显示计时器', '在答题卡上方显示本次用时', 'showTimer', st.showTimer) +
        row('用户名', '显示在右上角', '<input id="inpName" value="' + esc(st.userName) + '" style="height:32px;border-radius:8px;border:1px solid var(--line);background:var(--panel);padding:0 10px;font-size:12.5px;color:var(--text);outline:none;width:150px" />') +
      '</div>' +

      '<div class="section-head"><h2>学习数据</h2><span class="hint">数据仅存储在本机，可用于换机迁移</span></div>' +
      '<div class="card panel-pad">' +
        '<div class="set-row"><div class="txt"><strong>导出学习数据</strong><span>下载 JSON 文件，包含作答记录、错题、收藏与设置</span></div>' +
          '<button class="btn" id="btnExport">导出 JSON</button></div>' +
        '<div class="set-row"><div class="txt"><strong>导入学习数据</strong><span>从之前导出的 JSON 文件恢复，将覆盖当前数据</span></div>' +
          '<label class="btn" style="cursor:pointer">选择文件<input type="file" id="fileImport" accept=".json" hidden /></label></div>' +
        '<div class="set-row"><div class="txt"><strong>载入演示数据</strong><span>生成一份约 58% 进度的示例学习记录，用于功能演示与教学</span></div>' +
          '<button class="btn" id="btnDemo">载入演示</button></div>' +
        '<div class="set-row"><div class="txt"><strong>清除全部数据</strong><span>删除本机所有作答记录、错题、收藏，不可恢复</span></div>' +
          '<button class="btn danger" id="btnReset">清除数据</button></div>' +
      '</div>' +

      '<div class="section-head"><h2>键盘快捷键</h2></div>' +
      '<div class="card panel-pad">' +
        '<table class="tb"><thead><tr><th style="width:180px">按键</th><th>功能</th></tr></thead><tbody>' +
          '<tr><td><span class="kbd">A</span> ~ <span class="kbd">E</span></td><td>选择对应选项</td></tr>' +
          '<tr><td><span class="kbd">Enter</span></td><td>提交多选答案 / 进入下一题</td></tr>' +
          '<tr><td><span class="kbd">←</span> / <span class="kbd">→</span></td><td>上一题 / 下一题</td></tr>' +
          '<tr><td><span class="kbd">F</span></td><td>收藏当前题目</td></tr>' +
          '<tr><td><span class="kbd">D</span></td><td>标记解析存疑</td></tr>' +
          '<tr><td><span class="kbd">Esc</span></td><td>关闭弹窗</td></tr>' +
        '</tbody></table>' +
      '</div>';

    function row(label, desc, ctrl) {
      return '<div class="set-row"><div class="txt"><strong>' + label + '</strong><span>' + desc + '</span></div>' + ctrl + '</div>';
    }
    function rowSwitch(label, desc, key, val) {
      return '<div class="set-row"><div class="txt"><strong>' + label + '</strong><span>' + desc + '</span></div>' +
        '<div class="switch' + (val ? ' on' : '') + '" data-sw="' + key + '"></div></div>';
    }

    $('#pgTheme', view).addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      applyTheme(b.getAttribute('data-v'));
      $$('#pgTheme button', view).forEach(function (x) { x.classList.toggle('on', x === b); });
    });
    $('#pgFont', view).addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var v = b.getAttribute('data-v');
      S.setSetting('fontSize', v); applyFont(v);
      $$('#pgFont button', view).forEach(function (x) { x.classList.toggle('on', x === b); });
      toast('字号已调整');
    });
    $$('[data-sw]', view).forEach(function (sw) {
      sw.addEventListener('click', function () {
        var k = sw.getAttribute('data-sw');
        var v = !S.getSetting(k);
        S.setSetting(k, v);
        sw.classList.toggle('on', v);
      });
    });
    $('#inpName', view).addEventListener('change', function (e) {
      S.setSetting('userName', e.target.value.trim() || '同学');
      document.querySelector('.user-meta strong').textContent = S.getSetting('userName');
      toast('用户名已更新');
    });
    $('#btnExport', view).addEventListener('click', function () {
      var blob = new Blob([S.exportData()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'sdn-learning-data-' + S.today() + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast('已导出学习数据', 'ok');
    });
    $('#fileImport', view).addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          S.importData(r.result);
          applyTheme(S.settings.theme); applyFont(S.settings.fontSize);
          render(); toast('数据导入成功', 'ok');
        } catch (err) { toast('导入失败：' + err.message, 'bad'); }
      };
      r.readAsText(f);
    });
    $('#btnDemo', view).addEventListener('click', function () {
      var o = S.seedDemo();
      render(); toast('已载入演示数据：' + o.answered + ' 题已练', 'ok');
    });
    $('#btnReset', view).addEventListener('click', function () {
      openModal('<h3>清除全部学习数据？</h3><p style="font-size:13px;color:var(--muted);line-height:1.8">' +
        '作答记录、错题本、收藏夹与统计将被删除，且不可恢复。题库内容与设置项不受影响。</p>' +
        '<div style="display:flex;justify-content:flex-end;gap:9px;margin-top:18px">' +
        '<button class="btn" data-close="1">取消</button><button class="btn danger" id="mReset">确认清除</button></div>');
      $('#mReset').addEventListener('click', function () {
        S.resetAll(); closeModal(); render(); toast('学习数据已清除');
      });
    });
  }

  /* ==========================================================================
   * 视图 9：关于
   * ========================================================================== */
  function viewAbout() {
    var chs = S.chapterStats();
    view.innerHTML =
      '<div class="card about-hero">' +
        '<img src="assets/logo-dark.png" alt="江西软件职业技术大学" />' +
        '<div style="border-left:1px solid var(--line);padding-left:20px">' +
          '<h2 style="font-size:16px">软件定义网络（SDN）学习系统</h2>' +
          '<p style="font-size:12.5px;color:var(--muted);margin-top:4px">' +
            B.meta.edition + '　·　题库版本 ' + B.meta.bankVersion + '　·　更新于 ' + B.meta.updated + '</p>' +
        '</div>' +
        '<div style="margin-left:auto;text-align:right;font-size:12px;color:var(--muted-2)">' +
          '共 <b style="color:var(--text);font-size:16px">' + B.questions.length + '</b> 题<br/>' + B.chapters.length + ' 个章节</div>' +
      '</div>' +

      '<div class="about-grid">' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 10px"><h2>课程信息</h2></div>' +
          '<table class="tb"><tbody>' +
            '<tr><th style="width:110px">课程名称</th><td>' + esc(B.meta.course) + '</td></tr>' +
            '<tr><th>适用院校</th><td>' + esc(B.meta.org) + '　' + esc(B.meta.college) + '</td></tr>' +
            '<tr><th>课程学分</th><td>' + esc(B.meta.credit) + '</td></tr>' +
            '<tr><th>题库规模</th><td>' + B.questions.length + ' 题（单选 ' + S.typeStats().single.total + ' / 多选 ' + S.typeStats().multi.total + ' / 判断 ' + S.typeStats().judge.total + '）</td></tr>' +
            '<tr><th>知识点标签</th><td>' + (function () { var s = {}; B.questions.forEach(function (q) { s[q.tag] = 1; }); return Object.keys(s).length; })() + ' 个</td></tr>' +
            '<tr><th>数据存储</th><td>浏览器本地 localStorage（不上传任何数据）</td></tr>' +
          '</tbody></table>' +
        '</div>' +
        '<div class="card panel-pad">' +
          '<div class="section-head" style="margin:0 0 10px"><h2>章节与题量</h2></div>' +
          '<table class="tb"><thead><tr><th>章节</th><th>学时</th><th>题量</th><th>已练</th></tr></thead><tbody>' +
            chs.map(function (c) {
              return '<tr><td>' + c.no + '. ' + esc(c.name) + '</td><td>' + (B.chapters.filter(function (x) { return x.id === c.id; })[0].hours) + '</td><td>' + c.total + '</td><td>' + c.answered + '</td></tr>';
            }).join('') +
          '</tbody></table>' +
        '</div>' +
      '</div>' +

      '<div class="card panel-pad" style="margin-top:16px">' +
        '<div class="section-head" style="margin:0 0 10px"><h2>系统说明</h2></div>' +
        '<div style="font-size:13px;line-height:1.9;color:var(--text-2)">' +
          '<p><strong>功能定位：</strong>本系统面向《软件定义网络技术》课程的课前预习、课后自测与期末复习，覆盖 SDN 架构、OpenFlow 协议、开源控制器、Open vSwitch 数据平面、网络虚拟化、流量工程、华为 SDN 解决方案与实训排障等 10 个章节，全部题目配有解析。</p>' +
          '<p style="margin-top:8px"><strong>技术实现：</strong>纯静态前端（HTML + CSS + 原生 JavaScript），无需数据库与后端服务；数据以 JS 文件形式随页面加载，学习记录保存在浏览器 localStorage，可直接双击打开或部署到任意静态服务器。</p>' +
          '<p style="margin-top:8px"><strong>教学建议：</strong>建议按"章节精读 → 顺序练习 → 错题重做 → 数据分析 → 专项突破"的闭环使用；教师可使用"载入演示数据"功能在课堂上快速展示统计图表效果。</p>' +
          '<p style="margin-top:8px"><strong>版权与致谢：</strong>校名标识与校徽取自江西软件职业技术大学官方网站（www.jxuspt.edu.cn），仅用于校内教学；题库内容由网络工程学院课程组编写，参考 ONF OpenFlow 规范、RFC 7348/7426/8300 等公开标准文档。' +
          '如发现题目或解析有误，可通过"解析存疑"标记并在课后反馈给任课教师。</p>' +
        '</div>' +
      '</div>' +

      '<div style="text-align:center;font-size:12px;color:var(--muted-2);margin-top:22px;line-height:1.9">' +
        '江西软件职业技术大学 · 网络工程学院　|　软件定义网络（SDN）学习系统 v2.0<br/>' +
        '建议使用 Chrome / Edge 等现代浏览器访问，分辨率 1366×768 及以上' +
      '</div>';
  }

  /* ==========================================================================
   * 登录 / 进入
   * ========================================================================== */
  function appEl() { return document.getElementById('app'); }
  function loginEl() { return document.getElementById('login'); }

  /** 更新顶栏用户块 */
  function updateUserBox(u) {
    var nm = u && u.name ? u.name : '同学';
    var meta = document.querySelector('.user-meta strong');
    var sub = document.querySelector('.user-meta span');
    var av = document.querySelector('.avatar');
    if (meta) meta.textContent = nm;
    if (sub) sub.textContent = [u && u.cls, u && u.college].filter(Boolean).join(' · ') || '网络工程学院';
    if (av) av.textContent = nm.slice(0, 1);
  }

  /** 登录成功后进入系统 */
  function afterLogin() {
    var u = S.currentUser();
    updateUserBox(u);
    appEl().style.display = '';
    loginEl().hidden = true;
    if (!location.hash) location.hash = '#/overview';
    render();
  }

  /** 展示登录页并渲染"最近账号" */
  function showLogin() {
    appEl().style.display = 'none';
    loginEl().hidden = false;
    renderLoginUsers();
  }

  /** 渲染最近登录的学生账号（点击直接以其身份进入） */
  function renderLoginUsers() {
    var box = document.getElementById('liUsers');
    var users = S.listUsers();
    if (!users.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="lu-title">最近登录的账号（点击直接以该身份进入）</div>' +
      users.map(function (u) {
        var initial = (u.name || '?').slice(0, 1);
        var sub = [u.sid, u.cls].filter(Boolean).join(' · ');
        return '<button class="lu-item" data-uid="' + esc(u.id) + '">' +
          '<span class="lu-avatar">' + esc(initial) + '</span>' +
          '<span class="lu-meta"><b>' + esc(u.name) + '</b><span>' + esc(sub) + '</span></span>' +
          '<span class="lu-go">进入 ›</span></button>';
      }).join('');
    $$('.lu-item', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var rec = S.loginAs(b.getAttribute('data-uid'));
        if (rec) { afterLogin(); toast('欢迎回来，' + rec.name, 'ok'); }
      });
    });
  }

  /** 一次性绑定登录页静态按钮（首次启动调用） */
  function initLogin() {
    document.getElementById('liEnter').addEventListener('click', function () {
      var name = document.getElementById('liName').value.trim();
      if (!name) { toast('请先填写姓名', 'bad'); document.getElementById('liName').focus(); return; }
      var rec = S.login({
        role: 'student',
        sid: document.getElementById('liSid').value.trim(),
        name: name,
        cls: document.getElementById('liCls').value.trim()
      });
      afterLogin();
      toast('欢迎，' + rec.name, 'ok');
    });
    document.getElementById('liGuest').addEventListener('click', function () {
      S.login({ role: 'guest' });
      afterLogin();
    });
    document.getElementById('switchAcc').addEventListener('click', function () {
      openModal(
        '<h3>退出当前账号？</h3>' +
        '<p style="font-size:13px;color:var(--muted);line-height:1.8">将返回登录页，本机学习记录会安全保留，下次用同一账号登录即可恢复。</p>' +
        '<div style="display:flex;justify-content:flex-end;gap:9px;margin-top:18px">' +
        '<button class="btn" data-close="1">取消</button>' +
        '<button class="btn danger" id="mLogout">退出登录</button></div>'
      );
      var mb = document.getElementById('mLogout');
      if (mb) mb.addEventListener('click', function () {
        S.logout();
        closeModal();
        showLogin();
        toast('已退出，可切换其他账号');
      });
    });
    // 回车提交（焦点在输入框时）
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !loginEl().hidden && document.activeElement &&
          document.activeElement.classList.contains('li-in')) {
        e.preventDefault();
        document.getElementById('liEnter').click();
      }
    });
  }

  /* ==========================================================================
   * 启动
   * ========================================================================== */
  function boot() {
    S.load();
    applyTheme(S.getSetting('theme') || 'light');
    applyFont(S.getSetting('fontSize') || 'm');
    initLogin();
    if (S.requiresLogin()) {
      showLogin();
    } else {
      afterLogin();
    }
  }

  boot();
})();
