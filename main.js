/* ============================================================
   main.js  data.js의 내용을 화면에 그리고, 메뉴와 검색창을 움직이게 해요.

   내용을 바꿀 때는 이 파일이 아니라 data.js를 고치면 돼요.

   메인 화면을 그리는 일(2~5번)과, 모든 페이지가 함께 쓰는 일
   (표지, 메뉴, 검색창, 나타나기)이 이 파일에 있어요.
   다른 페이지의 스크립트는 맨 아래 10번에서 내보낸 도구를 가져다 써요.

   차례
    0. 준비 (개수, 표지 색, 도우미)     6. 휴대폰 메뉴
    1. 책 표지                        7. 검색창
    2. 이달의 책                      8. 책 줄을 키보드로 넘기기
    3. 다가오는 행사                   9. 화면에 들어올 때 나타나기
    4. 새로 들어온 책                 10. 다른 파일과 함께 쓰는 도구
    5. 공지
   ============================================================ */

(function () {
  "use strict";

  /* 0. 준비 ---------------------------------------------------- */

  const data = typeof LIBRARY_DATA === "object" && LIBRARY_DATA !== null ? LIBRARY_DATA : {};

  // 목록에 잘못 끼어든 빈 칸(null 같은 것)은 빼고 써요. 한 칸 때문에 화면이 멈추지 않게요
  ["monthlyPicks", "events", "newBooks", "notices", "shelves", "places"].forEach(function (name) {
    if (!Array.isArray(data[name])) return;
    data[name] = data[name].filter(function (item) {
      return typeof item === "object" && item !== null;
    });
  });

  // 메인 화면에 보여 줄 개수
  const EVENT_COUNT = 3;
  const BOOK_COUNT = 6;
  const NOTICE_COUNT = 3;

  const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

  // 임시 표지 색 8가지: 양장본을 싸는 천 같은 짙은 색. 제목을 보고 그중 하나로 정해요 (아래 coverColor).
  // from: 표지 바탕 / ink: 글자색
  const COVER_COLORS = [
    { from: "#7A3A2D", ink: "#F3F1EA" }, // 적갈색
    { from: "#3E4B57", ink: "#F3F1EA" }, // 청회색
    { from: "#29344C", ink: "#F3F1EA" }, // 남색
    { from: "#6B5A2E", ink: "#F3F1EA" }, // 황갈색
    { from: "#34503F", ink: "#F3F1EA" }, // 초록
    { from: "#56404F", ink: "#F3F1EA" }, // 팥색
    { from: "#2E5357", ink: "#F3F1EA" }, // 청록
    { from: "#2F2E2B", ink: "#F3F1EA" }, // 먹색
  ];

  // 제목 → 표지 색 번호(0~7). 같은 책은 어느 페이지에서나 같은 색이 나와요
  function coverColor(title) {
    let mixed = 254;
    const text = String(title || "");
    for (let i = 0; i < text.length; i += 1) {
      mixed = Math.imul(mixed ^ text.charCodeAt(i), 2654435761) >>> 0;
    }
    return (mixed >>> 13) % COVER_COLORS.length;
  }

  // 요소 하나를 만드는 도우미: el("p", "event-place", "시청각실")
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  // 화면 낭독기가 읽지 않게 숨기기 (눈에는 그대로 보여요)
  function hideFromReader(node) {
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  // "2026-12-18" → 날짜. 잘못 적힌 날짜는 null
  function toDate(text) {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ""));
    if (!parts) return null;
    return new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  }

  // 날짜 → "12.18"
  function shortDate(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return month + "." + day;
  }

  // 날짜 → "12월 18일" 또는 "12월 18일 금요일" (화면 낭독기가 읽는 글)
  function spokenDate(date, withWeekday) {
    const text = date.getMonth() + 1 + "월 " + date.getDate() + "일";
    return withWeekday ? text + " " + WEEKDAYS[date.getDay()] + "요일" : text;
  }

  // 날짜를 <time>으로 만들기. 눈에는 "12.18 금", 화면 낭독기에는 "12월 18일 금요일"
  function makeTime(date, isoText, className, withWeekday) {
    const time = el("time", className);
    time.dateTime = isoText;
    time.append(hideFromReader(el("span", "date-number", shortDate(date))));
    if (withWeekday) {
      time.append(hideFromReader(el("span", "date-weekday", WEEKDAYS[date.getDay()])));
    }
    time.append(el("span", "visually-hidden", spokenDate(date, withWeekday)));
    return time;
  }

  // "›" 화살표
  function makeArrow() {
    return hideFromReader(el("span", "arrow", "›"));
  }

  // 목록의 각 항목에 주소로 쓸 이름표를 붙여요: "event-2026-12-18"
  // 같은 날짜가 또 있으면 "event-2026-12-18-2"처럼 번호를 붙여요
  function makeIds(items, prefix) {
    const seen = {};
    return (items || []).map(function (item) {
      const base = prefix + "-" + String((item && item.date) || "x");
      seen[base] = (seen[base] || 0) + 1;
      return seen[base] === 1 ? base : base + "-" + seen[base];
    });
  }

  // 책 정보 페이지 주소
  function bookLink(title) {
    return "book.html?t=" + encodeURIComponent(title);
  }

  // 이달의 책 목록을 최근 달부터 차례로
  function sortedPicks() {
    return [].concat(data.monthlyPicks || [])
      .filter(function (pick) {
        return pick && pick.title && Number(pick.year) > 0 && Number(pick.month) >= 1 && Number(pick.month) <= 12;
      })
      .sort(function (a, b) {
        return b.year * 12 + b.month - (a.year * 12 + a.month);
      });
  }

  // 지금 보여 줄 이달의 책: 이번 달 것, 없으면 그 전 달 것
  function currentPick() {
    if (data.monthlyPick) return data.monthlyPick;      // 한 권만 적는 예전 방식도 읽어요
    const picks = sortedPicks();
    const now = new Date();
    const thisMonth = now.getFullYear() * 12 + now.getMonth() + 1;
    for (let i = 0; i < picks.length; i += 1) {
      if (picks[i].year * 12 + picks[i].month <= thisMonth) return picks[i];
    }
    return picks.length > 0 ? picks[picks.length - 1] : null;
  }


  /* 1. 책 표지 -------------------------------------------------
     cover에 그림 경로가 있으면 그 그림을, 없으면 임시 표지를 보여 줘요. */

  function makeCover(book) {
    const cover = el("div", "cover");
    const colorIndex = coverColor(book.title);

    if (book.cover) {
      const image = document.createElement("img");
      image.alt = "『" + book.title + "』 표지";
      image.loading = "lazy";
      image.decoding = "async";
      // 그림을 불러오지 못하면 임시 표지로 바꿔요
      image.addEventListener("error", function () {
        image.remove();
        paintPlaceholder(cover, book, colorIndex);
      });
      image.src = book.cover;
      cover.classList.add("cover--image");
      cover.append(image);
    } else {
      paintPlaceholder(cover, book, colorIndex);
    }

    return cover;
  }

  function paintPlaceholder(cover, book, colorIndex) {
    const color = COVER_COLORS[colorIndex];
    cover.classList.remove("cover--image");
    cover.style.setProperty("--cover-from", color.from);
    cover.style.setProperty("--cover-ink", color.ink);
    // 제목과 저자는 표지 옆의 글이 이미 알려 주니까, 임시 표지는 낭독기가 건너뛰어요
    hideFromReader(cover);
    cover.append(el("span", "cover-title", book.title), el("span", "cover-author", book.author));
    // 청구기호를 알면 도서관 라벨처럼 아래에 붙여요: 첫 줄은 분류 번호, 둘째 줄은 저자 기호
    const call = String(book.callNumber || "").trim();
    if (call) {
      const label = el("span", "cover-label");
      const cut = call.search(/\s/);
      label.append(el("span", null, cut > 0 ? call.slice(0, cut) : call));
      if (cut > 0) label.append(el("span", null, call.slice(cut).trim()));
      cover.append(label);
    }
  }


  /* 2. 이달의 책 ----------------------------------------------- */

  function renderPick(pick) {
    const box = document.getElementById("pick");
    if (!box) return;

    // 이달의 책이 비어 있으면 섹션을 통째로 숨겨요
    if (!pick || !pick.title) {
      box.closest("section").hidden = true;
      return;
    }

    const month = pick.month || new Date().getMonth() + 1;
    const card = el("article", "card pick-card reveal-item");
    const text = el("div", "pick-text");

    text.append(el("h2", "pick-label", month + "월의 책"));

    // 책 속 한 문장: 배열의 한 칸이 화면의 한 줄
    const lines = [].concat(pick.quote || []);
    if (lines.length > 0) {
      const quote = el("blockquote", "pick-quote");
      const paragraph = el("p");
      lines.forEach(function (line, index) {
        if (index > 0) paragraph.append(document.createElement("br"));
        paragraph.append(line);
      });
      quote.append(paragraph);
      text.append(quote);
    }

    text.append(el("p", "pick-title", pick.title), el("p", "pick-author", pick.author));

    // 이 링크 하나가 카드 전체를 덮어요 (style.css의 .pick-more::after)
    const more = el("a", "pick-more");
    more.href = pick.link || "picks.html";
    more.append(
      "자세히 보기",
      el("span", "visually-hidden", ": " + month + "월의 책 『" + pick.title + "』"),
      " ",
      makeArrow()
    );
    text.append(more);

    const coverBox = el("div", "pick-cover");
    coverBox.append(makeCover(pick));

    card.append(text, coverBox);
    box.append(card);
  }


  /* 3. 다가오는 행사 -------------------------------------------
     오늘부터 가까운 순으로 3개. 지난 행사는 빼요. */

  function renderEvents(events) {
    const list = document.getElementById("event-list");
    if (!list) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const ids = makeIds(events, "event");
    const upcoming = (events || [])
      .map(function (event, index) {
        return { info: event, date: toDate(event.date), id: ids[index] };
      })
      .filter(function (item) {
        return item.date && item.date >= today;
      })
      .sort(function (a, b) {
        return a.date - b.date;
      })
      .slice(0, EVENT_COUNT);

    if (upcoming.length === 0) {
      list.append(el("li", "card empty reveal-item", "예정된 행사가 없어요."));
      return;
    }

    upcoming.forEach(function (item) {
      const card = el("li", "card event-card reveal-item");
      // 제목 링크 하나가 카드 전체를 덮어요 (style.css의 .card-link::after)
      const title = el("h3", "event-title");
      const link = el("a", "card-link", item.info.title);
      link.href = "events.html#" + item.id;
      title.append(link);
      card.append(
        makeTime(item.date, item.info.date, "event-date", true),
        title,
        el("p", "event-place", item.info.place)
      );
      list.append(card);
    });
  }


  /* 4. 새로 들어온 책 ------------------------------------------
     위에서부터 6권. 표지 아래에 제목. */

  function renderBooks(books) {
    const list = document.getElementById("book-list");
    if (!list) return;

    const shown = (books || []).slice(0, BOOK_COUNT);

    if (shown.length === 0) {
      list.append(el("li", "card empty reveal-item", "새로 들어온 책이 아직 없어요."));
      return;
    }

    shown.forEach(function (book) {
      const item = el("li", "book reveal-item");
      const link = el("a", "book-link");
      link.href = bookLink(book.title);
      const title = el("p", "book-title", book.title);
      // 저자는 눈에 보이지 않지만 화면 낭독기는 읽어 줘요
      if (book.author) title.append(el("span", "visually-hidden", ", " + book.author));
      link.append(makeCover(book), title);
      item.append(link);
      list.append(item);
    });
  }


  /* 5. 공지 ----------------------------------------------------
     날짜가 가장 최근인 3개. */

  function renderNotices(notices) {
    const list = document.getElementById("notice-list");
    if (!list) return;

    const ids = makeIds(notices, "notice");
    const latest = (notices || [])
      .map(function (notice, index) {
        return { info: notice, date: toDate(notice.date), id: ids[index] };
      })
      .filter(function (item) {
        return item.date;
      })
      .sort(function (a, b) {
        return b.date - a.date;
      })
      .slice(0, NOTICE_COUNT);

    if (latest.length === 0) {
      list.append(el("li", "empty", "등록된 공지가 없어요."));
      return;
    }

    latest.forEach(function (item) {
      const row = el("li", "notice");
      const link = el("a", "notice-title row-link", item.info.title);
      link.href = "notices.html#" + item.id;
      row.append(link, makeTime(item.date, item.info.date, "notice-date", false));
      list.append(row);
    });
  }


  /* 6. 휴대폰 메뉴 ---------------------------------------------
     버튼을 누르면 메뉴가 열리고, 다시 누르거나 Esc, 바깥을 누르면 닫혀요. */

  function setUpMenu() {
    const header = document.querySelector(".site-header");
    const toggle = document.querySelector(".menu-toggle");
    const nav = document.getElementById("site-nav");
    if (!header || !toggle || !nav) return;

    function isOpen() {
      return toggle.getAttribute("aria-expanded") === "true";
    }

    function setOpen(open) {
      header.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    }

    toggle.addEventListener("click", function () {
      setOpen(!isOpen());
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen()) {
        setOpen(false);
        toggle.focus();
      }
    });

    // 메뉴 바깥을 누르면 닫기만 해요. 그 클릭이 아래에 있는 링크까지 누르지 않게 막아요
    document.addEventListener(
      "click",
      function (event) {
        if (isOpen() && !header.contains(event.target)) {
          event.preventDefault();
          setOpen(false);
        }
      },
      true
    );

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setOpen(false);
    });

    // 화면이 PC 폭으로 넓어지면 접힌 상태로 되돌려요
    window.matchMedia("(min-width: 769px)").addEventListener("change", function (event) {
      if (event.matches) setOpen(false);
    });
  }


  /* 7. 검색창 --------------------------------------------------
     빈 칸으로 찾기를 누르면 넘어가지 않고 안내를 보여 줘요. */

  function setUpSearch() {
    const form = document.querySelector(".search-form");
    const input = document.getElementById("search-input");
    const hint = document.getElementById("search-hint");
    if (!form || !input || !hint) return;

    form.addEventListener("submit", function (event) {
      const words = input.value.trim();
      if (words === "") {
        event.preventDefault();
        hint.textContent = "책 제목이나 저자, 주제를 적어 주세요.";
        input.focus();
        return;
      }
      input.value = words;
    });

    input.addEventListener("input", function () {
      hint.textContent = "";
    });
  }


  /* 8. 책 줄을 키보드로 넘기기 ---------------------------------
     휴대폰 폭에서 책 줄(.book-scroller)이 옆으로 넘치면, 키보드 화살표로도 넘길 수 있게 해요.
     다른 페이지의 스크립트가 책 줄을 그린 뒤에 Library.refreshScrollers()로 한 번 더 불러요. */

  function updateBookScrollers() {
    document.querySelectorAll(".book-scroller").forEach(function (scroller) {
      const overflowing = scroller.scrollWidth > scroller.clientWidth + 1;
      if (overflowing) {
        scroller.tabIndex = 0;
        scroller.setAttribute("role", "region");
        scroller.setAttribute("aria-label", (scroller.getAttribute("data-name") || "책 목록") + ". 옆으로 넘겨 볼 수 있어요");
      } else {
        scroller.removeAttribute("tabindex");
        scroller.removeAttribute("role");
        scroller.removeAttribute("aria-label");
      }
    });
  }

  function setUpBookScroller() {
    updateBookScrollers();
    window.addEventListener("resize", updateBookScrollers);
  }


  /* 9. 화면에 들어올 때 나타나기 --------------------------------
     섹션이 화면에 들어오면 is-seen을 붙여요. 실제 움직임은 style.css의 11번에 있어요.
     다른 페이지의 스크립트가 내용을 그린 뒤에 Library.refreshReveal()로 한 번 더 불러도 돼요. */

  let revealObserver = null;

  function setUpReveal() {
    if (!("IntersectionObserver" in window)) return;

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-seen");
            revealObserver.unobserve(entry.target);
          });
        },
        // 섹션이 아무리 길어도, 윗부분이 화면 아래쪽 8%를 넘어 들어오면 나타나요
        { threshold: 0, rootMargin: "0px 0px -8% 0px" }
      );
      document.documentElement.classList.add("reveal-on");
    }

    document.querySelectorAll("main > section").forEach(function (section) {
      const pieces = section.querySelectorAll(".reveal-item");
      if (pieces.length === 0) return;
      // 조각마다 순서 번호(--i)를 줘서 차례로 나타나게 해요. 조각이 많아도 너무 늦어지지 않게 10에서 멈춰요
      pieces.forEach(function (piece, index) {
        piece.style.setProperty("--i", Math.min(index, 10));
      });
      if (!section.classList.contains("is-seen")) revealObserver.observe(section);
    });
  }


  /* 10. 다른 파일과 함께 쓰는 도구 ------------------------------
     pages.js, picks.js 같은 다른 페이지의 스크립트가 Library.el(...)처럼 가져다 써요. */

  window.Library = {
    data: data,
    WEEKDAYS: WEEKDAYS,
    COVER_COLORS: COVER_COLORS,
    counts: { events: EVENT_COUNT, books: BOOK_COUNT, notices: NOTICE_COUNT },   // 메인 화면에 보여 주는 개수
    coverColor: coverColor,
    el: el,
    hideFromReader: hideFromReader,
    toDate: toDate,
    shortDate: shortDate,
    spokenDate: spokenDate,
    makeTime: makeTime,
    makeArrow: makeArrow,
    makeIds: makeIds,
    makeCover: makeCover,
    bookLink: bookLink,
    sortedPicks: sortedPicks,
    currentPick: currentPick,
    refreshReveal: setUpReveal,
    refreshScrollers: updateBookScrollers,
  };


  /* 실행 ------------------------------------------------------- */

  renderPick(currentPick());
  renderEvents(data.events);
  renderBooks(data.newBooks);
  renderNotices(data.notices);

  setUpMenu();
  setUpSearch();
  setUpBookScroller();
  setUpReveal();
})();
