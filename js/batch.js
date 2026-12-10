// 템플릿 일괄 적용: 사진 여러 장에 같은 템플릿(문구·필름 색감·스티커·말풍선·비율)을 입혀 한 장씩 저장 파일을 만든다.
// 이 파일은 화면을 건드리지 않는다. 진행 표시·내려받기·결과 목록은 화면 쪽(app.js)이 run()의 결과로 그린다.
// - 사진마다 files.inspect → files.decode → 새 장면 → canvas.exportBlob 순서. 편집기의 저장과 같은 함수를 쓴다.
// - 검사를 통과하지 못한 파일은 건너뛰고(code에 이유), 나머지는 계속 만든다. 지금 편집 중인 장면은 건드리지 않는다.
// - 레이아웃은 항상 한 컷(single). 네컷·필름 스트립 템플릿이어도 사진 한 장 = 파일 한 개로 만든다.
window.SC = window.SC || {};
SC.batch = (function () {
  'use strict';
  var MAX_FILES = 30; // 한 번에 넣을 수 있는 사진 수. 넘는 사진은 'limit'으로 건너뛴다.

  // 템플릿 + 사진 → 저장용 장면. 템플릿은 먼저 clean()으로 정리해서, 이상한 값이 섞여 있어도 허용 범위로 쓴다.
  function sceneFor(template, bitmap) {
    var t = SC.template.clean(template);
    if (!t) throw new Error('template');
    var s = { bitmap: bitmap, pan: { x: 0.5, y: 0.5 }, redactions: [], cells: [null, null, null, null] };
    SC.template.applyTo(s, t);
    s.layout = 'single';
    return s;
  }

  // 저장 파일 이름: filmcut_<원래 이름>.png. 같은 이름이 이미 나왔으면 _2, _3 …을 붙인다.
  // used는 이번 실행에서 쓴 이름 모음(객체). 함수가 직접 채운다.
  function fileName(original, fmt, used) {
    var base = String(original || '').replace(/\.[^.]+$/, '').replace(/[^\w가-힣.-]+/g, '_').slice(0, 40) || 'image';
    var ext = fmt === 'jpeg' ? '.jpg' : '.png';
    var name = 'filmcut_' + base + ext, n = 1;
    while (used[name.toLowerCase()]) { n++; name = 'filmcut_' + base + '_' + n + ext; }
    used[name.toLowerCase()] = true;
    return name;
  }

  // files: File 배열. template: 템플릿 객체(저장소의 것이나 fromScene 결과).
  // opts: { format: 'png'|'jpeg', quality, verify: true면 저장본과 다시 그린 그림을 픽셀 비교,
  //         onProgress(done, total, item): 사진 하나가 끝날 때마다, shouldStop(): true를 돌려주면 다음 사진부터 멈춤 }
  // 결과: { items: [...], made, skipped, stopped }
  //   item = { index, source(원래 파일 이름), ok, code?, kind?, dims?, name?, blob?, size?, leftovers?, diffPixels? }
  //   kind·dims: 거부된 파일의 형식(gif 등)·해상도({w, h}). files.inspect가 알려 준 경우에만
  //   code: files.inspect의 거부 이유(empty·big·notImage·unsupported·broken·pixels) | 'limit' | 'decode' | 'save'
  async function run(files, template, opts) {
    opts = opts || {};
    var fmt = opts.format === 'jpeg' ? 'jpeg' : 'png';
    var list = Array.prototype.slice.call(files || []);
    // opts.used: 앞 실행에서 쓴 이름 모음. 멈춘 뒤 이어서 만들 때 넘기면 이름이 겹치지 않는다
    var items = [], used = opts.used || {}, made = 0, skipped = 0, stopped = false;
    if (!SC.template.clean(template)) throw new Error('template'); // 템플릿이 없으면 사진을 열기 전에 멈춘다
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    for (var i = 0; i < list.length; i++) {
      if (opts.shouldStop && opts.shouldStop()) { stopped = true; break; }
      var f = list[i], item = { index: i, source: (f && f.name) || '', ok: false };
      if (i >= MAX_FILES) {
        item.code = 'limit';
      } else {
        var chk = await SC.files.inspect(f);
        if (!chk.ok) {
          item.code = chk.code;
          // 화면이 기존 거부 문구({kind}, {w}×{h})를 그대로 쓸 수 있게 형식과 해상도도 남긴다
          if (chk.kind) item.kind = chk.kind;
          if (chk.size) item.dims = { w: chk.size.w, h: chk.size.h };
        } else {
          var bmp = null;
          try { bmp = (await SC.files.decode(f)).bitmap; } catch (e) { item.code = 'decode'; }
          if (bmp) {
            try {
              var scene = sceneFor(template, bmp);
              var blob = await SC.canvas.exportBlob(scene, fmt, opts.quality || 0.92);
              item.ok = true;
              item.name = fileName(item.source, fmt, used);
              item.blob = blob;
              item.size = blob.size;
              item.leftovers = SC.exif.inspectOutput(await blob.arrayBuffer()).leftovers;
              if (opts.verify) item.diffPixels = (await SC.canvas.compareWithFile(scene, blob)).diffPixels;
            } catch (e) {
              item.ok = false; item.code = 'save'; delete item.blob;
            } finally {
              if (bmp.close) bmp.close(); // 사진을 많이 넣어도 메모리가 쌓이지 않게 바로 닫는다
            }
          }
        }
      }
      if (item.ok) made++; else skipped++;
      items.push(item);
      if (opts.onProgress) opts.onProgress(items.length, list.length, item);
    }
    return { items: items, made: made, skipped: skipped, stopped: stopped };
  }

  return { MAX_FILES: MAX_FILES, sceneFor: sceneFor, fileName: fileName, run: run };
})();
