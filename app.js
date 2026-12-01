/* ── 피클 비서실 · 세르지오 ─────────────────────────────
   모든 데이터는 이 브라우저의 localStorage 에만 저장됩니다.
   서버로 나가는 요청은 없습니다.                          */

(function () {
  'use strict';

  var STORAGE_KEY = 'pickleOffice.v1';

  /* ── 방 정의 ─────────────────────────────────────── */
  var ROOMS = {
    work: {
      name: '작업실',
      status: 'focus',
      meta: function (s) {
        var left = s.todos.filter(function (t) { return !t.done; }).length;
        if (!s.todos.length) return '할 일 정리';
        return left ? '남은 할 일 ' + left + '개' : '할 일 모두 완료';
      },
      say: function (s) {
        var left = s.todos.filter(function (t) { return !t.done; }).length;
        if (!s.todos.length) return '작업실이에요. 오늘 할 일을 한 줄씩 적어 볼까요?';
        if (!left) return '작업실이에요. 할 일을 모두 끝냈어요, 멋져요!';
        return '작업실로 이동했어요! 남은 할 일은 ' + left + '개예요.';
      }
    },
    schedule: {
      name: '일정실',
      status: 'focus',
      meta: function (s) {
        var n = s.todos.filter(function (t) { return !!t.time && !t.done; }).length;
        return n ? '오늘 일정 ' + n + '건' : '오늘 일정 없음';
      },
      say: function (s) {
        var n = s.todos.filter(function (t) { return !!t.time && !t.done; }).length;
        if (!n) return '일정실이에요. 오늘은 시간이 잡힌 일정이 없어요.';
        return '일정실이에요. 오늘 남은 일정은 ' + n + '건이에요. 브리핑해 드릴까요?';
      }
    },
    mail: {
      name: '메일·소통실',
      status: 'focus',
      meta: function () { return '메일 확인'; },
      say: function () { return '메일·소통실이에요. 안 읽은 중요 메일부터 확인해 드릴까요?'; }
    },
    parcel: {
      name: '배송·생활실',
      status: 'focus',
      meta: function () { return '배송 점검'; },
      say: function () { return '배송·생활실이에요. 배송 현황을 점검해 볼까요?'; }
    },
    lounge: {
      name: '휴게실',
      status: 'rest',
      meta: function () { return '잠깐 휴식'; },
      say: function () { return '휴게실이에요. 잠깐 쉬어가요. 5분이면 충분해요!'; }
    }
  };

  var STATUS = {
    idle: { label: '대기 중', greeting: '안녕하세요! 세르지오예요. 방을 눌러 부르세요.' },
    focus: { label: '집중 작업', room: 'work' },
    away: { label: '외근 중' },
    rest: { label: '휴식', room: 'lounge' }
  };

  var PROMPTS = [
    { icon: '🗓️', text: '오늘 일정 브리핑해 줘' },
    { icon: '📬', text: '안 읽은 중요 메일 확인해 줘' },
    { icon: '📦', text: '배송 현황 점검해 줘' },
    { icon: '🍜', text: '주변 맛집 찾아 줘' },
    { icon: '📝', text: '이번 주 할 일 정리해 줘' },
    { icon: '🌤️', text: '오늘 날씨 보고 외출 준비 도와줘' }
  ];

  /* ── 상태 ────────────────────────────────────────── */
  function uid() {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function defaultState() {
    return {
      todos: [
        { id: uid(), text: '오늘 일정 브리핑 확인하기', time: '', due: '', timeRaw: '', note: '', done: false, updatedAt: '' },
        { id: uid(), text: '물 2L 마시기', time: '', due: '', timeRaw: '', note: '', done: false, updatedAt: '' }
      ],
      memo: '',
      memoUpdatedAt: '',
      syncedMemos: [],
      deletedIds: [],
      theme: 'light',
      status: 'idle',
      room: 'work'
    };
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      return {
        todos: Array.isArray(saved.todos) ? saved.todos.filter(validTodo).map(normalizeTodo) : base.todos,
        memo: typeof saved.memo === 'string' ? saved.memo : '',
        memoUpdatedAt: typeof saved.memoUpdatedAt === 'string' ? saved.memoUpdatedAt : '',
        syncedMemos: Array.isArray(saved.syncedMemos) ? saved.syncedMemos.filter(validMemo).map(normalizeMemo) : [],
        deletedIds: Array.isArray(saved.deletedIds) ? saved.deletedIds.filter(isId).slice(-200) : [],
        theme: saved.theme === 'dark' ? 'dark' : 'light',
        status: STATUS[saved.status] ? saved.status : 'idle',
        room: ROOMS[saved.room] ? saved.room : 'work'
      };
    } catch (e) {
      return base;
    }
  }

  function isId(v) {
    return typeof v === 'string' && v.length > 0;
  }

  function validTodo(t) {
    return t && typeof t.text === 'string';
  }

  function normalizeTodo(t) {
    return {
      id: typeof t.id === 'string' && t.id ? t.id : uid(),
      text: String(t.text).slice(0, 120),
      time: typeof t.time === 'string' && /^\d{2}:\d{2}$/.test(t.time) ? t.time : '',
      due: typeof t.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : '',
      timeRaw: typeof t.timeRaw === 'string' ? t.timeRaw.slice(0, 60) : '',
      note: typeof t.note === 'string' ? t.note.slice(0, 2000) : '',
      done: !!t.done,
      updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : ''
    };
  }

  function validMemo(m) {
    return m && typeof m.key === 'string' && m.key;
  }

  function normalizeMemo(m) {
    return {
      key: String(m.key).slice(0, 120),
      content: typeof m.content === 'string' ? m.content : '',
      updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : ''
    };
  }

  var state = loadState();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* 저장 공간이 막힌 경우 조용히 넘어갑니다 */
    }
  }

  /* ── 엘리먼트 ────────────────────────────────────── */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var plan = $('#plan');
  var roomsEl = $('#rooms');
  var sergio = $('#sergio');
  var bubble = $('#bubble');
  var awayTag = $('#awayTag');
  var statusPill = $('#statusPill');
  var whereText = $('#whereText');
  var todoList = $('#todoList');
  var todoEmpty = $('#todoEmpty');
  var todoCounter = $('#todoCounter');
  var addForm = $('#addForm');
  var addText = $('#addText');
  var addTime = $('#addTime');
  var promptGrid = $('#promptGrid');
  var memo = $('#memo');
  var memoSave = $('#memoSave');
  var toastEl = $('#toast');
  var themeToggle = $('#themeToggle');

  var bubbleTimer = null;
  var walkTimer = null;
  var saveTimer = null;
  var saveFlashTimer = null;

  /* ── 테마 ────────────────────────────────────────── */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0f0c1b' : '#7c5cff');
    themeToggle.setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
    themeToggle.querySelector('.ico').textContent = theme === 'dark' ? '☀' : '◐';
  }

  themeToggle.addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    save();
  });

  /* ── 세르지오 이동 ───────────────────────────────── */
  function placeCharacter(roomKey, animate) {
    var roomEl = roomsEl.querySelector('[data-room="' + roomKey + '"]');
    if (!roomEl) return null;

    if (!animate) sergio.classList.add('no-anim');
    var planRect = plan.getBoundingClientRect();
    var rect = roomEl.getBoundingClientRect();
    var narrow = window.innerWidth <= 640;
    var x = rect.right - planRect.left - (narrow ? 24 : 28);
    var y = rect.bottom - planRect.top - (narrow ? 14 : 18);
    sergio.style.left = x + 'px';
    sergio.style.top = y + 'px';
    if (!animate) {
      void sergio.offsetWidth; /* 레이아웃 강제 반영 */
      sergio.classList.remove('no-anim');
    }
    sergio.classList.add('is-placed');
    return { x: x, y: y, planW: planRect.width };
  }

  function showBubble(text, anchor) {
    if (!anchor) return;
    bubble.textContent = text;
    bubble.hidden = false;
    bubble.classList.remove('below');

    var w = bubble.offsetWidth || 200;
    var h = bubble.offsetHeight || 44;
    var half = Math.max(w / 2 + 6, 60);
    var bx = Math.min(Math.max(anchor.x, half), Math.max(half, anchor.planW - half));
    bubble.style.left = bx + 'px';

    var tail = Math.min(Math.max(anchor.x - bx + w / 2, 16), Math.max(16, w - 16));
    bubble.style.setProperty('--tail', tail + 'px');

    var bottomY = anchor.y - 40;
    if (bottomY - h < 6) {
      bubble.classList.add('below');
      bubble.style.top = (anchor.y + 26) + 'px';
    } else {
      bubble.style.top = bottomY + 'px';
    }

    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { bubble.hidden = true; }, 5200);
  }

  function walkTo(roomKey, message) {
    var room = ROOMS[roomKey];
    if (!room) return;

    state.room = roomKey;
    save();

    $$('.room').forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-room') === roomKey);
    });
    whereText.textContent = room.name;

    sergio.classList.add('is-walking');
    if (walkTimer) clearTimeout(walkTimer);
    walkTimer = setTimeout(function () { sergio.classList.remove('is-walking'); }, 900);

    var anchor = placeCharacter(roomKey, true);
    setTimeout(function () {
      showBubble(message || room.say(state), anchor || placeCharacter(roomKey, false));
    }, 260);
  }

  roomsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.room');
    if (!btn) return;
    var key = btn.getAttribute('data-room');
    if (!ROOMS[key]) return;
    state.status = ROOMS[key].status;
    save();
    applyStatusUI(state.status);
    walkTo(key);
  });

  /* 방 메타(남은 할 일 수 등) 갱신 */
  function renderRoomMeta() {
    Object.keys(ROOMS).forEach(function (key) {
      var el = roomsEl.querySelector('[data-meta="' + key + '"]');
      if (el) el.textContent = ROOMS[key].meta(state);
    });
  }

  /* ── 상태 프리셋 ─────────────────────────────────── */
  function applyStatusUI(status) {
    if (!STATUS[status]) status = 'idle';

    $$('[data-status]').forEach(function (btn) {
      if (btn.tagName === 'BUTTON') {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-status') === status));
      }
    });

    statusPill.textContent = STATUS[status].label;
    statusPill.setAttribute('data-status', status);
    sergio.classList.toggle('is-away', status === 'away');
    awayTag.hidden = status !== 'away';
  }

  function setStatus(status) {
    if (!STATUS[status]) status = 'idle';
    state.status = status;
    save();
    applyStatusUI(status);

    if (status === 'focus') {
      walkTo('work', '집중 모드로 들어갑니다. 방해는 잠시 꺼 둘게요.');
    } else if (status === 'rest') {
      walkTo('lounge', '휴식 모드예요. 잠깐 쉬고 다시 시작해요.');
    } else if (status === 'away') {
      showBubble('외근 중이에요. 돌아오면 바로 정리해 드릴게요.', placeCharacter(state.room, false));
    } else {
      showBubble('대기 중이에요. 필요한 일을 말씀해 주세요.', placeCharacter(state.room, false));
    }
  }

  $$('[data-status]').forEach(function (btn) {
    if (btn.tagName === 'BUTTON') {
      btn.addEventListener('click', function () { setStatus(btn.getAttribute('data-status')); });
    }
  });

  /* ── 할 일 목록 ──────────────────────────────────── */
  function formatTime(hhmm) {
    if (!hhmm) return '';
    var parts = hhmm.split(':');
    var h = parseInt(parts[0], 10);
    var m = parts[1];
    var ampm = h < 12 ? '오전' : '오후';
    var hh = h % 12 === 0 ? 12 : h % 12;
    return ampm + ' ' + hh + ':' + m;
  }

  function formatDue(due) {
    if (!due) return '';
    var p = due.split('-');
    if (p.length !== 3) return due;
    var now = new Date();
    if (parseInt(p[0], 10) === now.getFullYear()) return parseInt(p[1], 10) + '/' + parseInt(p[2], 10);
    return p[0].slice(2) + '.' + p[1] + '.' + p[2];
  }

  function renderTodos() {
    todoList.innerHTML = '';

    state.todos.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'todo' + (item.done ? ' done' : '');
      li.dataset.id = item.id;

      var check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'todo-check';
      check.checked = item.done;
      check.setAttribute('aria-label', item.text + (item.done ? ' 완료 취소' : ' 완료 표시'));

      var main = document.createElement('div');
      main.className = 'todo-main';
      var text = document.createElement('span');
      text.className = 'todo-text';
      if (item.due) {
        var due = document.createElement('span');
        due.className = 'todo-time todo-due';
        due.textContent = formatDue(item.due);
        text.appendChild(due);
      }
      if (item.time) {
        var time = document.createElement('span');
        time.className = 'todo-time';
        time.textContent = formatTime(item.time);
        text.appendChild(time);
      }
      text.appendChild(document.createTextNode(item.text));
      main.appendChild(text);
      if (item.note) {
        var note = document.createElement('p');
        note.className = 'todo-note';
        note.textContent = item.note;
        main.appendChild(note);
      }

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'todo-del';
      del.setAttribute('aria-label', item.text + ' 삭제');
      del.innerHTML = '&times;';

      li.appendChild(check);
      li.appendChild(main);
      li.appendChild(del);
      todoList.appendChild(li);
    });

    var total = state.todos.length;
    var done = state.todos.filter(function (t) { return t.done; }).length;
    todoCounter.textContent = done + ' / ' + total;
    todoEmpty.hidden = total > 0;

    renderRoomMeta();
  }

  addForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = addText.value.trim();
    if (!text) { addText.focus(); return; }
    var timeVal = /^\d{2}:\d{2}$/.test(addTime.value) ? addTime.value : '';
    state.todos.push({
      id: uid(), text: text, time: timeVal, due: '', timeRaw: '', note: '', done: false, updatedAt: nowIso()
    });
    addText.value = '';
    addTime.value = '';
    save();
    renderTodos();
    addText.focus();
  });

  todoList.addEventListener('click', function (e) {
    var li = e.target.closest('.todo');
    if (!li) return;
    var item = state.todos.filter(function (t) { return t.id === li.dataset.id; })[0];
    if (!item) return;

    if (e.target.classList.contains('todo-check')) {
      item.done = e.target.checked;
      item.updatedAt = nowIso();
      save();
      renderTodos();
    } else if (e.target.closest('.todo-del')) {
      state.todos = state.todos.filter(function (t) { return t.id !== item.id; });
      state.deletedIds = (state.deletedIds || []).concat(item.id).slice(-200);
      save();
      renderTodos();
    }
  });

  /* ── 빠른 요청 ───────────────────────────────────── */
  PROMPTS.forEach(function (p) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'prompt';
    btn.dataset.text = p.text;

    var ico = document.createElement('span');
    ico.className = 'p-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.textContent = p.icon;

    var label = document.createElement('span');
    label.className = 'p-label';
    label.textContent = p.text;

    var copy = document.createElement('span');
    copy.className = 'p-copy';
    copy.setAttribute('aria-hidden', 'true');
    copy.textContent = '복사';

    btn.appendChild(ico);
    btn.appendChild(label);
    btn.appendChild(copy);
    promptGrid.appendChild(btn);
  });

  promptGrid.addEventListener('click', function (e) {
    var btn = e.target.closest('.prompt');
    if (!btn) return;
    var text = btn.dataset.text;
    copyText(text).then(function (ok) {
      if (ok) {
        toast('복사했어요 · 피클 채팅에 붙여넣으세요');
      } else {
        toast('복사가 막혀 있어요. 문장을 길게 눌러 복사해 주세요');
      }
    });
  });

  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(legacyCopy(text)); });
        return;
      }
      resolve(legacyCopy(text));
    });
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* ── 메모장 ──────────────────────────────────────── */
  memo.value = state.memo;

  memo.addEventListener('input', function () {
    state.memo = memo.value;
    state.memoUpdatedAt = nowIso();
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      save();
      memoSave.textContent = '저장됨';
      memoSave.classList.add('on');
      if (saveFlashTimer) clearTimeout(saveFlashTimer);
      saveFlashTimer = setTimeout(function () { memoSave.classList.remove('on'); }, 1400);
    }, 500);
  });

  /* ── 화면 전환 (비서실 / 다이어리 북) ─────────────── */
  var viewEls = { office: $('#viewOffice'), diary: $('#viewDiary') };
  var viewBtns = $$('.viewtab');

  function setView(name, remember) {
    if (!viewEls[name]) name = 'office';

    Object.keys(viewEls).forEach(function (key) {
      if (viewEls[key]) viewEls[key].hidden = key !== name;
    });

    viewBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-view') === name;
      if (on) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (window.PickleDiary) {
      if (name === 'diary') window.PickleDiary.show();
      else window.PickleDiary.hide();
    }

    if (name === 'office') placeCharacter(state.room, false);

    if (remember && history.replaceState) {
      try { history.replaceState(null, '', name === 'diary' ? '#diary' : '#office'); } catch (e) {}
    }
  }

  viewBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { setView(btn.getAttribute('data-view'), true); });
  });

  window.addEventListener('hashchange', function () {
    setView(location.hash === '#diary' ? 'diary' : 'office', false);
  });

  /* ── 백업 / 초기화 ───────────────────────────────── */
  function stamp() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  }

  $('#exportBtn').addEventListener('click', function () {
    var payload = JSON.stringify({
      app: 'pickle-office',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state,
      diary: window.PickleDiary ? window.PickleDiary.getStore() : null
    }, null, 2);

    var blob = new Blob([payload], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pickle-office-backup-' + stamp() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('백업 파일을 내려받았어요');
  });

  var importFile = $('#importFile');
  $('#importBtn').addEventListener('click', function () { importFile.click(); });

  importFile.addEventListener('change', function () {
    var file = importFile.files && importFile.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var data = parsed && parsed.data ? parsed.data : parsed;
        if (!data || !Array.isArray(data.todos)) throw new Error('bad file');
        var diaryBackup = parsed && parsed.diary ? parsed.diary : (data && data.diary ? data.diary : null);
        if (!confirm('백업 파일의 내용으로 지금 데이터를 바꿀까요?' + (diaryBackup ? ' 다이어리 북 기록도 함께 바뀝니다.' : ''))) return;
        state = {
          todos: data.todos.filter(validTodo).map(normalizeTodo),
          memo: typeof data.memo === 'string' ? data.memo : '',
          memoUpdatedAt: typeof data.memoUpdatedAt === 'string' ? data.memoUpdatedAt : '',
          syncedMemos: Array.isArray(data.syncedMemos) ? data.syncedMemos.filter(validMemo).map(normalizeMemo) : [],
          deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds.filter(isId).slice(-200) : [],
          theme: data.theme === 'dark' ? 'dark' : 'light',
          status: STATUS[data.status] ? data.status : 'idle',
          room: ROOMS[data.room] ? data.room : 'work'
        };
        save();
        memo.value = state.memo;
        if (diaryBackup && window.PickleDiary) window.PickleDiary.applyImport(diaryBackup);
        applyTheme(state.theme);
        renderTodos();
        renderSync();
        setStatus(state.status);
        placeCharacter(state.room, false);
        toast('백업을 불러왔어요');
      } catch (err) {
        toast('이 파일은 백업 파일이 아니에요');
      } finally {
        importFile.value = '';
      }
    };
    reader.readAsText(file);
  });

  $('#resetBtn').addEventListener('click', function () {
    if (!confirm('비서실의 일정·할 일·메모·설정을 모두 지우고 처음 상태로 되돌릴까요? 다이어리 북 기록은 그대로 둡니다. 되돌릴 수 없어요.')) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state = defaultState();
    state.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    memo.value = '';
    save();
    renderTodos();
    applyTheme(state.theme);
    setStatus('idle');
    placeCharacter(state.room, false);
    renderSync();
    toast('처음 상태로 되돌렸어요');
  });

  /* ── 구글 시트 동기화 ────────────────────────────── */
  var SYNC_KEY = 'pickleOffice.sync.v1';
  var Core = window.PickleSync || null;
  var SAMPLE_TEXTS = ['오늘 일정 브리핑 확인하기', '물 2L 마시기'];

  var syncBtn = $('#syncBtn');
  var syncDot = $('#syncDot');
  var syncModal = $('#syncModal');
  var syncUrl = $('#syncUrl');
  var syncStatusEl = $('#syncStatus');
  var syncResult = $('#syncResult');
  var setupCode = $('#setupCode');
  var syncBusy = false;
  var syncCfg = loadSync();

  function loadSync() {
    var base = { url: '', lastSync: '', lastResult: '' };
    try {
      var raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      return {
        url: Core ? Core.normalizeUrl(saved.url) : '',
        lastSync: typeof saved.lastSync === 'string' ? saved.lastSync : '',
        lastResult: typeof saved.lastResult === 'string' ? saved.lastResult : ''
      };
    } catch (e) {
      return base;
    }
  }

  function saveSync() {
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(syncCfg)); } catch (e) {}
  }

  function syncStatusText() {
    if (!syncCfg.url) return '아직 연결되지 않았어요 · 아래 설정 방법을 따라 하면 3분이면 돼요';
    var when = Core ? Core.formatStamp(syncCfg.lastSync) : '';
    return when ? '연결됨 · 마지막 동기화 ' + when : '연결됨 · 아직 동기화한 적은 없어요';
  }

  function setSyncResult(text, bad) {
    if (!syncResult) return;
    syncResult.textContent = text || '';
    syncResult.className = 'sync-result' + (bad ? ' bad' : '');
  }

  function renderSync() {
    if (syncDot) syncDot.hidden = !syncCfg.url;
    if (syncStatusEl) syncStatusEl.textContent = syncStatusText();
    if (syncUrl && document.activeElement !== syncUrl) syncUrl.value = syncCfg.url;
    renderSheetMemos();
  }

  function openSyncModal() {
    if (!syncModal) return;
    syncModal.hidden = false;
    document.body.classList.add('modal-open');
    if (setupCode && !setupCode.textContent) setupCode.textContent = window.PICKLE_SETUP_CODE || '';
    if (!syncCfg.url) {
      var setup = $('#syncSetup');
      if (setup) setup.open = true;
    }
    renderSync();
    setSyncResult(syncCfg.lastResult ? '최근 기록 · ' + syncCfg.lastResult : '');
  }

  function closeSyncModal() {
    if (!syncModal || syncModal.hidden) return;
    syncModal.hidden = true;
    document.body.classList.remove('modal-open');
    if (syncBtn) syncBtn.focus();
  }

  if (syncBtn) syncBtn.addEventListener('click', openSyncModal);
  if ($('#syncClose')) $('#syncClose').addEventListener('click', closeSyncModal);
  if (syncModal) {
    syncModal.addEventListener('click', function (e) {
      if (e.target === syncModal) closeSyncModal();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSyncModal();
  });

  if ($('#codeCopy')) {
    $('#codeCopy').addEventListener('click', function () {
      var code = setupCode ? setupCode.textContent : '';
      copyText(code).then(function (ok) {
        toast(ok ? 'Apps Script 코드를 복사했어요' : '복사가 막혀 있어요. 코드를 길게 눌러 복사해 주세요');
      });
    });
  }

  if ($('#syncSave')) {
    $('#syncSave').addEventListener('click', function () {
      var u = Core ? Core.normalizeUrl(syncUrl ? syncUrl.value : '') : '';
      if (!u) {
        setSyncResult('https:// 로 시작하는 웹 앱 주소를 넣어 주세요', true);
        if (syncUrl) syncUrl.focus();
        return;
      }
      syncCfg.url = u;
      saveSync();
      renderSync();
      var hint = Core.looksLikeAppsScript(u)
        ? '주소를 저장했어요. 이제 “지금 동기화”를 눌러 보세요.'
        : '주소를 저장했어요. Apps Script 배포 주소(…/exec)가 맞는지 한 번 확인해 주세요.';
      setSyncResult(hint);
      toast(hint);
    });
  }

  if ($('#syncForget')) {
    $('#syncForget').addEventListener('click', function () {
      if (!syncCfg.url) { setSyncResult('연결된 주소가 없어요', true); return; }
      if (!confirm('이 브라우저에서 시트 연결을 해제할까요? 구글 시트 자체는 그대로 남습니다.')) return;
      syncCfg = { url: '', lastSync: '', lastResult: '' };
      saveSync();
      state.syncedMemos = [];
      save();
      setSyncResult('연결을 해제했어요');
      renderSync();
    });
  }

  if ($('#syncNow')) $('#syncNow').addEventListener('click', function () { runSync('now'); });
  if ($('#syncPull')) $('#syncPull').addEventListener('click', function () { runSync('pull'); });
  if ($('#syncPush')) $('#syncPush').addEventListener('click', function () { runSync('push'); });
  if ($('#sheetMemoSync')) {
    $('#sheetMemoSync').addEventListener('click', function () {
      if (!syncCfg.url) { openSyncModal(); return; }
      runSync('pull');
    });
  }

  function requireConnection() {
    if (!syncCfg.url) {
      var setup = $('#syncSetup');
      if (setup) setup.open = true;
      setSyncResult('먼저 웹 앱 주소를 저장해 주세요 (아래 설정 방법 참고)', true);
      return false;
    }
    return true;
  }

  /* Apps Script 웹 앱은 CORS 사전 요청을 받지 못하므로 GET 으로만 주고받고,
     fetch 가 막히면 JSONP 로 한 번 더 시도합니다. */
  function requestJson(url) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        jsonp(url).then(resolve, function () { reject(new Error('시간이 초과됐어요')); });
      }, 15000);

      function done(ok, val) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (ok) resolve(val);
        else reject(val);
      }

      function fallback() {
        jsonp(url).then(function (v) { done(true, v); }, function (e) { done(false, e); });
      }

      if (!window.fetch) { fallback(); return; }

      fetch(url, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.text();
      }).then(function (text) {
        done(true, text);
      }).catch(function () {
        fallback();
      });
    });
  }

  function jsonp(url) {
    return new Promise(function (resolve, reject) {
      var name = '__pickleSyncCb' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
      var script = document.createElement('script');
      var timer = setTimeout(function () { cleanup(); reject(new Error('연결할 수 없어요')); }, 15000);

      function cleanup() {
        clearTimeout(timer);
        try { delete window[name]; } catch (e) { window[name] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[name] = function (data) {
        cleanup();
        resolve(typeof data === 'string' ? data : JSON.stringify(data));
      };
      script.onerror = function () { cleanup(); reject(new Error('연결할 수 없어요')); };
      script.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'callback=' + name;
      document.body.appendChild(script);
    });
  }

  function pullOnce() {
    return requestJson(Core.buildUrl(syncCfg.url, 'pull')).then(function (raw) {
      var env = Core.parseEnvelope(raw);
      if (!env.ok) throw new Error(env.error);

      var remoteAll = (env.envelope.todos || []).map(Core.remoteTodo).filter(Boolean);
      var remote = remoteAll.filter(function (t) { return !isDiaryRow(t); });
      var merged = Core.mergeTodos(state.todos, remote, state.deletedIds);
      var memoPick = Core.pickMemos(env.envelope.memos, state.memo, state.memoUpdatedAt);
      var otherMemos = memoPick.others.filter(function (m) { return !isDiaryMemoKey(m.key); });
      var diaryGot = applyDiaryRemote({ rows: remoteAll, memos: env.envelope.memos });

      state.todos = merged.todos;
      state.syncedMemos = otherMemos;
      state.memo = memoPick.memo;
      state.memoUpdatedAt = memoPick.memoUpdatedAt;
      memo.value = state.memo;
      save();
      renderTodos();

      return {
        added: merged.added,
        updated: merged.updated,
        memos: otherMemos.length,
        diaryDays: diaryGot.days || 0,
        diaryItems: diaryGot.items || 0
      };
    });
  }

  /* ── 다이어리 북 ↔ 시트 ────────────────────────────
     다이어리 일정·할 일은 시트 '할 일' 탭에 dg-/dv- 아이디로,
     습관·본문은 '메모' 탭에 '습관 날짜'·'다이어리 날짜' 행으로 오갑니다. */
  function isDiaryRow(t) {
    return !!(window.PickleDiaryCore && window.PickleDiaryCore.isDiaryRow(t));
  }

  /* 다이어리를 실어 나르는 메모 행은 '시트 메모' 목록에 보이지 않게 합니다 */
  function isDiaryMemoKey(key) {
    var D = window.PickleDiaryCore;
    if (!D) return false;
    var k = String(key || '');
    return k.indexOf(D.HABIT_MEMO) === 0 || k.indexOf(D.DIARY_MEMO) === 0;
  }

  function applyDiaryRemote(pack) {
    if (!window.PickleDiary) return { items: 0, memos: 0, days: 0 };
    try {
      return window.PickleDiary.applyRemote(pack.rows, pack.memos);
    } catch (e) {
      return { items: 0, memos: 0, days: 0 }; /* 다이어리 오류로 비서실 동기화를 막지 않습니다 */
    }
  }

  /* 주소 길이(약 7,500자) 안에 들어오도록 다이어리는 최근 7일 → 3일 → 1일 → 0일 순으로 줄입니다. */
  var DIARY_WINDOWS = [7, 3, 1, 0];

  function buildPush(now) {
    var list = state.todos.filter(function (t) {
      return SAMPLE_TEXTS.indexOf(t.text) < 0 || !!t.updatedAt;
    });
    var officeRows = Core.pushTodos(list, now, state.deletedIds);
    var officeMemos = Core.pushMemos(state.memo, now);

    if (!window.PickleDiary) {
      return { payload: { todos: officeRows, memos: officeMemos }, diaryDays: 0 };
    }

    for (var i = 0; i < DIARY_WINDOWS.length; i++) {
      var diary = window.PickleDiary.pushPayload(DIARY_WINDOWS[i]);
      var payload = {
        todos: officeRows.concat(diary.rows || []),
        memos: officeMemos.concat(diary.memos || [])
      };
      var url = Core.buildUrl(syncCfg.url, 'push', payload);
      if (url.length <= 7500) {
        return { payload: payload, diaryDays: diary.days || 0, diaryRows: (diary.rows || []).length };
      }
    }

    throw new Error('한 번에 보낼 수 있는 양을 넘었어요. 퀵 메모장을 조금 줄여 주세요.');
  }

  function pushOnce() {
    var now = nowIso();
    var built;
    try {
      built = buildPush(now);
    } catch (err) {
      return Promise.reject(err);
    }

    return requestJson(Core.buildUrl(syncCfg.url, 'push', built.payload)).then(function (raw) {
      var env = Core.parseEnvelope(raw);
      if (!env.ok) throw new Error(env.error);
      return {
        todos: Number(env.envelope.writtenTodos) || 0,
        memos: Number(env.envelope.writtenMemos) || 0,
        diaryDays: built.diaryDays || 0
      };
    });
  }

  function diaryNote(r) {
    if (!r || !r.diaryDays) return '';
    return ' · 다이어리 ' + r.diaryDays + '일' + (r.diaryItems ? ' ' + r.diaryItems + '건' : '');
  }

  function friendlyError(err) {    var msg = err && err.message ? String(err.message) : '알 수 없는 오류';
    if (/Failed to fetch|NetworkError|Load failed|연결할 수 없|시간이 초과/i.test(msg)) {
      return '시트에 연결하지 못했어요. 주소가 맞는지, 배포 액세스가 “모든 사용자”인지 확인해 주세요.';
    }
    if (/한 번에 보낼 수 있는 양/.test(msg)) return msg;
    return '동기화 실패 · ' + msg;
  }

  function runSync(kind) {
    if (!Core) { setSyncResult('동기화 모듈을 불러오지 못했어요', true); return; }
    if (syncBusy) return;
    if (!requireConnection()) return;

    syncBusy = true;
    setSyncResult('시트와 이야기하는 중…');

    var job;
    if (kind === 'pull') {
      job = pullOnce().then(function (r) {
        return '시트에서 받았어요 · 새 할 일 ' + r.added + '개, 갱신 ' + r.updated + '개, 메모 ' + r.memos + '개' + diaryNote(r);
      });
    } else if (kind === 'push') {
      job = pushOnce().then(function (r) {
        return '시트로 보냈어요 · 할 일 ' + r.todos + '개' + (r.memos ? ', 메모 ' + r.memos + '개' : '') +
          (r.diaryDays ? ', 다이어리 ' + r.diaryDays + '일' : '');
      });
    } else {
      job = pullOnce().then(function (r) {
        var got = '받음 · 새 ' + r.added + ' / 갱신 ' + r.updated + ' / 메모 ' + r.memos + diaryNote(r);
        return pushOnce().then(function (p) {
          return '동기화 완료 · ' + got + ' | 보냄 · 할 일 ' + p.todos + '개' +
            (p.memos ? ', 메모 ' + p.memos + '개' : '') +
            (p.diaryDays ? ', 다이어리 ' + p.diaryDays + '일' : '');
        });
      });
    }

    job.then(function (msg) {
      syncCfg.lastSync = nowIso();
      syncCfg.lastResult = msg + ' · ' + Core.formatStamp(syncCfg.lastSync);
      saveSync();
      setSyncResult(msg);
      toast(msg);
      renderSync();
    }).catch(function (err) {
      var text = friendlyError(err);
      setSyncResult(text, true);
      syncCfg.lastResult = text;
      saveSync();
      toast(text);
    }).then(function () {
      syncBusy = false;
    });
  }

  function renderSheetMemos() {
    var panel = $('#sheetMemoPanel');
    var list = $('#sheetMemoList');
    if (!panel || !list) return;

    var memos = state.syncedMemos || [];
    list.innerHTML = '';
    if (!memos.length) { panel.hidden = true; return; }

    panel.hidden = false;
    var sub = $('#sheetMemoSub');
    if (sub) {
      var when = Core ? Core.formatStamp(syncCfg.lastSync) : '';
      sub.textContent = memos.length + '개' + (when ? ' · ' + when + ' 불러옴' : ' · 시트에서 불러온 메모');
    }

    memos.forEach(function (m) {
      var card = document.createElement('article');
      card.className = 'sheet-memo';

      var head = document.createElement('div');
      head.className = 'sheet-memo-head';

      var key = document.createElement('h3');
      key.textContent = m.key;

      var copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn-ghost';
      copy.textContent = '복사';
      copy.addEventListener('click', function () {
        copyText(m.content).then(function (ok) {
          toast(ok ? '메모를 복사했어요' : '복사가 막혀 있어요. 길게 눌러 복사해 주세요');
        });
      });

      head.appendChild(key);
      head.appendChild(copy);

      var body = document.createElement('div');
      body.className = 'sheet-memo-body';
      body.textContent = m.content;

      card.appendChild(head);
      card.appendChild(body);
      list.appendChild(card);
    });
  }

  /* ── 토스트 ──────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  /* ── 날짜 · 눈 깜빡임 · 리사이즈 ─────────────────── */
  function renderToday() {
    var el = $('#todayLabel');
    if (!el) return;
    try {
      el.textContent = new Intl.DateTimeFormat('ko-KR', {
        year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
      }).format(new Date());
    } catch (e) {
      el.textContent = new Date().toDateString();
    }
  }

  function blinkLoop() {
    var wait = 2400 + Math.random() * 3600;
    setTimeout(function () {
      if (document.visibilityState === 'visible') {
        sergio.classList.add('is-blinking');
        setTimeout(function () { sergio.classList.remove('is-blinking'); }, 520);
      }
      blinkLoop();
    }, wait);
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { placeCharacter(state.room, false); }, 120);
  });

  /* ── 시작 ────────────────────────────────────────── */
  var startRoomEl = roomsEl.querySelector('[data-room="' + state.room + '"]');
  if (startRoomEl) startRoomEl.classList.add('is-active');
  if (ROOMS[state.room]) whereText.textContent = ROOMS[state.room].name;

  applyTheme(state.theme);
  renderToday();
  renderTodos();
  renderSync();
  setStatus(state.status);
  placeCharacter(state.room, false);
  setView(location.hash === '#diary' ? 'diary' : 'office', false);
  if (!viewEls.office.hidden && (state.status === 'idle' || state.status === 'focus' || state.status === 'rest')) {
    setTimeout(function () {
      showBubble(STATUS[state.status].greeting || ROOMS[state.room].say(state),
        placeCharacter(state.room, false));
    }, 900);
  }
  blinkLoop();

  /* 첫 탭에서 걷기 애니메이션이 자연스럽도록 초기 위치를 한 번 더 잡습니다 */
  window.addEventListener('load', function () { placeCharacter(state.room, false); });

  /* ── 서비스 워커 (오프라인 지원) ─────────────────── */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
