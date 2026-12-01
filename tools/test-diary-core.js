/* ── 다이어리 북 코어 테스트 (브라우저·quickjs 공용) ────
   tools/test-diary-core.html 에서 실행합니다.
   run(PickleDiaryCore, { test, eq, ok }) 형태로 부릅니다.      */

(function (root) {
  'use strict';

  function run(C, T) {
    var test = T.test, eq = T.eq, ok = T.ok;

    test('날짜 계산: 하루 이동과 한글 표기', function () {
      eq(C.shiftYmd('2026-12-01', 1), '2026-12-02');
      eq(C.shiftYmd('2026-12-01', -1), '2026-11-30');
      eq(C.shiftYmd('2026-12-31', 1), '2027-01-01');
      eq(C.shiftYmd('2028-02-28', 1), '2028-02-29');
      eq(C.dateLabel('2026-12-01'), { main: '2026년 12월 1일', weekday: '화요일', year: '2026' });
      eq(C.isYmd('2026-02-30'), false);
      eq(C.isYmd('2026-12-01'), true);
    });

    test('기본 저장소는 2026-12-01 아침 화면을 담는다', function () {
      var s = C.defaultStore();
      var e = s.entries[C.SEED_DATE];
      ok(!!e, '씨앗 날짜가 있어야 합니다');
      eq(e.events.length, 1);
      eq(e.todos.length, 4);
      eq(C.habitCount(e.habits), 0);
      ok(e.body.indexOf('여주 가남') >= 0, '브리핑 본문');
      ok(e.notes.indexOf('유기농업자재') >= 0, '메모');
    });

    test('씨앗에는 개인정보(전화번호·메일·계좌·운송장)가 없다', function () {
      var text = JSON.stringify(C.defaultStore());
      ok(!/\d{2,3}-\d{3,4}-\d{4}/.test(text), '전화번호 없음');
      ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(text), '이메일 없음');
      ok(!/\d{3,4}-\d{2,6}-\d{4,6}/.test(text), '계좌 없음');
      ok(text.indexOf('523517417452') < 0, '운송장 번호 없음');
    });

    test('<b> 태그는 글자가 아니라 굵게 그려진다', function () {
      eq(C.inlineHtml('<b>날씨</b> 나쁨'), '<b>날씨</b> 나쁨');
      eq(C.inlineHtml('**굵게**'), '<b>굵게</b>');
      eq(C.inlineHtml('줄<br>바꿈'), '줄<br>바꿈');
    });

    test('허용하지 않은 태그·속성은 글자로 남는다', function () {
      eq(C.inlineHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
      eq(C.inlineHtml('<b onclick="x">hi</b>'), '&lt;b onclick=&quot;x&quot;&gt;hi&lt;/b&gt;');
      eq(C.inlineHtml('a & b < c'), 'a &amp; b &lt; c');
    });

    test('본문 줄은 문단·불릿·빈 줄로 나뉜다', function () {
      var kinds = C.bodyLines('• 물\n\n보통 줄').map(function (l) { return l.kind; });
      eq(kinds, ['bullet', 'blank', 'para']);
      eq(C.bodyLines('• <b>날씨</b>')[0].html, '<b>날씨</b>');
    });

    test('습관 5개는 메모 한 줄씩으로 오간다', function () {
      var h = { water: true, sleep: false, stretch: true, read: false, homefood: true };
      var memo = C.habitsMemo('2026-12-01', h, '2026-12-01T01:00:00Z');
      eq(memo.key, '습관 2026-12-01');
      ok(memo.content.indexOf('💧 물 마시기 ✅') >= 0, '사람이 읽을 수 있어야 합니다');
      eq(C.parseHabitsMemo(memo.content), h);
      eq(C.parseHabitsMemo('관계없는 메모'), null);
      eq(C.parseHabitsMemo(''), null);
    });

    test('브리핑·로그·메모는 한 행으로 오간다', function () {
      var e = C.normalizeEntry('2026-12-02', {
        log: '로그', body: '본문\n둘째 줄', notes: '메모',
        logAt: '2026-12-02T01:00:00Z', bodyAt: '2026-12-02T02:00:00Z', notesAt: '2026-12-02T03:00:00Z'
      });
      var memo = C.entryMemo(e);
      eq(memo.key, '다이어리 2026-12-02');
      eq(memo.updated_at, '2026-12-02T03:00:00Z');
      var parsed = C.parseDiaryMemo(memo.content);
      eq([parsed.log, parsed.body, parsed.notes], ['로그', '본문\n둘째 줄', '메모']);
      eq(C.parseDiaryMemo('그냥 글'), null);
      eq(C.entryMemo(C.emptyEntry('2026-12-03')), null, '빈 날은 보내지 않습니다');
    });

    test('시트 행은 dg-/dv- 아이디로 다이어리 것임을 표시한다', function () {
      var row = C.rowFromItem('2026-12-01', 'todo', { id: 'abc', text: '할 일', done: true, updatedAt: 'x' });
      eq(row, { id: 'dg-abc', title: '할 일', time: '2026-12-01', done: true, note: '', updated_at: 'x' });
      eq(C.rowFromItem('2026-12-01', 'event', { id: 'e1', text: '일정' }).id, 'dv-e1');
      ok(C.isDiaryRow(row));
      eq(C.isDiaryRow({ id: 'tabc' }), false);
      eq(C.isDiaryRow(null), false);
      eq(C.itemDate({ id: 'dg-a', due: '2026-12-03' }), '2026-12-03');
      eq(C.itemDate({ id: 'dg-a', due: '', timeRaw: '2026-12-04 10:00' }), '2026-12-04');
      eq(C.itemDate({ id: 'dg-a', due: '', timeRaw: '' }), '');
    });

    test('보낸 다이어리를 빈 화면에서 받으면 그대로 살아난다', function () {
      var src = C.defaultStore();
      src.entries['2026-12-02'] = C.normalizeEntry('2026-12-02', {
        events: [{ id: 'e2', text: '내일 일정', updatedAt: '2026-12-02T00:00:00Z' }],
        todos: [{ id: 'x1', text: '내일 할 일', done: true, updatedAt: '2026-12-02T00:00:00Z' }],
        habits: { water: true, read: true },
        habitsAt: '2026-12-02T00:00:00Z',
        body: '내일 브리핑',
        bodyAt: '2026-12-02T00:00:00Z'
      });

      var pack = C.pushPayload(src, 7);
      ok(pack.rows.length >= 6, '할 일·일정 행');
      ok(pack.memos.length >= 3, '습관·본문 메모');
      eq(pack.days, 2);

      var dst = { version: 1, entries: {}, deletedIds: [] };
      var got = C.applyRemote(dst, pack.rows, pack.memos);
      ok(got.items > 0);
      eq(got.days, 2);
      eq(dst.entries['2026-12-02'].todos.length, 1);
      eq(dst.entries['2026-12-02'].todos[0].done, true);
      eq(dst.entries['2026-12-02'].events.length, 1);
      eq(dst.entries['2026-12-02'].habits.water, true);
      eq(dst.entries['2026-12-02'].habits.read, true);
      eq(dst.entries['2026-12-02'].body, '내일 브리핑');
      eq(dst.entries['2026-12-01'].todos.length, 4, '씨앗 날짜도 함께');
    });

    test('지운 항목은 시트에서 되살아나지 않는다', function () {
      var src = C.defaultStore();
      src.entries['2026-12-02'] = C.normalizeEntry('2026-12-02', {
        todos: [{ id: 'x1', text: '지울 일', updatedAt: '2026-12-02T00:00:00Z' }]
      });
      var pack = C.pushPayload(src, 7);
      var dst = { version: 1, entries: {}, deletedIds: ['x1'] };
      C.applyRemote(dst, pack.rows, pack.memos);
      eq((dst.entries['2026-12-02'] || { todos: [] }).todos.length, 0);
    });

    test('더 새로운 기록이 이긴다 (할 일·습관·본문)', function () {
      var src = C.defaultStore();
      src.entries['2026-12-02'] = C.normalizeEntry('2026-12-02', {
        todos: [{ id: 'x1', text: '시트 쪽', updatedAt: '2026-12-02T01:00:00Z' }],
        habits: { water: true }, habitsAt: '2026-12-02T01:00:00Z',
        body: '시트 쪽 본문', bodyAt: '2026-12-02T01:00:00Z'
      });
      var pack = C.pushPayload(src, 7);

      var newer = { version: 1, entries: { '2026-12-02': C.normalizeEntry('2026-12-02', {
        todos: [{ id: 'x1', text: '화면 쪽', updatedAt: '2026-12-05T00:00:00Z' }],
        habits: { sleep: true }, habitsAt: '2026-12-05T00:00:00Z',
        body: '화면 쪽 본문', bodyAt: '2026-12-05T00:00:00Z'
      }) }, deletedIds: [] };
      C.applyRemote(newer, pack.rows, pack.memos);
      eq(newer.entries['2026-12-02'].todos[0].text, '화면 쪽');
      eq(newer.entries['2026-12-02'].habits.water, false);
      eq(newer.entries['2026-12-02'].habits.sleep, true);
      eq(newer.entries['2026-12-02'].body, '화면 쪽 본문');
    });

    test('보낼 날짜 수를 줄이면 메모도 줄어든다', function () {
      var s = C.defaultStore();
      s.entries['2026-11-30'] = C.normalizeEntry('2026-11-30', {
        body: '어제 브리핑', bodyAt: '2026-11-30T00:00:00Z', habits: { water: true }, habitsAt: '2026-11-30T00:00:00Z'
      });
      eq(C.pushPayload(s, 0).memos.length, 0);
      eq(C.pushPayload(s, 1).days, 1);
      eq(C.pushPayload(s, 2).days, 2);
      ok(C.pushPayload(s, 2).memos.length > C.pushPayload(s, 1).memos.length);
    });

    test('저장소 정규화: 깨진 값은 버리고 빈 저장소는 씨앗', function () {
      var s = C.normalizeStore({ entries: { '2026-11-30': { todos: [{ text: 'a' }, { text: '' }] } }, deletedIds: ['z'] });
      eq(Object.keys(s.entries), ['2026-11-30']);
      eq(s.entries['2026-11-30'].todos.length, 1);
      eq(s.deletedIds, ['z']);
      eq(C.normalizeStore({ entries: {} }).entries[C.SEED_DATE].todos.length, 4);
      eq(C.normalizeStore(null).entries[C.SEED_DATE].todos.length, 4);
    });
  }

  if (typeof module === 'object' && module.exports) module.exports = run;
  else root.PickleDiaryTests = run;
})(typeof globalThis !== 'undefined' ? globalThis : this);
