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
     모든 공지를 최근 날짜부터. 글(body)이 있는 공지는 누르면 펼쳐져요.
     poster가 있는 공지는 글을 안내판 모양으로 보여 줘요(makePoster). */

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
        if (item.info.poster) {
          body.classList.add("notice-body--poster");
          body.append(makePoster(item.info.poster, paragraphs, item.info.title));
        } else {
          paragraphs.forEach(function (paragraph) {
            body.append(el("p", null, paragraph));
          });
        }
        details.append(summary, body);
        row.append(details);
      }
      list.append(row);
    });
  }

  /* 안내판 모양 공지 (poster)
     도서관 앞에 붙인 안내판을 그대로 옮겨요. data.js에는 이렇게 적어요.
       poster: { look: "christmas", title: ["2026 겨울방학", "대출 권수 확대."] }
     look은 안내판의 그림(POSTER_LOOKS), title은 안내판의 큰 제목이에요. 한 칸이 한 줄이고, 없으면 공지 제목을 써요.
     글(body)의 한 칸이 안내판의 한 줄이에요. [휴관안내]처럼 대괄호로 묶은 줄은 종이 띠 제목,
     •로 시작하는 줄은 점을 찍은 줄, 나머지는 바로 위 줄에 이어지는 줄이에요. */
  const POSTER_LOOKS = {
    christmas: { art: "images/poster-tree.svg", width: 320, height: 440 },  // 빨간 바탕에 트리
  };

  function makePoster(poster, lines, noticeTitle) {
    const info = poster && typeof poster === "object" ? poster : {};
    const look = POSTER_LOOKS[typeof poster === "string" ? poster : info.look] || null;
    const box = el("div", "poster" + (look ? " poster--art" : ""));
    const words = el("div", "poster-words");

    // 큰 제목은 바로 위 공지 제목과 같은 말이라 화면 낭독기는 한 번만 읽어요
    const title = L.hideFromReader(el("p", "poster-title"));
    [].concat(info.title || noticeTitle).forEach(function (line, index) {
      if (index > 0) title.append(document.createElement("br"));
      title.append(String(line));
    });
    words.append(title);

    let list = null;
    lines.forEach(function (line) {
      const text = String(line).trim();
      if (!text) return;
      const label = text.match(/^\[\s*(.+?)\s*\]$/);
      if (label) {
        const tag = el("p", "poster-label");
        tag.append(el("span", null, label[1]));
        words.append(tag);
        list = null;
        return;
      }
      if (!list) {
        list = el("ul", "poster-lines");
        list.setAttribute("role", "list");
        words.append(list);
      }
      const dot = text.match(/^[•●]\s*(.*)$/);
      list.append(el("li", dot ? "is-dot" : "is-more", dot ? dot[1] : text));
    });
    box.append(words);

    if (look) {
      const art = el("img", "poster-art");
      art.src = look.art;
      art.alt = "";
      art.width = look.width;
      art.height = look.height;
      art.decoding = "async";
      box.append(art);
    }
    return box;
  }

  // 메인 화면에서 넘어온 공지는 펼쳐서 보여 줘요
  function openNotice(target) {
    const details = target.querySelector("details");
    if (details) details.open = true;
  }

  // 따로 가리킨 공지가 없을 때, 맨 위 공지가 안내판이면 처음부터 펼쳐 둬요
  function openNewestPoster() {
    const first = document.querySelector("#notice-all .notice-item");
    const details = first && first.querySelector("details");
    if (details && first.querySelector(".poster")) details.open = true;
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

    // 책장마다의 분류 번호 범위표. 벽 책장은 칸 범위가 없어서 한 줄로 묶어요
    const table = document.getElementById("range-rows");
    const shelves = data.shelves || [];
    const walls = shelves.filter(function (shelf) {
      return shelf.wall;
    });
    if (table && C) {
      const addRow = function (id, name, numbers, label, sides) {
        const row = document.createElement("tr");
        row.id = "row-" + id;
        const head = el("th", null, name);
        head.scope = "row";
        // 면에 붙은 이름표: "가운데 7번 책장" 아래에 작게 "M·N면"
        if (sides) head.append(" ", el("span", "range-sides", sides));
        // "199.1~325.04"처럼 긴 범위는 좁은 화면에서 ~ 뒤에서 줄을 바꿀 수 있게 해요
        const range = el("td", "range-numbers");
        numbers.split("~").forEach(function (part, index) {
          if (index > 0) range.append("~", document.createElement("wbr"));
          range.append(part);
        });
        row.append(head, range, el("td", "range-label", label));
        table.append(row);
      };
      shelves.forEach(function (shelf) {
        if (shelf.wall) return;
        const sides = shelf.faces ? sideLabels(shelf) : [];
        addRow(shelf.id, C.shelfName(shelf), C.shelfRange(shelf) || "모든 번호", shelf.label || C.shelfClasses(shelf), sides.length ? sides.join("·") + "면" : "");
      });
      if (walls.length) addRow("wall", "벽 책장", "칸 범위 없음", "시리즈물이 있을 수 있어요");
    }

    // 배치도: data.js의 map(col, row, wide, tall)을 모눈 위의 자리로 옮겨요.
    // 모눈의 칸 수는 가장 먼 자리에 맞춰요
    const floor = document.getElementById("floor");
    if (floor) {
      const spots = [];        // 예전 모양의 배치도에 놓은 것들: { name, map }
      let cols = 1, rows = 1;
      const place = function (node, map) {
        node.style.gridColumn = map.col + " / span " + (map.wide || 1);
        node.style.gridRow = map.row + " / span " + (map.tall || 1);
        cols = Math.max(cols, map.col + (map.wide || 1) - 1);
        rows = Math.max(rows, map.row + (map.tall || 1) - 1);
      };
      // 책장 바로 아래 줄에 번호를 달아요. 좁은 화면에서도 번호가 들어가게 양옆 통로까지 써요
      const placeBelow = function (node, map) {
        const from = Math.max(1, map.col - 1);
        node.style.gridColumn = from + " / " + (map.col + (map.wide || 1) + 1);
        node.style.gridRow = String(map.row + (map.tall || 1));
        rows = Math.max(rows, map.row + (map.tall || 1));
      };
      // 책장 번호: "위쪽 벽 7번 책장"의 7
      const numberOf = function (shelf) {
        const found = /(\d+)\D*$/.exec(shelf.name || shelf.id);
        return found ? String(Number(found[1])) : shelf.short || shelf.id;
      };
      shelves.forEach(function (shelf) {
        if (!shelf.map) return;
        if (shelf.wall) {
          // 벽 책장: 단을 나누지 않고 통으로
          const spot = el("div", "floor-wall");
          spot.id = "spot-" + shelf.id;
          spot.append(el("span", "floor-num", numberOf(shelf)));
          place(spot, shelf.map);
          floor.append(spot);
        } else if (shelf.faces) {
          // 가운데 양면 책장: 왼쪽 면과 오른쪽 면에 칸이 faces개씩. 1칸이 위쪽
          const spot = el("div", "floor-case");
          spot.id = "spot-" + shelf.id;
          spot.style.setProperty("--cells", shelf.faces);
          ["L", "R"].forEach(function (face, side) {
            for (let cell = 1; cell <= shelf.faces; cell += 1) {
              const box = el("span", "floor-cell");
              box.id = "cell-" + shelf.id + "-" + face + cell;
              box.style.gridColumn = String(side + 1);
              box.style.gridRow = String(cell);
              spot.append(box);
            }
          });
          place(spot, shelf.map);
          floor.append(spot);
          const label = el("span", "floor-case-num", numberOf(shelf));
          placeBelow(label, shelf.map);
          floor.append(label);
          // 면에 붙은 이름표(A~V)는 책장 바로 위 줄에, 면마다 그 면 위에
          const sides = sideLabels(shelf);
          if (sides.length && shelf.map.row > 1) {
            // 책장 번호처럼 양옆 통로까지 쓰고, 그 안에서 면마다 그 면 위의 칸에 놓아요
            const wide = shelf.map.wide || 1;
            const from = Math.max(1, shelf.map.col - 1);
            const to = shelf.map.col + wide + 1;
            const tags = el("span", "floor-sides");
            tags.style.gridColumn = from + " / " + to;
            tags.style.gridRow = String(shelf.map.row - 1);
            tags.style.setProperty("--side-cols", to - from);
            const half = Math.max(1, Math.floor(wide / 2));
            ["L", "R"].forEach(function (face, side) {
              const tag = el("span", "floor-side", sides[side]);
              tag.id = "side-" + shelf.id + "-" + face;
              const start = shelf.map.col - from + 1 + side * half;
              tag.style.gridColumn = start + " / span " + (side === 0 ? half : Math.max(1, wide - half));
              tags.append(tag);
            });
            floor.append(tags);
          }
        } else {
          const spot = el("div", "floor-spot", shelf.short || shelf.id);
          spot.id = "spot-" + shelf.id;
          place(spot, shelf.map);
          floor.append(spot);
          spots.push({ name: shelf.short || shelf.id, map: shelf.map });
        }
      });
      (data.places || []).forEach(function (item) {
        if (!item.map) return;
        const spot = el("div", "floor-spot floor-spot--place", item.label);
        place(spot, item.map);
        floor.append(spot);
        spots.push({ name: item.label, map: item.map });
      });
      floor.style.setProperty("--floor-cols", cols);
      floor.style.setProperty("--floor-rows", rows);
      const real = shelves.some(function (shelf) {
        return shelf.wall || shelf.faces;
      });
      if (real) floor.classList.add("floor--real");
      floorLabel = real ? describeBookcases(shelves) : describeFloor(spots);
      floor.setAttribute("aria-label", floorLabel);
    }
  }

  // 실제 배치를 글로: "도서관 배치도. 위쪽 벽 책장 24개(왼쪽부터 1번~24번), 가운데 책장 11개, ..."
  // 책장 이름에서 번호를 뺀 부분("위쪽 벽", "가운데")으로 묶어요
  function describeBookcases(shelves) {
    const groups = [];
    shelves.forEach(function (shelf) {
      const key = String(shelf.name || shelf.id).replace(/\s*\d+번\s*책장$/, "").trim();
      let group = groups.filter(function (item) {
        return item.key === key;
      })[0];
      if (!group) {
        group = { key: key, count: 0, faces: 0 };
        groups.push(group);
      }
      group.count += 1;
      group.faces = Math.max(group.faces, shelf.faces || 0);
    });
    const parts = groups.map(function (group) {
      return group.key + " 책장 " + group.count + "개";
    });
    const faces = groups.filter(function (group) {
      return group.faces;
    });
    let text = "도서관 배치도. " + parts.join(", ") + "가 있어요. 번호는 왼쪽부터, 옆 벽은 위에서부터 세요.";
    if (faces.length) {
      text += " " + faces[0].key + " 책장은 양면 책장이라 왼쪽 면과 오른쪽 면에 칸이 " + faces[0].faces + "개씩 있고, 위쪽 벽 쪽이 1칸이에요.";
      // 면 이름표: "1번 책장 왼쪽 면이 A면, 오른쪽 면이 B면이고, 이렇게 차례로 11번 책장 오른쪽 면이 V면이에요."
      const named = shelves.filter(function (shelf) {
        return shelf.faces && sideLabels(shelf).length === 2;
      });
      if (named.length) {
        const C = window.Catalog;
        const first = named[0], last = named[named.length - 1];
        const firstSides = sideLabels(first), lastSides = sideLabels(last);
        text += " 면마다 이름표가 붙어 있어요. " + C.shelfName(first) + " 왼쪽 면이 " + firstSides[0] + "면, 오른쪽 면이 " + firstSides[1] + "면";
        text += named.length > 1 ? "이고, 이렇게 차례로 " + C.shelfName(last) + " 오른쪽 면이 " + lastSides[1] + "면이에요." : "이에요.";
      }
    }
    return text;
  }

  // 양면 책장의 면 이름표 [왼쪽, 오른쪽]. 둘 다 적혀 있을 때만, 아니면 빈 목록
  function sideLabels(shelf) {
    const sides = shelf && Array.isArray(shelf.sides) ? shelf.sides.map(function (side) {
      return String(side || "").trim();
    }) : [];
    return sides.length >= 2 && sides[0] && sides[1] ? sides.slice(0, 2) : [];
  }

  // 찾는 책이 있는 책장을 크게: 칸마다 꽂힌 책의 청구기호 범위를 적은 표. 찾는 칸은 초록으로.
  // 배치도의 칸은 휴대폰에서 아주 가늘어서, 어느 면의 몇째 칸인지는 이 표로 봐요
  function showBookcase(zoom, spot) {
    const bookcase = spot.bookcase;
    const cells = data.shelfCells || {};
    if (!bookcase.faces) return;
    const table = el("table", "case-zoom-table");
    table.append(el("caption", null, bookcase.name + "의 칸"));
    const head = document.createElement("tr");
    head.append(el("td"));
    const C = window.Catalog;
    const sides = sideLabels(bookcase);
    ["L", "R"].forEach(function (face, side) {
      const th = el("th", null, sides[side] ? (face === "L" ? "왼쪽 " : "오른쪽 ") + sides[side] + "면" : C.faceName(bookcase, face));
      th.scope = "col";
      head.append(th);
    });
    const thead = document.createElement("thead");
    thead.append(head);
    const body = document.createElement("tbody");
    for (let cell = 1; cell <= bookcase.faces; cell += 1) {
      const row = document.createElement("tr");
      const name = el("th", null, cell + "칸");
      name.scope = "row";
      row.append(name);
      ["L", "R"].forEach(function (face) {
        const id = bookcase.id + "-" + face + cell;
        const range = cells[id];
        const box = el("td");
        if (range && range.s && range.e) {
          box.append(String(range.s), " ~", document.createElement("wbr"), " " + String(range.e));
        }
        if (id === spot.id) {
          box.className = "is-here";
          box.append(el("span", "visually-hidden", " (찾는 칸)"));
        }
        row.append(box);
      });
      body.append(row);
    }
    table.append(thead, body);
    zoom.append(table);
    zoom.hidden = false;
  }

  // 배치도를 볼 수 없는 사람을 위해, 어디에 무엇이 있는지를 글로 적어요. (칸 범위가 없는 예전 모양의 배치도)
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

  // 책 정보에서 "서가 위치 보기"로 넘어오면(guide.html#shelf-F07-L3) 그 칸을 배치도에서도, 표에서도 표시해요.
  // 시리즈물은 벽 책장에 있을 수도 있어서, 책 자리를 보여 줄 때마다 벽 책장에도 늘 불을 켜요.
  // (배치도의 칸에는 cell-F07-L3, spot-F07이라는 다른 이름표를 붙였어요. 주소와 이름표가 같으면
  //  브라우저가 그 칸으로 바로 내려가 버려서, 위에 있는 안내 글이 화면 밖으로 밀려나요)
  function pointAtShelf() {
    document.querySelectorAll(".is-here, .is-lit").forEach(function (old) {
      old.classList.remove("is-here", "is-lit");
    });
    const here = document.getElementById("map-here");
    const floor = document.getElementById("floor");
    const zoom = document.getElementById("case-zoom");
    if (here) here.textContent = "";
    if (floor) floor.setAttribute("aria-label", floorLabel);
    if (zoom) {
      zoom.hidden = true;
      zoom.textContent = "";
    }

    const C = window.Catalog;
    const match = /^#shelf-([A-Za-z0-9-]+)$/.exec(window.location.hash);
    if (!match || !C) return;
    const spot = C.placeById(match[1]);
    if (!spot) return;
    const mark = function (id, name) {
      const node = document.getElementById(id);
      if (node) node.classList.add(name);
      return node;
    };

    let message = "";
    let lit = "";
    if (spot.wall) {
      mark("row-wall", "is-here");
      message = "이 책은 가운데 책장의 칸 범위에 없어서 벽 책장에 있을 거예요. 배치도의 벽 책장에 모두 불을 켰어요.";
    } else if (spot.bookcase) {
      mark("spot-" + spot.bookcase.id, "is-here");
      if (spot.cell) {
        mark("cell-" + spot.id, "is-here");
        mark("side-" + spot.bookcase.id + "-" + spot.face, "is-here");   // 배치도 위의 면 이름표도
      }
      mark("row-" + spot.bookcase.id, "is-here");
      message = "찾는 책은 " + spot.name + "에 있어요. 배치도와 표에 초록으로 표시했어요.";
      if (zoom) showBookcase(zoom, spot);
    } else {
      // 칸 범위가 없는 예전 모양의 서가
      if (!document.getElementById("spot-" + spot.id)) return;
      mark("spot-" + spot.id, "is-here");
      mark("row-" + spot.id, "is-here");
      message = "찾는 책은 " + C.shelfName(spot) + "에 있어요. 배치도와 표에 초록으로 표시했어요.";
    }
    if (C.walls.length) {
      C.walls.forEach(function (wall) {
        mark("spot-" + wall.id, "is-lit");
      });
      if (!spot.wall) {
        mark("row-wall", "is-lit");
        message += " 시리즈물은 벽 책장에 있을 수도 있어서, 벽 책장에도 불을 켰어요.";
      }
      lit = " 불을 켠 곳: 벽 책장 " + C.walls.length + "개 모두.";
    }
    const name = spot.wall ? "벽 책장" : spot.name || C.shelfName(spot);
    if (here) here.textContent = message;
    if (floor) floor.setAttribute("aria-label", floorLabel + " 지금 표시한 곳: " + name + "." + lit);
    const section = document.getElementById("map");
    if (section) section.scrollIntoView({ block: "start" });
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
    if (!pointAtTarget(openNotice)) openNewestPoster();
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
