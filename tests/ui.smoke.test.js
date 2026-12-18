/* =========================================================================
 * tests/ui.smoke.test.js —— 界面渲染冒烟测试
 *
 * 用最小 DOM 替身执行 app.js，检查五个页面是否真的渲染出了关键内容。
 * 目的：抓住“某个 Store 方法未定义 / 模板拼错”导致整页空白的问题。
 *
 * 运行：node tests/ui.smoke.test.js
 * ========================================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;

function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  -> ' + extra : '')); }
}

const STORE_SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'store.js'), 'utf8');
const APP_SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');

function classListStub() {
  return { add() {}, remove() {}, contains() { return false; }, toggle() {} };
}

/* 渲染一个页面，返回 root 的 innerHTML */
function render(search) {
  const mem = new Map();
  const rootEl = { innerHTML: '', classList: classListStub(), focus() {}, setSelectionRange() {} };

  const documentStub = {
    readyState: 'complete',
    addEventListener() {},
    removeEventListener() {},
    createElement() {
      return { id: '', innerHTML: '', classList: classListStub(), appendChild() {}, style: {}, remove() {} };
    },
    body: { appendChild() {}, removeChild() {}, classList: classListStub() },
    getElementById(id) { return id === 'root' ? rootEl : null; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };

  const sandbox = {
    window: {
      crypto: {
        getRandomValues(arr) {
          for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
          return arr;
        }
      },
      location: { search: search },
      scrollTo() {},
      addEventListener() {}
    },
    document: documentStub,
    localStorage: {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k)
    },
    console, Date, Math, JSON, Number, String, Array, Object, isNaN, parseInt, parseFloat,
    Uint8Array, Promise, URLSearchParams,
    Blob: function () {},
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
    setTimeout: (fn) => fn(),
    clearTimeout: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  vm.runInContext(STORE_SRC, sandbox, { filename: 'store.js' });
  vm.runInContext(APP_SRC, sandbox, { filename: 'app.js' });

  return { html: rootEl.innerHTML, Store: sandbox.Store };
}

function run() {
  console.log('\n[1] 管理员 · 概览页');
  const dash = render('?demo=1&page=dashboard');
  ok('页面渲染出内容', dash.html.length > 2000, '实际 ' + dash.html.length + ' 字符');
  ok('包含标题与统计卡', dash.html.includes('数据概览') && dash.html.includes('在读学生'));
  ok('包含倒数 Top 5 卡片', dash.html.includes('成绩预警 Top 5'));
  ok('包含正数 Top 5 卡片', dash.html.includes('成绩排名 Top 5'));
  const bot = dash.Store.bottomRanking(5);
  ok('倒数第一名出现在页面上', bot.length > 0 && dash.html.includes(bot[0].student.name), bot.length ? bot[0].student.name : '无数据');
  ok('没有出现 undefined', !dash.html.includes('>undefined<'));

  console.log('\n[2] 管理员 · 学生页');
  const stu = render('?demo=1&page=students');
  ok('表格渲染出学生', stu.html.includes('陈思远'));
  ok('包含新增按钮与分页信息', stu.html.includes('新增学生') && stu.html.includes('共 12 人'));

  console.log('\n[3] 管理员 · 成绩页');
  const sco = render('?demo=1&page=scores');
  ok('包含录入成绩按钮', sco.html.includes('录入成绩'));
  ok('表头齐全', sco.html.includes('总评') && sco.html.includes('平时') && sco.html.includes('期末'));

  console.log('\n[4] 管理员 · 统计页');
  const sta = render('?demo=1&page=stats');
  ok('包含排名 Top 10', sta.html.includes('学生平均分排名 Top 10'));
  ok('包含平均分倒数 Top 5', sta.html.includes('平均分倒数 Top 5'));
  ok('倒数卡片标了重点关注', sta.html.includes('重点关注'));

  console.log('\n[5] 学生 · 个人页');
  const pro = render('?demo=student&page=profile');
  ok('包含档案与成绩单', pro.html.includes('我的档案') && pro.html.includes('我的成绩单'));
  ok('包含学分绩点', pro.html.includes('学分绩点'));
  ok('不出现管理员菜单', !pro.html.includes('学生管理') && !pro.html.includes('操作日志'));

  console.log('\n[6] 登录页');
  const login = render('');
  ok('未登录时显示登录表单', login.html.includes('演示账号') && login.html.includes('login-form'));

  console.log('\n----------------------------------------');
  console.log(`通过 ${pass} 项，失败 ${fail} 项`);
  if (fail) process.exitCode = 1;
}

run();
