/* ── 피클 비서실 · 구글 시트 동기화 코어 ────────────────
   순수 함수만 모아 둔 파일입니다. (DOM·네트워크 없음)
   브라우저에서는 window.PickleSync, Node 에서는 module.exports 로 씁니다. */

(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PickleSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* 퀵 메모장이 시트의 어느 key 로 오가는지 */
  var MEMO_SELF_KEY = '비서실 메모';

  function trim(v) {
    return typeof v === 'string' ? v.replace(/^\s+|\s+$/g, '') : '';
  }

  function asText(v) {
    if (v === null || v === undefined) return '';
    return String(v);
  }

  function asBool(v) {
    if (v === true) return true;
    if (v === false) return false;
    var s = trim(asText(v)).toUpperCase();
    return s === 'TRUE' || s === '1' || s === 'Y' || s === '예' || s === '완료';
  }

  function hash(text) {
    var h = 5381;
    var s = asText(text);
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /* 웹 앱 주소는 http(s) 절대 주소만 받습니다 */
  function normalizeUrl(v) {
    var u = trim(asText(v));
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) return '';
    if (/\s/.test(u)) return '';
    if (u.length > 2000) return '';
    return u;
  }

  function looksLikeAppsScript(url) {
    var u = normalizeUrl(url);
    if (!u) return false;
    return /^https:\/\/script\.google\.com\//i.test(u) || /^https:\/\/script\.googleusercontent\.com\//i.test(u);
  }

  /* 시트의 time 칸은 '2026-12-31', '2026-12-31 09:05', '09:05' 같은 자유 문자열입니다 */
  function splitWhen(v) {
    var s = trim(asText(v));
    if (!s) return { due: '', time: '', raw: '' };

    var m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/);
    if (m) {
      var due = m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
      var time = m[4] ? pad2(m[4]) + ':' + m[5] : '';
      return { due: due, time: time, raw: '' };
    }
    if (/^\d{1,2}:\d{2}$/.test(s)) {
      var parts = s.split(':');
      return { due: '', time: pad2(parts[0]) + ':' + parts[1], raw: '' };
    }
    return { due: '', time: '', raw: s };
  }

  function pad2(n) {
    var s = asText(n);
    return s.length === 1 ? '0' + s : s;
  }

  /* 화면 항목 → 시트 time 칸 */
  function joinWhen(todo) {
    if (!todo) return '';
    if (todo.timeRaw) return todo.timeRaw;
    var due = trim(asText(todo.due));
    var time = trim(asText(todo.time));
    if (due && time) return due + ' ' + time;
    return due || time;
  }

  /* 시트 한 줄 → 화면 항목 */
  function remoteTodo(row) {
    if (!row || typeof row !== 'object') return null;
    var title = trim(asText(row.title));
    if (!title) return null;
    var when = splitWhen(row.time);
    var id = trim(asText(row.id));
    if (!id) id = 'row-' + hash(title + '|' + asText(row.time));
    return {
      id: id.slice(0, 80),
      text: title.slice(0, 120),
      time: when.time,
      due: when.due,
      timeRaw: when.raw,
      note: asText(row.note),
      done: asBool(row.done),
      updatedAt: trim(asText(row.updated_at))
    };
  }

  /* 화면 항목 → 시트 한 줄 (보내기) */
  function pushTodos(localTodos, nowIso, deletedIds) {
    var gone = {};
    (deletedIds || []).forEach(function (id) { gone[id] = true; });

    var rows = [];
    (localTodos || []).forEach(function (t) {
      if (!t || !t.id || gone[t.id]) return;
      if (!trim(asText(t.text))) return;
      rows.push({
        id: t.id,
        title: t.text,
        time: joinWhen(t),
        done: !!t.done,
        note: asText(t.note),
        updated_at: trim(asText(t.updatedAt)) || nowIso
      });
    });
    return rows;
  }

  function remoteMemos(list) {
    var out = [];
    (list || []).forEach(function (m) {
      if (!m || typeof m !== 'object') return;
      var key = trim(asText(m.key));
      if (!key) return;
      out.push({ key: key.slice(0, 120), content: asText(m.content), updatedAt: trim(asText(m.updated_at)) });
    });
    return out;
  }

  function pushMemos(localMemo, nowIso) {
    var content = asText(localMemo);
    if (!trim(content)) return []; /* 빈 메모로 시트를 지우지 않습니다 */
    return [{ key: MEMO_SELF_KEY, content: content, updated_at: nowIso }];
  }

  function isNewer(a, b) {
    if (!b) return true;   /* 이쪽 기록이 없으면 시트 쪽을 받아들입니다 */
    if (!a) return false;
    return a > b;          /* ISO 8601 문자열은 사전순 비교가 곧 시간순 비교 */
  }

  /* 시트 할 일을 화면 목록에 합칩니다. 같은 id 는 더 최신 쪽이 이깁니다. */
  function mergeTodos(localTodos, remoteTodos, deletedIds) {
    var out = (localTodos || []).slice();
    var byId = {};
    out.forEach(function (t) { if (t && t.id) byId[t.id] = t; });

    var gone = {};
    (deletedIds || []).forEach(function (id) { gone[id] = true; });

    var added = 0;
    var updated = 0;
    (remoteTodos || []).forEach(function (r) {
      if (!r || !r.id || gone[r.id]) return;
      var cur = byId[r.id];
      if (!cur) {
        out.push(r);
        byId[r.id] = r;
        added++;
        return;
      }
      if (isNewer(r.updatedAt, cur.updatedAt)) {
        cur.text = r.text;
        cur.time = r.time;
        cur.due = r.due;
        cur.timeRaw = r.timeRaw;
        cur.note = r.note;
        cur.done = r.done;
        cur.updatedAt = r.updatedAt || cur.updatedAt || '';
        updated++;
      }
    });

    return { todos: out, added: added, updated: updated };
  }

  /* 시트 메모에서 퀵 메모장(key='비서실 메모')과 나머지 메모를 나눕니다 */
  function pickMemos(remoteList, localMemo, localMemoUpdatedAt) {
    var self = null;
    var others = [];

    remoteMemos(remoteList).forEach(function (m) {
      if (m.key === MEMO_SELF_KEY) {
        if (!self || isNewer(m.updatedAt, self.updatedAt)) self = m;
      } else {
        others.push(m);
      }
    });

    var memo = asText(localMemo);
    var updatedAt = trim(asText(localMemoUpdatedAt));

    if (self && trim(self.content) && (!trim(memo) || isNewer(self.updatedAt, updatedAt))) {
      memo = self.content;
      updatedAt = self.updatedAt || updatedAt;
    }

    return { memo: memo, memoUpdatedAt: updatedAt, others: others };
  }

  /* 웹 앱 주소 만들기 (GET 전용 — CORS 사전 요청이 필요 없습니다) */
  function buildUrl(baseUrl, action, payload) {
    var u = normalizeUrl(baseUrl);
    if (!u) return '';
    var sep = u.indexOf('?') >= 0 ? '&' : '?';
    var url = u + sep + 'action=' + encodeURIComponent(action || 'pull');
    if (payload) url += '&payload=' + encodeURIComponent(JSON.stringify(payload));
    return url;
  }

  /* 응답 본문(문자열 또는 객체) → { ok, envelope } / { ok:false, error } */
  function parseEnvelope(data) {
    var obj = data;
    if (typeof data === 'string') {
      var text = data.replace(/^\uFEFF/, '');
      if (!trim(text)) return { ok: false, error: '시트에서 빈 응답이 왔어요' };
      try {
        obj = JSON.parse(text);
      } catch (e) {
        return { ok: false, error: '응답을 이해할 수 없어요 (배포 주소를 확인해 주세요)' };
      }
    }
    if (!obj || typeof obj !== 'object') return { ok: false, error: '응답이 비어 있어요' };
    if (obj.ok === false) {
      return { ok: false, error: trim(asText(obj.error)) || '시트 쪽에서 오류가 났어요' };
    }
    return { ok: true, envelope: obj };
  }

  /* 마지막 동기화 시각 표시용 */
  function formatStamp(iso) {
    var s = trim(asText(iso));
    if (!s) return '';
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('ko-KR', {
        month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
      }).format(d);
    } catch (e) {
      return d.toLocaleString();
    }
  }

  return {
    MEMO_SELF_KEY: MEMO_SELF_KEY,
    trim: trim,
    asText: asText,
    asBool: asBool,
    normalizeUrl: normalizeUrl,
    looksLikeAppsScript: looksLikeAppsScript,
    splitWhen: splitWhen,
    joinWhen: joinWhen,
    remoteTodo: remoteTodo,
    pushTodos: pushTodos,
    remoteMemos: remoteMemos,
    pushMemos: pushMemos,
    isNewer: isNewer,
    mergeTodos: mergeTodos,
    pickMemos: pickMemos,
    buildUrl: buildUrl,
    parseEnvelope: parseEnvelope,
    formatStamp: formatStamp
  };
});
