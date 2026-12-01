/* ==========================================================================
 * store.js —— 学习状态存储与统计
 * 数据全部保存在浏览器 localStorage，不依赖后端，可离线使用。
 * ========================================================================== */
(function (global) {
  'use strict';

  var KEY_OLD = 'sdn_learning_state_v1';   // 旧版单用户数据（用于平滑迁移）
  var USERS_KEY = 'sdn_users_v1';           // 学生账号名册 {id:{...}}
  var ACTIVE_KEY = 'sdn_active_v1';         // 当前登录账号 id（'guest' 或学号）
  function stateKey(id) { return 'sdn_state_' + (id || 'guest'); }
  var activeId = 'guest';
  var B = global.SDN_BANK;
  var TOTAL = B.questions.length;
  var QMAP = {};
  B.questions.forEach(function (q) { QMAP[q.id] = q; });

  var DEFAULT_SETTINGS = {
    theme: 'light',
    fontSize: 'm',          // s | m | l
    shuffleOptions: false,  // 选项乱序
    instantFeedback: true,  // 即时判题
    autoNext: false,        // 答对后自动下一题
    showExplain: 'auto',    // auto | always | never
    showTimer: true,
    userName: '王哲'
  };

  function now() { return Date.now(); }
  function today(d) {
    var t = d ? new Date(d) : new Date();
    var m = ('0' + (t.getMonth() + 1)).slice(-2);
    var dd = ('0' + t.getDate()).slice(-2);
    return t.getFullYear() + '-' + m + '-' + dd;
  }

  function fresh() {
    return {
      v: 1,
      user: { name: '王哲', college: '网络工程学院', cls: '' },
      settings: Object.assign({}, DEFAULT_SETTINGS),
      ans: {},      // qid -> {n, ok, sel, ts}
      wrong: {},    // qid -> {n, ts}
      fav: {},      // qid -> ts
      doubt: {},    // qid -> ts
      hist: {},     // 'YYYY-MM-DD' -> {n, ok}
      session: null,
      createdAt: now()
    };
  }

  var state = fresh();

  /* ------------------------------ 持久化（多账号） ------------------------------ */
  function getActive() {
    try { return global.localStorage.getItem(ACTIVE_KEY); } catch (e) { return null; }
  }
  function setActive(id) {
    activeId = id || 'guest';
    try { global.localStorage.setItem(ACTIVE_KEY, activeId); } catch (e) {}
  }
  function loadUsers() {
    try { return JSON.parse(global.localStorage.getItem(USERS_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveUsers(u) {
    try { global.localStorage.setItem(USERS_KEY, JSON.stringify(u)); } catch (e) {}
  }
  function readState(id) {
    try {
      var raw = global.localStorage.getItem(stateKey(id));
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && obj.v === 1) {
          var st = Object.assign(fresh(), obj);
          st.settings = Object.assign({}, DEFAULT_SETTINGS, obj.settings || {});
          return st;
        }
      }
    } catch (e) { console.warn('[store] 读取本地数据失败，使用默认状态', e); }
    return fresh();
  }

  function load() {
    var aid = getActive();
    if (!aid) {
      // 首次使用：若本地存在旧版单用户数据，先迁移为游客数据，再保持"未登录"状态（显示登录页）
      try {
        var legacy = global.localStorage.getItem(KEY_OLD);
        if (legacy) {
          global.localStorage.setItem(stateKey('guest'), legacy);
          global.localStorage.removeItem(KEY_OLD);
          setActive('guest');
        }
      } catch (e) {}
      // 无账号且非迁移场景：activeId 不写入，requiresLogin() 返回 true
    } else {
      activeId = aid;
    }
    state = readState(activeId);
    return state;
  }

  var saveTimer = null;
  function save(immediate) {
    if (saveTimer) clearTimeout(saveTimer);
    var doSave = function () {
      try {
        global.localStorage.setItem(stateKey(activeId), JSON.stringify(state));
      } catch (e) {
        console.warn('[store] 保存失败（可能超出存储配额）', e);
      }
    };
    if (immediate) doSave(); else saveTimer = setTimeout(doSave, 120);
  }

  /* ------------------------------ 设置 ------------------------------ */
  function getSetting(k) { return state.settings[k]; }
  function setSetting(k, v) {
    state.settings[k] = v;
    if (k === 'userName') state.user.name = v;
    save(true);
  }

  /* ------------------------------ 作答记录 ------------------------------ */
  /**
   * @param {string} qid
   * @param {number[]} sel 选中的选项下标
   * @param {boolean} ok 是否正确
   */
  function answer(qid, sel, ok) {
    var rec = state.ans[qid] || { n: 0, ok: 0, sel: [], ts: 0 };
    rec.n += 1;
    if (ok) rec.ok += 1;
    rec.sel = sel.slice();
    rec.ts = now();
    state.ans[qid] = rec;

    if (ok) {
      // 连续答对两次即视为掌握，移出错题本
      if (rec.ok >= 2 && state.wrong[qid]) delete state.wrong[qid];
    } else {
      var w = state.wrong[qid] || { n: 0, ts: 0 };
      w.n += 1; w.ts = now();
      state.wrong[qid] = w;
    }

    var d = today();
    var h = state.hist[d] || { n: 0, ok: 0 };
    h.n += 1; if (ok) h.ok += 1;
    state.hist[d] = h;
    save();
  }

  function toggleFav(qid) {
    if (state.fav[qid]) delete state.fav[qid];
    else state.fav[qid] = now();
    save(true);
    return !!state.fav[qid];
  }
  function toggleDoubt(qid) {
    if (state.doubt[qid]) delete state.doubt[qid];
    else state.doubt[qid] = now();
    save(true);
    return !!state.doubt[qid];
  }
  function removeWrong(qid) { delete state.wrong[qid]; save(true); }

  /* ------------------------------ 查询 ------------------------------ */
  function isFav(qid) { return !!state.fav[qid]; }
  function isDoubt(qid) { return !!state.doubt[qid]; }
  function isWrong(qid) { return !!state.wrong[qid]; }
  function recOf(qid) { return state.ans[qid] || null; }
  function isMastered(qid) {
    var r = state.ans[qid];
    return !!(r && r.ok >= 2 && !state.wrong[qid]);
  }
  function statusOf(qid) {
    var r = state.ans[qid];
    if (!r) return 'new';
    if (state.wrong[qid]) return 'wrong';
    if (r.ok >= 2) return 'mastered';
    return r.ok > 0 ? 'ok' : 'wrong';
  }

  /* ------------------------------ 统计 ------------------------------ */
  function overall() {
    var answered = 0, attempts = 0, correct = 0, mastered = 0;
    Object.keys(state.ans).forEach(function (qid) {
      if (!QMAP[qid]) return;
      answered++;
      attempts += state.ans[qid].n;
      correct += state.ans[qid].ok;
      if (isMastered(qid)) mastered++;
    });
    var wrongN = Object.keys(state.wrong).filter(function (k) { return !!QMAP[k]; }).length;
    return {
      total: TOTAL,
      answered: answered,
      attempts: attempts,
      correct: correct,
      accuracy: attempts ? correct / attempts : 0,
      mastered: mastered,
      wrong: wrongN,
      doubt: Object.keys(state.doubt).length,
      fav: Object.keys(state.fav).length,
      completion: TOTAL ? answered / TOTAL : 0
    };
  }

  function chapterStats() {
    var map = {};
    B.chapters.forEach(function (c) {
      map[c.id] = { id: c.id, no: c.no, name: c.name, short: c.short, color: c.color, total: 0, answered: 0, correct: 0, right: 0, wrong: 0, mastered: 0, attempts: 0 };
    });
    B.questions.forEach(function (q) {
      var m = map[q.ch]; if (!m) return;
      m.total++;
      var r = state.ans[q.id];
      if (r) {
        m.answered++; m.attempts += r.n; m.correct += r.ok;
        if (isMastered(q.id)) m.mastered++;
      }
      if (state.wrong[q.id]) m.wrong++;
      else if (r && r.ok > 0) m.right++;   // 已答对且未进入错题本，按题计数
    });
    return B.chapters.map(function (c) { return map[c.id]; });
  }

  function typeStats() {
    var t = {
      single: { name: '单选题', total: 0, answered: 0, correct: 0, attempts: 0 },
      multi: { name: '多选题', total: 0, answered: 0, correct: 0, attempts: 0 },
      judge: { name: '判断题', total: 0, answered: 0, correct: 0, attempts: 0 }
    };
    B.questions.forEach(function (q) {
      var m = t[q.type]; if (!m) return;
      m.total++;
      var r = state.ans[q.id];
      if (r) { m.answered++; m.attempts += r.n; m.correct += r.ok; }
    });
    return t;
  }

  function diffStats() {
    var d = { 1: { total: 0, correct: 0, attempts: 0 }, 2: { total: 0, correct: 0, attempts: 0 }, 3: { total: 0, correct: 0, attempts: 0 } };
    B.questions.forEach(function (q) {
      var m = d[q.diff]; if (!m) return;
      m.total++;
      var r = state.ans[q.id];
      if (r) { m.attempts += r.n; m.correct += r.ok; }
    });
    return d;
  }

  function last7() {
    var out = [];
    for (var i = 6; i >= 0; i--) {
      var dt = new Date(); dt.setDate(dt.getDate() - i);
      var k = today(dt);
      var h = state.hist[k] || { n: 0, ok: 0 };
      out.push({ date: k, label: (dt.getMonth() + 1) + '/' + dt.getDate(), n: h.n, ok: h.ok });
    }
    return out;
  }

  /* ------------------------------ 导入 / 导出 ------------------------------ */
  function exportData() { return JSON.stringify(state, null, 2); }

  function importData(text) {
    var obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || !obj.ans) throw new Error('数据格式不正确');
    state = Object.assign(fresh(), obj);
    state.settings = Object.assign({}, DEFAULT_SETTINGS, obj.settings || {});
    save(true);
  }

  function resetAll() {
    var keep = state.settings;
    state = fresh();
    state.settings = Object.assign({}, DEFAULT_SETTINGS, keep);
    save(true);
  }

  /* ------------------------------ 演示数据 ------------------------------ */
  // 可复现的伪随机（线性同余），保证每次生成的演示数据一致
  function seedDemo() {
    var s = 20261030;
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }

    state = fresh();
    var pool = B.questions.slice();
    var pick = Math.floor(pool.length * 0.58); // 约 58% 的题目已练习
    var marked = 0;
    for (var i = 0; i < pick; i++) {
      var q = pool[i];
      var r = rnd();
      // 难题正确率略低，形成真实的学习曲线
      var base = q.diff === 3 ? 0.62 : q.diff === 2 ? 0.78 : 0.9;
      var times = 1;
      if (r < 0.42) times = 2;      // 约 42% 题目作答两次，形成"已掌握"数据
      else if (r < 0.5) times = 3;
      for (var t = 0; t < times; t++) {
        // 第二次作答正确率更高，模拟"复习后掌握"的过程
        var ok = rnd() < (t === 0 ? base : Math.min(0.96, base + 0.18));
        var sel = ok ? q.ans.slice() : [(q.ans[0] + 1) % q.opts.length];
        var ts = now() - Math.floor(rnd() * 6.4 * 24 * 3600 * 1000);
        // 直接写入历史，日期贴近最近 7 天
        var d = today(ts);
        var h = state.hist[d] || { n: 0, ok: 0 };
        h.n++; if (ok) h.ok++;
        state.hist[d] = h;

        var rec = state.ans[q.id] || { n: 0, ok: 0, sel: [], ts: 0 };
        rec.n++; if (ok) rec.ok++;
        rec.sel = sel; rec.ts = ts;
        state.ans[q.id] = rec;
        if (!ok) {
          var w = state.wrong[q.id] || { n: 0, ts: 0 };
          w.n++; w.ts = ts;
          state.wrong[q.id] = w;
        }
      }
      if (!state.wrong[q.id] && (state.ans[q.id].ok >= 2)) marked++;
    }
    // 收藏 12 题、存疑 9 题
    for (var f = 0; f < 60; f += 5) if (pool[f]) state.fav[pool[f].id] = now() - f * 60000;
    for (var d2 = 3; d2 < 90; d2 += 9) if (pool[d2]) state.doubt[pool[d2].id] = now() - d2 * 60000;
    save(true);
    return overall();
  }

  /* ------------------------------ 会话 ------------------------------ */
  function setSession(s) { state.session = s; save(); }
  function clearSession() { state.session = null; save(true); }

  /* ------------------------------ 账号 / 登录 ------------------------------ */
  /** 是否处于"未登录"状态（首次使用或已退出） */
  function requiresLogin() { return !getActive(); }

  /** 登录：student 需提供 sid/name/cls；guest 免登录。返回当前账号对象 */
  function login(u) {
    u = u || {};
    var role = u.role === 'guest' ? 'guest' : 'student';
    var id = role === 'guest' ? 'guest' : (u.sid || ('S' + Date.now()));
    setActive(id);
    var users = loadUsers();
    var rec = {
      id: id, sid: u.sid || '', name: u.name || (role === 'guest' ? '游客' : '同学'),
      cls: u.cls || '', college: u.college || '网络工程学院', role: role,
      ts: Date.now(), lastActive: Date.now()
    };
    users[id] = rec;
    saveUsers(users);
    state = readState(id);
    state.user = { name: rec.name, cls: rec.cls, college: rec.college, role: role };
    state.settings.userName = rec.name;
    save(true);
    return rec;
  }

  /** 退出登录，回到登录页 */
  function logout() {
    save(true);   // 先立即落盘当前账号数据，避免防抖竞态导致数据丢失
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    try { global.localStorage.removeItem(ACTIVE_KEY); } catch (e) {}
    activeId = 'guest';
    state = fresh();
  }

  /** 当前账号信息 */
  function currentUser() {
    var aid = getActive() || 'guest';
    var users = loadUsers();
    if (users[aid]) return users[aid];
    return { id: aid, name: aid === 'guest' ? '游客' : '同学', cls: '', college: '网络工程学院', role: aid === 'guest' ? 'guest' : 'student' };
  }

  /** 已注册的学生账号列表（不含游客），按最近活跃排序，最多 6 个 */
  function listUsers() {
    var users = loadUsers();
    return Object.keys(users)
      .map(function (k) { return users[k]; })
      .filter(function (u) { return u.role === 'student'; })
      .sort(function (a, b) { return (b.lastActive || 0) - (a.lastActive || 0); })
      .slice(0, 6);
  }

  /** 以已存在的账号直接登录（用于登录页"最近账号"快捷进入），返回账号对象或 null */
  function loginAs(id) {
    var users = loadUsers();
    if (!users[id]) return null;
    setActive(id);
    users[id].lastActive = Date.now();
    saveUsers(users);
    state = readState(id);
    var rec = users[id];
    state.user = { name: rec.name, cls: rec.cls, college: rec.college, role: rec.role };
    state.settings.userName = rec.name;
    save(true);
    return rec;
  }

  global.Store = {
    get state() { return state; },
    get settings() { return state.settings; },
    TOTAL: TOTAL, QMAP: QMAP, chapters: B.chapters, questions: B.questions,
    load: load, save: save,
    getSetting: getSetting, setSetting: setSetting,
    answer: answer,
    toggleFav: toggleFav, toggleDoubt: toggleDoubt, removeWrong: removeWrong,
    isFav: isFav, isDoubt: isDoubt, isWrong: isWrong, isMastered: isMastered,
    recOf: recOf, statusOf: statusOf,
    overall: overall, chapterStats: chapterStats, typeStats: typeStats, diffStats: diffStats, last7: last7,
    exportData: exportData, importData: importData, resetAll: resetAll, seedDemo: seedDemo,
    setSession: setSession, clearSession: clearSession,
    requiresLogin: requiresLogin, login: login, loginAs: loginAs, logout: logout,
    currentUser: currentUser, listUsers: listUsers,
    today: today
  };
})(window);
