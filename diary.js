/* ── 피클 비서실 · 다이어리 북 화면 ────────────────────
   종이 다이어리(노션 Diary Book) 디자인을 그대로 옮긴 화면입니다.
   모든 기록은 이 브라우저의 localStorage 에만 저장됩니다.        */

(function () {
  'use strict';

  var Core = window.PickleDiaryCore;
  var root = document.getElementById('viewDiary');
  if (!Core || !root) return;

  var STORAGE_KEY = 'pickleDiary.v1';

  /* ── 저장소 ──────────────────────────────────────── */
  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Core.defaultStore();
      return Core.normalizeStore(JSON.parse(raw));
    } catch (e) {
      return Core.defaultStore();
    }
  }

  var store = load();
  var date = Core.ymd(new Date());
  var saveTimer = null;

  function saveNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      /* 저장 공간이 막힌 경우 조용히 넘어갑니다 */
    }
  }

  function saveSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 260);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function entry() {
    return Core.getEntry(store, date);
  }

  /* ── 엘리먼트 ────────────────────────────────────── */
  var $ = function (sel) { return root.querySelector(sel); };

  var elDate = $('#diaryDate');
  var elWeekday = $('#diaryWeekday');
  var elPrev = $('#dayPrev');
  var elNext = $('#dayNext');
  var elToday = $('#dayToday');
  var elYear = $('#paperYear');

  var evLabel = $('#evLabel');
  var evList = $('#evList');
  var evAdd = $('#evAdd');
  var evForm = $('#evForm');
  var evInput = $('#evInput');
  var evCancel = $('#evCancel');

  var tdLabel = $('#tdLabel');
  var tdList = $('#tdList');
  var tdAdd = $('#tdAdd');
  var tdForm = $('#tdForm');
  var tdInput = $('#tdInput');
  var tdCancel = $('#tdCancel');

  var logLabel = $('#logLabel');
  var logText = $('#logText');

  var bodyText = $('#bodyText');
  var bodyEdit = $('#bodyEdit');
  var bodyForm = $('#bodyForm');
  var bodyInput = $('#bodyInput');
  var bodyCancel = $('#bodyCancel');

  var habitList = $('#habitList');
  var habitCount = $('#habitCount');

  var noteText = $('#noteText');
  var noteAdd = $('#noteAdd');

  /* ── 그리기 ──────────────────────────────────────── */
  function makeDelete(label, onDelete) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'paper-del';
    btn.innerHTML = '&times;';
    btn.setAttribute('aria-label', label + ' 삭제');
    btn.title = '삭제';
    btn.addEventListener('click', onDelete);
    return btn;
  }

  function renderEvents(e) {
    evList.innerHTML = '';
    e.events.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'ev-item';

      var span = document.createElement('span');
      span.className = 'ev-text';
      span.innerHTML = Core.inlineHtml(item.text);

      li.appendChild(span);
      li.appendChild(makeDelete(item.text, function () {
        e.events = e.events.filter(function (it) { return it.id !== item.id; });
        store.deletedIds = (store.deletedIds || []).concat(item.id).slice(-400);
        saveNow();
        renderEvents(e);
      }));
      evList.appendChild(li);
    });
  }

  function renderTodos(e) {
    tdList.innerHTML = '';
    e.todos.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'td-item' + (item.done ? ' is-done' : '');

      var check = document.createElement('button');
      check.type = 'button';
      check.className = 'd-check';
      check.setAttribute('role', 'checkbox');
      check.setAttribute('aria-checked', item.done ? 'true' : 'false');
      check.setAttribute('aria-label', item.text + (item.done ? ' 완료 취소' : ' 완료 표시'));
      check.addEventListener('click', function () {
        item.done = !item.done;
        item.updatedAt = nowIso();
        saveNow();
        li.classList.toggle('is-done', item.done);
        check.setAttribute('aria-checked', item.done ? 'true' : 'false');
        check.setAttribute('aria-label', item.text + (item.done ? ' 완료 취소' : ' 완료 표시'));
      });

      var span = document.createElement('span');
      span.className = 'td-text';
      span.innerHTML = Core.inlineHtml(item.text);

      li.appendChild(check);
      li.appendChild(span);
      li.appendChild(makeDelete(item.text, function () {
        e.todos = e.todos.filter(function (it) { return it.id !== item.id; });
        store.deletedIds = (store.deletedIds || []).concat(item.id).slice(-400);
        saveNow();
        renderTodos(e);
      }));
      tdList.appendChild(li);
    });
  }

  function paintHabit(btn, on) {
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    btn.classList.toggle('is-on', on);
    var row = btn.closest('.habit');
    if (row) row.classList.toggle('is-on', on);
  }

  function updateHabitCount(e) {
    if (!habitCount) return;
    habitCount.textContent = Core.habitCount(e.habits) + ' / ' + Core.HABITS.length;
  }

  function renderHabits(e) {
    habitList.innerHTML = '';
    Core.HABITS.forEach(function (h) {
      var li = document.createElement('li');
      li.className = 'habit' + (e.habits[h.id] ? ' is-on' : '');

      var check = document.createElement('button');
      check.type = 'button';
      check.className = 'h-check';
      check.setAttribute('role', 'checkbox');
      check.setAttribute('aria-checked', e.habits[h.id] ? 'true' : 'false');
      check.setAttribute('aria-label', h.label + ' 체크');
      check.addEventListener('click', function () {
        var cur = entry();
        cur.habits[h.id] = !cur.habits[h.id];
        cur.habitsAt = nowIso();
        saveNow();
        paintHabit(check, cur.habits[h.id]);
        updateHabitCount(cur);
      });

      var emoji = document.createElement('span');
      emoji.className = 'habit-emoji';
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = h.emoji;

      var label = document.createElement('span');
      label.className = 'habit-label';
      label.textContent = h.label;

      li.appendChild(check);
      li.appendChild(emoji);
      li.appendChild(label);
      habitList.appendChild(li);
    });
    updateHabitCount(e);
  }

  function renderBody(e) {
    var lines = Core.bodyLines(e.body);
    var html = '';
    var hasText = false;
    lines.forEach(function (line) {
      if (line.kind === 'blank') { html += '<div class="b-gap" aria-hidden="true"></div>'; return; }
      hasText = true;
      if (line.kind === 'bullet') {
        html += '<p class="b-bullet"><span class="b-dot" aria-hidden="true">•</span><span>' + line.html + '</span></p>';
      } else {
        html += '<p class="b-para">' + line.html + '</p>';
      }
    });
    bodyText.innerHTML = hasText ? html : '<p class="b-empty">아직 브리핑이 없어요 · 오른쪽 “편집”으로 적어 보세요.</p>';
  }

  function grow(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.max(el.scrollHeight, 40) + 'px';
  }

  function render() {
    var e = entry();
    var lab = Core.dateLabel(date);

    elDate.textContent = lab.main;
    elWeekday.textContent = lab.weekday;
    elYear.textContent = lab.year;
    if (elToday) elToday.hidden = (date === Core.ymd(new Date()));

    renderEvents(e);
    renderTodos(e);
    renderHabits(e);
    renderBody(e);

    if (document.activeElement !== logText) logText.value = e.log;
    if (document.activeElement !== noteText) noteText.value = e.notes;

    grow(logText);
    grow(noteText);
  }

  /* ── 날짜 이동 ───────────────────────────────────── */
  function goDate(next) {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    closeForms();
    date = next;
    saveNow();
    render();
  }

  function closeForms() {
    [evForm, tdForm, bodyForm].forEach(function (f) { if (f) f.hidden = true; });
    if (bodyEdit) bodyEdit.setAttribute('aria-expanded', 'false');
    if (bodyEdit) bodyEdit.textContent = '편집';
  }

  if (elPrev) elPrev.addEventListener('click', function () { goDate(Core.shiftYmd(date, -1)); });
  if (elNext) elNext.addEventListener('click', function () { goDate(Core.shiftYmd(date, 1)); });
  if (elToday) elToday.addEventListener('click', function () { goDate(Core.ymd(new Date())); });

  /* ── 일정 · 할 일 추가 ───────────────────────────── */
  function wireAddForm(addBtn, form, input, cancelBtn, onAdd) {
    if (!addBtn || !form || !input) return;
    addBtn.addEventListener('click', function () {
      form.hidden = false;
      addBtn.hidden = true;
      input.value = '';
      input.focus();
    });
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        form.hidden = true;
        addBtn.hidden = false;
      });
    }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var text = Core.trim(input.value);
      if (!text) { input.focus(); return; }
      onAdd(text);
      input.value = '';
      form.hidden = true;
      addBtn.hidden = false;
      saveNow();
    });
  }

  wireAddForm(evAdd, evForm, evInput, evCancel, function (text) {
    var e = entry();
    e.events.push({ id: Core.uid(), text: text.slice(0, 200), done: false, updatedAt: nowIso() });
    renderEvents(e);
  });

  wireAddForm(tdAdd, tdForm, tdInput, tdCancel, function (text) {
    var e = entry();
    e.todos.push({ id: Core.uid(), text: text.slice(0, 200), done: false, updatedAt: nowIso() });
    renderTodos(e);
  });

  /* ── LOG · NOTES ─────────────────────────────────── */
  if (logText) {
    logText.addEventListener('input', function () {
      var e = entry();
      e.log = logText.value;
      e.logAt = nowIso();
      saveSoon();
      grow(logText);
    });
  }

  if (noteText) {
    noteText.addEventListener('input', function () {
      var e = entry();
      e.notes = noteText.value;
      e.notesAt = nowIso();
      saveSoon();
      grow(noteText);
    });
  }

  if (noteAdd && noteText) {
    noteAdd.addEventListener('click', function () {
      noteText.focus();
      noteText.setSelectionRange(noteText.value.length, noteText.value.length);
    });
  }

  /* ── BODY 편집 ───────────────────────────────────── */
  if (bodyEdit && bodyForm && bodyInput) {
    bodyEdit.addEventListener('click', function () {
      var open = bodyForm.hidden;
      bodyForm.hidden = !open;
      bodyEdit.setAttribute('aria-expanded', open ? 'true' : 'false');
      bodyEdit.textContent = open ? '닫기' : '편집';
      if (open) {
        bodyInput.value = entry().body;
        bodyInput.focus();
      }
    });

    if (bodyCancel) {
      bodyCancel.addEventListener('click', function () {
        bodyForm.hidden = true;
        bodyEdit.setAttribute('aria-expanded', 'false');
        bodyEdit.textContent = '편집';
      });
    }

    bodyForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var e = entry();
      e.body = bodyInput.value;
      e.bodyAt = nowIso();
      saveNow();
      bodyForm.hidden = true;
      bodyEdit.setAttribute('aria-expanded', 'false');
      bodyEdit.textContent = '편집';
      renderBody(e);
    });
  }

  /* ── 문서 밖(다른 화면)에서도 쓸 수 있는 API ─────── */
  window.PickleDiary = {
    show: function () {
      root.hidden = false;
      render();
      window.setTimeout(function () {
        grow(logText);
        grow(noteText);
      }, 30);
    },
    hide: function () {
      root.hidden = true;
    },
    refresh: render,
    getStore: function () {
      return JSON.parse(JSON.stringify(store));
    },
    applyImport: function (raw) {
      store = Core.normalizeStore(raw);
      saveNow();
      render();
    },
    applyRemote: function (rows, memos) {
      var counts = Core.applyRemote(store, rows, memos);
      if (counts.items || counts.memos) {
        saveNow();
        if (!root.hidden) render();
      }
      return counts;
    },
    pushPayload: function (maxDays) {
      return Core.pushPayload(store, maxDays);
    },
    today: function () { return Core.ymd(new Date()); }
  };

  /* 화면이 숨겨진 채로 시작하므로, 첫 표시는 app.js 의 탭 전환이 부릅니다. */
  render();
})();
