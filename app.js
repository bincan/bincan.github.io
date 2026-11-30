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

  function defaultState() {
    return {
      todos: [
        { id: uid(), text: '오늘 일정 브리핑 확인하기', time: '', done: false },
        { id: uid(), text: '물 2L 마시기', time: '', done: false }
      ],
      memo: '',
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
        theme: saved.theme === 'dark' ? 'dark' : 'light',
        status: STATUS[saved.status] ? saved.status : 'idle',
        room: ROOMS[saved.room] ? saved.room : 'work'
      };
    } catch (e) {
      return base;
    }
  }

  function validTodo(t) {
    return t && typeof t.text === 'string';
  }

  function normalizeTodo(t) {
    return {
      id: typeof t.id === 'string' && t.id ? t.id : uid(),
      text: String(t.text).slice(0, 120),
      time: typeof t.time === 'string' && /^\d{2}:\d{2}$/.test(t.time) ? t.time : '',
      done: !!t.done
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

    var aboveTop = anchor.y - 40 - h;
    if (aboveTop < 6) {
      bubble.classList.add('below');
      bubble.style.top = (anchor.y + 26) + 'px';
    } else {
      bubble.style.top = aboveTop + 'px';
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
      if (item.time) {
        var time = document.createElement('span');
        time.className = 'todo-time';
        time.textContent = formatTime(item.time);
        text.appendChild(time);
      }
      text.appendChild(document.createTextNode(item.text));
      main.appendChild(text);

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
    state.todos.push({ id: uid(), text: text, time: timeVal, done: false });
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
      save();
      renderTodos();
    } else if (e.target.closest('.todo-del')) {
      state.todos = state.todos.filter(function (t) { return t.id !== item.id; });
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
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      save();
      memoSave.textContent = '저장됨';
      memoSave.classList.add('on');
      if (saveFlashTimer) clearTimeout(saveFlashTimer);
      saveFlashTimer = setTimeout(function () { memoSave.classList.remove('on'); }, 1400);
    }, 500);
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
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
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
        if (!confirm('백업 파일의 내용으로 지금 데이터를 바꿀까요?')) return;
        state = {
          todos: data.todos.filter(validTodo).map(normalizeTodo),
          memo: typeof data.memo === 'string' ? data.memo : '',
          theme: data.theme === 'dark' ? 'dark' : 'light',
          status: STATUS[data.status] ? data.status : 'idle',
          room: ROOMS[data.room] ? data.room : 'work'
        };
        save();
        memo.value = state.memo;
        applyTheme(state.theme);
        renderTodos();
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
    if (!confirm('일정·할 일·메모·설정을 모두 지우고 처음 상태로 되돌릴까요? 되돌릴 수 없어요.')) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state = defaultState();
    state.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    memo.value = '';
    save();
    renderTodos();
    applyTheme(state.theme);
    setStatus('idle');
    placeCharacter(state.room, false);
    toast('처음 상태로 되돌렸어요');
  });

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
  setStatus(state.status);
  placeCharacter(state.room, false);
  if (state.status === 'idle' || state.status === 'focus' || state.status === 'rest') {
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
