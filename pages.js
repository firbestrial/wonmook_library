/* ============================================================
   pages.js  행사, 공지, 새로 들어온 책, 이용 안내, 설정 페이지의 내용을 그려요.

   <main data-page="events">처럼 적힌 이름을 보고 그 페이지의 일만 해요.
   내용은 data.js에 있고, 날짜나 표지를 만드는 도구는 main.js의 것을 가져다 써요.
   그래서 data.js, main.js 다음에 불러요. (이용 안내는 books.js와 catalog.js도 불러요.)

   차례
    0. 준비                 3. 새로 들어온 책
    1. 행사                 4. 이용 안내와 서가 지도
    2. 공지                 5. 설정
   ============================================================ */

(function () {
  "use strict";

  /* 0. 준비 ---------------------------------------------------- */

  const L = window.Library;
  const data = L.data;
  const el = L.el;
  const main = document.querySelector("main");
  const page = main ? main.getAttribute("data-page") : "";

  // 주소 끝의 #이름이 가리키는 항목을 찾아 표시하고 그 자리로 가요
  // (메인 화면에서 행사나 공지를 누르면 events.html#event-2026-12-18처럼 넘어와요)
  function pointAtTarget(prepare) {
    let id = "";
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch (error) {
      id = "";
    }
    document.querySelectorAll(".is-target").forEach(function (old) {
      old.classList.remove("is-target");
    });
    const target = id ? document.getElementById(id) : null;
    if (!target) return null;
    target.classList.add("is-target");
    if (prepare) prepare(target);
    target.scrollIntoView({ block: "center" });
    return target;
  }

  function today() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }


  /* 1. 행사 ----------------------------------------------------
     남은 행사를 가까운 날부터, 달마다 묶어서 보여 줘요. 지난 행사는 빼요. */

  function renderEventsPage() {
    const box = document.getElementById("event-months");
    if (!box) return;

    const start = today();
    const ids = L.makeIds(data.events, "event");
    const upcoming = (data.events || [])
      .map(function (event, index) {
        return { info: event, date: L.toDate(event.date), id: ids[index] };
      })
      .filter(function (item) {
        return item.date && item.date >= start;
      })
      .sort(function (a, b) {
        return a.date - b.date;
      });

    if (upcoming.length === 0) {
      box.append(el("p", "card empty reveal-item", "예정된 행사가 없어요."));
      return;
    }

    let monthKey = "";
    let rows = null;
    upcoming.forEach(function (item) {
      const year = item.date.getFullYear();
      const month = item.date.getMonth() + 1;
      const key = year + "-" + month;

      // 달이 바뀌면 새 묶음을 만들어요. 올해가 아니면 연도도 적어요
      if (key !== monthKey) {
        monthKey = key;
        const group = el("div", "event-month reveal-item");
        const title = (year !== start.getFullYear() ? year + "년 " : "") + month + "월";
        rows = el("ul", "event-rows");
        rows.setAttribute("role", "list");
        group.append(el("h2", "group-title", title), rows);
        box.append(group);
      }

      const row = el("li", "card event-row");
      row.id = item.id;
      const text = el("div");
      text.append(el("h3", "event-title", item.info.title), el("p", "event-place", item.info.place));
      if (item.info.desc) text.append(el("p", "event-desc", item.info.desc));
      row.append(L.makeTime(item.date, item.info.date, "event-date", true), text);
      rows.append(row);
    });
  }


  /* 2. 공지 ----------------------------------------------------
     모든 공지를 최근 날짜부터. 글(body)이 있는 공지는 누르면 펼쳐져요. */

  function renderNoticesPage() {
    const list = document.getElementById("notice-all");
    if (!list) return;

    const ids = L.makeIds(data.notices, "notice");
    const notices = (data.notices || [])
      .map(function (notice, index) {
        return { info: notice, date: L.toDate(notice.date), id: ids[index] };
      })
      .filter(function (item) {
        return item.date;
      })
      .sort(function (a, b) {
        return b.date - a.date;
      });

    if (notices.length === 0) {
      list.append(el("li", "empty", "등록된 공지가 없어요."));
      return;
    }

    notices.forEach(function (item) {
      const row = el("li", "notice-item");
      row.id = item.id;
      const title = el("span", "notice-title", item.info.title);
      const date = L.makeTime(item.date, item.info.date, "notice-date", false);
      const paragraphs = [].concat(item.info.body || []);

      if (paragraphs.length === 0) {
        const line = el("div", "notice-row notice-row--plain");
        line.append(title, date);
        row.append(line);
      } else {
        const details = document.createElement("details");
        const summary = el("summary", "notice-row");
        summary.append(title, date, L.hideFromReader(el("span", "notice-chevron")));
        const body = el("div", "notice-body");
        paragraphs.forEach(function (paragraph) {
          body.append(el("p", null, paragraph));
        });
        details.append(summary, body);
        row.append(details);
      }
      list.append(row);
    });
  }

  // 메인 화면에서 넘어온 공지는 펼쳐서 보여 줘요
  function openNotice(target) {
    const details = target.querySelector("details");
    if (details) details.open = true;
  }


  /* 3. 새로 들어온 책 ------------------------------------------ */

  function renderNewBooksPage() {
    const grid = document.getElementById("book-grid");
    if (!grid) return;

    const books = data.newBooks || [];
    if (books.length === 0) {
      grid.append(el("li", "card empty reveal-item", "새로 들어온 책이 아직 없어요."));
      return;
    }

    books.forEach(function (book) {
      const item = el("li", "book reveal-item");
      const link = el("a", "book-link");
      link.href = L.bookLink(book.title);
      link.append(L.makeCover(book), el("p", "book-title", book.title), el("p", "book-author", book.author));
      item.append(link);
      grid.append(item);
    });
  }


  /* 4. 이용 안내와 서가 지도 ----------------------------------- */

  let floorLabel = "도서관 배치도";   // 배치도를 글로 풀어 쓴 설명 (화면 낭독기가 읽어요)

  function renderGuidePage() {
    const guide = data.guide || {};
    const C = window.Catalog;

    // 대출·반납 안내
    const rules = document.getElementById("loan-rows");
    if (rules) {
      (guide.loan || []).forEach(function (rule) {
        rules.append(el("dt", null, rule[0]), el("dd", null, rule[1]));
      });
    }
    const note = document.getElementById("loan-note");
    if (note) {
      if (guide.loanNote) note.textContent = guide.loanNote;
      else note.hidden = true;
    }

    // 희망 도서 신청
    const request = document.getElementById("request-lines");
    if (request) {
      (guide.request || []).forEach(function (line) {
        request.append(el("p", null, line));
      });
    }

    // 분류 번호 범위표
    const table = document.getElementById("range-rows");
    const shelves = data.shelves || [];
    if (table && C) {
      shelves.forEach(function (shelf) {
        const row = document.createElement("tr");
        row.id = "row-" + shelf.id;
        const name = el("th", null, C.shelfName(shelf));
        name.scope = "row";
        row.append(
          name,
          el("td", "range-numbers", C.shelfRange(shelf) || "모든 번호"),
          el("td", "range-label", shelf.label || "")
        );
        table.append(row);
      });
    }

    // 배치도: data.js의 map(col, row, wide, tall)을 모눈 위의 자리로 옮겨요
    const floor = document.getElementById("floor");
    if (floor) {
      const spots = [];        // 배치도에 놓은 것들: { name, map }
      const place = function (node, map) {
        node.style.gridColumn = map.col + " / span " + (map.wide || 1);
        node.style.gridRow = map.row + " / span " + (map.tall || 1);
      };
      shelves.forEach(function (shelf) {
        if (!shelf.map) return;
        const spot = el("div", "floor-spot", shelf.short || shelf.id);
        spot.id = "spot-" + shelf.id;
        place(spot, shelf.map);
        floor.append(spot);
        spots.push({ name: shelf.short || shelf.id, map: shelf.map });
      });
      (data.places || []).forEach(function (item) {
        if (!item.map) return;
        const spot = el("div", "floor-spot floor-spot--place", item.label);
        place(spot, item.map);
        floor.append(spot);
        spots.push({ name: item.label, map: item.map });
      });
      floorLabel = describeFloor(spots);
      floor.setAttribute("aria-label", floorLabel);
    }
  }

  // 배치도를 볼 수 없는 사람을 위해, 어디에 무엇이 있는지를 글로 적어요.
  // "도서관 배치도. 위에서부터 첫째 줄: 창가 자리. 둘째 줄: A1, A2, ..."
  function describeFloor(spots) {
    const ORDER = ["첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째", "여덟째"];
    const rows = {};
    spots.forEach(function (spot) {
      (rows[spot.map.row] = rows[spot.map.row] || []).push(spot);
    });
    const lines = Object.keys(rows)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .map(function (rowNumber, index) {
        const names = rows[rowNumber]
          .sort(function (a, b) {
            return a.map.col - b.map.col;
          })
          .map(function (spot) {
            return spot.name;
          });
        return (ORDER[index] || index + 1 + "번째") + " 줄: " + names.join(", ") + ".";
      });
    if (lines.length === 0) return "도서관 배치도";
    return "도서관 배치도. 위에서부터 " + lines.join(" ") + " 줄마다 왼쪽에서 오른쪽 순서예요.";
  }

  // 책 정보에서 "서가 위치 보기"로 넘어오면(guide.html#shelf-C1) 그 서가를 배치도에서도, 표에서도 표시해요.
  // (배치도의 칸에는 spot-C1이라는 다른 이름표를 붙였어요. 주소와 이름표가 같으면 브라우저가 그 칸으로
  //  바로 내려가 버려서, 위에 있는 안내 글이 화면 밖으로 밀려나요)
  function pointAtShelf() {
    document.querySelectorAll(".is-here").forEach(function (old) {
      old.classList.remove("is-here");
    });
    const here = document.getElementById("map-here");
    const floor = document.getElementById("floor");
    if (here) here.textContent = "";
    if (floor) floor.setAttribute("aria-label", floorLabel);

    const match = /^#shelf-([A-Za-z0-9]+)$/.exec(window.location.hash);
    if (!match) return;
    const spot = document.getElementById("spot-" + match[1]);
    const row = document.getElementById("row-" + match[1]);
    if (!spot || !row) return;
    spot.classList.add("is-here");
    row.classList.add("is-here");
    const name = row.querySelector("th").textContent;
    if (here) here.textContent = "찾는 책은 " + name + "에 있어요. 배치도와 표에 파랗게 표시했어요.";
    if (floor) floor.setAttribute("aria-label", floorLabel + " 지금 표시한 곳: " + name + ".");
    const section = document.getElementById("map");
    (section || spot).scrollIntoView({ block: "start" });
  }


  /* 5. 설정 ----------------------------------------------------
     고르는 즉시 저장하고 화면에 적용해요. 저장과 적용은 prefs.js가 해요. */

  function setUpSettingsPage() {
    const form = document.getElementById("settings-form");
    const P = window.LibraryPrefs;
    if (!form || !P) return;

    const status = document.getElementById("settings-status");
    const motionHelp = document.getElementById("motion-help");

    const motionBox = form.querySelector('input[name="motion"]');
    const availableBox = form.querySelector('input[name="availableOnly"]');
    const recentBox = form.querySelector('input[name="keepRecent"]');

    // 저장된 값을 화면의 단추와 체크 상자에 옮겨요
    function show(settings) {
      form.querySelectorAll('input[type="radio"]').forEach(function (input) {
        input.checked = settings[input.name] === input.value;
      });
      if (motionBox) motionBox.checked = settings.motion === "reduce";
      if (availableBox) availableBox.checked = settings.availableOnly === true;
      if (recentBox) recentBox.checked = settings.keepRecent === true;
    }

    function say(text) {
      if (status) status.textContent = text;
    }

    form.addEventListener("change", function (event) {
      const input = event.target;
      let saved = false;
      if (input.name === "theme" || input.name === "fontSize" || input.name === "searchScope") {
        saved = P.write({ [input.name]: input.value });
      } else if (input.name === "motion") {
        saved = P.write({ motion: input.checked ? "reduce" : "system" });
      } else if (input.name === "availableOnly") {
        saved = P.write({ availableOnly: input.checked });
      } else if (input.name === "keepRecent") {
        saved = P.write({ keepRecent: input.checked });
        // 기억하기를 끄면 그동안 기억한 말도 함께 지워요
        if (!input.checked) {
          P.clearRecent();
          say(saved ? "저장했어요. 기억한 말도 지웠어요." : "이 브라우저에서는 저장할 수 없어서, 지금 이 화면에서만 바뀌어요.");
          return;
        }
      } else {
        return;
      }
      say(saved ? "저장했어요." : "이 브라우저에서는 저장할 수 없어서, 지금 이 화면에서만 바뀌어요.");
    });

    const clearRecent = document.getElementById("recent-clear-all");
    if (clearRecent) {
      clearRecent.addEventListener("click", function () {
        P.clearRecent();
        say("기억한 말을 지웠어요.");
      });
    }

    const reset = document.getElementById("settings-reset");
    if (reset) {
      reset.addEventListener("click", function () {
        show(P.reset());
        say("처음 값으로 되돌렸어요.");
      });
    }

    // 다른 탭에서 설정을 바꾸면 이 화면의 단추도 따라가요
    window.addEventListener("storage", function () {
      show(P.read());
    });

    // "대출 가능한 책만 보기"는 책 목록에 대출 상태가 있을 때만 쓸모가 있어요. 대출 상태가 없는 목록이면
    // prefs.js가 그 칸을 감춰요. 이 페이지는 책 목록을 읽지 않으니, 다른 페이지가 적어 둔 것이 없을 때만
    // 책 목록을 뒤늦게 불러서 알아봐요. 못 불러오면 그 칸은 그대로 보이고, 다음에 다시 알아봐요
    if (P.knownStatus && P.knownStatus() === null) {
      const list = document.createElement("script");
      list.src = "books.js";
      list.onload = function () {
        if (typeof LIBRARY_BOOKS === "undefined") return;     // 파일은 왔는데 목록이 없어요(깨진 파일)
        P.noteStatus(typeof LIBRARY_BOOKS_HAS_STATUS === "undefined" || LIBRARY_BOOKS_HAS_STATUS !== false);
      };
      document.head.appendChild(list);
    }

    // 기기에서 이미 동작 줄이기를 켜 둔 사람에게는 그 사실을 알려 줘요
    if (motionHelp && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      motionHelp.textContent = "이 기기는 동작 줄이기가 켜져 있어서 움직임이 이미 꺼져 있어요.";
    }

    show(P.read());
  }


  /* 실행 ------------------------------------------------------- */

  if (page === "events") {
    renderEventsPage();
    L.refreshReveal();
    pointAtTarget();
    window.addEventListener("hashchange", function () {
      pointAtTarget();
    });
  } else if (page === "notices") {
    renderNoticesPage();
    L.refreshReveal();
    pointAtTarget(openNotice);
    window.addEventListener("hashchange", function () {
      pointAtTarget(openNotice);
    });
  } else if (page === "new-books") {
    renderNewBooksPage();
    L.refreshReveal();
  } else if (page === "guide") {
    renderGuidePage();
    L.refreshReveal();
    pointAtShelf();
    window.addEventListener("hashchange", pointAtShelf);
  } else if (page === "settings") {
    setUpSettingsPage();
  }
})();
