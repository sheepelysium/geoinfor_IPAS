/* iPAS 題庫練習 — 純前端, 無後端。題庫由 data/questions-*.js 以 window.QUESTION_BANK 提供
   頂部分頁:名詞星圖(starmap.js) / 隨機 20 題 / 統計。名詞卡可透過 window.QuizApp.startCustom 開一輪指定題池 */
(function () {
  "use strict";

  var QUIZ_SIZE = 20;
  var STORE_KEY = "ipas-quiz-stats-v1";
  var LEVEL_NAMES = { junior: "初級", middle: "中級" };

  var SUBJECTS = {
    junior: [
      { id: 1, name: "人工智慧基礎概論" },
      { id: 2, name: "生成式AI應用與規劃" },
    ],
    middle: [
      { id: 1, name: "人工智慧技術應用與規劃" },
      { id: 2, name: "大數據處理分析與應用" },
      { id: 3, name: "機器學習技術與應用" },
    ],
  };

  var state = {
    level: "junior",
    subject: "all", // "all" 或科目數字
    origin: "all",  // "all" | "past"(歷屆試題) | "guide"(學習指引範例題)
    quiz: null,     // { list, optionOrders, idx, answers[], correctCount, custom? }
    quizView: "view-setup", // 「隨機 20 題」分頁目前停在哪個畫面
  };

  // ---------- 工具 ----------
  function $(id) { return document.getElementById(id); }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  var VIEWS = ["view-map", "view-setup", "view-quiz", "view-result", "view-stats"];
  var TAB_OF = { "view-map": "map", "view-setup": "quiz", "view-quiz": "quiz", "view-result": "quiz", "view-stats": "stats" };
  function show(viewId) {
    VIEWS.forEach(function (v) { $(v).classList.toggle("hidden", v !== viewId); });
    var tab = TAB_OF[viewId];
    if (tab === "quiz") state.quizView = viewId;
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
      var on = b.getAttribute("data-tab") === tab;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (location.hash.slice(1) !== tab) history.replaceState(null, "", "#" + tab);
  }
  function showTab(tab) {
    if (tab === "stats") renderStats();
    else if (tab === "quiz") {
      if (state.quizView === "view-setup") renderSetup();
      show(state.quizView);
    } else show("view-map");
    window.scrollTo(0, 0);
  }
  function figHtml(src) {
    return '<img class="q-fig" src="' + esc(src) + '" alt="題目附圖" loading="lazy">';
  }
  function srcLabel(q) {
    var lv = LEVEL_NAMES[q.level] || "";
    if (q.origin === "guide") return lv + " 學習指引 範例題";
    return lv + " " + q.session + " 梯次 第 " + q.number + " 題";
  }
  function quizSize() { return state.quiz ? state.quiz.list.length : QUIZ_SIZE; }

  // ---------- 確認對話框 ----------
  function showConfirm(msg, onOk) {
    var modal = $("modal");
    var opener = document.activeElement;
    $("modal-msg").textContent = msg;
    modal.classList.remove("hidden");
    $("modal-ok").focus();

    function close(restoreFocus) {
      modal.classList.add("hidden");
      document.removeEventListener("keydown", onKey, true);
      if (restoreFocus !== false && opener && opener.focus) opener.focus();
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      // 焦點鎖在對話框內的兩顆按鈕之間
      var f = [$("modal-ok"), $("modal-cancel")];
      var i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus();
    }
    document.addEventListener("keydown", onKey, true);

    // 確定後畫面會切換, 原開啟按鈕多半已隱藏, 故不還原焦點, 改由 onOk 決定落點
    $("modal-ok").onclick = function () { close(false); onOk(); };
    $("modal-cancel").onclick = function () { close(); };
    modal.onclick = function (e) { if (e.target === modal) close(); };
  }

  // ---------- 統計儲存 ----------
  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { attempts: [] }; }
    catch (e) { return { attempts: [] }; }
  }
  function saveAttempt(attempt) {
    var s = loadStats();
    s.attempts.push(attempt);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) { /* 無痕模式等情況存不了, 不影響作答 */ }
  }

  // ---------- 設定畫面 ----------
  function pool() {
    var qs = window.QUESTION_BANK[state.level] || [];
    return qs.filter(function (q) {
      if (state.subject !== "all" && q.subject !== state.subject) return false;
      if (state.origin !== "all" && (q.origin || "past") !== state.origin) return false;
      return true;
    });
  }

  function renderSetup() {
    var seg = $("subject-seg");
    var subjects = SUBJECTS[state.level];
    var html = '<button type="button" data-subject="all" class="seg-btn' + (state.subject === "all" ? " active" : "") + '">全部科目混合</button>';
    subjects.forEach(function (s) {
      html += '<button type="button" data-subject="' + s.id + '" class="seg-btn' + (state.subject === s.id ? " active" : "") + '">科目' + s.id + " " + esc(s.name) + "</button>";
    });
    seg.innerHTML = html;
    Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) {
      b.onclick = function () {
        var v = b.getAttribute("data-subject");
        state.subject = v === "all" ? "all" : parseInt(v, 10);
        renderSetup();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll("#level-seg .seg-btn"), function (b) {
      b.classList.toggle("active", b.getAttribute("data-level") === state.level);
    });
    Array.prototype.forEach.call(document.querySelectorAll("#origin-seg .seg-btn"), function (b) {
      b.classList.toggle("active", b.getAttribute("data-origin") === state.origin);
      b.onclick = function () {
        state.origin = b.getAttribute("data-origin");
        renderSetup();
      };
    });
    var p = pool();
    var guideN = p.filter(function (q) { return q.origin === "guide"; }).length;
    var txt = "題庫共 " + p.length + " 題，每次隨機抽 " + QUIZ_SIZE + " 題";
    if (state.origin === "all" && guideN) {
      txt += "（歷屆 " + (p.length - guideN) + " 題、學習指引 " + guideN + " 題）";
    }
    $("pool-info").textContent = txt + "。";
    $("btn-start").disabled = p.length < QUIZ_SIZE;

    var bank = window.QUESTION_BANK;
    $("pool-stats").innerHTML = ["junior", "middle"].map(function (lv) {
      return "<div><b>" + (bank[lv] || []).length + "</b><span>" + LEVEL_NAMES[lv] + "題</span></div>";
    }).join("") + "<div><b>" + p.length + "</b><span>目前範圍</span></div>";
  }

  // ---------- 出題 ----------
  function begin(list, custom) {
    state.quiz = {
      list: list,
      optionOrders: list.map(function (q) { return shuffle(Object.keys(q.options)); }),
      idx: 0,
      answers: [],
      correctCount: 0,
      custom: custom || null,
    };
    $("quiz-tag").textContent = custom ? custom.label : "";
    show("view-quiz");
    renderQuestion();
    window.scrollTo(0, 0);
  }
  function startQuiz() {
    var p = pool();
    if (p.length < QUIZ_SIZE) return;
    begin(shuffle(p).slice(0, QUIZ_SIZE), null);
  }
  // 名詞卡用:指定題池, 題數取 min(20, 題池)
  function startCustom(questions, label) {
    if (!questions || !questions.length) return;
    var custom = { pool: questions, label: label };
    var go = function () { begin(shuffle(questions).slice(0, QUIZ_SIZE), custom); };
    var q = state.quiz;
    if (q && state.quizView === "view-quiz" && q.answers.length > 0 && q.answers.length < q.list.length) {
      showConfirm("目前這輪還沒做完，要放棄它改練「" + label + "」嗎？", go);
    } else go();
  }

  function renderQuestion() {
    var quiz = state.quiz;
    var q = quiz.list[quiz.idx];
    var order = quiz.optionOrders[quiz.idx];
    var n = quizSize();

    $("progress-bar").style.width = (quiz.idx / n * 100) + "%";
    $("quiz-pos").textContent = "第 " + (quiz.idx + 1) + " / " + n + " 題";
    $("quiz-score").textContent = "答對 " + quiz.correctCount + " 題";
    $("btn-next").classList.add("hidden");

    var html = '<div class="q-tags">'
      + '<span class="tag">' + esc(q.subject_name) + "</span>"
      + '<span class="tag src">' + esc(srcLabel(q)) + "</span>"
      + "</div>";

    if (q.context) {
      html += '<div class="q-context"><span class="ctx-label">題組情境</span>' + esc(q.context.text);
      (q.context.figures || []).forEach(function (src) { html += figHtml(src); });
      html += "</div>";
    }

    html += '<div class="q-stem">' + esc(q.stem) + "</div>";
    (q.figures || []).forEach(function (f) {
      if (f.position === "stem") html += figHtml(f.src);
    });

    order.forEach(function (key, i) {
      var displayLetter = "ABCD"[i];
      var optFigs = (q.figures || []).filter(function (f) { return f.position === "option:" + key; });
      html += '<button type="button" class="opt" data-key="' + key + '">'
        + '<span class="opt-letter">' + displayLetter + "</span>"
        + '<span class="opt-body">' + esc(q.options[key]);
      optFigs.forEach(function (f) { html += figHtml(f.src); });
      html += '<span class="opt-note hidden"></span></span></button>';
    });

    (q.figures || []).forEach(function (f) {
      if (f.position === "end") html += figHtml(f.src);
    });

    html += '<div id="answer-area"></div>';
    $("question-card").innerHTML = html;

    Array.prototype.forEach.call($("question-card").querySelectorAll(".opt"), function (b) {
      b.onclick = function () { answer(b.getAttribute("data-key")); };
    });
  }

  function explainHtml(q) {
    var ex = q.explanation;
    if (!ex || !ex.approach) return '<div class="explain pending">此題 AI 詳解尚未生成。</div>';
    var html = '<div class="explain"><h3>解題思路'
      + (ex.source === "official" ? '<span class="badge-official">官方解析</span>' : "")
      + "</h3>" + esc(ex.approach);
    if (ex.errata) html += '<div class="note">📌 官方勘誤：' + esc(ex.errata) + "</div>";
    if (ex.note) html += '<div class="note">⚠ 答案疑義：' + esc(ex.note) + "</div>";
    if (ex.timeliness) html += '<div class="note timely">⏳ 時效提醒：' + esc(ex.timeliness) + "</div>";
    return html + "</div>";
  }

  function answer(chosenKey) {
    var quiz = state.quiz;
    var q = quiz.list[quiz.idx];
    if (quiz.answers.length > quiz.idx) return; // 已作答

    var correct = chosenKey === q.answer;
    if (correct) quiz.correctCount++;
    quiz.answers.push({ id: q.id, chosen: chosenKey, correct: correct, subject: q.subject, level: q.level });

    var card = $("question-card");
    Array.prototype.forEach.call(card.querySelectorAll(".opt"), function (b) {
      b.disabled = true;
      var key = b.getAttribute("data-key");
      if (key === q.answer) b.classList.add("correct");
      else if (key === chosenKey) b.classList.add("wrong");
      // 每個選項掛上註解
      var note = b.querySelector(".opt-note");
      if (q.explanation && q.explanation.options && q.explanation.options[key]) {
        note.textContent = q.explanation.options[key];
        note.classList.remove("hidden");
      }
    });

    $("answer-area").innerHTML = '<div class="verdict ' + (correct ? "ok" : "no") + '">'
      + (correct ? "○ 答對!" : "✗ 答錯了，記下來——")
      + "</div>" + explainHtml(q);

    $("quiz-score").textContent = "答對 " + quiz.correctCount + " 題";
    $("btn-next").textContent = quiz.idx === quizSize() - 1 ? "看成績" : "下一題";
    $("btn-next").classList.remove("hidden");
  }

  function next() {
    var quiz = state.quiz;
    if (quiz.answers.length <= quiz.idx) return;
    if (quiz.idx === quizSize() - 1) { finish(); return; }
    quiz.idx++;
    renderQuestion();
    window.scrollTo(0, 0);
  }

  // ---------- 結果 ----------
  function quizLevel(quiz) {
    var lv = {};
    quiz.list.forEach(function (q) { lv[q.level] = 1; });
    var ks = Object.keys(lv);
    return ks.length === 1 ? ks[0] : "mixed";
  }

  function finish() {
    var quiz = state.quiz;
    var n = quizSize();
    $("progress-bar").style.width = "100%";

    var bySubject = {};
    quiz.list.forEach(function (q, i) {
      var k = q.level + "-" + q.subject;
      var s = bySubject[k] || (bySubject[k] = { name: LEVEL_NAMES[q.level] + " 科目" + q.subject + " " + q.subject_name, total: 0, correct: 0 });
      s.total++;
      if (quiz.answers[i].correct) s.correct++;
    });

    var level = quizLevel(quiz);
    saveAttempt({
      time: Date.now(),
      level: level,
      subject: quiz.custom ? "term" : state.subject,
      label: quiz.custom ? quiz.custom.label : undefined,
      total: n,
      correct: quiz.correctCount,
      answers: quiz.answers,
    });

    var pct = Math.round(quiz.correctCount / n * 100);
    $("result-kicker").textContent = quiz.custom ? "名詞練習" : "隨機 " + n + " 題";
    $("result-title").textContent = quiz.custom ? quiz.custom.label : (LEVEL_NAMES[level] || "") + "練習完成";
    $("result-score").textContent = quiz.correctCount + " / " + n;
    $("btn-again").textContent = quiz.custom ? "同名詞再練一輪" : "再來 " + QUIZ_SIZE + " 題";
    $("btn-home").textContent = quiz.custom ? "回名詞星圖" : "回設定";

    var bd = "正確率 " + pct + "%";
    var keys = Object.keys(bySubject);
    if (keys.length > 1) {
      bd += "<table><tr><th>科目</th><th>答對</th></tr>";
      keys.sort().forEach(function (k) {
        var s = bySubject[k];
        bd += "<tr><td>" + esc(s.name) + "</td><td>" + s.correct + " / " + s.total + "</td></tr>";
      });
      bd += "</table>";
    }
    $("result-breakdown").innerHTML = bd;
    $("review-list").classList.add("hidden");
    $("review-list").innerHTML = "";
    show("view-result");
    window.scrollTo(0, 0);
  }

  function renderReview() {
    var quiz = state.quiz;
    var wrongs = quiz.answers
      .map(function (a, i) { return { a: a, q: quiz.list[i], order: quiz.optionOrders[i] }; })
      .filter(function (x) { return !x.a.correct; });
    var box = $("review-list");
    if (!wrongs.length) {
      box.innerHTML = '<section class="card">全對，沒有錯題 🎉</section>';
    } else {
      box.innerHTML = wrongs.map(function (x) {
        var q = x.q;
        var html = '<section class="card review-q"><div class="q-tags">'
          + '<span class="tag">' + esc(q.subject_name) + "</span>"
          + '<span class="tag src">' + esc(srcLabel(q)) + "</span></div>";
        if (q.context) {
          html += '<div class="q-context"><span class="ctx-label">題組情境</span>' + esc(q.context.text);
          (q.context.figures || []).forEach(function (src) { html += figHtml(src); });
          html += "</div>";
        }
        html += '<div class="q-stem">' + esc(q.stem) + "</div>";
        (q.figures || []).forEach(function (f) { if (f.position === "stem") html += figHtml(f.src); });
        x.order.forEach(function (key, i) {
          var cls = key === q.answer ? " correct" : (key === x.a.chosen ? " wrong" : "");
          var optFigs = (q.figures || []).filter(function (f) { return f.position === "option:" + key; });
          html += '<div class="opt' + cls + '"><span class="opt-letter">' + "ABCD"[i] + "</span>"
            + '<span class="opt-body">' + esc(q.options[key]);
          optFigs.forEach(function (f) { html += figHtml(f.src); });
          if (q.explanation && q.explanation.options && q.explanation.options[key]) {
            html += '<span class="opt-note">' + esc(q.explanation.options[key]) + "</span>";
          }
          html += "</span></div>";
        });
        (q.figures || []).forEach(function (f) { if (f.position === "end") html += figHtml(f.src); });
        html += explainHtml(q);
        return html + "</section>";
      }).join("");
    }
    box.classList.remove("hidden");
  }

  // ---------- 統計 ----------
  function renderStats() {
    var s = loadStats();
    var box = $("stats-content");
    if (!s.attempts.length) {
      box.innerHTML = '<p class="muted">還沒有作答紀錄，先去刷一輪吧。</p>';
      show("view-stats");
      return;
    }
    // 各級別/科目累計正確率(名詞練習可能混合級別, 以每題自己的級別歸類)
    var agg = {};
    s.attempts.forEach(function (at) {
      (at.answers || []).forEach(function (a) {
        var lv = a.level || at.level;
        if (!SUBJECTS[lv]) return;
        var key = lv + "-" + a.subject;
        var g = agg[key] || (agg[key] = { level: lv, subject: a.subject, total: 0, correct: 0 });
        g.total++;
        if (a.correct) g.correct++;
      });
    });
    var html = "<h3>各科累計正確率</h3><table><tr><th>級別</th><th>科目</th><th>正確率</th><th>題數</th></tr>";
    Object.keys(agg).sort().forEach(function (k) {
      var g = agg[k];
      var names = {};
      SUBJECTS[g.level].forEach(function (x) { names[x.id] = x.name; });
      var pct = Math.round(g.correct / g.total * 100);
      html += "<tr><td>" + LEVEL_NAMES[g.level] + "</td><td>科目" + g.subject + " " + esc(names[g.subject] || "") + "</td>"
        + '<td><span class="acc-bar" style="width:' + Math.max(4, pct * 0.8) + 'px"></span>' + pct + "%</td>"
        + "<td>" + g.correct + " / " + g.total + "</td></tr>";
    });
    html += "</table>";

    html += "<h3>近期紀錄</h3><table><tr><th>時間</th><th>級別</th><th>範圍</th><th>成績</th></tr>";
    s.attempts.slice(-15).reverse().forEach(function (at) {
      var d = new Date(at.time);
      var scope = at.subject === "term" ? "名詞：" + (at.label || "") : at.subject === "all" ? "全科混合" : "科目" + at.subject;
      html += "<tr><td>" + d.toLocaleDateString("zh-TW") + " " + d.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" }) + "</td>"
        + "<td>" + (LEVEL_NAMES[at.level] || "混合") + "</td><td>" + esc(scope) + "</td><td>" + at.correct + " / " + at.total + "</td></tr>";
    });
    html += "</table>";
    box.innerHTML = html;
    show("view-stats");
  }

  // ---------- 事件 ----------
  Array.prototype.forEach.call(document.querySelectorAll("#level-seg .seg-btn"), function (b) {
    b.onclick = function () {
      state.level = b.getAttribute("data-level");
      state.subject = "all";
      renderSetup();
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
    b.onclick = function () { showTab(b.getAttribute("data-tab")); };
  });
  $("btn-start").onclick = startQuiz;
  $("btn-next").onclick = next;
  $("btn-quit").onclick = function () {
    showConfirm("要結束這回合嗎？未完成的作答不會計入統計。", function () {
      var custom = state.quiz && state.quiz.custom;
      state.quiz = null;
      if (custom) { state.quizView = "view-setup"; showTab("map"); return; }
      renderSetup();
      show("view-setup");
      $("btn-start").focus();
    });
  };
  $("btn-again").onclick = function () {
    var custom = state.quiz && state.quiz.custom;
    if (custom) begin(shuffle(custom.pool).slice(0, QUIZ_SIZE), custom);
    else startQuiz();
  };
  $("btn-review").onclick = renderReview;
  $("btn-home").onclick = function () {
    if (state.quiz && state.quiz.custom) { state.quizView = "view-setup"; showTab("map"); return; }
    renderSetup(); show("view-setup");
  };
  $("btn-clear-stats").onclick = function () {
    showConfirm("確定清除所有作答統計？", function () {
      try { localStorage.removeItem(STORE_KEY); } catch (e) { /* 忽略 */ }
      renderStats();
    });
  };
  window.addEventListener("hashchange", function () {
    var t = location.hash.slice(1);
    if (["map", "quiz", "stats"].indexOf(t) >= 0 && TAB_OF[VIEWS.filter(function (v) { return !$(v).classList.contains("hidden"); })[0]] !== t) showTab(t);
  });

  window.QuizApp = { startCustom: startCustom, showTab: showTab, QUIZ_SIZE: QUIZ_SIZE };

  renderSetup();
  var initial = location.hash.slice(1);
  showTab(["quiz", "stats"].indexOf(initial) >= 0 ? initial : "map");
})();
