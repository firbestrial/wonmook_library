/* ============================================================
   search.js  자료 검색 페이지와 책 정보 페이지를 그려요.

   책을 찾고 청구기호, 서가, 대출 상태를 정하는 일은 catalog.js가 해요.
   data.js, books.js, main.js, catalog.js 다음에 불러요.

   차례
    0. 준비
    1. 자료 검색 (search.html?q=찾는 말) 과 자동 완성
    2. 책 정보 (book.html?t=책 제목. 제목이 같은 책이 여럿이면 &c=청구기호 나 &n=몇 번째)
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


  // 출판사와 펴낸 해: "창비 · 2017년". 제목이 같은 책을 구별할 때 써요. 둘 다 없으면 빈 글
  function editionOf(book) {
    return [book.publisher, book.year ? book.year + "년" : ""].filter(Boolean).join(" · ");
  }

  // 책 한 권을 목록의 한 줄로: 작은 표지, 제목(링크), 지은이, 청구기호와 서가, 대출 상태.
  // 검색 결과와 책 정보의 "제목이 같은 다른 책"이 함께 써요.
  //   level  제목을 담는 태그 ("h2", "h3")
  //   name   제목 대신 보여 줄 글. 제목이 같은 책끼리 늘어놓을 때 출판사와 펴낸 해로 구별해 줘요
  function makeBookRow(book, level, name) {
    const row = el("li", "result");
    const cover = L.makeCover(book);
    cover.classList.add("cover--mini");

    const text = el("div", "result-text");
    const title = el(level || "h2", "result-title");
    // 제목 링크 하나가 줄 전체를 덮어요 (style.css의 .row-link::after)
    const link = el("a", "row-link");
    link.href = C.linkFor(book);
    if (name) {
      // 눈에는 구별하는 글만 보이지만 화면 낭독기는 제목부터 읽어요
      link.append(el("span", "visually-hidden", book.title + ", "), name);
    } else {
      link.textContent = book.title;
    }
    title.append(link);

    // 지은이, 청구기호, 서가, 대출 상태는 목록에 적혀 있을 때만 보여 줘요
    const meta = el("p", "result-meta");
    const callNumber = C.callNumberLabel(book, true);
    if (callNumber) meta.append(callNumber);
    if (book.shelfName) meta.append(el("span", null, book.shelfName));

    // 제목이 같은 책이 목록에 또 있으면 지은이 옆에 출판사와 펴낸 해도 적어서 어느 책인지 알 수 있게 해요
    const shared = !name && C.sameTitle(book).length > 1;
    const who = [book.author, shared ? editionOf(book) : ""].filter(Boolean).join(" · ");

    text.append(title);
    if (who) text.append(el("p", "result-author", who));
    if (meta.firstChild) text.append(meta);
    row.append(cover, text);
    const badge = C.statusBadge(book);
    if (badge) row.append(badge);
    return row;
  }


  /* 1. 자료 검색 -----------------------------------------------
     찾는 말이 제목, 지은이, 주제 가운데 하나에 들어 있는 책을 보여 줘요.
     결과는 찾는 곳, 분류, 정렬, 대출 가능한 책만 보기로 좁힐 수 있어요.
     지금 상태는 주소에 담겨요: search.html?q=시&in=title&kdc=8&sort=new&free=1

     결과가 많으면 한 번에 다 그리지 않아요. 앞의 PORTION권을 먼저 보여 주고,
     더 보기를 누를 때마다 PORTION권씩 이어서 보여 줘요. 남은 책이 SPARE권 이하면 마저 보여 줘요. */

  const PORTION = 30;
  const SPARE = 10;

  // 지금 shown권을 보고 있을 때, 다음에는 몇 권까지 보여 줄지
  function nextCount(shown, total) {
    const next = shown + PORTION;
    return total - next <= SPARE ? total : next;
  }

  function setUpSearchPage() {
    const form = document.querySelector(".search-form");
    const input = document.getElementById("search-input");
    const section = document.getElementById("results");
    const count = document.getElementById("result-count");
    const list = document.getElementById("result-list");
    const onlyFree = document.getElementById("available-only");
    const scopeBox = document.getElementById("search-scope");
    const classBox = document.getElementById("search-class");
    const sortBox = document.getElementById("search-sort");
    const filters = document.querySelector(".result-filters");
    const note = document.getElementById("sample-note");
    const moreBox = document.getElementById("result-more");
    const moreNote = document.getElementById("result-more-note");
    const moreButton = document.getElementById("result-more-button");
    if (!form || !input || !section || !count || !list || !onlyFree || !scopeBox || !classBox || !sortBox) return;

    const P = window.LibraryPrefs;
    const prefs = P ? P.read() : { searchScope: "all", availableOnly: false };
    const SORTS = ["match", "title", "new"];

    // 책 목록에 대출 상태가 없으면 "대출 가능한 책만 보기"는 쓸 수 없어서 감춰요
    const canPickFree = C.hasStatus;
    onlyFree.parentNode.hidden = !canPickFree;

    // 지금 상태: 찾는 말, 찾는 곳, 분류(첫 자리), 정렬, 대출 가능한 책만
    const state = { q: "", scope: "all", kdc: "", sort: "match", free: false };

    function isScope(value) {
      return C.scopes.some(function (scope) {
        return scope.id === value;
      });
    }

    // 주소 → 상태. 주소에 적혀 있지 않은 것은 설정에서 정한 처음 값을 써요
    function readState() {
      const scope = readParam("in");
      const kdc = readParam("kdc");
      const sort = readParam("sort");
      const free = readParam("free");
      state.q = readParam("q");
      state.scope = isScope(scope) ? scope : isScope(prefs.searchScope) ? prefs.searchScope : "all";
      state.kdc = /^[0-9]$/.test(kdc) ? kdc : "";
      state.sort = SORTS.indexOf(sort) !== -1 ? sort : "match";
      state.free = canPickFree && (free === "1" ? true : free === "0" ? false : prefs.availableOnly === true);
    }

    // 상태 → 주소. 다른 사람이 열어도 같은 결과가 나오게, 처음 값과 다른 것은 모두 적어요
    function address() {
      const parts = ["q=" + encodeURIComponent(state.q)];
      if (state.scope !== "all" || prefs.searchScope !== "all") parts.push("in=" + state.scope);
      if (state.kdc !== "") parts.push("kdc=" + state.kdc);
      if (state.sort !== "match") parts.push("sort=" + state.sort);
      if (canPickFree && (state.free || prefs.availableOnly === true)) parts.push("free=" + (state.free ? "1" : "0"));
      return "search.html?" + parts.join("&");
    }

    if (note) note.textContent = C.stateNote;

    // 찾는 곳을 고르는 칸: "전체에서", "제목에서" ...
    C.scopes.forEach(function (scope) {
      scopeBox.append(new Option(scope.name + "에서", scope.id));
    });

    // 분류를 고르는 칸: 지금 찾는 말에 맞는 책이 분류마다 몇 권인지 함께 적어요
    function fillClasses(counts) {
      classBox.textContent = "";
      classBox.append(new Option("모든 분류", ""));
      C.classes.forEach(function (item) {
        const books = counts[item.id] || 0;
        const option = new Option(item.id + "00 " + item.name + (books > 0 ? " (" + books + ")" : ""), item.id);
        option.disabled = books === 0 && state.kdc !== item.id;
        classBox.append(option);
      });
      classBox.value = state.kdc;
    }

    // 처음 값이 아닌 것을 고른 칸은 파랗게 표시해요
    function mark(box, isSet) {
      box.parentNode.classList.toggle("is-set", isSet);
    }

    // 결과가 없을 때의 안내
    function makeEmpty() {
      const row = el("li", "result-none empty");
      const narrowed = state.scope !== "all" || state.kdc !== "";
      const loose = C.search(state.q).length;                  // 조건을 모두 풀었을 때 나오는 권수

      // 대출 가능한 책만 보기 때문에 안 나온 경우
      if (loose > 0 && state.free && !narrowed) {
        row.textContent = "지금 빌릴 수 있는 책이 없어요. '대출 가능한 책만 보기'를 끄면 " + loose + "권이 나와요.";
        return row;
      }

      // 찾는 곳이나 분류를 좁혀서 안 나온 경우
      if (loose > 0) {
        const reset = el("button", "text-button", "조건을 풀고 다시 보기");
        reset.type = "button";
        reset.addEventListener("click", function () {
          state.scope = "all";
          state.kdc = "";
          state.free = false;
          update(false);
          scopeBox.focus();
        });
        row.append(el("p", null, "이 조건에 맞는 책이 없어요. 조건을 풀면 " + loose + "권이 나와요."), reset);
        return row;
      }

      // 어디에도 없는 경우: 글자가 조금 틀렸을 수 있으니 비슷한 책을 보여 줘요
      const request = el("a", null, "희망 도서로 신청");
      request.href = "guide.html#request";
      const lead = el("p");
      lead.append("찾는 책이 없어요. 다른 낱말로 찾아보거나 ", request, "해 보세요.");
      row.append(lead);

      const near = C.similar(state.q, 3);
      if (near.length > 0) {
        const nearList = el("ul", "near-list");
        nearList.setAttribute("role", "list");
        near.forEach(function (book) {
          // 제목과 지은이를 한 링크로 묶어서 누르는 자리를 넓혀요
          const item = el("li");
          const link = el("a", "near-link");
          link.href = C.linkFor(book);
          link.append(el("span", "near-book", book.title), " ", el("span", "near-author", book.author));
          item.append(link);
          nearList.append(item);
        });
        row.append(el("p", "near-title", "혹시 이 책을 찾으셨나요?"), nearList);
      }
      return row;
    }

    // 최근에 찾은 말: 찾는 말이 없을 때만 검색창 아래에 보여 줘요
    const recentBox = document.getElementById("recent");
    const recentList = document.getElementById("recent-list");
    const recentClear = document.getElementById("recent-clear");

    function showRecent() {
      if (!recentBox || !recentList) return;
      const words = P && !state.q ? P.readRecent() : [];
      recentList.textContent = "";
      words.forEach(function (word) {
        const item = el("li");
        const link = el("a", "choice", word);
        link.href = "search.html?q=" + encodeURIComponent(word);
        item.append(link);
        recentList.append(item);
      });
      recentBox.hidden = words.length === 0;
    }

    if (recentClear) {
      recentClear.addEventListener("click", function () {
        if (P) P.clearRecent();
        showRecent();
        input.focus();
      });
    }

    let found = [];            // 지금 찾은 책들
    let shown = 0;             // 그 가운데 화면에 그린 수

    // 찾은 책을 upTo권까지 그려요. 이미 그린 줄은 그대로 두고 뒤에 이어 붙여요
    function drawUpTo(upTo) {
      for (let i = shown; i < upTo && i < found.length; i += 1) list.append(makeBookRow(found[i], "h2"));
      shown = Math.min(Math.max(shown, upTo), found.length);
      if (moreBox && moreNote) {
        moreBox.hidden = shown >= found.length;
        moreNote.textContent = found.length + "권 가운데 " + shown + "권을 보고 있어요.";
      }
    }

    // 몇 권까지 보고 있었는지를 방문 기록에 적어 둬요. 책 정보를 보고 뒤로 돌아오면 보던 데까지 다시 그려요
    function rememberShown() {
      try {
        window.history.replaceState({ shown: shown }, "", window.location.href);
      } catch (error) {
        /* 적어 둘 수 없는 곳에서는 돌아왔을 때 앞부분만 보여요 */
      }
    }

    function rememberedShown() {
      try {
        const kept = window.history.state && window.history.state.shown;
        return typeof kept === "number" && kept > 0 ? Math.floor(kept) : 0;
      } catch (error) {
        return 0;
      }
    }

    if (moreButton) {
      moreButton.addEventListener("click", function () {
        const first = shown;
        drawUpTo(nextCount(shown, found.length));
        rememberShown();
        // 새로 나온 첫 책으로 초점을 옮겨서, 키보드로도 이어서 볼 수 있게 해요.
        // 화면은 그대로 두고, 그 책이 화면 밖에 걸쳐 있을 때만 보이는 데까지 움직여요
        const row = list.children[first];
        const link = row ? row.querySelector("a") : null;
        if (!link) return;
        link.focus({ preventScroll: true });
        const box = row.getBoundingClientRect();
        if (box.top < 0 || box.bottom > window.innerHeight) row.scrollIntoView({ block: "nearest" });
      });
    }

    function show() {
      input.value = state.q;
      list.textContent = "";
      found = [];
      shown = 0;
      if (moreBox) moreBox.hidden = true;
      scopeBox.value = state.scope;
      sortBox.value = state.sort;
      onlyFree.checked = state.free;
      mark(scopeBox, state.scope !== "all");
      mark(classBox, state.kdc !== "");
      mark(sortBox, state.sort !== "match");
      showRecent();

      if (!state.q) {
        section.hidden = true;
        count.textContent = "";
        return;
      }

      fillClasses(C.countByClass(state.q, { availableOnly: state.free, scope: state.scope }));
      found = C.search(state.q, { availableOnly: state.free, scope: state.scope, kdc: state.kdc, sort: state.sort });
      section.hidden = false;
      count.textContent = "'" + state.q + "' 검색 결과 " + found.length + "권";
      // 조건을 다 풀어도 없는 말이면 좁히는 칸은 쓸 데가 없으니 감춰요
      if (filters) filters.hidden = found.length === 0 && C.search(state.q).length === 0;

      if (found.length === 0) {
        list.append(makeEmpty());
        return;
      }
      // 처음에는 앞부분만. 더 보기로 늘려 둔 채 돌아왔으면 그만큼 다시 그려요
      drawUpTo(Math.max(nextCount(0, found.length), rememberedShown()));
    }

    // 상태가 바뀌면 주소를 고치고 다시 그려요. 새로 찾을 때만 뒤로 가기에 남겨요
    function update(isNewSearch) {
      try {
        window.history[isNewSearch ? "pushState" : "replaceState"](null, "", address());
      } catch (error) {
        /* 주소를 바꿀 수 없는 곳(파일로 바로 연 경우)에서도 검색은 돼요 */
      }
      show();
    }

    function runSearch(words) {
      closeSuggest();
      state.q = String(words || "").trim();
      state.kdc = "";                        // 새로 찾으면 분류 좁히기는 풀어요
      if (P) P.addRecent(state.q);
      update(true);
    }

    // 찾기를 누르면 페이지를 새로 열지 않고 그 자리에서 결과를 바꿔요.
    // (빈 칸으로 누른 경우는 main.js가 먼저 막고 안내를 보여 줘요)
    form.addEventListener("submit", function (event) {
      if (event.defaultPrevented) return;
      event.preventDefault();
      runSearch(input.value);
    });

    // 뒤로 가기, 앞으로 가기를 누르면 그때의 검색 결과로 돌아가요
    window.addEventListener("popstate", function () {
      closeSuggest();
      readState();
      show();
    });

    onlyFree.addEventListener("change", function () {
      state.free = onlyFree.checked;
      update(false);
    });
    scopeBox.addEventListener("change", function () {
      state.scope = scopeBox.value;
      update(false);
    });
    classBox.addEventListener("change", function () {
      state.kdc = classBox.value;
      update(false);
    });
    sortBox.addEventListener("change", function () {
      state.sort = sortBox.value;
      update(false);
    });


    /* 자동 완성: 두 글자부터 검색창 아래에 제목과 지은이를 많아야 다섯 줄 보여 줘요.
       화살표로 고르고 Enter로 찾고, Esc로 닫아요. 마우스나 손가락으로 눌러도 돼요. */
    const suggestBox = document.getElementById("suggest-list");
    let hints = [];            // 지금 보여 주는 줄
    let active = -1;           // 화살표로 고른 줄. -1은 아직 고르지 않음

    if (suggestBox) {
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-controls", "suggest-list");
      input.setAttribute("aria-expanded", "false");
    }

    function closeSuggest() {
      hints = [];
      active = -1;
      if (!suggestBox) return;
      suggestBox.hidden = true;
      suggestBox.textContent = "";
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }

    function setActive(index) {
      active = index;
      Array.prototype.forEach.call(suggestBox.children, function (row, rowIndex) {
        row.classList.toggle("is-active", rowIndex === index);
        row.setAttribute("aria-selected", rowIndex === index ? "true" : "false");
      });
      if (index >= 0) input.setAttribute("aria-activedescendant", "suggest-" + index);
      else input.removeAttribute("aria-activedescendant");
    }

    function openSuggest() {
      if (!suggestBox) return;
      const found = C.suggest(input.value, 5);
      if (found.length === 0) {
        closeSuggest();
        return;
      }
      hints = found;
      active = -1;
      suggestBox.textContent = "";
      hints.forEach(function (hint, index) {
        const row = el("li", "suggest-item");
        row.id = "suggest-" + index;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.append(el("span", "suggest-text", hint.text), el("span", "suggest-kind", hint.kind));
        // 누르는 순간 검색창이 초점을 잃으면 목록이 먼저 닫혀 버려서, 초점을 그대로 둬요
        row.addEventListener("mousedown", function (event) {
          event.preventDefault();
        });
        row.addEventListener("click", function () {
          input.value = hint.text;
          runSearch(hint.text);
        });
        suggestBox.append(row);
      });
      suggestBox.hidden = false;
      input.setAttribute("aria-expanded", "true");
      input.removeAttribute("aria-activedescendant");
    }

    if (suggestBox) {
      input.addEventListener("input", openSuggest);
      input.addEventListener("blur", closeSuggest);

      input.addEventListener("keydown", function (event) {
        if (event.isComposing || event.keyCode === 229) return;   // 한글을 조합하는 중에는 건드리지 않아요
        const isOpen = !suggestBox.hidden;

        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (!isOpen) {
            if (event.key === "ArrowUp") return;
            openSuggest();
            if (hints.length === 0) return;
            event.preventDefault();
            setActive(0);
            return;
          }
          event.preventDefault();
          const last = hints.length - 1;
          if (event.key === "ArrowDown") setActive(active >= last ? 0 : active + 1);
          else setActive(active <= 0 ? last : active - 1);
        } else if (event.key === "Enter") {
          // 고른 줄이 있으면 그 말로 찾고, 없으면 적은 말 그대로 찾아요
          if (isOpen && active >= 0) {
            event.preventDefault();
            const chosen = hints[active].text;
            input.value = chosen;
            runSearch(chosen);
          }
        } else if (event.key === "Escape") {
          if (isOpen) {
            event.preventDefault();
            closeSuggest();
          }
        }
      });
    }

    readState();
    if (state.q && P) P.addRecent(state.q);    // 메인 화면에서 찾아 넘어온 말도 기억해요
    show();
  }


  /* 2. 책 정보 -------------------------------------------------
     책 한 권의 정보와 대출 상태, 서가 위치로 가는 버튼.
     그 아래에는 비슷한 주제의 책을 보여 줘요. */

  function addInfo(rows, name, content) {
    if (content === "" || content === null || content === undefined) return;
    const value = el("dd");
    value.append(content);
    rows.append(el("dt", null, name), value);
  }

  // 반납 예정일: "12월 21일 (월)"
  function dueText(date) {
    return L.spokenDate(date, false) + " (" + L.WEEKDAYS[date.getDay()] + ")";
  }

  // 권마다 상태를 적은 표 (여러 권 가운데 대출 중인 책이 있을 때만)
  function makeCopyTable(book) {
    const table = el("table", "copy-table");
    table.append(el("caption", "visually-hidden", "권마다의 대출 상태"));

    const head = el("tr");
    ["책", "상태", "반납 예정일"].forEach(function (name) {
      const cell = el("th", null, name);
      cell.scope = "col";
      head.append(cell);
    });
    const top = el("thead");
    top.append(head);

    const body = el("tbody");
    C.copyStates(book).forEach(function (copy) {
      const row = el("tr");
      const name = el("th", null, copy.name);
      name.scope = "row";
      const state = el("td", "copy-" + copy.state, copy.text);
      const due = el("td", null, copy.due ? dueText(copy.due) : "");
      row.append(name, state, due);
      body.append(row);
    });

    table.append(top, body);
    return table;
  }

  // 비슷한 주제의 책: 분류 번호가 가까운 책을 표지와 함께 여섯 권까지.
  // 메인 화면의 새로 들어온 책과 같은 모양이에요 (휴대폰에서는 옆으로 넘겨요)
  function renderSameSubject(book) {
    const section = document.getElementById("same-subject");
    const list = document.getElementById("same-list");
    if (!section || !list) return;

    const others = C.sameSubject(book, 6);
    others.forEach(function (other) {
      const item = el("li", "book reveal-item");
      const link = el("a", "book-link");
      link.href = C.linkFor(other);
      const title = el("p", "book-title", other.title);
      // 지은이는 눈에 보이지 않지만 화면 낭독기는 읽어 줘요
      if (other.author) title.append(el("span", "visually-hidden", ", " + other.author));
      link.append(L.makeCover(other), title);
      item.append(link);
      list.append(item);
    });
    section.hidden = others.length === 0;
    L.refreshScrollers();
  }

  // 제목이 같은 다른 책: 출판사나 판이 다른 같은 제목의 책이 목록에 따로 있을 때만 보여 줘요.
  // 제목은 모두 같으니까 줄마다 출판사와 펴낸 해를 앞세워서 구별해요.
  // TWIN_ROWS권까지만 보여 주고, 더 있으면 "모두 보기"가 그 제목으로 찾은 검색 결과로 이어져요
  const TWIN_ROWS = 10;

  function renderTwins(book) {
    const section = document.getElementById("twin-books");
    const list = document.getElementById("twin-list");
    const more = document.getElementById("twin-more");
    if (!section || !list) return;

    const group = C.sameTitle(book);
    let drawn = 0;
    group.forEach(function (other, index) {
      if (other === book || drawn >= TWIN_ROWS) return;
      // 출판사도 펴낸 해도 적혀 있지 않으면 목록에서 몇 번째 책인지로 불러요
      list.append(makeBookRow(other, "h3", editionOf(other) || "같은 제목의 책 " + (index + 1)));
      drawn += 1;
    });
    if (more) {
      more.href = "search.html?q=" + encodeURIComponent(book.title) + "&in=title";
      more.hidden = group.length - 1 <= TWIN_ROWS;
    }
    section.hidden = group.length < 2;
  }

  function renderBookPage() {
    const box = document.getElementById("book-detail");
    if (!box) return;

    const wanted = readParam("t");
    const book = C.find(wanted, { callNumber: readParam("c"), number: readParam("n") });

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
    text.append(el("h1", null, book.title));
    if (book.author) text.append(el("p", "book-detail-author", book.author));
    if (book.summary) text.append(el("p", "book-summary", book.summary));

    const rows = el("dl", "info-rows");
    addInfo(rows, "출판사", book.publisher);
    addInfo(rows, "펴낸 해", book.year ? book.year + "년" : "");
    addInfo(rows, "ISBN", book.isbn);
    addInfo(rows, "청구기호", C.callNumberLabel(book, false));
    if (book.shelf) {
      addInfo(rows, "위치", book.shelfName + (book.shelf.label ? " (" + book.shelf.label + ")" : ""));
    }

    const badge = C.statusBadge(book);
    if (badge) {
      const state = el("div");
      const line = el("div", "status-line");
      line.append(badge);
      const detail = C.statusDetail(book);
      if (detail) line.append(el("span", null, detail));
      state.append(line);
      addInfo(rows, "대출 상태", state);
      // 여러 권 가운데 지금 빌릴 수 없는 책이 있으면 권마다의 상태를 표로 보여 줘요.
      // 휴대폰에서는 표가 들어갈 자리가 좁아서, 이 줄만 이름과 내용을 위아래로 쌓아요 (pages.css의 .info-wide)
      if (book.copies > 1 && book.available < book.copies) {
        state.append(makeCopyTable(book));
        const cell = state.parentNode;                         // 내용 칸(dd)과 그 앞의 이름 칸(dt)
        cell.classList.add("info-wide");
        cell.previousElementSibling.classList.add("info-wide");
      }
    } else if (book.copies > 1) {
      // 목록에 대출 상태가 없을 때: 몇 권 있는지만 알려 줘요
      addInfo(rows, "권수", book.copies + "권");
    }
    text.append(rows);

    // 이 페이지에서 할 일은 하나: 서가 위치 보기
    const actions = el("div", "book-actions");
    if (book.shelf) {
      const where = el("a", "button", "서가 위치 보기");
      where.href = C.shelfLink(book.shelf);
      actions.append(where);
    }
    if (C.stateNote) actions.append(el("p", "small-note", C.stateNote));
    text.append(actions);

    card.append(coverBox, text);
    box.append(card);

    renderTwins(book);
    renderSameSubject(book);
  }


  /* 실행 ------------------------------------------------------- */

  if (page === "search") {
    setUpSearchPage();
  } else if (page === "book") {
    renderBookPage();
    L.refreshReveal();
  }
})();
