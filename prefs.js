/* ============================================================
   prefs.js  저장해 둔 화면 설정을 읽어서 페이지에 적용해요.

   모든 페이지의 <head>에서 가장 먼저 불러요. 화면이 그려지기 전에
   적용해야 밝은 화면이 잠깐 보였다가 어두워지는 깜빡임이 없어요.

   설정과 최근에 찾은 말은 이 기기의 브라우저(localStorage)에만 저장돼요.
   설정을 바꾸는 화면은 settings.html에 있어요.
   책 목록에 대출 상태가 있는지도 여기에 적어 둬요. 책 목록을 읽지 않는 설정 화면이 봐요.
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
    searchScope: "all",     // 검색할 때 처음 찾는 곳: all(전체) | title | author | publisher | subject
    keepRecent: true,       // 최근에 찾은 말을 이 기기에 기억해 둘지
  };

  var ALLOWED = {
    theme: ["system", "light", "dark"],
    fontSize: ["normal", "large", "larger"],
    motion: ["system", "reduce"],
    searchScope: ["all", "title", "author", "publisher", "subject"],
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
    if (bar) bar.setAttribute("content", dark ? "#151614" : "#F4F3EF");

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

  /* 최근에 찾은 말: 설정과 따로 저장해요. 최근 것부터 많아야 6개 */
  var RECENT_KEY = "library-recent-searches";
  var RECENT_MAX = 6;

  function readRecent() {
    var list = [];
    try {
      list = JSON.parse(window.localStorage.getItem(RECENT_KEY) || "[]");
    } catch (error) {
      list = [];
    }
    if (!Array.isArray(list)) return [];
    return list.filter(function (item) {
      return typeof item === "string" && item.trim() !== "";
    }).slice(0, RECENT_MAX);
  }

  // 찾은 말을 맨 앞에 넣어요. 설정에서 기억하기를 꺼 두었으면 아무것도 하지 않아요
  function addRecent(text) {
    var word = String(text || "").trim().slice(0, 40);
    if (word === "" || read().keepRecent !== true) return;
    var list = readRecent().filter(function (item) {
      return item !== word;
    });
    list.unshift(word);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
    } catch (error) {
      /* 저장소를 못 쓰는 브라우저에서는 기억하지 않아요 */
    }
  }

  function clearRecent() {
    try {
      window.localStorage.removeItem(RECENT_KEY);
    } catch (error) {
      /* 지울 것이 없어도 괜찮아요 */
    }
  }

  /* 책 목록에 대출 상태가 들어 있는지.
     책 목록을 읽는 페이지(자료 검색, 책 정보 같은 곳)가 알게 되면 적어 두고, 책 목록을 읽지 않는
     설정 페이지가 그것을 봐요. 대출 상태가 없는 목록이면 "대출 가능한 책만 보기"처럼 쓸 데가 없는
     칸(class="needs-status")을 화면이 그려지기 전에 감춰요. 감추는 규칙은 style.css에 있어요 */
  var STATUS_KEY = "library-list-status";

  // 적어 둔 것을 읽어요: true(대출 상태가 있음), false(없음), null(아직 모름)
  function knownStatus() {
    var saved = null;
    try {
      saved = window.localStorage.getItem(STATUS_KEY);
    } catch (error) {
      saved = null;               // 저장소를 못 쓰는 브라우저에서는 모르는 것으로
    }
    return saved === "yes" ? true : saved === "none" ? false : null;
  }

  function applyStatus(has) {
    if (has === false) root.setAttribute("data-list-status", "none");
    else root.removeAttribute("data-list-status");
  }

  // 책 목록을 읽은 페이지가 불러요. 이 화면에 바로 적용하고, 다음에 볼 수 있게 적어 둬요
  function noteStatus(has) {
    var value = has ? "yes" : "none";
    try {
      if (window.localStorage.getItem(STATUS_KEY) !== value) window.localStorage.setItem(STATUS_KEY, value);
    } catch (error) {
      /* 저장소를 못 쓰는 브라우저에서는 이 화면에서만 알아요 */
    }
    applyStatus(!!has);
  }

  root.classList.add("js");       // 자바스크립트가 켜져 있다는 표시
  apply(read());
  applyStatus(knownStatus());

  // 기기의 밝은 화면, 어두운 화면 설정이 바뀌면 바로 따라가요
  if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener("change", function () {
      apply(read());
    });
  }

  // 다른 탭에서 설정을 바꿔도 따라가요
  window.addEventListener("storage", function (event) {
    if (event.key === KEY || event.key === null) apply(read());
    if (event.key === STATUS_KEY || event.key === null) applyStatus(knownStatus());
  });

  window.LibraryPrefs = {
    read: read,
    write: write,
    reset: reset,
    defaults: DEFAULTS,
    readRecent: readRecent,
    addRecent: addRecent,
    clearRecent: clearRecent,
    knownStatus: knownStatus,
    noteStatus: noteStatus,
  };
})();
