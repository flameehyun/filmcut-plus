// 과제 5 고정 검사 T05-K01~K10. 작업 전에 고정한 검사이므로 AI A·B 모두 이 파일을 고치지 않는다.
// 구현 방식(함수 이름·id)이 아니라 사용자가 보는 것으로 확인한다:
//   - 템플릿 탭의 버튼 글자, 파일 선택 창(가로챔), 내려받아진 파일(가로챔), 템플릿 패널에 보이는 글자
// 기존 기능 창구 중 과제 3 때부터 있던 SC.app.loadFile·createTemplate만 준비 단계에 쓴다.
(async function () {
  'use strict';
  var NS = 'safecaption.test.';
  var LABEL = '사진 여러 장에';   // 고정: 한국어 버튼 글자
  var STOP = '멈추기';            // 고정: 한국어 멈추기 버튼 글자
  var host = document.getElementById('results'), rows = [], pass = 0, fail = 0;
  var list = document.createElement('ol'); list.className = 'results'; host.appendChild(list);

  function report(id, name, ok, info) {
    var li = document.createElement('li'); li.className = ok ? 'pass' : 'fail';
    var tag = document.createElement('span'); tag.className = 'id'; tag.textContent = id; li.appendChild(tag);
    li.appendChild(document.createTextNode((ok ? 'PASS · ' : 'FAIL · ') + name));
    if (info) { var s = document.createElement('small'); s.textContent = info; li.appendChild(s); }
    list.appendChild(li);
    rows.push({ id: id, name: name, ok: ok, info: info || '' });
    if (ok) pass++; else fail++;
  }
  async function test(id, name, fn) {
    try {
      var r = await fn();
      if (r === true) report(id, name, true, '');
      else if (r && typeof r === 'object' && 'ok' in r) report(id, name, !!r.ok, r.info);
      else report(id, name, false, String(r));
    } catch (e) { report(id, name, false, '오류: ' + (e && e.message)); }
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (Date.now() - t < (ms || 5000)) { var v = fn(); if (v) return v; await wait(50); } return null; }
  function clearTestStorage() {
    Object.keys(localStorage).filter(function (k) { return k.indexOf(NS) === 0; }).forEach(function (k) { localStorage.removeItem(k); });
  }

  /* ---------- 검사용 사진 (이 페이지가 직접 그림) ---------- */
  function canvasOf(w, h, hue) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d'); x.fillStyle = 'hsl(' + hue + ',60%,60%)'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#222'; x.fillRect(w * 0.2, h * 0.5, w * 0.3, h * 0.3); return c;
  }
  function blobOf(c, type) { return new Promise(function (r) { c.toBlob(r, type, 0.92); }); }
  async function photo(name, type, w, h, hue) { return new File([await blobOf(canvasOf(w || 400, h || 300, hue || 200), type)], name, { type: type }); }
  var GIF = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), function (ch) { return ch.charCodeAt(0); });

  /* ---------- 편집기 띄우기와 가로채기 ---------- */
  var frame = document.getElementById('appFrame'), w = null, d = null;
  var picked = null, downloads = [], appErrors = [];
  function openApp() {
    return new Promise(function (res) {
      frame.onload = function () {
        w = frame.contentWindow; d = w.document;
        // 파일 선택 창 대신: 눌린 file 입력칸을 기억만 한다
        var inClick = w.HTMLInputElement.prototype.click;
        w.HTMLInputElement.prototype.click = function () { if (this.type === 'file') { picked = this; return; } return inClick.call(this); };
        w.HTMLInputElement.prototype.showPicker = function () { if (this.type === 'file') picked = this; };
        // 내려받기 대신: 이름과 파일 내용을 모은다
        var aClick = w.HTMLAnchorElement.prototype.click;
        w.HTMLAnchorElement.prototype.click = function () {
          if (this.hasAttribute('download')) {
            var rec = { name: this.download, href: this.href, blob: null };
            rec.ready = fetch(this.href).then(function (r) { return r.blob(); }).then(function (b) { rec.blob = b; }, function () {});
            downloads.push(rec); return;
          }
          return aClick.call(this);
        };
        w.addEventListener('error', function (e) { appErrors.push(String(e.message)); });
        w.addEventListener('unhandledrejection', function (e) { appErrors.push(String(e.reason && e.reason.message || e.reason)); });
        res();
      };
      frame.src = 'index.html?test&r=' + Date.now();
    });
  }
  function visible(el) { return !!el && el.getClientRects().length > 0 && !el.closest('[hidden]'); }
  function pane() { return d.getElementById('pane-template'); }
  function openTemplateTab() { d.getElementById('tab-template').click(); }
  function batchButtons() {
    return Array.prototype.filter.call(d.querySelectorAll('#tplList button'), function (b) { return b.textContent.trim() === LABEL; });
  }
  function stopButton() {
    return Array.prototype.find.call(pane().querySelectorAll('button'), function (b) { return b.textContent.trim() === STOP && visible(b) && !b.disabled; }) || null;
  }
  function resultRows() {
    return Array.prototype.filter.call(pane().querySelectorAll('li'), function (li) { return !li.closest('#tplList') && visible(li); });
  }
  function paneText() { return pane().innerText || pane().textContent; }
  function setFiles(input, files) {
    var dt = new w.DataTransfer();
    files.forEach(function (f) { dt.items.add(f); });
    input.files = dt.files;
    input.dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  // 사용자처럼: 템플릿 항목의 "사진 여러 장에"를 누르고 → 사진을 고르고 → 끝날 때까지 화면을 지켜본다
  async function runBatch(files, onText, btnIndex) {
    openTemplateTab();
    downloads = []; picked = null;
    var btn = btnIndex != null ? d.querySelectorAll('#tplList li')[0].querySelectorAll('button')[btnIndex] : batchButtons()[0];
    if (!btn) throw new Error('"' + LABEL + '" 버튼이 없음');
    btn.click();
    var input = await until(function () { return picked; }, 2000);
    if (!input) throw new Error('버튼을 눌러도 파일 선택 창이 열리지 않음');
    var texts = [], last = Date.now(), started = Date.now();
    var mo = new w.MutationObserver(function () { var t = paneText(); if (texts[texts.length - 1] !== t) { texts.push(t); last = Date.now(); if (onText) onText(t); } });
    mo.observe(pane(), { subtree: true, childList: true, characterData: true, attributes: true });
    setFiles(input, files);
    // 화면이 1.5초 동안 바뀌지 않고 멈추기 버튼이 없으면 끝난 것으로 본다 (최대 120초)
    await until(function () { return Date.now() - last > 1500 && !stopButton() && Date.now() - started > 800; }, 120000);
    mo.disconnect();
    await Promise.all(downloads.map(function (x) { return x.ready; }));
    return { texts: texts, input: input, downloads: downloads.slice(), rows: resultRows(), text: paneText() };
  }
  function progressSeen(texts) {
    var seen = [];
    // 진행 문구는 "n / 전체"처럼 빗금 양쪽에 띄어쓰기가 있다 (템플릿 날짜 "12/11"과 구별)
    texts.forEach(function (t) { var re = /(\d+)\s+\/\s+(\d+)(?!\d)/g, m; while ((m = re.exec(t))) if (seen[seen.length - 1] !== m[1] + '/' + m[2]) seen.push(m[1] + '/' + m[2]); });
    return seen;
  }
  function setFormat(fmt) { var r = d.querySelector('input[name="format"][value="' + fmt + '"]'); r.click(); r.dispatchEvent(new w.Event('change', { bubbles: true })); }
  function names(dl) { return dl.map(function (x) { return x.name; }); }

  /* ---------- 준비 ---------- */
  clearTestStorage();
  var P = {
    a: await photo('photo.png', 'image/png', 400, 300, 200),
    b: await photo('beach.png', 'image/png', 400, 300, 40),
    c: await photo('shot.jpg', 'image/jpeg', 400, 300, 120),
    dup: await photo('photo.jpg', 'image/jpeg', 400, 300, 300),
    gif: new File([GIF], 'anim.gif', { type: 'image/gif' }),
    empty: new File([], 'empty.png', { type: 'image/png' })
  };
  await openApp();
  await w.SC.app.loadFile(P.a);
  var made = w.SC.app.createTemplate('일괄 검사');
  if (!made || !made.ok) report('준비', '템플릿 만들기', false, '템플릿을 만들지 못해 검사를 진행할 수 없음');

  /* ---------- 고정 검사 10개 ---------- */
  await test('T05-K01', '템플릿 항목마다 "사진 여러 장에" 버튼이 있고, 기존 버튼 순서(첫째 불러오기·둘째 수정·마지막 지우기)는 그대로다', async function () {
    openTemplateTab();
    var li = d.querySelector('#tplList li'); if (!li) return '템플릿 항목이 없음';
    var bs = Array.prototype.map.call(li.querySelectorAll('button'), function (b) { return b.textContent.trim(); });
    var has = bs.indexOf(LABEL) >= 0 && visible(batchButtons()[0]);
    var order = bs[0] === '불러오기' && bs[1] === '수정' && bs[bs.length - 1] === '지우기';
    return { ok: has && order, info: '버튼: ' + bs.join(' · ') };
  });

  await test('T05-K02', '저장 형식 JPEG + PNG 2장·JPEG 1장 → 파일 3개, 모두 filmcut_<이름>.jpg, 내용도 JPEG', async function () {
    setFormat('jpeg');
    var r = await runBatch([P.a, P.b, P.c]);
    setFormat('png');
    var ns = names(r.downloads);
    var okNames = ns.length === 3 && ns.every(function (n) { return /^filmcut_.+\.jpg$/.test(n); }) &&
      ns.indexOf('filmcut_photo.jpg') >= 0 && ns.indexOf('filmcut_beach.jpg') >= 0 && ns.indexOf('filmcut_shot.jpg') >= 0;
    var okType = r.downloads.every(function (x) { return x.blob && x.blob.type === 'image/jpeg' && x.blob.size > 0; });
    var accept = (r.input.accept || '').toLowerCase();
    var okInput = r.input.multiple && /png/.test(accept) && /jpe?g/.test(accept);
    return { ok: okNames && okType && okInput, info: '내려받은 파일: ' + ns.join(', ') + ' · 형식 ' + r.downloads.map(function (x) { return x.blob && x.blob.type; }).join(',') + ' · 여러 장 선택 ' + r.input.multiple + ' · accept "' + accept + '"' };
  });

  await test('T05-K03', '이름이 겹치는 photo.png·photo.jpg (PNG 저장) → filmcut_photo.png, filmcut_photo_2.png', async function () {
    var r = await runBatch([P.a, P.dup]);
    var ns = names(r.downloads);
    return { ok: ns.length === 2 && ns[0] === 'filmcut_photo.png' && ns[1] === 'filmcut_photo_2.png', info: '내려받은 파일: ' + ns.join(', ') };
  });

  await test('T05-K04', '사진 3장 진행 중 "n / 3" 문구와 멈추기 버튼이 보이고, 진행 문구가 3 / 3까지 간 뒤 멈추기 버튼이 사라진다', async function () {
    var stopSeen = false;
    var r = await runBatch([P.a, P.b, P.c], function () { if (stopButton()) stopSeen = true; });
    var seen = progressSeen(r.texts);
    var ok = seen.indexOf('3/3') >= 0 && stopSeen && !stopButton() && r.downloads.length === 3;
    return { ok: ok, info: '본 진행 문구: ' + (seen.join(' → ') || '없음') + ' · 진행 중 멈추기 버튼 ' + stopSeen + ' · 끝난 뒤 멈추기 버튼 ' + !!stopButton() };
  });

  await test('T05-K05', '사진 3장 진행 중 첫 장이 끝난 뒤 멈추기 → 만든 파일 3개 미만, "멈췄" 문구', async function () {
    var clicked = false;
    var r = await runBatch([P.a, P.b, P.c], function (t) {
      if (!clicked && /(^|\D)1\s+\/\s+3(?!\d)/.test(t)) { var s = stopButton(); if (s) { s.click(); clicked = true; } }
    });
    var ok = clicked && r.downloads.length < 3 && /멈췄/.test(r.text);
    return { ok: ok, info: '멈추기 누름 ' + clicked + ' · 만든 파일 ' + r.downloads.length + '개 · 멈췄 문구 ' + /멈췄/.test(r.text) };
  });

  await test('T05-K06', 'PNG·GIF·JPEG → 결과 목록 3줄, GIF 줄에 원래 이름과 형식 거부 이유("지원하지 않아요")', async function () {
    var r = await runBatch([P.a, P.gif, P.c]);
    var gifRow = r.rows.find(function (li) { return /anim\.gif/.test(li.textContent); });
    var ok = r.rows.length === 3 && !!gifRow && /지원하지 않아요/.test(gifRow.textContent) && r.downloads.length === 2;
    return { ok: ok, info: '목록 ' + r.rows.length + '줄 · 만든 파일 ' + r.downloads.length + '개 · GIF 줄: ' + (gifRow ? gifRow.textContent.trim().slice(0, 80) : '없음') };
  });

  await test('T05-K07', '(경계값) 사진 31장 → 30장 만들고 31번째는 "30장" 제한 이유로 건너뜀', async function () {
    var files = [];
    for (var i = 1; i <= 31; i++) files.push(await photo('p' + i + '.png', 'image/png', 160, 120, i * 11));
    var r = await runBatch(files);
    var last = r.rows.find(function (li) { return /p31\.png/.test(li.textContent) && !/filmcut_p31/.test(li.textContent); });
    var ok = r.downloads.length === 30 && names(r.downloads).indexOf('filmcut_p31.png') < 0 && !!last && /30/.test(last.textContent);
    return { ok: ok, info: '만든 파일 ' + r.downloads.length + '개 · 31번째 줄: ' + (last ? last.textContent.trim().slice(0, 80) : '없음') };
  });

  await test('T05-K08', '(경계값) 0바이트 파일 + 정상 PNG → 0바이트는 "빈 파일" 이유로 건너뛰고 PNG는 만들어진다', async function () {
    var r = await runBatch([P.empty, P.b]);
    var row = r.rows.find(function (li) { return /empty\.png/.test(li.textContent); });
    var ok = !!row && /빈 파일/.test(row.textContent) && names(r.downloads).join() === 'filmcut_beach.png';
    return { ok: ok, info: '만든 파일: ' + (names(r.downloads).join(', ') || '없음') + ' · 빈 파일 줄: ' + (row ? row.textContent.trim().slice(0, 80) : '없음') };
  });

  await test('T05-K09', '언어 en·zh·ja로 바꿔도 버튼·진행·결과 문구가 번역되어 보이고 키 이름(batch.xxx 같은)이 화면에 나오지 않는다', async function () {
    openTemplateTab();
    var li = d.querySelector('#tplList li');
    var idx = Array.prototype.map.call(li.querySelectorAll('button'), function (b) { return b.textContent.trim(); }).indexOf(LABEL);
    if (idx < 0) return '한국어 버튼이 없음';
    var keyLike = /\b[a-z]+\.[a-z][A-Za-z]*\b/g, out = [], ok = true;
    for (var lang of ['en', 'zh', 'ja']) {
      d.querySelector('[data-lang="' + lang + '"]').click();
      await wait(100);
      var label = d.querySelectorAll('#tplList li')[0].querySelectorAll('button')[idx].textContent.trim();
      var r = await runBatch([P.a, P.gif], null, idx);
      var bad = (label + '\n' + r.texts.join('\n')).match(keyLike) || [];
      bad = bad.filter(function (k) { return !/\.(png|jpe?g|gif|webp|svg)$/i.test(k); });
      var good = label && label !== LABEL && bad.length === 0 && r.downloads.length === 1;
      if (!good) ok = false;
      out.push(lang + ': "' + label + '"' + (bad.length ? ' 키 노출 ' + bad.join(',') : ''));
    }
    d.querySelector('[data-lang="ko"]').click();
    return { ok: ok, info: out.join(' · ') };
  });

  await test('T05-K10', '기존 검사(tests.html) 실패 0개, 과제 3 항목(T03·E) 35개 모두 통과, 위 검사 동안 편집기 오류 0건', async function () {
    var reg = document.getElementById('regFrame');
    reg.src = 'tests.html?r=' + Date.now();
    var res = await until(function () { try { return reg.contentWindow.__results; } catch (e) { return null; } }, 180000);
    if (!res) return '기존 검사가 3분 안에 끝나지 않음';
    var failed = res.filter(function (x) { return !x.ok; });
    var t3 = res.filter(function (x) { return /^(T03-|E\d)/.test(x.id); });
    var t3ok = t3.filter(function (x) { return x.ok; }).length;
    reg.src = 'about:blank';
    var ok = failed.length === 0 && t3.length === 35 && t3ok === 35 && appErrors.length === 0;
    return { ok: ok, info: '기존 검사 ' + res.length + '개 중 실패 ' + failed.length + '개' + (failed.length ? ' (' + failed.map(function (x) { return x.id; }).join(',') + ')' : '') + ' · T03·E ' + t3ok + '/' + t3.length + ' · 편집기 오류 ' + appErrors.length + '건' + (appErrors.length ? ': ' + appErrors[0] : '') };
  });

  /* ---------- 마무리 ---------- */
  clearTestStorage();
  frame.src = 'about:blank';
  var sum = document.getElementById('summary');
  sum.textContent = (pass + fail) + '개 중 ' + pass + '개 통과' + (fail ? ', ' + fail + '개 실패' : '');
  sum.className = 'summary ' + (fail ? 'fail' : 'pass');
  window.__t05 = rows;
})();
