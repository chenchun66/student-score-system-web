/* =========================================================================
 * store.js —— 数据层（对应 C 版的 types.h / storage.h / auth.h）
 *
 * 设计对照：
 *   types.h   -> classes / students / courses / scores / users 五张表
 *   storage.h -> localStorage 持久化 + audit_log 审计日志
 *   auth.h    -> 随机盐 + djb2 迭代 1000 次 + 登录 + 改口令
 *
 * 对外只暴露 Store.*，UI 层不直接改 db 内部字段。
 * ========================================================================= */
var Store = (function () {
  'use strict';

  var KEY = 'ssms.v1';
  var SESSION_KEY = 'ssms.session';
  var ROLE_ADMIN = 1;
  var ROLE_STUDENT = 2;

  var db = null;

  /* ---------------------------- 基础工具 ---------------------------- */

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function nowStr(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function round1(n) { return Math.round(n * 10) / 10; }
  function round2(n) { return Math.round(n * 100) / 100; }

  function avgOf(arr) {
    if (!arr || !arr.length) return 0;
    var sum = 0;
    for (var i = 0; i < arr.length; i++) sum += arr[i];
    return sum / arr.length;
  }

  function nextId(table) {
    if (!db.seq) db.seq = {};
    db.seq[table] = (db.seq[table] || 0) + 1;
    return db.seq[table];
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      /* file:// 下如果被浏览器禁用存储，就退化为纯内存模式 */
      console.warn('[Store] 持久化失败，当前为内存模式：', e);
      return false;
    }
  }

  /* ---------------------------- 口令哈希 ---------------------------- */

  /* djb2：h = h * 33 + c，用取模保证始终是 32 位无符号整数 */
  function djb2(h, s) {
    for (var i = 0; i < s.length; i++) {
      h = (h * 33 + s.charCodeAt(i)) % 4294967296;
    }
    return h;
  }

  /* 随机盐 + djb2 迭代 1000 次，输出 8 位十六进制 */
  function hash(pwd, salt) {
    var h = 5381;
    h = djb2(h, salt);
    h = djb2(h, pwd);
    for (var i = 0; i < 1000; i++) h = djb2(h, h.toString(16));
    return ('00000000' + h.toString(16)).slice(-8);
  }

  function makeSalt() {
    var s = '';
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint8Array(4);
      window.crypto.getRandomValues(a);
      for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
      return s;
    }
    for (var j = 0; j < 8; j++) s += Math.floor(Math.random() * 16).toString(16);
    return s;
  }

  /* 可复现的伪随机数，保证每次重置演示数据长得一样 */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------------------------- 演示数据 ---------------------------- */

  function buildSeed() {
    var seed = {
      classes: [
        { id: 1, name: '物联261', major: '物联网应用技术', grade_year: 2026, advisor: '王建国' },
        { id: 2, name: '软件261', major: '软件技术', grade_year: 2026, advisor: '李慧敏' },
        { id: 3, name: '软件262', major: '软件技术', grade_year: 2026, advisor: '张伟' }
      ],
      students: [
        { id: 1,  student_no: '32619500001', name: '陈思远', gender: '男', class_id: 1, enroll_year: 2026, phone: '13800000001', email: 'chensy@example.com', active: 1 },
        { id: 2,  student_no: '32619500002', name: '林晓彤', gender: '女', class_id: 1, enroll_year: 2026, phone: '13800000002', email: 'linxt@example.com', active: 1 },
        { id: 3,  student_no: '32619500003', name: '赵子豪', gender: '男', class_id: 1, enroll_year: 2026, phone: '13800000003', email: 'zhaozh@example.com', active: 1 },
        { id: 4,  student_no: '32619500004', name: '周雨桐', gender: '女', class_id: 1, enroll_year: 2026, phone: '13800000004', email: 'zhouyt@example.com', active: 1 },
        { id: 5,  student_no: '32619500005', name: '吴俊熙', gender: '男', class_id: 2, enroll_year: 2026, phone: '13800000005', email: 'wujx@example.com', active: 1 },
        { id: 6,  student_no: '32619500006', name: '徐若曦', gender: '女', class_id: 2, enroll_year: 2026, phone: '13800000006', email: 'xurx@example.com', active: 1 },
        { id: 7,  student_no: '32619500007', name: '孙浩然', gender: '男', class_id: 2, enroll_year: 2026, phone: '13800000007', email: 'sunhr@example.com', active: 1 },
        { id: 8,  student_no: '32619500008', name: '马嘉怡', gender: '女', class_id: 2, enroll_year: 2026, phone: '13800000008', email: 'majy@example.com', active: 1 },
        { id: 9,  student_no: '32619500009', name: '郑一鸣', gender: '男', class_id: 3, enroll_year: 2026, phone: '13800000009', email: 'zhenym@example.com', active: 1 },
        { id: 10, student_no: '32619500010', name: '何欣妍', gender: '女', class_id: 3, enroll_year: 2026, phone: '13800000010', email: 'hexy@example.com', active: 1 },
        { id: 11, student_no: '32619500011', name: '高梓涵', gender: '女', class_id: 3, enroll_year: 2026, phone: '13800000011', email: 'gaozh@example.com', active: 1 },
        { id: 12, student_no: '32619500012', name: '罗天佑', gender: '男', class_id: 3, enroll_year: 2026, phone: '13800000012', email: 'luoty@example.com', active: 1 }
      ],
      courses: [
        { id: 1, course_no: 'C26101', name: '程序设计基础(C语言)', credit: 4, hours: 64, term: '2026-2027-1', teacher: '王建国', category: 1 },
        { id: 2, course_no: 'C26102', name: '高等数学',           credit: 5, hours: 80, term: '2026-2027-1', teacher: '李慧敏', category: 1 },
        { id: 3, course_no: 'C26103', name: '大学英语',           credit: 3, hours: 48, term: '2026-2027-1', teacher: '张伟',   category: 1 },
        { id: 4, course_no: 'C26104', name: '数据结构',           credit: 4, hours: 64, term: '2026-2027-1', teacher: '王建国', category: 1 },
        { id: 5, course_no: 'E26101', name: '网页设计',           credit: 2, hours: 32, term: '2026-2027-1', teacher: '李慧敏', category: 2 },
        { id: 6, course_no: 'E26102', name: '人工智能导论',       credit: 2, hours: 32, term: '2026-2027-1', teacher: '张伟',   category: 2 }
      ],
      scores: [],
      users: [],
      audit: [],
      seq: { classes: 3, students: 12, courses: 6, scores: 0, users: 0, audit: 0 }
    };

    /* ---- 生成成绩：总评 = 平时 * 0.3 + 期末 * 0.7 ---- */
    var rnd = mulberry32(20261204);
    var sid = 0;
    seed.students.forEach(function (s) {
      var take = [1, 2, 3, 4];
      if (rnd() > 0.45) take.push(5);
      if (rnd() > 0.72) take.push(6);
      take.forEach(function (cid) {
        var usual = 62 + Math.floor(rnd() * 36);   /* 62 ~ 97 */
        var exam = 45 + Math.floor(rnd() * 55);    /* 45 ~ 99 */
        seed.scores.push({
          id: ++sid,
          student_id: s.id,
          course_id: cid,
          usual: usual,
          exam: exam,
          final_score: round1(usual * 0.3 + exam * 0.7),
          updated_at: nowStr(new Date(2026, 11, 4 - Math.floor(rnd() * 10), 9 + Math.floor(rnd() * 8), 10, 0))
        });
      });
    });
    seed.seq.scores = sid;

    /* ---- 账号：admin/admin123，学生用学号/123456 ---- */
    var uid = 0;
    function mkUser(username, pwd, role, ref) {
      var salt = makeSalt();
      return {
        id: ++uid,
        username: username,
        salt: salt,
        pwd_hash: hash(pwd, salt),
        role: role,
        ref_id: ref,
        active: 1
      };
    }
    seed.users.push(mkUser('admin', 'admin123', ROLE_ADMIN, 0));
    seed.students.forEach(function (s) {
      seed.users.push(mkUser(s.student_no, '123456', ROLE_STUDENT, s.id));
    });
    seed.seq.users = uid;
    seed.seq.audit = 0;

    seed.audit.push({ id: 1, at: nowStr(), actor: 'system', action: 'SEED', detail: '初始化演示数据' });
    seed.seq.audit = 1;

    return seed;
  }

  /* ---------------------------- 生命周期 ---------------------------- */

  function normalizeSeq() {
    if (!db.seq) db.seq = {};
    ['classes', 'students', 'courses', 'scores', 'users', 'audit'].forEach(function (t) {
      var max = 0;
      (db[t] || []).forEach(function (x) { if (x.id > max) max = x.id; });
      db.seq[t] = Math.max(db.seq[t] || 0, max);
    });
  }

  function init() {
    try {
      var raw = localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : null;
    } catch (e) {
      db = null;
    }
    if (!db || !db.students || !db.users) db = buildSeed();
    normalizeSeq();
    persist();
    return db;
  }

  function get() { return db; }

  function resetDemo() {
    db = buildSeed();
    persist();
    clearSession();
    return db;
  }

  /* ---------------------------- 登录与会话 ---------------------------- */

  function publicUser(u) {
    return { id: u.id, username: u.username, role: u.role, ref_id: u.ref_id };
  }

  function login(username, password) {
    username = (username || '').trim();
    var u = null;
    for (var i = 0; i < db.users.length; i++) {
      if (db.users[i].username === username) { u = db.users[i]; break; }
    }
    if (!u || u.active !== 1) return { ok: false, msg: '用户名或口令错误' };
    if (hash(password || '', u.salt) !== u.pwd_hash) return { ok: false, msg: '用户名或口令错误' };
    audit(username, 'LOGIN', '登录成功');
    persist();
    return { ok: true, user: publicUser(u) };
  }

  function saveSession(user) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id })); } catch (e) {}
  }

  function restoreSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!s) return null;
      for (var i = 0; i < db.users.length; i++) {
        if (db.users[i].id === s.userId && db.users[i].active === 1) return publicUser(db.users[i]);
      }
    } catch (e) {}
    return null;
  }

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function changePassword(userId, oldPwd, newPwd) {
    var u = null;
    for (var i = 0; i < db.users.length; i++) if (db.users[i].id === userId) { u = db.users[i]; break; }
    if (!u) return { ok: false, msg: '账号不存在' };
    if (hash(oldPwd || '', u.salt) !== u.pwd_hash) return { ok: false, msg: '原口令不正确' };
    if (!newPwd || newPwd.length < 6) return { ok: false, msg: '新口令至少 6 位' };
    if (newPwd === oldPwd) return { ok: false, msg: '新口令不能与原口令相同' };
    u.salt = makeSalt();
    u.pwd_hash = hash(newPwd, u.salt);
    audit(u.username, 'CHANGE_PWD', '修改口令');
    persist();
    return { ok: true, msg: '口令已修改，下次登录请使用新口令' };
  }

  /* ---------------------------- 审计日志 ---------------------------- */

  function audit(actor, action, detail) {
    if (!db.audit) db.audit = [];
    db.audit.push({
      id: nextId('audit'),
      at: nowStr(),
      actor: actor || 'system',
      action: action || '-',
      detail: detail || ''
    });
    if (db.audit.length > 300) db.audit.splice(0, db.audit.length - 300);
  }

  function logs(limit) {
    var arr = (db.audit || []).slice().reverse();
    return limit ? arr.slice(0, limit) : arr;
  }

  /* ---------------------------- 班级 ---------------------------- */

  function findClass(id) {
    for (var i = 0; i < db.classes.length; i++) if (db.classes[i].id === Number(id)) return db.classes[i];
    return null;
  }

  function addClass(o) {
    var name = (o.name || '').trim();
    if (!name) return { ok: false, msg: '班级名称不能为空' };
    for (var i = 0; i < db.classes.length; i++) {
      if (db.classes[i].name === name) return { ok: false, msg: '班级名称已存在' };
    }
    var c = {
      id: nextId('classes'), name: name,
      major: (o.major || '').trim(),
      grade_year: Number(o.grade_year) || new Date().getFullYear(),
      advisor: (o.advisor || '').trim()
    };
    db.classes.push(c); persist();
    return { ok: true, item: c, msg: '班级已添加' };
  }

  function updateClass(id, o) {
    var c = findClass(id);
    if (!c) return { ok: false, msg: '班级不存在' };
    var name = (o.name || '').trim();
    if (!name) return { ok: false, msg: '班级名称不能为空' };
    for (var i = 0; i < db.classes.length; i++) {
      if (db.classes[i].id !== c.id && db.classes[i].name === name) return { ok: false, msg: '班级名称已存在' };
    }
    c.name = name;
    c.major = (o.major || '').trim();
    c.grade_year = Number(o.grade_year) || c.grade_year;
    c.advisor = (o.advisor || '').trim();
    persist();
    return { ok: true, item: c, msg: '班级已更新' };
  }

  function deleteClass(id) {
    var n = db.students.filter(function (s) { return s.class_id === Number(id); }).length;
    if (n > 0) return { ok: false, msg: '该班级下还有 ' + n + ' 名学生，不能删除' };
    var idx = -1;
    db.classes.forEach(function (c, i) { if (c.id === Number(id)) idx = i; });
    if (idx < 0) return { ok: false, msg: '班级不存在' };
    db.classes.splice(idx, 1);
    persist();
    return { ok: true, msg: '班级已删除' };
  }

  /* ---------------------------- 学生 ---------------------------- */

  function findStudent(id) {
    for (var i = 0; i < db.students.length; i++) if (db.students[i].id === Number(id)) return db.students[i];
    return null;
  }

  function validateStudent(o, excludeId) {
    if (!(o.student_no || '').trim()) return '学号不能为空';
    if (!(o.name || '').trim()) return '姓名不能为空';
    if (!findClass(o.class_id)) return '请选择有效班级';
    var no = o.student_no.trim();
    for (var i = 0; i < db.students.length; i++) {
      if (db.students[i].student_no === no && db.students[i].id !== excludeId) return '学号已存在';
    }
    var y = Number(o.enroll_year);
    if (y && (y < 1900 || y > 2200)) return '入学年份不合法';
    return '';
  }

  function addStudent(o) {
    var err = validateStudent(o, 0);
    if (err) return { ok: false, msg: err };
    var s = {
      id: nextId('students'),
      student_no: o.student_no.trim(),
      name: o.name.trim(),
      gender: o.gender || '男',
      class_id: Number(o.class_id),
      enroll_year: Number(o.enroll_year) || new Date().getFullYear(),
      phone: (o.phone || '').trim(),
      email: (o.email || '').trim(),
      active: Number(o.active) === 0 ? 0 : 1
    };
    db.students.push(s);

    /* 同步建账号：学号 / 123456，和 auth_seed_defaults 的行为一致 */
    var salt = makeSalt();
    db.users.push({
      id: nextId('users'),
      username: s.student_no,
      salt: salt,
      pwd_hash: hash('123456', salt),
      role: ROLE_STUDENT,
      ref_id: s.id,
      active: s.active
    });

    persist();
    return { ok: true, item: s, msg: '学生已添加，默认账号为学号，初始口令 123456' };
  }

  function updateStudent(id, o) {
    var s = findStudent(id);
    if (!s) return { ok: false, msg: '学生不存在' };
    var err = validateStudent(o, s.id);
    if (err) return { ok: false, msg: err };
    var oldNo = s.student_no;
    s.student_no = o.student_no.trim();
    s.name = o.name.trim();
    s.gender = o.gender || s.gender;
    s.class_id = Number(o.class_id);
    s.enroll_year = Number(o.enroll_year) || s.enroll_year;
    s.phone = (o.phone || '').trim();
    s.email = (o.email || '').trim();
    s.active = Number(o.active) === 0 ? 0 : 1;

    /* 学号变了，账号用户名跟着改 */
    if (oldNo !== s.student_no) {
      db.users.forEach(function (u) {
        if (u.role === ROLE_STUDENT && u.ref_id === s.id) u.username = s.student_no;
      });
    }
    db.users.forEach(function (u) {
      if (u.role === ROLE_STUDENT && u.ref_id === s.id) u.active = s.active;
    });

    persist();
    return { ok: true, item: s, msg: '学生信息已更新' };
  }

  function deleteStudent(id) {
    var idx = -1;
    db.students.forEach(function (s, i) { if (s.id === Number(id)) idx = i; });
    if (idx < 0) return { ok: false, msg: '学生不存在' };
    var sid = db.students[idx].id;
    db.students.splice(idx, 1);
    db.scores = db.scores.filter(function (x) { return x.student_id !== sid; });
    db.users = db.users.filter(function (u) { return !(u.role === ROLE_STUDENT && u.ref_id === sid); });
    persist();
    return { ok: true, msg: '学生及其成绩、账号已删除' };
  }

  /* ---------------------------- 课程 ---------------------------- */

  function findCourse(id) {
    for (var i = 0; i < db.courses.length; i++) if (db.courses[i].id === Number(id)) return db.courses[i];
    return null;
  }

  function validateCourse(o, excludeId) {
    if (!(o.course_no || '').trim()) return '课程号不能为空';
    if (!(o.name || '').trim()) return '课程名称不能为空';
    var no = o.course_no.trim();
    for (var i = 0; i < db.courses.length; i++) {
      if (db.courses[i].course_no === no && db.courses[i].id !== excludeId) return '课程号已存在';
    }
    var cr = Number(o.credit);
    if (!(cr > 0)) return '学分必须大于 0';
    return '';
  }

  function addCourse(o) {
    var err = validateCourse(o, 0);
    if (err) return { ok: false, msg: err };
    var c = {
      id: nextId('courses'),
      course_no: o.course_no.trim(),
      name: o.name.trim(),
      credit: Number(o.credit),
      hours: Number(o.hours) || 0,
      term: (o.term || '').trim(),
      teacher: (o.teacher || '').trim(),
      category: Number(o.category) === 2 ? 2 : 1
    };
    db.courses.push(c); persist();
    return { ok: true, item: c, msg: '课程已添加' };
  }

  function updateCourse(id, o) {
    var c = findCourse(id);
    if (!c) return { ok: false, msg: '课程不存在' };
    var err = validateCourse(o, c.id);
    if (err) return { ok: false, msg: err };
    c.course_no = o.course_no.trim();
    c.name = o.name.trim();
    c.credit = Number(o.credit);
    c.hours = Number(o.hours) || 0;
    c.term = (o.term || '').trim();
    c.teacher = (o.teacher || '').trim();
    c.category = Number(o.category) === 2 ? 2 : 1;
    persist();
    return { ok: true, item: c, msg: '课程已更新' };
  }

  function deleteCourse(id) {
    var n = db.scores.filter(function (s) { return s.course_id === Number(id); }).length;
    if (n > 0) return { ok: false, msg: '该课程已有 ' + n + ' 条成绩记录，不能删除' };
    var idx = -1;
    db.courses.forEach(function (c, i) { if (c.id === Number(id)) idx = i; });
    if (idx < 0) return { ok: false, msg: '课程不存在' };
    db.courses.splice(idx, 1);
    persist();
    return { ok: true, msg: '课程已删除' };
  }

  /* ---------------------------- 成绩 ---------------------------- */

  function calcFinal(usual, exam) { return round1(Number(usual) * 0.3 + Number(exam) * 0.7); }

  function validateScore(o, excludeId) {
    if (!findStudent(o.student_id)) return '请选择学生';
    if (!findCourse(o.course_id)) return '请选择课程';
    var u = Number(o.usual), e = Number(o.exam);
    if (isNaN(u) || u < 0 || u > 100) return '平时分必须在 0 ~ 100 之间';
    if (isNaN(e) || e < 0 || e > 100) return '期末分必须在 0 ~ 100 之间';
    for (var i = 0; i < db.scores.length; i++) {
      var s = db.scores[i];
      if (s.id !== excludeId && s.student_id === Number(o.student_id) && s.course_id === Number(o.course_id)) {
        return '该学生这门课已有成绩记录';
      }
    }
    return '';
  }

  function addScore(o) {
    var err = validateScore(o, 0);
    if (err) return { ok: false, msg: err };
    var r = {
      id: nextId('scores'),
      student_id: Number(o.student_id),
      course_id: Number(o.course_id),
      usual: Number(o.usual),
      exam: Number(o.exam),
      final_score: calcFinal(o.usual, o.exam),
      updated_at: nowStr()
    };
    db.scores.push(r); persist();
    return { ok: true, item: r, msg: '成绩已录入' };
  }

  function updateScore(id, o) {
    var r = null;
    for (var i = 0; i < db.scores.length; i++) if (db.scores[i].id === Number(id)) { r = db.scores[i]; break; }
    if (!r) return { ok: false, msg: '成绩记录不存在' };
    var err = validateScore(o, r.id);
    if (err) return { ok: false, msg: err };
    r.student_id = Number(o.student_id);
    r.course_id = Number(o.course_id);
    r.usual = Number(o.usual);
    r.exam = Number(o.exam);
    r.final_score = calcFinal(o.usual, o.exam);
    r.updated_at = nowStr();
    persist();
    return { ok: true, item: r, msg: '成绩已更新' };
  }

  function deleteScore(id) {
    var idx = -1;
    db.scores.forEach(function (s, i) { if (s.id === Number(id)) idx = i; });
    if (idx < 0) return { ok: false, msg: '成绩记录不存在' };
    db.scores.splice(idx, 1);
    persist();
    return { ok: true, msg: '成绩已删除' };
  }

  /* ---------------------------- 查询与统计 ---------------------------- */

  function classOf(student) {
    return student ? findClass(student.class_id) : null;
  }

  function studentReport(studentId) {
    var s = findStudent(studentId);
    if (!s) return null;
    var rows = db.scores.filter(function (x) { return x.student_id === s.id; }).map(function (x) {
      var c = findCourse(x.course_id);
      var credit = c ? Number(c.credit) : 0;
      var gp = x.final_score >= 60 ? (x.final_score - 50) / 10 : 0;
      return {
        course_name: c ? c.name : '(课程已删除)',
        credit: credit,
        usual: x.usual,
        exam: x.exam,
        final_score: x.final_score,
        gp: round2(gp),
        gpw: round2(gp * credit)
      };
    });
    var tc = 0, tg = 0;
    rows.forEach(function (r) { tc += r.credit; tg += r.gpw; });
    return {
      student: s,
      cls: classOf(s),
      rows: rows,
      totalCredit: round1(tc),
      gpa: tc ? round2(tg / tc) : 0,
      avg: rows.length ? round1(avgOf(rows.map(function (r) { return r.final_score; }))) : 0
    };
  }

  function classAverages() {
    return db.classes.map(function (c) {
      var ids = db.students.filter(function (s) { return s.class_id === c.id && s.active === 1; })
        .map(function (s) { return s.id; });
      var vals = db.scores.filter(function (x) { return ids.indexOf(x.student_id) >= 0; })
        .map(function (x) { return x.final_score; });
      return { label: c.name, value: round1(avgOf(vals)), count: vals.length };
    });
  }

  function courseStats() {
    return db.courses.map(function (c) {
      var ss = db.scores.filter(function (s) { return s.course_id === c.id; });
      var vals = ss.map(function (s) { return s.final_score; });
      var val_m = vals.length ? Math.max.apply(null, vals) : 0;
      var mint = vals.length ? Math.min.apply(null, vals) : 0;
      var pass = vals.length ? Math.round(ss.filter(function (s) { return s.final_score >= 60; }).length / vals.length * 100) : 0;
      return {
        course: c,
        count: vals.length,
        avg: round1(avgOf(vals)),
        max: round1(val_m),
        min: round1(mint),
        passRate: pass
      };
    });
  }

  function ranking(limit) {
    var map = {};
    db.scores.forEach(function (s) {
      if (!map[s.student_id]) map[s.student_id] = [];
      map[s.student_id].push(s.final_score);
    });
    var arr = Object.keys(map).map(function (id) {
      var st = findStudent(id);
      return {
        student: st,
        cls: st ? classOf(st) : null,
        avg: round1(avgOf(map[id])),
        count: map[id].length
      };
    }).filter(function (x) { return !!x.student; });
    arr.sort(function (a, b) { return b.avg - a.avg; });
    return limit ? arr.slice(0, limit) : arr;
  }

  /* 平均分倒数排名：与 ranking 共用同一份数据，只是方向相反 */
  function bottomRanking(limit) {
    var arr = ranking(0).slice().reverse();
    return limit ? arr.slice(0, limit) : arr;
  }

  function dashboard() {
    var vals = db.scores.map(function (s) { return s.final_score; });
    var ca = classAverages().filter(function (x) { return x.count > 0; });
    ca.sort(function (a, b) { return b.value - a.value; });
    return {
      students: db.students.filter(function (s) { return s.active === 1; }).length,
      classes: db.classes.length,
      courses: db.courses.length,
      scores: db.scores.length,
      avg: round1(avgOf(vals)),
      passRate: vals.length ? Math.round(vals.filter(function (v) { return v >= 60; }).length / vals.length * 100) : 0,
      bestClass: ca.length ? ca[0] : null,
      failCount: vals.filter(function (v) { return v < 60; }).length
    };
  }

  /* ---------------------------- 导入导出 ---------------------------- */

  function exportData() {
    var text = JSON.stringify(db, null, 2);
    var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ssms-data-' + nowStr().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    return { ok: true, msg: '数据已导出为 JSON 文件' };
  }

  function importData(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, msg: '文件不是合法的 JSON' }; }
    if (!obj || !Array.isArray(obj.students) || !Array.isArray(obj.users) ||
        !Array.isArray(obj.classes) || !Array.isArray(obj.courses) || !Array.isArray(obj.scores)) {
      return { ok: false, msg: '数据结构不完整，缺少必要的表' };
    }
    db = obj;
    normalizeSeq();
    if (!db.audit) db.audit = [];
    persist();
    clearSession();
    return { ok: true, msg: '数据已导入，请重新登录' };
  }

  return {
    ROLE_ADMIN: ROLE_ADMIN,
    ROLE_STUDENT: ROLE_STUDENT,
    init: init,
    get: get,
    resetDemo: resetDemo,
    login: login,
    saveSession: saveSession,
    restoreSession: restoreSession,
    clearSession: clearSession,
    changePassword: changePassword,
    hash: hash,
    logs: logs,
    audit: audit,
    findClass: findClass,
    addClass: addClass,
    updateClass: updateClass,
    deleteClass: deleteClass,
    findStudent: findStudent,
    addStudent: addStudent,
    updateStudent: updateStudent,
    deleteStudent: deleteStudent,
    findCourse: findCourse,
    addCourse: addCourse,
    updateCourse: updateCourse,
    deleteCourse: deleteCourse,
    calcFinal: calcFinal,
    addScore: addScore,
    updateScore: updateScore,
    deleteScore: deleteScore,
    classOf: classOf,
    studentReport: studentReport,
    classAverages: classAverages,
    courseStats: courseStats,
    ranking: ranking,
    bottomRanking: bottomRanking,
    dashboard: dashboard,
    exportData: exportData,
    importData: importData
  };
})();
