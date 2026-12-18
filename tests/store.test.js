/* =========================================================================
 * tests/store.test.js —— 数据层测试（无需 npm 依赖）
 *
 * 运行：node tests/store.test.js
 * 覆盖：初始化、登录、增删改查、级联删除、统计、改口令、导入导出
 * ========================================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;
const failures = [];

function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else {
    fail++;
    failures.push(name);
    console.log('  FAIL  ' + name + (extra ? '  -> ' + extra : ''));
  }
}

function eq(name, actual, expected) {
  ok(name, actual === expected, 'expected ' + expected + ', got ' + actual);
}

/* ---------------------- 搭一个浏览器环境的最小替身 ---------------------- */

const mem = new Map();
const sandbox = {
  window: {
    crypto: {
      getRandomValues(arr) {
        for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
        return arr;
      }
    }
  },
  localStorage: {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  },
  console,
  Date, Math, JSON, Number, String, Array, Object, isNaN, parseInt, parseFloat,
  Uint8Array, Promise,
  Blob: function () {},
  URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
  document: {
    createElement: () => ({ click: () => {}, style: {} }),
    body: { appendChild: () => {}, removeChild: () => {} }
  },
  setTimeout: (fn) => fn()
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'store.js'), 'utf8');
vm.runInContext(src, sandbox, { filename: 'store.js' });
const Store = sandbox.Store;

/* ------------------------------ 用例 ------------------------------ */

