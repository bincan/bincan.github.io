/* ── 피클 비서실 · 다이어리 북 코어 ──────────────────────
   순수 함수만 모아 둔 파일입니다. (DOM·네트워크 없음)
   브라우저에서는 window.PickleDiaryCore, Node 에서는 module.exports 로 씁니다. */

(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PickleDiaryCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* 하루 5가지 습관 — 순서를 바꾸면 기존 기록과 어긋나므로 뒤에만 덧붙입니다. */
  var HABITS = [
    { id: 'water', emoji: '💧', label: '물 마시기' },
    { id: 'sleep', emoji: '🌙', label: '일찍 자기 / 취침 루틴' },
    { id: 'stretch', emoji: '🏃', label: '스트레칭·걷기·운동하기' },
    { id: 'read', emoji: '📖', label: '독서·공부 10~20분' },
    { id: 'homefood', emoji: '🥗', label: '집밥·식단 챙기기' }
  ];

  var DIARY_MEMO = '다이어리 ';
  var HABIT_MEMO = '습관 ';
  var TODO_PREFIX = 'dg-';
  var EVENT_PREFIX = 'dv-';
  var SEED_DATE = '2026-12-01';
  var WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

  /* 첫 화면에 보이는 2026-12-01 아침 브리핑 (개인정보 없이) */
  var SEED_BODY = [
    '🌤️ 오늘 아침 브리핑 (2026-12-01 화)',
    '• <b>날씨</b> — 여주 가남 맑음, 최저 2°C / 최고 13°C. 미세먼지 <b>나쁨</b>(PM10 97·PM2.5 63㎍/㎥) — 외출 시 마스크 챙기기',
    '• <b>오늘 시작</b> — SFLEX 홈페이지 제작 기간 (12/1~12/20)',
    '• <b>오늘 시작</b> — 여주시 2027년 새해농업인 실용교육 (12/1~15, 10개 읍·면 순회) — 가남읍 날짜는 시 홈페이지 접속 불가로 미확인',
    '• <b>내일(12/2 수) 10:00</b> — 위즈팜 미팅 · 홍대 사무실 (여주 07:30 출발 권장)',
    '• <b>진행 건</b> — 디컴 영상 수정안 컨펌 확인 / 건훈아크릴 견적 후속 / 12월 마감 유기농업자재 지원 확인',
    '• <b>메일</b> — 개인 미회신 메일 없음 (기관·자동 알림만)'
  ].join('\n');

  /* ── 날짜 ─────────────────────────────────────────── */
  function pad2(n) {
    var s = String(n);
    return s.length < 2 ? '0' + s : s;
  }

  function ymd(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function isYmd(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !!parseYmd(s);
  }

  function parseYmd(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return null;
    if (d.getFullYear() !== Number(p[0]) || d.getMonth() !== Number(p[1]) - 1 || d.getDate() !== Number(p[2])) return null;
    return d;
  }

  function shiftYmd(s, days) {
    var d = parseYmd(s) || new Date();
    d.setDate(d.getDate() + Number(days || 0));
    return ymd(d);
  }

  function dateLabel(s) {
    var d = parseYmd(s);
    if (!d) return { main: String(s || ''), weekday: '', year: '' };
    return {
      main: d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일',
      weekday: WEEKDAYS[d.getDay()],
      year: String(d.getFullYear())
    };
  }

  function uid() {
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ── 값 다듬기 ────────────────────────────────────── */
  function str(v) {
    return typeof v === 'string' ? v : '';
  }

  function trim(v) {
    return String(v === null || v === undefined ? '' : v).replace(/^\s+|\s+$/g, '');
  }

  function isNewer(a, b) {
    if (!b) return true;
    if (!a) return false;
    return a > b;
  }

  function emptyHabits() {
    var o = {};
    HABITS.forEach(function (h) { o[h.id] = false; });
    return o;
  }

  function normalizeHabits(raw) {
    var o = emptyHabits();
    if (raw && typeof raw === 'object') {
      HABITS.forEach(function (h) { o[h.id] = raw[h.id] === true; });
    }
    return o;
  }

  function habitCount(habits) {
    var n = 0;
    HABITS.forEach(function (h) { if (habits && habits[h.id]) n++; });
    return n;
  }

  function hasHabits(habits) {
    return habitCount(habits) > 0;
  }

  /* ── 항목 정규화 ──────────────────────────────────── */
  function normalizeItem(raw, kind) {
    if (!raw || typeof raw !== 'object') return null;
    var text = trim(str(raw.text));
    if (!text) return null;
    return {
      id: trim(str(raw.id)) || uid(),
      text: text.slice(0, 200),
      done: kind === 'todo' ? raw.done === true : false,
      updatedAt: trim(str(raw.updatedAt))
    };
  }

  function itemList(v, kind) {
    var out = [];
    if (Array.isArray(v)) {
      v.forEach(function (x) {
        var n = normalizeItem(x, kind);
        if (n) out.push(n);
      });
    }
    return out.slice(0, 60);
  }

  function normalizeEntry(date, raw) {
    var d = isYmd(date) ? date : ymd(new Date());
    raw = raw && typeof raw === 'object' ? raw : {};
    return {
      date: d,
      events: itemList(raw.events, 'event'),
      todos: itemList(raw.todos, 'todo'),
      log: str(raw.log).slice(0, 4000),
      body: str(raw.body).slice(0, 8000),
      notes: str(raw.notes).slice(0, 4000),
      habits: normalizeHabits(raw.habits),
      logAt: trim(str(raw.logAt)),
      bodyAt: trim(str(raw.bodyAt)),
      notesAt: trim(str(raw.notesAt)),
      habitsAt: trim(str(raw.habitsAt)),
      textAt: trim(str(raw.textAt))
    };
  }

  function emptyEntry(date) {
    return normalizeEntry(date, {});
  }

  function seedEntry() {
    return normalizeEntry(SEED_DATE, {
      events: [
        { id: 'e-sflex', text: '[SFLEX] 홈페이지 제작 기간' }
      ],
      todos: [
        { id: 't-sflex', text: 'SFLEX 홈페이지 시작' },
        { id: 't-wizfarm', text: '내일(12/2) 10:00 위즈팜 미팅 (홍대) 준비' },
        { id: 't-comp', text: '디컴 영상 수정안 컨펌 확인 · 건훈아크릴 견적 후속' },
        { id: 't-farm', text: '12월 마감 유기농업자재 지원 확인' }
      ],
      body: SEED_BODY,
      notes: '🌱 2027 유기농업자재 지원 조건 및 서류 (12/31 마감)'
    });
  }

  function defaultStore() {
    var s = { version: 1, entries: {}, deletedIds: [] };
    s.entries[SEED_DATE] = seedEntry();
    return s;
  }

  function normalizeStore(raw) {
    if (!raw || typeof raw !== 'object') return defaultStore();
    var out = { version: 1, entries: {}, deletedIds: [] };
    var entries = raw.entries && typeof raw.entries === 'object' ? raw.entries : {};
    Object.keys(entries).forEach(function (k) {
      if (isYmd(k)) out.entries[k] = normalizeEntry(k, entries[k]);
    });
    if (Array.isArray(raw.deletedIds)) {
      out.deletedIds = raw.deletedIds.filter(function (v) {
        return typeof v === 'string' && v.length > 0;
      }).slice(-400);
    }
    if (!Object.keys(out.entries).length) return defaultStore();
    return out;
  }

  function getEntry(store, date) {
    if (!store.entries[date]) store.entries[date] = emptyEntry(date);
    return store.entries[date];
  }

  function entryIsEmpty(entry) {
    return !entry.events.length && !entry.todos.length &&
      !trim(entry.log) && !trim(entry.body) && !trim(entry.notes) &&
      !trim(entry.habitsAt);
  }

  /* ── 화면용 HTML (허용한 태그만 되살립니다) ──────────
     노션·클로드에서 온 <b>날씨</b> 같은 태그가 글자로 보이지 않게
     먼저 전부 이스케이프한 뒤, 허용 태그만 다시 태그로 바꿉니다. */
  function escapeHtml(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function inlineHtml(text) {
    var src = escapeHtml(text);
    src = src.replace(/&lt;br\s*\/?\s*&gt;/gi, '<br>');

    /* 굵게·기울임 같은 허용 태그만 짝이 맞을 때 되살립니다.
       속성이 붙은 태그나 짝이 없는 닫는 태그는 글자 그대로 남깁니다. */
    var out = '';
    var stack = [];
    var re = /&lt;(\/?)(b|strong|i|em|u|mark)&gt;/gi;
    var last = 0;
    var m;
    while ((m = re.exec(src)) !== null) {
      out += src.slice(last, m.index);
      last = re.lastIndex;
      var tag = String(m[2]).toLowerCase();
      if (!m[1]) {
        stack.push(tag);
        out += '<' + tag + '>';
      } else if (stack.length && stack[stack.length - 1] === tag) {
        stack.pop();
        out += '</' + tag + '>';
      } else {
        out += m[0];
      }
    }
    out += src.slice(last);

    out = out.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
    return out;
  }

  function bodyLines(text) {
    var lines = String(text === null || text === undefined ? '' : text).split(/\r?\n/);
    return lines.map(function (line) {
      var t = trim(line);
      if (!t) return { kind: 'blank', html: '' };
      if (/^[•·‣▪-]\s+/.test(t)) {
        return { kind: 'bullet', html: inlineHtml(t.replace(/^[•·‣▪-]\s+/, '')) };
      }
      return { kind: 'para', html: inlineHtml(t) };
    });
  }

  /* ── 시트 주고받기: 할 일 탭 ──────────────────────── */
  function rowFromItem(date, kind, item) {
    return {
      id: (kind === 'event' ? EVENT_PREFIX : TODO_PREFIX) + item.id,
      title: item.text,
      time: date,
      done: kind === 'todo' ? !!item.done : false,
      note: '',
      updated_at: str(item.updatedAt)
    };
  }

  function isDiaryRow(row) {
    var id = row && row.id ? String(row.id) : '';
    return id.indexOf(TODO_PREFIX) === 0 || id.indexOf(EVENT_PREFIX) === 0;
  }

  function plainId(id) {
    var s = String(id || '');
    if (s.indexOf(TODO_PREFIX) === 0) return s.slice(TODO_PREFIX.length);
    if (s.indexOf(EVENT_PREFIX) === 0) return s.slice(EVENT_PREFIX.length);
    return s;
  }

  function itemDate(row) {
    if (!row) return '';
    if (isYmd(row.due)) return row.due;
    var raw = trim(str(row.timeRaw));
    var m = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) {
      var d = m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
      if (isYmd(d)) return d;
    }
    /* 시트 행을 그대로 받은 경우(time 칸에 날짜)도 읽습니다 */
    var t = trim(str(row.time));
    var m2 = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m2) {
      var d2 = m2[1] + '-' + pad2(m2[2]) + '-' + pad2(m2[3]);
      if (isYmd(d2)) return d2;
    }
    return '';
  }

  /* ── 시트 주고받기: 메모 탭 ───────────────────────── */
  function habitsMemo(date, habits, at) {
    var lines = HABITS.map(function (h) {
      return h.emoji + ' ' + h.label + ' ' + (habits && habits[h.id] ? '✅' : '⬜');
    });
    return { key: HABIT_MEMO + date, content: lines.join('\n'), updated_at: str(at) };
  }

  function parseHabitsMemo(content) {
    var text = String(content || '');
    if (!text) return null;
    var found = false;
    var out = emptyHabits();
    HABITS.forEach(function (h) {
      var re = new RegExp(h.emoji + '\\s*' + h.label.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '\\s*(\\S+)?');
      var m = text.match(re);
      if (m) {
        found = true;
        out[h.id] = (m[1] || '').indexOf('✅') >= 0;
      }
    });
    return found ? out : null;
  }

  function entryTextContent(entry) {
    return [
      '--- LOG ---', str(entry.log),
      '--- BODY ---', str(entry.body),
      '--- NOTES ---', str(entry.notes)
    ].join('\n');
  }

  function entryMemo(entry) {
    if (!trim(entry.log) && !trim(entry.body) && !trim(entry.notes)) return null;
    var at = [entry.logAt, entry.bodyAt, entry.notesAt, entry.textAt].sort().pop() || '';
    return { key: DIARY_MEMO + entry.date, content: entryTextContent(entry), updated_at: at };
  }

  function parseDiaryMemo(content) {
    var text = String(content || '');
    if (!text) return null;
    var out = { log: '', body: '', notes: '', any: false };
    var cur = '';
    var buf = {};
    text.split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^\s*---\s*(LOG|BODY|NOTES)\s*---\s*$/);
      if (m) {
        if (cur) buf[cur] = buf[cur] || [];
        cur = m[1].toLowerCase();
        buf[cur] = [];
        out.any = true;
        return;
      }
      if (cur) buf[cur].push(line);
    });
    ['log', 'body', 'notes'].forEach(function (k) {
      if (buf[k]) out[k] = trim(buf[k].join('\n'));
    });
    return out.any ? out : null;
  }

  /* ── 시트로 보내기 ────────────────────────────────── */
  function pushPayload(store, maxDays) {
    var dates = Object.keys(store.entries || {}).sort().reverse();
    var rows = [];
    var memos = [];
    var days = 0;

    dates.forEach(function (date) {
      var e = store.entries[date];
      if (!e) return;
      e.events.forEach(function (it) { rows.push(rowFromItem(date, 'event', it)); });
      e.todos.forEach(function (it) { rows.push(rowFromItem(date, 'todo', it)); });
    });

    var limit = Math.max(0, Number(maxDays) || 0);
    dates.slice(0, limit).forEach(function (date) {
      var e = store.entries[date];
      if (!e || entryIsEmpty(e)) return;
      if (hasHabits(e.habits) || trim(e.habitsAt)) {
        memos.push(habitsMemo(date, e.habits, e.habitsAt));
      }
      var textMemo = entryMemo(e);
      if (textMemo) memos.push(textMemo);
      days++;
    });

    return { rows: rows, memos: memos, days: days };
  }

  /* ── 시트에서 받기 ────────────────────────────────── */
  function applyRemote(store, rows, memos) {
    var counts = { items: 0, days: 0, memos: 0 };
    var touched = {};

    (rows || []).forEach(function (row) {
      if (!row || !row.id) return;
      var id = String(row.id);
      var kind = id.indexOf(EVENT_PREFIX) === 0 ? 'event' : (id.indexOf(TODO_PREFIX) === 0 ? 'todo' : '');
      if (!kind) return;
      var date = itemDate(row);
      if (!date) return;

      var key = plainId(id);
      if (!key || (store.deletedIds || []).indexOf(key) >= 0) return;

      var text = trim(str(row.text || row.title));
      if (!text) return;

      var entry = getEntry(store, date);
      var list = kind === 'event' ? entry.events : entry.todos;
      var local = null;
      list.forEach(function (it) { if (it.id === key) local = it; });

      var at = trim(str(row.updatedAt));
      if (!local) {
        list.push({ id: key, text: text.slice(0, 200), done: kind === 'todo' && row.done === true, updatedAt: at });
        counts.items++;
        touched[date] = true;
      } else if (isNewer(at, local.updatedAt)) {
        local.text = text.slice(0, 200);
        if (kind === 'todo') local.done = row.done === true;
        local.updatedAt = at || local.updatedAt || '';
        counts.items++;
        touched[date] = true;
      }
    });

    (memos || []).forEach(function (memo) {
      if (!memo || typeof memo.key !== 'string') return;
      var at = trim(str(memo.updated_at));

      if (memo.key.indexOf(HABIT_MEMO) === 0) {
        var hd = trim(memo.key.slice(HABIT_MEMO.length));
        if (!isYmd(hd)) return;
        var parsedHabits = parseHabitsMemo(memo.content);
        if (!parsedHabits) return;
        var he = getEntry(store, hd);
        if (isNewer(at, he.habitsAt)) {
          he.habits = parsedHabits;
          he.habitsAt = at || he.habitsAt || '';
          counts.memos++;
          touched[hd] = true;
        }
        return;
      }

      if (memo.key.indexOf(DIARY_MEMO) === 0) {
        var dd = trim(memo.key.slice(DIARY_MEMO.length));
        if (!isYmd(dd)) return;
        var parsed = parseDiaryMemo(memo.content);
        if (!parsed) return;
        var de = getEntry(store, dd);
        var changed = false;
        if (parsed.log && isNewer(at, de.logAt)) { de.log = parsed.log.slice(0, 4000); de.logAt = at; changed = true; }
        if (parsed.body && isNewer(at, de.bodyAt)) { de.body = parsed.body.slice(0, 8000); de.bodyAt = at; changed = true; }
        if (parsed.notes && isNewer(at, de.notesAt)) { de.notes = parsed.notes.slice(0, 4000); de.notesAt = at; changed = true; }
        if (changed) { de.textAt = at || de.textAt || ''; counts.memos++; touched[dd] = true; }
      }
    });

    counts.days = Object.keys(touched).length;
    return counts;
  }

  return {
    HABITS: HABITS,
    SEED_DATE: SEED_DATE,
    DIARY_MEMO: DIARY_MEMO,
    HABIT_MEMO: HABIT_MEMO,
    TODO_PREFIX: TODO_PREFIX,
    EVENT_PREFIX: EVENT_PREFIX,
    pad2: pad2,
    ymd: ymd,
    isYmd: isYmd,
    parseYmd: parseYmd,
    shiftYmd: shiftYmd,
    dateLabel: dateLabel,
    uid: uid,
    str: str,
    trim: trim,
    isNewer: isNewer,
    emptyHabits: emptyHabits,
    normalizeHabits: normalizeHabits,
    habitCount: habitCount,
    hasHabits: hasHabits,
    normalizeEntry: normalizeEntry,
    emptyEntry: emptyEntry,
    seedEntry: seedEntry,
    defaultStore: defaultStore,
    normalizeStore: normalizeStore,
    getEntry: getEntry,
    entryIsEmpty: entryIsEmpty,
    escapeHtml: escapeHtml,
    inlineHtml: inlineHtml,
    bodyLines: bodyLines,
    rowFromItem: rowFromItem,
    isDiaryRow: isDiaryRow,
    itemDate: itemDate,
    habitsMemo: habitsMemo,
    parseHabitsMemo: parseHabitsMemo,
    entryTextContent: entryTextContent,
    entryMemo: entryMemo,
    parseDiaryMemo: parseDiaryMemo,
    pushPayload: pushPayload,
    applyRemote: applyRemote
  };
});
