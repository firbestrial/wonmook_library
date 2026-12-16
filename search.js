/* ============================================================
   search.js  자료 검색 페이지와 책 정보 페이지를 그려요.

   책을 찾고 청구기호, 서가, 대출 상태를 정하는 일은 catalog.js가 해요.
   data.js, books.js, main.js, catalog.js 다음에 불러요.

   차례
    0. 준비
    1. 자료 검색 (search.html?q=찾는 말)
    2. 책 정보 (book.html?t=책 제목)
   ============================================================ */

(function () {
  "use strict";

  /* 0. 준비 ---------------------------------------------------- */

  const L = window.Library;
  const C = window.Catalog;
  const el = L.el;
  const main = document.querySelector("main");
  const page = main ? main.getAttribute("data-page") : "";

  // 주소의 ?이름=값 읽기: search.html?q=시 → readParam("q")는 "시"
  function readParam(name) {
    try {
      return (new URLSearchParams(window.location.search).get(name) || "").trim();
    } catch (error) {
      return "";
    }
  }


  /* 1. 자료 검색 -----------------------------------------------
     찾는 말이 제목, 지은이, 주제 가운데 하나에 들어 있는 책을 보여 줘요. */

  function setUpSearchPage() {
    const form = document.querySelector(".search-form");
    const input = document.getElementById("search-input");
    const section = document.getElementById("results");
    const count = document.getElementById("result-count");
    const list = document.getElementById("result-list");
    const onlyFree = document.getElementById("available-only");
    const note = document.getElementById("sample-note");
    if (!form || !input || !section || !count || !list || !onlyFree) return;

    let query = readParam("q");

    // "대출 가능한 책만 보기"는 설정에서 정한 값으로 시작해요
    onlyFree.checked = Boolean(window.LibraryPrefs && window.LibraryPrefs.read().availableOnly);
    if (note) note.textContent = C.SAMPLE_NOTE;

    function makeResult(book) {
      const row = el("li", "result");
      const cover = L.makeCover(book);
      cover.classList.add("cover--mini");

      const text = el("div", "result-text");
      const title = el("h2", "result-title");
      // 제목 링크 하나가 줄 전체를 덮어요 (style.css의 .row-link::after)
      const link = el("a", "row-link", book.title);
      link.href = L.bookLink(book.title);
      title.append(link);

      const meta = el("p", "result-meta");
      meta.append(C.callNumberLabel(book, true));
      if (book.shelfName) meta.append(el("span", null, book.shelfName));

      text.append(title, el("p", "result-author", book.author), meta);
      row.append(cover, text, C.statusBadge(book));
      return row;
    }

    function makeEmpty(hiddenCount) {
      const row = el("li", "result-none empty");
      if (hiddenCount > 0) {
        row.textContent = "지금 빌릴 수 있는 책이 없어요. '대출 가능한 책만 보기'를 끄면 " + hiddenCount + "권이 나와요.";
        return row;
      }
      const request = el("a", null, "희망 도서로 신청");
      request.href = "guide.html#request";
      row.append("찾는 책이 없어요. 다른 낱말로 찾아보거나 ", request, "해 보세요.");
      return row;
    }

    function show() {
      input.value = query;
      list.textContent = "";

      if (!query) {
        section.hidden = true;
        count.textContent = "";
        return;
      }

      const found = C.search(query, { availableOnly: onlyFree.checked });
      section.hidden = false;
      count.textContent = "'" + query + "' 검색 결과 " + found.length + "권";

      if (found.length === 0) {
        const all = onlyFree.checked ? C.search(query).length : 0;
        list.append(makeEmpty(all));
        return;
      }
      found.forEach(function (book) {
        list.append(makeResult(book));
      });
    }

    // 찾기를 누르면 페이지를 새로 열지 않고 그 자리에서 결과를 바꿔요.
    // (빈 칸으로 누른 경우는 main.js가 먼저 막고 안내를 보여 줘요)
    form.addEventListener("submit", function (event) {
      if (event.defaultPrevented) return;
      event.preventDefault();
      query = input.value.trim();
      try {
        window.history.pushState(null, "", "search.html?q=" + encodeURIComponent(query));
      } catch (error) {
        /* 주소를 바꿀 수 없는 곳(파일로 바로 연 경우)에서도 검색은 돼요 */
      }
      show();
    });

    // 뒤로 가기, 앞으로 가기를 누르면 그때의 검색 결과로 돌아가요
    window.addEventListener("popstate", function () {
      query = readParam("q");
      show();
    });

    onlyFree.addEventListener("change", show);

    show();
  }


  /* 2. 책 정보 -------------------------------------------------
     책 한 권의 정보와 대출 상태, 서가 위치로 가는 버튼. */

  function addInfo(rows, name, content) {
    if (content === "" || content === null || content === undefined) return;
    const value = el("dd");
    value.append(content);
    rows.append(el("dt", null, name), value);
  }

  // 권마다 상태를 적은 목록 (두 권 넘게 있을 때만)
  function makeCopyList(book) {
    const list = el("ul", "copy-list");
    list.setAttribute("role", "list");
    for (let number = 1; number <= book.copies; number += 1) {
      const due = book.due[number - 1 - book.available];
      const state = number <= book.available ? "대출 가능" : L.spokenDate(due, false) + " 반납 예정";
      list.append(el("li", null, number + "번 책: " + state));
    }
    return list;
  }

  function renderBookPage() {
    const box = document.getElementById("book-detail");
    if (!box) return;

    const wanted = readParam("t");
    const book = C.find(wanted);

    // 목록에 없는 책이면 안내만 보여 줘요
    if (!book) {
      const card = el("div", "card empty reveal-item");
      const back = el("a", "text-link text-link--line", "자료 검색에서 다시 찾아보기");
      back.href = "search.html";
      card.append(el("h1", "visually-hidden", "책 정보"), el("p", null, "이 책의 정보를 찾지 못했어요."), back);
      box.append(card);
      return;
    }

    document.title = book.title + " | 원묵 도서관";

    const card = el("article", "card book-detail reveal-item");
    const coverBox = el("div", "book-detail-cover");
    coverBox.append(L.makeCover(book));

    const text = el("div");
    text.append(el("h1", null, book.title), el("p", "book-detail-author", book.author));

    const rows = el("dl", "info-rows");
    addInfo(rows, "출판사", book.publisher);
    addInfo(rows, "펴낸 해", book.year ? book.year + "년" : "");
    addInfo(rows, "청구기호", C.callNumberLabel(book, false));
    if (book.shelf) {
      addInfo(rows, "위치", book.shelfName + (book.shelf.label ? " (" + book.shelf.label + ")" : ""));
    }

    const state = el("div");
    const line = el("div", "status-line");
    line.append(C.statusBadge(book));
    const detail = C.statusDetail(book);
    if (detail) line.append(el("span", null, detail));
    state.append(line);
    if (book.copies > 1) state.append(makeCopyList(book));
    addInfo(rows, "대출 상태", state);
    text.append(rows);

    // 이 페이지에서 할 일은 하나: 서가 위치 보기
    const actions = el("div", "book-actions");
    if (book.shelf) {
      const where = el("a", "button", "서가 위치 보기");
      where.href = C.shelfLink(book.shelf);
      actions.append(where);
    }
    if (C.SAMPLE_NOTE) actions.append(el("p", "small-note", C.SAMPLE_NOTE));
    text.append(actions);

    card.append(coverBox, text);
    box.append(card);
  }


  /* 실행 ------------------------------------------------------- */

  if (page === "search") {
    setUpSearchPage();
  } else if (page === "book") {
    renderBookPage();
    L.refreshReveal();
  }
})();