function run() {
  console.log('\n[1] 初始化演示数据');
  const db = Store.init();
  eq('班级 3 个', db.classes.length, 3);
  eq('学生 12 名', db.students.length, 12);
  eq('课程 6 门', db.courses.length, 6);
  ok('成绩记录已生成', db.scores.length > 40, '实际 ' + db.scores.length);
  eq('账号 = 1 管理员 + 12 学生', db.users.length, 13);
  ok('口令不存明文', db.users.every((u) => u.pwd_hash.length === 8 && !('password' in u)));

  console.log('\n[2] 登录');
  const admin = Store.login('admin', 'admin123');
  ok('admin 登录成功', admin.ok && admin.user.role === 1);
  ok('错误口令被拒绝', Store.login('admin', '123456').ok === false);
  ok('不存在的账号被拒绝', Store.login('nobody', 'x').ok === false);
  const stu = Store.login('32619500001', '123456');
  ok('学生用学号登录成功', stu.ok && stu.user.role === 2 && stu.user.ref_id === 1);

  console.log('\n[3] 账号禁用后不能登录');
  const s4 = Store.findStudent(4);
  Store.updateStudent(4, Object.assign({}, s4, { active: 0 }));
  ok('离校学生登录失败', Store.login('32619500004', '123456').ok === false);
  Store.updateStudent(4, Object.assign({}, s4, { active: 1 }));
  ok('恢复在读后可登录', Store.login('32619500004', '123456').ok === true);

  console.log('\n[4] 学生增删改');
  const before = Store.get().students.length;
  const add = Store.addStudent({
    student_no: '32619500099', name: '测试同学', gender: '女',
    class_id: 2, enroll_year: 2026, phone: '', email: '', active: 1
  });
  ok('新增学生成功', add.ok);
  eq('学生数 +1', Store.get().students.length, before + 1);
  ok('自动创建了账号', Store.login('32619500099', '123456').ok);
  ok('学号重复被拒绝', Store.addStudent({
    student_no: '32619500099', name: '重复', class_id: 1, enroll_year: 2026, active: 1
  }).ok === false);

  const newId = add.item.id;
  const upd = Store.updateStudent(newId, {
    student_no: '32619500100', name: '测试同学2', gender: '女',
    class_id: 1, enroll_year: 2026, phone: '139', email: '', active: 1
  });
  ok('修改学生成功', upd.ok && upd.item.name === '测试同学2');
  ok('改学号后账号同步', Store.login('32619500100', '123456').ok);

  console.log('\n[5] 成绩与总评');
  const sc = Store.addScore({ student_id: newId, course_id: 1, usual: 80, exam: 90 });
  ok('录入成绩成功', sc.ok);
  eq('总评 = 80*0.3 + 90*0.7', sc.item.final_score, 87);
  ok('同一学生同一课程重复录入被拒绝',
    Store.addScore({ student_id: newId, course_id: 1, usual: 60, exam: 60 }).ok === false);
  ok('分数越界被拒绝',
    Store.addScore({ student_id: newId, course_id: 2, usual: 101, exam: 60 }).ok === false);
  const updSc = Store.updateScore(sc.item.id, { student_id: newId, course_id: 1, usual: 60, exam: 60 });
  ok('修改成绩成功', updSc.ok && updSc.item.final_score === 60);

  console.log('\n[6] 级联删除');
  const scoreCountBefore = Store.get().scores.length;
  const del = Store.deleteStudent(newId);
  ok('删除学生成功', del.ok);
  ok('关联成绩被清理', Store.get().scores.length === scoreCountBefore - 1);
  ok('关联账号被清理', Store.login('32619500100', '123456').ok === false);

  console.log('\n[7] 引用保护');
  ok('班级下有学生时不能删除', Store.deleteClass(1).ok === false);
  ok('课程有成绩时不能删除', Store.deleteCourse(1).ok === false);
  ok('空班级可以删除', Store.addClass({ name: '临时班', major: '', grade_year: 2026, advisor: '' }).ok);
  const tmp = Store.get().classes[Store.get().classes.length - 1];
  ok('删除空班级成功', Store.deleteClass(tmp.id).ok);

  console.log('\n[8] 统计');
  const d = Store.dashboard();
  ok('概览命中成绩总数', d.scores === Store.get().scores.length);
  ok('及格率 0~100', d.passRate >= 0 && d.passRate <= 100);
  const rank = Store.ranking(10);
  ok('排名按平均分降序', rank.every((x, i) => i === 0 || rank[i - 1].avg >= x.avg));
  ok('班级平均分有数据', Store.classAverages().some((x) => x.count > 0));
  const rep = Store.studentReport(1);
  ok('学生成绩单可生成', rep && rep.rows.length > 0);
  ok('绩点在合理区间', rep.gpa >= 0 && rep.gpa <= 5);

  console.log('\n[8b] 成绩倒数 Top 5');
  const bot = Store.bottomRanking(5);
  ok('返回 1~5 条', bot.length > 0 && bot.length <= 5);
  ok('按平均分升序', bot.every((x, i) => i === 0 || bot[i - 1].avg <= x.avg));
  ok('倒数第 1 就是全局最低', Store.ranking(0).slice(-1)[0].student.id === bot[0].student.id);
  ok('不低于正数第 1 名', bot[0].avg <= Store.ranking(1)[0].avg);
  ok('每条都有成绩记录', bot.every((x) => x.count > 0));
  eq('bottomRanking(0) 覆盖全部有成绩的学生', Store.bottomRanking(0).length, Store.ranking(0).length);

  console.log('\n[9] 修改口令');
  ok('原口令错误被拒绝', Store.changePassword(admin.user.id, 'wrong', 'newpass1').ok === false);
  ok('新口令过短被拒绝', Store.changePassword(admin.user.id, 'admin123', '123').ok === false);
  ok('修改口令成功', Store.changePassword(admin.user.id, 'admin123', 'newpass1').ok === true);
  ok('新口令可登录', Store.login('admin', 'newpass1').ok === true);
  ok('旧口令失效', Store.login('admin', 'admin123').ok === false);

  console.log('\n[10] 导入导出');
  const json = JSON.stringify(Store.get());
  ok('导出数据是合法 JSON', json.length > 100 && JSON.parse(json).students.length === 12);
  Store.deleteStudent(1);
  ok('删除后学生数减少', Store.get().students.length === 11);
  ok('导入可恢复', Store.importData(json).ok && Store.get().students.length === 12);

  console.log('\n[11] 重置演示数据');
  Store.resetDemo();
  eq('重置后学生回到 12', Store.get().students.length, 12);
  ok('重置后 admin 可登录', Store.login('admin', 'admin123').ok === true);

  console.log('\n----------------------------------------');
  console.log(`通过 ${pass} 项，失败 ${fail} 项`);
  if (fail) {
    console.log('失败用例：');
    failures.forEach((n) => console.log('  - ' + n));
    process.exitCode = 1;
  }
}

run();
