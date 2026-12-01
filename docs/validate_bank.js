#!/usr/bin/env node
/* ==========================================================================
 * 题库完整性校验脚本
 * 用法：node docs/validate_bank.js
 * 说明：读取 data/bank.js 与 data/bank_c01.js … bank_c10.js，
 *       在 Node 中模拟 window 环境加载，随后对题目做完整性检查。
 * 退出码：0 表示无错误；非 0 表示存在 ERROR（便于 CI 集成）。
 * ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');

// 模拟浏览器 window，使 data/*.js 能挂载 SDN_BANK
// 关键：让 window 即全局对象，这样裸写 SDN_BANK 与 window.SDN_BANK 等价（与浏览器一致）
global.window = global;

function loadFile(rel) {
  const p = path.join(DATA, rel);
  if (!fs.existsSync(p)) { console.error('缺失文件：' + rel); process.exit(2); }
  const code = fs.readFileSync(p, 'utf8');
  // 文件以 (function(){ ... })() 或 window.xxx=... 形式，直接 eval 到 global.window
  (0, eval)(code);
}

loadFile('bank.js');
for (let i = 1; i <= 10; i++) loadFile('bank_c' + String(i).padStart(2, '0') + '.js');

const B = global.window.SDN_BANK;
if (!B || !B.questions) { console.error('未能解析 SDN_BANK'); process.exit(2); }

const errors = [];
const warns = [];
const ok = [];
function E(m) { errors.push(m); }
function W(m) { warns.push(m); }
function O(m) { ok.push(m); }

const chIds = new Set(B.chapters.map(c => c.id));
const seen = new Set();
let perCh = {};
B.chapters.forEach(c => perCh[c.id] = 0);

const TYPE_VALID = ['single', 'multi', 'judge'];
const DIFF_VALID = [1, 2, 3];

B.questions.forEach((q, idx) => {
  const at = '题目#' + idx + (q.id ? '(' + q.id + ')' : '');
  // 字段完整
  ['id', 'ch', 'type', 'diff', 'tag', 'q', 'opts', 'ans', 'exp'].forEach(f => {
    if (q[f] === undefined || q[f] === null || q[f] === '') E(at + ' 缺少字段 ' + f);
  });
  if (q.id) {
    if (seen.has(q.id)) E(at + ' 编号重复：' + q.id);
    seen.add(q.id);
  }
  if (q.ch && !chIds.has(q.ch)) E(at + ' 章节非法：' + q.ch);
  else if (q.ch) perCh[q.ch]++;
  if (q.type && !TYPE_VALID.includes(q.type)) E(at + ' 题型非法：' + q.type);
  if (q.diff !== undefined && !DIFF_VALID.includes(q.diff)) E(at + ' 难度非法：' + q.diff);
  if (Array.isArray(q.opts)) {
    if (q.type === 'judge' && q.opts.length !== 2) W(at + ' 判断题选项数应为 2，实际 ' + q.opts.length);
    if ((q.type === 'single' || q.type === 'multi') && q.opts.length < 2) E(at + ' 选项数过少');
    if (Array.isArray(q.ans)) {
      q.ans.forEach(a => {
        if (typeof a !== 'number' || a < 0 || a >= q.opts.length) E(at + ' ans 下标越界：' + a);
      });
      if (q.type === 'single' && q.ans.length !== 1) W(at + ' 单选题 ans 长度应为 1，实际 ' + q.ans.length);
      if (q.type === 'multi' && q.ans.length < 2) E(at + ' 多选题 ans 至少 2 个，实际 ' + q.ans.length);
      if (q.type === 'judge' && q.ans.length !== 1) W(at + ' 判断题 ans 长度应为 1');
    } else if (q.ans !== undefined) {
      E(at + ' ans 应为数组');
    }
  }
  if (q.exp !== undefined && String(q.exp).trim().length < 4) W(at + ' 解析过短，建议补充');
});

// 章节计数一致
let sum = 0;
B.chapters.forEach(c => {
  const n = B.questions.filter(q => q.ch === c.id).length;
  O('章节 ' + c.id + ' ' + c.name + '：' + n + ' 题');
  sum += n;
});
if (sum !== B.questions.length) E('各章题数之和(' + sum + ') ≠ questions.length(' + B.questions.length + ')');

// 输出
console.log('\n========== 题库校验报告 ==========');
console.log('总题数：' + B.questions.length + '　章节：' + B.chapters.length + '　题库版本：' + B.meta.bankVersion);
console.log('---- 各章题数 ----');
ok.forEach(l => console.log('  ' + l));
console.log('---- 检查项统计 ----');
console.log('  ERROR: ' + errors.length + '　WARNING: ' + warns.length);
warns.forEach(w => console.log('  [WARN] ' + w));
errors.forEach(e => console.log('  [ERROR] ' + e));
console.log('===================================\n');

process.exit(errors.length ? 1 : 0);
