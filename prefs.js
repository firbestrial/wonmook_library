/* ============================================================
   prefs.js  저장해 둔 화면 설정을 읽어서 페이지에 적용해요.

   모든 페이지의 <head>에서 가장 먼저 불러요. 화면이 그려지기 전에
   적용해야 밝은 화면이 잠깐 보였다가 어두워지는 깜빡임이 없어요.

   설정은 이 기기의 브라우저(localStorage)에만 저장돼요.
   설정을 바꾸는 화면은 settings.html에 있어요.
   ============================================================ */

(function () {
  "use strict";

  var KEY = "library-settings";
  var root = document.documentElement;

  // 처음 값. 저장된 것이 없으면 이 값을 써요
  var DEFAULTS = {
    theme: "system",        // system(기기 설정 따르기) | light | dark
    fontSize: "normal",     // normal | large | larger
    motion: "system",       // system(기기 설정 따르기) | reduce
    availableOnly: false,   // 검색할 때 "대출 가능한 책만 보기"를 처음부터 켜 둘지
  };

  var ALLOWED = {
    theme: ["system", "light", "dark"],
    fontSize: ["normal", "large", "larger"],
    motion: ["system", "reduce"],
  };

  var darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  // 저장소를 못 쓰는 브라우저에서는, 이 화면에서 고른 값을 여기에 기억해 둬요 (페이지를 옮기면 사라져요)
  var unsaved = null;

  function read() {
    var saved = {};
    if (unsaved) {
      saved = unsaved;
    } else {
      try {
        saved = JSON.parse(window.localStorage.getItem(KEY) || "{}") || {};
      } catch (error) {
        saved = {};               // 저장소를 못 쓰는 브라우저에서는 처음 값으로
      }
    }
    var settings = {};
    Object.keys(DEFAULTS).forEach(function (name) {
      var value = saved[name];
      var ok = ALLOWED[name] ? ALLOWED[name].indexOf(value) !== -1 : typeof value === "boolean";
      settings[name] = ok ? value : DEFAULTS[name];
    });
    return settings;
  }

  function apply(settings) {
    // 테마: 기기 설정을 따를 때는 기기가 어두운 화면인지 보고 정해요
    var dark = settings.theme === "dark" || (settings.theme === "system" && darkQuery && darkQuery.matches);
    root.setAttribute("data-theme", dark ? "dark" : "light");

    // 휴대폰 브라우저의 주소창 색도 바탕색에 맞춰요
    var bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute("content", dark ? "#111419" : "#F3F4F6");

    if (settings.fontSize === "normal") root.removeAttribute("data-font");
    else root.setAttribute("data-font", settings.fontSize);

    if (settings.motion === "reduce") root.setAttribute("data-motion", "reduce");
    else root.removeAttribute("data-motion");
  }

  // 설정을 바꿔요. 저장까지 됐으면 true, 이 화면에만 적용됐으면 false를 돌려줘요
  function write(changes) {
    var settings = read();
    var saved = true;
    Object.keys(changes || {}).forEach(function (name) {
      if (name in DEFAULTS) settings[name] = changes[name];
    });
    try {
      window.localStorage.setItem(KEY, JSON.stringify(settings));
      unsaved = null;
    } catch (error) {
      unsaved = settings;         // 저장하지 못해도 이번 화면에는 적용해요
      saved = false;
    }
    apply(settings);
    return saved;
  }

  // 처음 값으로 되돌리고, 그 값을 돌려줘요
  function reset() {
    unsaved = null;
    try {
      window.localStorage.removeItem(KEY);
    } catch (error) {
      /* 지울 것이 없어도 괜찮아요 */
    }
    apply(read());
    return read();
  }

  root.classList.add("js");       // 자바스크립트가 켜져 있다는 표시
  apply(read());

  // 기기의 밝은 화면, 어두운 화면 설정이 바뀌면 바로 따라가요
  if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener("change", function () {
      apply(read());
    });
  }

  // 다른 탭에서 설정을 바꿔도 따라가요
  window.addEventListener("storage", function (event) {
    if (event.key === KEY || event.key === null) apply(read());
  });

  window.LibraryPrefs = { read: read, write: write, reset: reset, defaults: DEFAULTS };
})();
