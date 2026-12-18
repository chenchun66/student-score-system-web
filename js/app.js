/* =========================================================================
 * app.js —— 界面层
 * 经典脚本（非 ES Module），保证直接双击 index.html 也能跑。
 * ========================================================================= */
(function () {
  'use strict';

  var session = null;

  var state = {
    page: 'dashboard',
    filters: {
      students: { q: '', classId: '' },
      scores: { q: '', classId: '', courseId: '' }
    },
    pageNo: { students: 1, scores: 1, logs: 1 },
    focusSel: null
  };

  var PER_PAGE = 8;

  /* ------------------------------ 工具 ------------------------------ */

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmt1(v) {
    var n = Number(v);
    if (isNaN(n)) return '0.0';
    return (Math.round(n * 10) / 10).toFixed(1);
  }
  function fmt2(v) {
    var n = Number(v);
    if (isNaN(n)) return '0.00';
    return (Math.round(n * 100) / 100).toFixed(2);
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var ICON = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    students: '<circle cx="9" cy="8" r="3.2"/><path d="M3.4 19c.7-3 2.9-4.6 5.6-4.6s4.9 1.6 5.6 4.6"/><path d="M16.2 7.4a2.9 2.9 0 0 1 0 5.4"/><path d="M17.6 14.8c1.9.4 3 1.8 3.4 4.2"/>',
    classes: '<path d="M4 20V6.5L12 3l8 3.5V20"/><path d="M9 20v-5h6v5"/><path d="M8 9h1M15 9h1M8 12.5h1M15 12.5h1"/>',
    courses: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M8 7.5h8M8 11h6"/>',
    scores: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 13h5M8 17h3"/>',
    stats: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="14" width="3" height="3"/>',
    logs: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 12h6M9 16h6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>',
    profile: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.9-3.7 3.9-5.7 7.5-5.7s6.6 2 7.5 5.7"/>'
  };

  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICON[name] || '') + '</svg>';
  }

  /* ------------------------------ 导航配置 ------------------------------ */

  var NAV = {
    1: [
      { k: 'dashboard', t: '概览', icon: 'dashboard' },
      { k: 'students', t: '学生管理', icon: 'students' },
      { k: 'classes', t: '班级管理', icon: 'classes' },
      { k: 'courses', t: '课程管理', icon: 'courses' },
      { k: 'scores', t: '成绩管理', icon: 'scores' },
      { k: 'stats', t: '统计分析', icon: 'stats' },
      { k: 'logs', t: '操作日志', icon: 'logs' },
      { k: 'settings', t: '系统设置', icon: 'settings' }
    ],
    2: [
      { k: 'profile', t: '我的信息', icon: 'profile' },
      { k: 'settings', t: '账号设置', icon: 'settings' }
    ]
  };

  var PAGE_TITLE = {
    dashboard: '数据概览', students: '学生管理', classes: '班级管理',
    courses: '课程管理', scores: '成绩管理', stats: '统计分析',
    logs: '操作日志', settings: '系统设置', profile: '我的信息'
  };

  var PAGE_SUB = {
    dashboard: '学生、班级、课程与成绩的整体情况',
    students: '维护学生档案，新增学生会自动创建登录账号',
    classes: '班级是统计分组的最小单位',
    courses: '课程决定学分与绩点计算',
    scores: '总评 = 平时分 × 30% + 期末分 × 70%',
    stats: '班级对比、课程难度与个人排名',
    logs: '登录、改密、增删改操作的审计记录',
    settings: '口令、数据导入导出与演示数据重置',
    profile: '本人档案、成绩单与学分绩点'
  };

  /* ------------------------------ 页面框架 ------------------------------ */

  function render() {
    var root = document.getElementById('root');
    if (!session) {
      root.innerHTML = loginHTML();
      return;
    }
    root.innerHTML = shellHTML(pageHTML());
    if (state.focusSel) {
      var f = document.querySelector(state.focusSel);
      if (f) {
        f.focus();
        try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {}
      }
    }
  }

  function shellHTML(inner) {
    var nav = NAV[session.role] || NAV[2];
    return '<div class="app">' +
      '<aside class="sidebar">' +
        '<div class="brand">' +
          '<div class="brand-mark">学</div>' +
          '<div class="brand-text"><strong>成绩管理系统</strong><span>Student Score</span></div>' +
        '</div>' +
        '<nav class="nav">' + nav.map(function (it) {
          return '<button class="nav-item ' + (state.page === it.k ? 'active' : '') + '" data-action="nav" data-page="' + it.k + '">' +
            icon(it.icon) + '<span>' + it.t + '</span></button>';
        }).join('') + '</nav>' +
        '<div class="sidebar-foot">v0.1.0<br>C 版对应的 Web 演示</div>' +
      '</aside>' +
      '<div class="main">' +
        '<header class="topbar">' +
          '<div class="page-title"><h1>' + esc(PAGE_TITLE[state.page] || '') + '</h1>' +
            '<p>' + esc(PAGE_SUB[state.page] || '') + '</p></div>' +
          '<div class="userbox">' +
            '<span class="role-badge ' + (session.role === 1 ? 'admin' : 'stu') + '">' +
              (session.role === 1 ? '管理员' : '学生') + '</span>' +
            '<span class="uname">' + esc(session.username) + '</span>' +
            '<button class="btn ghost sm" data-action="logout">退出</button>' +
          '</div>' +
        '</header>' +
        '<main class="content">' + inner + '</main>' +
      '</div>' +
    '</div>';
  }

  function pageHTML() {
    switch (state.page) {
      case 'dashboard': return pageDashboard();
      case 'students': return pageStudents();
      case 'classes': return pageClasses();
      case 'courses': return pageCourses();
      case 'scores': return pageScores();
      case 'stats': return pageStats();
      case 'logs': return pageLogs();
      case 'settings': return pageSettings();
      case 'profile': return pageProfile();
      default: return '<div class="empty">页面不存在</div>';
    }
  }

  /* ------------------------------ 登录页 ------------------------------ */

  function loginHTML() {
    return '<div class="login-page">' +
      '<div class="login-bg"></div>' +
      '<div class="login-card">' +
        '<div class="login-brand">' +
          '<div class="brand-mark big">学</div>' +
          '<div><h1>学生成绩管理系统</h1><p>Student Score Management System</p></div>' +
        '</div>' +
        '<form id="login-form" class="login-form" novalidate>' +
          '<label class="field"><span>用户名</span>' +
            '<input name="username" autocomplete="username" placeholder="管理员 admin / 学生学号" autofocus></label>' +
          '<label class="field"><span>口令</span>' +
            '<input name="password" type="password" autocomplete="current-password" placeholder="请输入口令"></label>' +
          '<button class="btn primary block" type="submit">登 录</button>' +
          '<div class="login-error" id="login-error"></div>' +
        '</form>' +
        '<div class="login-hint"><b>演示账号</b><span>管理员：<code>admin / admin123</code></span>' +
          '<span>学生：<code>32619500001 / 123456</code></span></div>' +
      '</div>' +
    '</div>';
  }

  function doLogin(form) {
    var u = form.elements.username.value;
    var p = form.elements.password.value;
    var res = Store.login(u, p);
    var err = document.getElementById('login-error');
    if (!res.ok) {
      if (err) err.textContent = res.msg;
      return;
    }
    session = res.user;
    Store.saveSession(session);
    state.page = session.role === 1 ? 'dashboard' : 'profile';
    state.focusSel = null;
    render();
    toast('欢迎回来，' + session.username, 'ok');
  }

  function doLogout() {
    Store.audit(session ? session.username : '-', 'LOGOUT', '退出登录');
    Store.clearSession();
    session = null;
    state.page = 'dashboard';
    state.focusSel = null;
    render();
  }

  /* ------------------------------ 概览 ------------------------------ */

  function pageDashboard() {
    var d = Store.dashboard();
    var ca = Store.classAverages().filter(function (x) { return x.count > 0; });
    var top = Store.ranking(5);
    var bottom = Store.bottomRanking(5);
    var recent = Store.logs(6);

    return '<div class="grid stat-grid">' +
        statCard('在读学生', d.students, '人', 'students') +
        statCard('班级数量', d.classes, '个', 'classes') +
        statCard('开设课程', d.courses, '门', 'courses') +
        statCard('成绩记录', d.scores, '条', 'scores') +
      '</div>' +
      '<div class="grid stat-grid">' +
        statCard('总体平均分', fmt1(d.avg), '分', 'stats') +
        statCard('及格率', d.passRate, '%', 'scores') +
        statCard('不及格记录', d.failCount, '条', 'logs') +
        statCard('均分最高班级', d.bestClass ? d.bestClass.label : '—', d.bestClass ? fmt1(d.bestClass.value) + ' 分' : '', 'dashboard') +
      '</div>' +
      '<div class="grid three">' +
        card('各班级平均分', ca.length ? barChart(ca) : '<div class="empty">暂无成绩数据</div>') +
        card('成绩排名 Top 5', top.length ? rankMini(top) : '<div class="empty">暂无排名数据</div>') +
        card('成绩预警 Top 5', bottom.length ? riskMini(bottom) : '<div class="empty">暂无成绩数据</div>') +
      '</div>' +
      '<div class="grid two">' +
        card('最近操作', recent.length ? logMini(recent) : '<div class="empty">暂无日志</div>') +
        card('智能助手 <span class="chip">本地规则版</span>', assistantHTML()) +
      '</div>';
  }

  function statCard(label, value, unit, ic) {
    return '<div class="stat-card">' +
      '<div class="stat-top"><span class="stat-label">' + esc(label) + '</span>' +
        '<span class="stat-icon">' + icon(ic) + '</span></div>' +
      '<div class="stat-value">' + esc(value) + '<span class="stat-unit">' + esc(unit) + '</span></div>' +
    '</div>';
  }

  function card(title, body) {
    return '<section class="card"><div class="card-head"><h2>' + title + '</h2></div>' +
      '<div class="card-body">' + body + '</div></section>';
  }

  function barChart(items) {
    return '<div class="bars">' + items.map(function (i) {
      var w = Math.max(0, Math.min(100, Number(i.value) || 0));
      return '<div class="bar-row">' +
        '<span class="bar-label">' + esc(i.label) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + w.toFixed(1) + '%"></div></div>' +
        '<span class="bar-value">' + fmt1(i.value) + '</span>' +
      '</div>';
    }).join('') + '</div>';
  }

  function rankMini(top) {
    return '<ol class="rank-list">' + top.map(function (x, i) {
      return '<li class="rank-item">' +
        '<span class="rank-no top' + (i + 1) + '">' + (i + 1) + '</span>' +
        '<div class="rank-main"><span class="rank-name">' + esc(x.student.name) + '</span>' +
          '<span class="rank-sub">' + esc(x.cls ? x.cls.name : '—') + ' · ' + x.count + ' 门课</span></div>' +
        '<span class="rank-val">' + fmt1(x.avg) + '</span>' +
      '</li>';
    }).join('') + '</ol>';
  }

  /* 倒数排名：与 rankMini 同构，名次用红色、低于 60 分标红 */
  function riskMini(list) {
    return '<ol class="rank-list">' + list.map(function (x, i) {
      var bad = x.avg < 60;
      return '<li class="rank-item">' +
        '<span class="rank-no risk">' + (i + 1) + '</span>' +
        '<div class="rank-main"><span class="rank-name">' + esc(x.student.name) + '</span>' +
          '<span class="rank-sub">' + esc(x.cls ? x.cls.name : '—') + ' · ' + x.count + ' 门课</span></div>' +
        '<span class="rank-val' + (bad ? ' score-bad' : '') + '">' + fmt1(x.avg) + '</span>' +
      '</li>';
    }).join('') + '</ol>';
  }

  function logMini(list) {
    return '<div class="log-list">' + list.map(function (g) {
      return '<div class="log-item"><span class="log-time">' + esc(g.at.slice(5, 16)) + '</span>' +
        '<span class="log-text"><b>' + esc(g.actor) + '</b> ' + esc(g.detail) + '</span></div>';
    }).join('') + '</div>';
  }

  function assistantHTML() {
    return '<form id="assistant-form" class="assistant">' +
      '<div class="assistant-row">' +
        '<input name="q" placeholder="例如：软件261班平均分 / 查一下林晓彤 / 及格率">' +
        '<button class="btn primary sm" type="submit">提问</button>' +
      '</div>' +
      '<div class="assistant-answer" id="assistant-answer">当前为本地规则解析，接入大模型后可自由提问。</div>' +
    '</form>';
  }

  function assistantAnswer(q) {
    var text = String(q || '').trim();
    if (!text) return '请输入问题，例如：“软件261班平均分”。';
    var db = Store.get();

    var cls = null;
    for (var i = 0; i < db.classes.length; i++) {
      if (text.indexOf(db.classes[i].name) >= 0) { cls = db.classes[i]; break; }
    }

    if (/平均/.test(text) && cls) {
      var ca = null;
      Store.classAverages().forEach(function (x) { if (x.label === cls.name) ca = x; });
      return cls.name + ' 的平均分是 ' + (ca && ca.count ? fmt1(ca.value) : '暂无成绩') +
        (ca && ca.count ? '（' + ca.count + ' 条成绩）' : '');
    }
    if (/及格率/.test(text)) {
      var d = Store.dashboard();
      return '全部 ' + d.scores + ' 条成绩的及格率为 ' + d.passRate + '%，其中不及格 ' + d.failCount + ' 条。';
    }
    if (/排名|前三|最高/.test(text)) {
      var top = Store.ranking(3);
      if (!top.length) return '暂无成绩数据。';
      return '平均分前三名：' + top.map(function (x, k) {
        return (k + 1) + '. ' + x.student.name + '（' + fmt1(x.avg) + ' 分）';
      }).join('；');
    }
    if (/多少.*(学生|人)/.test(text)) {
      var dd = Store.dashboard();
      return '当前在读学生 ' + dd.students + ' 人，共 ' + dd.classes + ' 个班级、' + dd.courses + ' 门课程。';
    }

    var words = text.match(/[\u4e00-\u9fa5]{2,4}/g) || [];
    for (var j = 0; j < words.length; j++) {
      var st = null;
      for (var k = 0; k < db.students.length; k++) {
        if (db.students[k].name === words[j]) { st = db.students[k]; break; }
      }
      if (st) {
        var rep = Store.studentReport(st.id);
        return st.name + '（' + st.student_no + '）：平均分 ' + fmt1(rep.avg) +
          '，学分绩点 ' + fmt2(rep.gpa) + '，共 ' + rep.rows.length + ' 门课程。';
      }
    }
    return '暂时只支持：班级平均分、及格率、排名前三、学生成绩查询、学生人数。';
  }

  /* ------------------------------ 学生页 ------------------------------ */

  function filteredStudents() {
    var f = state.filters.students;
    var arr = Store.get().students.slice();
    if (f.q) {
      var q = f.q.toLowerCase();
      arr = arr.filter(function (s) {
        return s.name.toLowerCase().indexOf(q) >= 0 || s.student_no.indexOf(q) >= 0;
      });
    }
    if (f.classId) arr = arr.filter(function (s) { return s.class_id === Number(f.classId); });
    arr.sort(function (a, b) { return a.student_no < b.student_no ? -1 : 1; });
    return arr;
  }

  function classOptions(selected, withAll) {
    var html = withAll ? '<option value="">全部班级</option>' : '';
    Store.get().classes.forEach(function (c) {
      html += '<option value="' + c.id + '"' + (String(selected) === String(c.id) ? ' selected' : '') + '>' +
        esc(c.name) + '</option>';
    });
    return html;
  }

  function pageStudents() {
    var list = filteredStudents();
    var pno = state.pageNo.students;
    var totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    if (pno > totalPages) pno = totalPages;
    var slice = list.slice((pno - 1) * PER_PAGE, pno * PER_PAGE);

    var rows = slice.map(function (s) {
      var c = Store.findClass(s.class_id);
      return { s: s, c: c };
    });

    return '<div class="card">' +
      '<div class="toolbar">' +
        '<div class="field-inline">' +
          '<input id="q-students" data-search="students" value="' + esc(state.filters.students.q) + '" placeholder="搜索学号或姓名">' +
          '<select id="f-students-class" data-search="students" data-key="classId">' + classOptions(state.filters.students.classId, true) + '</select>' +
        '</div>' +
        '<div class="toolbar-right"><span class="muted">共 ' + list.length + ' 人</span>' +
          '<button class="btn primary" data-action="add" data-kind="student">+ 新增学生</button></div>' +
      '</div>' +
      tableHTML([
        { l: '学号', cls: 'mono', r: function (x) { return esc(x.s.student_no); } },
        { l: '姓名', r: function (x) { return '<b>' + esc(x.s.name) + '</b>'; } },
        { l: '性别', r: function (x) { return esc(x.s.gender); } },
        { l: '班级', r: function (x) { return x.c ? esc(x.c.name) : '—'; } },
        { l: '专业', r: function (x) { return x.c ? esc(x.c.major) : '—'; } },
        { l: '入学年份', r: function (x) { return esc(x.s.enroll_year); } },
        { l: '状态', r: function (x) { return '<span class="tag ' + (x.s.active ? 'ok' : 'off') + '">' + (x.s.active ? '在读' : '离校') + '</span>'; } },
        {
          l: '操作', cls: 'right', r: function (x) {
            return '<button class="link" data-action="edit" data-kind="student" data-id="' + x.s.id + '">编辑</button>' +
              '<button class="link danger" data-action="del" data-kind="student" data-id="' + x.s.id + '">删除</button>';
          }
        }
      ], rows, '没有匹配的学生，试试清空搜索条件') +
      pager(list.length, pno, 'students') +
    '</div>';
  }

  /* ------------------------------ 班级页 ------------------------------ */

  function pageClasses() {
    var db = Store.get();
    var rows = db.classes.map(function (c) {
      var n = db.students.filter(function (s) { return s.class_id === c.id; }).length;
      return { c: c, n: n };
    });
    return '<div class="card">' +
      '<div class="toolbar"><div class="field-inline"><span class="muted">共 ' + rows.length + ' 个班级</span></div>' +
        '<div class="toolbar-right"><button class="btn primary" data-action="add" data-kind="class">+ 新增班级</button></div></div>' +
      tableHTML([
        { l: '班级', r: function (x) { return '<b>' + esc(x.c.name) + '</b>'; } },
        { l: '专业', r: function (x) { return esc(x.c.major || '—'); } },
        { l: '入学年份', r: function (x) { return esc(x.c.grade_year); } },
        { l: '班主任', r: function (x) { return esc(x.c.advisor || '—'); } },
        { l: '学生数', cls: 'right', r: function (x) { return '<span class="tag ok">' + x.n + ' 人</span>'; } },
        {
          l: '操作', cls: 'right', r: function (x) {
            return '<button class="link" data-action="edit" data-kind="class" data-id="' + x.c.id + '">编辑</button>' +
              '<button class="link danger" data-action="del" data-kind="class" data-id="' + x.c.id + '">删除</button>';
          }
        }
      ], rows, '还没有班级，先新增一个') +
    '</div>';
  }

  /* ------------------------------ 课程页 ------------------------------ */

  function pageCourses() {
    var rows = Store.get().courses.map(function (c) { return { c: c }; });
    return '<div class="card">' +
      '<div class="toolbar"><div class="field-inline"><span class="muted">共 ' + rows.length + ' 门课程</span></div>' +
        '<div class="toolbar-right"><button class="btn primary" data-action="add" data-kind="course">+ 新增课程</button></div></div>' +
      tableHTML([
        { l: '课程号', cls: 'mono', r: function (x) { return esc(x.c.course_no); } },
        { l: '课程名称', r: function (x) { return '<b>' + esc(x.c.name) + '</b>'; } },
        { l: '学分', cls: 'right', r: function (x) { return esc(x.c.credit); } },
        { l: '学时', cls: 'right', r: function (x) { return esc(x.c.hours); } },
        { l: '学期', r: function (x) { return esc(x.c.term || '—'); } },
        { l: '教师', r: function (x) { return esc(x.c.teacher || '—'); } },
        { l: '类型', r: function (x) { return '<span class="tag ' + (x.c.category === 1 ? 'ok' : 'off') + '">' + (x.c.category === 1 ? '必修' : '选修') + '</span>'; } },
        {
          l: '操作', cls: 'right', r: function (x) {
            return '<button class="link" data-action="edit" data-kind="course" data-id="' + x.c.id + '">编辑</button>' +
              '<button class="link danger" data-action="del" data-kind="course" data-id="' + x.c.id + '">删除</button>';
          }
        }
      ], rows, '还没有课程，先新增一门') +
    '</div>';
  }

  /* ------------------------------ 成绩页 ------------------------------ */

  function filteredScores() {
    var db = Store.get();
    var f = state.filters.scores;
    var arr = db.scores.slice();
    if (f.classId) {
      var ids = db.students.filter(function (s) { return s.class_id === Number(f.classId); })
        .map(function (s) { return s.id; });
      arr = arr.filter(function (x) { return ids.indexOf(x.student_id) >= 0; });
    }
    if (f.courseId) arr = arr.filter(function (x) { return x.course_id === Number(f.courseId); });
    if (f.q) {
      var q = f.q.toLowerCase();
      arr = arr.filter(function (x) {
        var s = Store.findStudent(x.student_id);
        return s && (s.name.toLowerCase().indexOf(q) >= 0 || s.student_no.indexOf(q) >= 0);
      });
    }
    arr.sort(function (a, b) { return b.updated_at < a.updated_at ? -1 : 1; });
    return arr;
  }

  function pageScores() {
    var db = Store.get();
    var list = filteredScores();
    var pno = state.pageNo.scores;
    var totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    if (pno > totalPages) pno = totalPages;
    var slice = list.slice((pno - 1) * PER_PAGE, pno * PER_PAGE);

    var rows = slice.map(function (x) {
      return { x: x, s: Store.findStudent(x.student_id), c: Store.findCourse(x.course_id) };
    });

    var courseOpts = '<option value="">全部课程</option>';
    db.courses.forEach(function (c) {
      courseOpts += '<option value="' + c.id + '"' + (String(state.filters.scores.courseId) === String(c.id) ? ' selected' : '') + '>' +
        esc(c.name) + '</option>';
    });

    return '<div class="card">' +
      '<div class="toolbar">' +
        '<div class="field-inline">' +
          '<input id="q-scores" data-search="scores" value="' + esc(state.filters.scores.q) + '" placeholder="搜索学生">' +
          '<select id="f-scores-class" data-search="scores" data-key="classId">' + classOptions(state.filters.scores.classId, true) + '</select>' +
          '<select id="f-scores-course" data-search="scores" data-key="courseId">' + courseOpts + '</select>' +
        '</div>' +
        '<div class="toolbar-right"><span class="muted">共 ' + list.length + ' 条</span>' +
          '<button class="btn primary" data-action="add-score">+ 录入成绩</button></div>' +
      '</div>' +
      tableHTML([
        { l: '学号', cls: 'mono', r: function (x) { return x.s ? esc(x.s.student_no) : '—'; } },
        { l: '姓名', r: function (x) { return '<b>' + esc(x.s ? x.s.name : '—') + '</b>'; } },
        { l: '课程', r: function (x) { return esc(x.c ? x.c.name : '(已删除)'); } },
        { l: '平时', cls: 'right', r: function (x) { return fmt1(x.x.usual); } },
        { l: '期末', cls: 'right', r: function (x) { return fmt1(x.x.exam); } },
        {
          l: '总评', cls: 'right', r: function (x) {
            return '<b class="' + (x.x.final_score >= 60 ? 'score-ok' : 'score-bad') + '">' + fmt1(x.x.final_score) + '</b>';
          }
        },
        { l: '更新时间', cls: 'muted small', r: function (x) { return esc(x.x.updated_at); } },
        {
          l: '操作', cls: 'right', r: function (x) {
            return '<button class="link" data-action="edit-score" data-id="' + x.x.id + '">编辑</button>' +
              '<button class="link danger" data-action="del" data-kind="score" data-id="' + x.x.id + '">删除</button>';
          }
        }
      ], rows, '没有匹配的成绩记录') +
      pager(list.length, pno, 'scores') +
    '</div>';
  }

  /* ------------------------------ 统计页 ------------------------------ */

  function rankingTableHTML(rows, opts) {
    opts = opts || {};
    return tableHTML([
      {
        l: opts.rankLabel || '名次', cls: 'right',
        r: function (x, i) { return '<span class="rank-pill' + (opts.warn ? ' warn' : '') + '">' + (i + 1) + '</span>'; }
      },
      { l: '姓名', r: function (x) { return '<b>' + esc(x.student.name) + '</b>'; } },
      { l: '学号', cls: 'mono', r: function (x) { return esc(x.student.student_no); } },
      { l: '班级', r: function (x) { return esc(x.cls ? x.cls.name : '—'); } },
      { l: '课程数', cls: 'right', r: function (x) { return x.count; } },
      {
        l: '平均分', cls: 'right', r: function (x) {
          var bad = opts.warn && x.avg < 60;
          return '<b class="' + (bad ? 'score-bad' : '') + '">' + fmt1(x.avg) + '</b>';
        }
      }
    ], rows, opts.empty || '暂无排名数据');
  }

  function pageStats() {
    var ca = Store.classAverages().filter(function (x) { return x.count > 0; });
    var cs = Store.courseStats().filter(function (x) { return x.count > 0; });
    var topRows = Store.ranking(10);
    var bottomRows = Store.bottomRanking(5);

    return '<div class="grid two">' +
        card('班级平均分对比', ca.length ? barChart(ca) : '<div class="empty">暂无数据</div>') +
        card('课程统计', tableHTML([
          { l: '课程', r: function (x) { return esc(x.course.name); } },
          { l: '记录数', cls: 'right', r: function (x) { return x.count; } },
          { l: '平均分', cls: 'right', r: function (x) { return fmt1(x.avg); } },
          { l: '最高', cls: 'right', r: function (x) { return fmt1(x.max); } },
          { l: '最低', cls: 'right', r: function (x) { return fmt1(x.min); } },
          { l: '及格率', cls: 'right', r: function (x) { return x.passRate + '%'; } }
        ], cs, '暂无课程数据'))
      + '</div>' +
      '<div class="grid two">' +
        '<section class="card"><div class="card-head"><h2>学生平均分排名 Top 10</h2></div>' +
          '<div class="card-body">' + rankingTableHTML(topRows) + '</div></section>' +
        '<section class="card"><div class="card-head"><h2>平均分倒数 Top 5</h2>' +
          '<span class="chip">重点关注</span></div>' +
          '<div class="card-body">' + rankingTableHTML(bottomRows, { warn: true, empty: '暂无成绩数据' }) + '</div></section>' +
      '</div>';
  }

  /* ------------------------------ 日志页 ------------------------------ */

  function pageLogs() {
    var all = Store.logs(0);
    var pno = state.pageNo.logs;
    var totalPages = Math.max(1, Math.ceil(all.length / 12));
    if (pno > totalPages) pno = totalPages;
    var slice = all.slice((pno - 1) * 12, pno * 12);
    var rows = slice.map(function (g) { return g; });

    var tagOf = function (a) {
      if (a === 'LOGIN') return '<span class="tag ok">登录</span>';
      if (a === 'LOGOUT') return '<span class="tag off">退出</span>';
      if (a === 'CHANGE_PWD') return '<span class="tag warn">改密</span>';
      if (a === 'SEED') return '<span class="tag off">初始化</span>';
      return '<span class="tag">' + esc(a) + '</span>';
    };

    return '<div class="card">' +
      '<div class="toolbar"><div class="field-inline"><span class="muted">保留最近 300 条，共 ' + all.length + ' 条</span></div>' +
        '<div class="toolbar-right"><span class="muted small">日志文件对应 C 版的 data/audit.log</span></div></div>' +
      tableHTML([
        { l: '时间', cls: 'mono small', r: function (g) { return esc(g.at); } },
        { l: '操作者', r: function (g) { return '<b>' + esc(g.actor) + '</b>'; } },
        { l: '动作', r: function (g) { return tagOf(g.action); } },
        { l: '详情', r: function (g) { return esc(g.detail); } }
      ], rows, '暂无日志') +
      pager(all.length, pno, 'logs') +
    '</div>';
  }

  /* ------------------------------ 个人页 ------------------------------ */

  function pageProfile() {
    var rep = Store.studentReport(session.ref_id);
    if (!rep) return '<div class="empty">未找到与你账号关联的学生记录，请联系管理员</div>';
    var s = rep.student;
    var c = rep.cls;

    var info = [
      ['学号', s.student_no], ['姓名', s.name], ['性别', s.gender],
      ['班级', c ? c.name : '—'], ['专业', c ? c.major : '—'],
      ['入学年份', s.enroll_year], ['手机', s.phone || '—'], ['邮箱', s.email || '—']
    ];

    var rows = rep.rows.map(function (r) { return r; });

    return '<div class="grid two">' +
      '<section class="card"><div class="card-head"><h2>我的档案</h2></div><div class="card-body">' +
        '<div class="info-grid">' + info.map(function (kv) {
          return '<div class="info-item"><span class="info-label">' + esc(kv[0]) + '</span>' +
            '<span class="info-value">' + esc(kv[1]) + '</span></div>';
        }).join('') + '</div>' +
      '</div></section>' +
      '<section class="card"><div class="card-head"><h2>学业概况</h2></div><div class="card-body">' +
        '<div class="gpa-wrap">' +
          '<div class="gpa-big">' + fmt2(rep.gpa) + '<span>学分绩点</span></div>' +
          '<div class="gpa-meta">' +
            '<div><b>' + fmt1(rep.avg) + '</b><span>平均分</span></div>' +
            '<div><b>' + rep.rows.length + '</b><span>已修课程</span></div>' +
            '<div><b>' + fmt1(rep.totalCredit) + '</b><span>总学分</span></div>' +
          '</div>' +
        '</div>' +
      '</div></section>' +
      '</div>' +
      '<section class="card"><div class="card-head"><h2>我的成绩单</h2></div><div class="card-body">' +
        tableHTML([
          { l: '课程', r: function (r) { return '<b>' + esc(r.course_name) + '</b>'; } },
          { l: '学分', cls: 'right', r: function (r) { return fmt1(r.credit); } },
          { l: '平时', cls: 'right', r: function (r) { return fmt1(r.usual); } },
          { l: '期末', cls: 'right', r: function (r) { return fmt1(r.exam); } },
          { l: '总评', cls: 'right', r: function (r) { return '<b class="' + (r.final_score >= 60 ? 'score-ok' : 'score-bad') + '">' + fmt1(r.final_score) + '</b>'; } },
          { l: '绩点', cls: 'right', r: function (r) { return fmt2(r.gp); } }
        ], rows, '还没有成绩记录') +
      '</div></section>';
  }

  /* ------------------------------ 设置页 ------------------------------ */

  function pageSettings() {
    return '<div class="grid two">' +
      '<section class="card"><div class="card-head"><h2>修改口令</h2></div><div class="card-body">' +
        '<form id="password-form" class="stack-form">' +
          '<label class="field"><span>原口令</span><input type="password" name="old" autocomplete="current-password"></label>' +
          '<label class="field"><span>新口令（至少 6 位）</span><input type="password" name="new1" autocomplete="new-password"></label>' +
          '<label class="field"><span>确认新口令</span><input type="password" name="new2" autocomplete="new-password"></label>' +
          '<button class="btn primary" type="submit">保存新口令</button>' +
          '<p class="muted small">口令不存明文，按「随机盐 + djb2 迭代 1000 次」保存，与 C 版 auth.c 方案一致。</p>' +
        '</form>' +
      '</div></section>' +
      (session.role === 1 ?
        '<section class="card"><div class="card-head"><h2>数据管理</h2></div><div class="card-body">' +
          '<div class="stack-form">' +
            '<button class="btn ghost" data-action="export">导出全部数据（JSON）</button>' +
            '<button class="btn ghost" data-action="import-pick">从 JSON 导入数据</button>' +
            '<input type="file" id="import-file" accept="application/json,.json" hidden>' +
            '<button class="btn danger" data-action="reset">重置为演示数据</button>' +
            '<p class="muted small">数据保存在浏览器 localStorage 中。导入或重置后需要重新登录。</p>' +
          '</div>' +
        '</div></section>' : '') +
      '</div>' +
      '<section class="card"><div class="card-head"><h2>关于</h2></div><div class="card-body">' +
        '<div class="about-list">' +
          '<p><b>学生成绩管理系统 v0.1.0</b>：C 版课程设计的 Web 演示实现，字段、角色、默认账号与 C 版头文件保持一致。</p>' +
          '<p>角色：管理员（全部功能） / 学生（只读本人信息与成绩）。教师只作为课程的一个字段，不单独登录。</p>' +
          '<p>总评规则：<code>总评 = 平时分 × 0.3 + 期末分 × 0.7</code>；绩点：<code>及格后 (总评 - 50) / 10</code>。</p>' +
          '<p>演示账号：<code>admin / admin123</code>，学生 <code>学号 / 123456</code>。</p>' +
        '</div>' +
      '</div></section>';
  }

  /* ------------------------------ 通用组件 ------------------------------ */

  function tableHTML(cols, rows, emptyText) {
    if (!rows || !rows.length) {
      return '<div class="empty">' + esc(emptyText || '暂无数据') + '</div>';
    }
    var head = '<thead><tr>' + cols.map(function (c) {
      return '<th class="' + (c.cls || '') + '">' + esc(c.l) + '</th>';
    }).join('') + '</tr></thead>';

    var body = '<tbody>' + rows.map(function (r, i) {
      return '<tr>' + cols.map(function (c) {
        return '<td class="' + (c.cls || '') + '">' + (c.r ? c.r(r, i) : '') + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody>';

    return '<div class="table-wrap"><table class="table">' + head + body + '</table></div>';
  }

  function pager(total, pno, key) {
    var pages = Math.max(1, Math.ceil(total / (key === 'logs' ? 12 : PER_PAGE)));
    if (pages <= 1) return '';
    var html = '<div class="pager">' +
      '<button class="pager-btn" data-action="page" data-key="' + key + '" data-no="' + Math.max(1, pno - 1) + '"' + (pno <= 1 ? ' disabled' : '') + '>上一页</button>';
    for (var i = 1; i <= pages; i++) {
      if (pages > 9 && i > 3 && i < pages - 2 && Math.abs(i - pno) > 1) {
        if (i === 4) html += '<span class="pager-gap">…</span>';
        continue;
      }
      html += '<button class="pager-btn ' + (i === pno ? 'current' : '') + '" data-action="page" data-key="' + key + '" data-no="' + i + '">' + i + '</button>';
    }
    html += '<button class="pager-btn" data-action="page" data-key="' + key + '" data-no="' + Math.min(pages, pno + 1) + '"' + (pno >= pages ? ' disabled' : '') + '>下一页</button>' +
      '</div>';
    return html;
  }

  /* ------------------------------ 表单与弹窗 ------------------------------ */

  var ENTITY_NAME = { student: '学生', class: '班级', course: '课程', score: '成绩' };

  var FIELDS = {
    student: [
      { k: 'student_no', l: '学号', t: 'text', req: true, ph: '如 32619500013' },
      { k: 'name', l: '姓名', t: 'text', req: true },
      { k: 'gender', l: '性别', t: 'select', opts: [{ v: '男', l: '男' }, { v: '女', l: '女' }], def: '男' },
      {
        k: 'class_id', l: '班级', t: 'select', req: true, num: true,
        opts: function () { return Store.get().classes.map(function (c) { return { v: c.id, l: c.name }; }); }
      },
      { k: 'enroll_year', l: '入学年份', t: 'number', req: true, min: 1900, max: 2200, def: 2026 },
      { k: 'phone', l: '手机号', t: 'text' },
      { k: 'email', l: '邮箱', t: 'text', wide: true },
      {
        k: 'active', l: '状态', t: 'select', num: true, def: 1,
        opts: [{ v: 1, l: '在读' }, { v: 0, l: '离校' }]
      }
    ],
    class: [
      { k: 'name', l: '班级名称', t: 'text', req: true, ph: '如 软件263' },
      { k: 'major', l: '专业', t: 'text' },
      { k: 'grade_year', l: '入学年份', t: 'number', min: 1900, max: 2200, def: 2026 },
      { k: 'advisor', l: '班主任', t: 'text' }
    ],
    course: [
      { k: 'course_no', l: '课程号', t: 'text', req: true, ph: '如 C26105' },
      { k: 'name', l: '课程名称', t: 'text', req: true },
      { k: 'credit', l: '学分', t: 'number', req: true, min: 0.5, step: '0.5', def: 2 },
      { k: 'hours', l: '学时', t: 'number', min: 0, def: 32 },
      { k: 'term', l: '学期', t: 'text', ph: '2026-2027-1' },
      { k: 'teacher', l: '授课教师', t: 'text' },
      {
        k: 'category', l: '类型', t: 'select', num: true, def: 1,
        opts: [{ v: 1, l: '必修' }, { v: 2, l: '选修' }]
      }
    ]
  };

  function fieldHTML(f, item) {
    var v = item ? item[f.k] : (f.def !== undefined ? f.def : '');
    var req = f.req ? ' required' : '';
    var html = '<label class="field' + (f.wide ? ' wide' : '') + '">' +
      '<span>' + esc(f.l) + (f.req ? ' <i>*</i>' : '') + '</span>';

    if (f.t === 'select') {
      var opts = typeof f.opts === 'function' ? f.opts() : f.opts;
      html += '<select name="' + f.k + '"' + req + '>';
      if (!f.req) html += '<option value="">（不限）</option>';
      opts.forEach(function (o) {
        html += '<option value="' + esc(o.v) + '"' +
          (String(o.v) === String(v) ? ' selected' : '') + '>' + esc(o.l) + '</option>';
      });
      html += '</select>';
    } else {
      html += '<input type="' + f.t + '" name="' + f.k + '" value="' + esc(v) + '"' + req +
        (f.min !== undefined ? ' min="' + f.min + '"' : '') +
        (f.max !== undefined ? ' max="' + f.max + '"' : '') +
        (f.step !== undefined ? ' step="' + f.step + '"' : '') +
        (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>';
    }
    return html + '</label>';
  }

  function openEntityModal(kind, item) {
    var title = (item ? '编辑' : '新增') + ENTITY_NAME[kind];
    var body = '<form id="entity-form" data-kind="' + kind + '" data-id="' + (item ? item.id : '') + '" class="form-grid">' +
      FIELDS[kind].map(function (f) { return fieldHTML(f, item); }).join('') +
      '</form>';
    modalOpen(
      '<div class="modal">' +
        '<div class="modal-head"><h3>' + title + '</h3>' +
          '<button class="icon-btn" data-action="close-modal" aria-label="关闭">×</button></div>' +
        '<div class="modal-body">' + body + '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn ghost" data-action="close-modal">取消</button>' +
          '<button class="btn primary" data-action="save-entity">保存</button>' +
        '</div>' +
      '</div>'
    );
  }

  function saveEntity(form) {
    var kind = form.dataset.kind;
    var id = form.dataset.id ? Number(form.dataset.id) : 0;
    var data = {};
    FIELDS[kind].forEach(function (f) {
      var el = form.elements[f.k];
      if (!el) return;
      data[f.k] = f.num ? (el.value === '' ? '' : Number(el.value)) : el.value;
    });
    var res = id ? Store['update' + cap(kind)](id, data) : Store['add' + cap(kind)](data);
    if (!res.ok) { toast(res.msg, 'err'); return; }
    modalClose();
    toast(res.msg, 'ok');
    render();
  }

  function openScoreModal(item) {
    var db = Store.get();
    var studs = db.students.slice().sort(function (a, b) { return a.student_no < b.student_no ? -1 : 1; });
    var courses = db.courses.slice();

    var sOpts = studs.map(function (s) {
      return '<option value="' + s.id + '"' + (item && item.student_id === s.id ? ' selected' : '') + '>' +
        esc(s.student_no + ' ' + s.name) + '</option>';
    }).join('');

    var cOpts = courses.map(function (c) {
      return '<option value="' + c.id + '"' + (item && item.course_id === c.id ? ' selected' : '') + '>' +
        esc(c.name) + '</option>';
    }).join('');

    var body = '<form id="score-form" data-id="' + (item ? item.id : '') + '" class="form-grid">' +
      '<label class="field wide"><span>学生 <i>*</i></span><select name="student_id">' + sOpts + '</select></label>' +
      '<label class="field wide"><span>课程 <i>*</i></span><select name="course_id">' + cOpts + '</select></label>' +
      '<label class="field"><span>平时分 <i>*</i></span><input type="number" name="usual" min="0" max="100" step="0.5" value="' +
        esc(item ? item.usual : 80) + '"></label>' +
      '<label class="field"><span>期末分 <i>*</i></span><input type="number" name="exam" min="0" max="100" step="0.5" value="' +
        esc(item ? item.exam : 80) + '"></label>' +
      '<div class="field wide final-preview">总评：<strong id="final-preview">—</strong>' +
        ' <span class="muted small">平时 30% + 期末 70%</span></div>' +
      '</form>';

    modalOpen(
      '<div class="modal">' +
        '<div class="modal-head"><h3>' + (item ? '编辑成绩' : '录入成绩') + '</h3>' +
          '<button class="icon-btn" data-action="close-modal" aria-label="关闭">×</button></div>' +
        '<div class="modal-body">' + body + '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn ghost" data-action="close-modal">取消</button>' +
          '<button class="btn primary" data-action="save-score">保存</button>' +
        '</div>' +
      '</div>'
    );
    updateFinalPreview();
  }

  function updateFinalPreview() {
    var f = document.getElementById('score-form');
    var out = document.getElementById('final-preview');
    if (!f || !out) return;
    var u = Number(f.elements.usual.value);
    var e = Number(f.elements.exam.value);
    out.textContent = (isNaN(u) || isNaN(e)) ? '—' : fmt1(Store.calcFinal(u, e));
    out.className = (u * 0.3 + e * 0.7) >= 60 ? 'score-ok' : 'score-bad';
  }

  function saveScore(form) {
    var id = form.dataset.id ? Number(form.dataset.id) : 0;
    var data = {
      student_id: Number(form.elements.student_id.value),
      course_id: Number(form.elements.course_id.value),
      usual: form.elements.usual.value,
      exam: form.elements.exam.value
    };
    var res = id ? Store.updateScore(id, data) : Store.addScore(data);
    if (!res.ok) { toast(res.msg, 'err'); return; }
    modalClose();
    toast(res.msg, 'ok');
    render();
  }

  function doDelete(kind, id) {
    confirmBox('确定删除这条' + ENTITY_NAME[kind] + '记录吗？此操作不可撤销。')
      .then(function (ok) {
        if (!ok) return;
        var res = Store['delete' + cap(kind)](id);
        toast(res.msg, res.ok ? 'ok' : 'err');
        if (res.ok) render();
      });
  }

  function doChangePassword(form) {
    var oldP = form.elements.old.value;
    var n1 = form.elements.new1.value;
    var n2 = form.elements.new2.value;
    if (n1 !== n2) { toast('两次输入的新口令不一致', 'err'); return; }
    var res = Store.changePassword(session.id, oldP, n1);
    toast(res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) form.reset();
  }

  /* ------------------------------ 弹窗基础件 ------------------------------ */

  function modalOpen(html) {
    var root = document.getElementById('modal-root');
    root.innerHTML = html;
    root.classList.add('open');
    document.body.classList.add('lock');
  }

  function modalClose() {
    var root = document.getElementById('modal-root');
    root.classList.remove('open');
    root.innerHTML = '';
    document.body.classList.remove('lock');
  }

  function confirmBox(text) {
    return new Promise(function (resolve) {
      var root = document.getElementById('modal-root');
      root.innerHTML =
        '<div class="overlay"><div class="modal modal-sm">' +
          '<div class="modal-head"><h3>请确认</h3></div>' +
          '<div class="modal-body"><p class="confirm-text">' + esc(text) + '</p></div>' +
          '<div class="modal-foot">' +
            '<button class="btn ghost" data-confirm="no">取消</button>' +
            '<button class="btn danger" data-confirm="yes">确定删除</button>' +
          '</div>' +
        '</div></div>';
      root.classList.add('open');
      document.body.classList.add('lock');

      function done(v) {
        root.classList.remove('open');
        root.innerHTML = '';
        document.body.classList.remove('lock');
        resolve(v);
      }
      root.querySelector('[data-confirm="yes"]').onclick = function () { done(true); };
      root.querySelector('[data-confirm="no"]').onclick = function () { done(false); };
    });
  }

  function toast(msg, type) {
    var root = document.getElementById('toast-root');
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'ok');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 2400);
  }

  /* ------------------------------ 事件 ------------------------------ */

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!t) return;
    var a = t.dataset.action;

    if (a === 'nav') {
      state.page = t.dataset.page;
      state.focusSel = null;
      window.scrollTo(0, 0);
      render();
    } else if (a === 'logout') {
      doLogout();
    } else if (a === 'add') {
      openEntityModal(t.dataset.kind, null);
    } else if (a === 'edit') {
      var kind = t.dataset.kind;
      var id = Number(t.dataset.id);
      var item = kind === 'student' ? Store.findStudent(id)
        : kind === 'class' ? Store.findClass(id) : Store.findCourse(id);
      if (item) openEntityModal(kind, item);
    } else if (a === 'del') {
      doDelete(t.dataset.kind, Number(t.dataset.id));
    } else if (a === 'add-score') {
      openScoreModal(null);
    } else if (a === 'edit-score') {
      var sid = Number(t.dataset.id);
      var sc = null;
      Store.get().scores.forEach(function (x) { if (x.id === sid) sc = x; });
      if (sc) openScoreModal(sc);
    } else if (a === 'save-entity') {
      var f1 = document.getElementById('entity-form');
      if (f1) saveEntity(f1);
    } else if (a === 'save-score') {
      var f2 = document.getElementById('score-form');
      if (f2) saveScore(f2);
    } else if (a === 'close-modal') {
      modalClose();
    } else if (a === 'page') {
      state.pageNo[t.dataset.key] = Number(t.dataset.no);
      render();
    } else if (a === 'export') {
      var r = Store.exportData();
      toast(r.msg, r.ok ? 'ok' : 'err');
    } else if (a === 'import-pick') {
      var fi = document.getElementById('import-file');
      if (fi) fi.click();
    } else if (a === 'reset') {
      confirmBox('重置后所有自定义数据都会丢失，恢复为演示数据，确定继续吗？').then(function (ok) {
        if (!ok) return;
        Store.resetDemo();
        session = null;
        state.page = 'dashboard';
        render();
        toast('已重置为演示数据，请重新登录', 'ok');
      });
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.id === 'login-form') { e.preventDefault(); doLogin(f); }
    else if (f.id === 'entity-form') { e.preventDefault(); saveEntity(f); }
    else if (f.id === 'score-form') { e.preventDefault(); saveScore(f); }
    else if (f.id === 'password-form') { e.preventDefault(); doChangePassword(f); }
    else if (f.id === 'assistant-form') {
      e.preventDefault();
      var out = document.getElementById('assistant-answer');
      if (out) out.textContent = assistantAnswer(f.elements.q.value);
    }
  });

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.search) {
      var key = el.dataset.search;
      state.filters[key][el.dataset.key || 'q'] = el.value;
      state.pageNo[key] = 1;
      state.focusSel = el.id ? '#' + el.id : null;
      render();
      return;
    }
    if (el && el.closest && el.closest('#score-form')) updateFinalPreview();
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el && el.id === 'import-file') {
      var file = el.files && el.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = Store.importData(String(reader.result));
        toast(res.msg, res.ok ? 'ok' : 'err');
        if (res.ok) {
          session = null;
          state.page = 'dashboard';
          render();
        }
      };
      reader.readAsText(file, 'utf-8');
      el.value = '';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var root = document.getElementById('modal-root');
      if (root && root.classList.contains('open')) modalClose();
    }
  });

  document.addEventListener('mousedown', function (e) {
    if (e.target.classList && e.target.classList.contains('overlay')) {
      var root = document.getElementById('modal-root');
      if (root && root.classList.contains('open')) {
        /* 确认框不允许点遮罩关闭，避免误判 */
        if (!root.querySelector('[data-confirm]')) modalClose();
      }
    }
  });

  /* ------------------------------ 启动 ------------------------------ */

  function boot() {
    Store.init();

    var toastRoot = document.createElement('div');
    toastRoot.id = 'toast-root';
    document.body.appendChild(toastRoot);

    var modalRoot = document.createElement('div');
    modalRoot.id = 'modal-root';
    document.body.appendChild(modalRoot);

    session = Store.restoreSession();

    var params = new URLSearchParams(window.location.search);
    var demo = params.get('demo');
    if (!session && demo) {
      var uname = demo === 'student' ? '32619500001' : 'admin';
      var pwd = demo === 'student' ? '123456' : 'admin123';
      var r = Store.login(uname, pwd);
      if (r.ok) { session = r.user; Store.saveSession(session); }
    }

    var pageParam = params.get('page');
    if (pageParam && PAGE_TITLE[pageParam]) state.page = pageParam;
    else state.page = session && session.role === 2 ? 'profile' : 'dashboard';

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
