/* ============================================================
   edit.js  내용 편집 화면(edit.html)을 움직여요.

   data.js의 내용을 글칸으로 보여 주고, 고친 내용으로 새 data.js 파일을 만들어요.
   이 화면은 파일을 만들기만 해요. 받은 파일을 사이트 파일이 있는 곳에 올려야 사이트가 바뀌어요.
   그래서 로그인이 없고, 누가 열어 봐도 사이트는 그대로예요.

   data.js, books.js, main.js, catalog.js 다음에 불러요.

   차례
    1. 편집할 내용 준비 (data.js → 글칸에 맞는 모양)
    2. 파일 글 만들기 (글칸의 내용 → data.js)
    3. 고칠 곳 찾기 (빠진 날짜, 빠진 제목)
    4. 글칸과 버튼 만들기
    5. 화면 그리기 (행사, 공지, 이달의 책, 새로 들어온 책, 이용 안내)
    6. 추가, 지우기, 순서 바꾸기, 되돌리기
    7. 파일 받기와 복사
    8. 작성 중인 내용 기억하기
   ============================================================ */

(function () {
  "use strict";

  const L = window.Library;
  const C = window.Catalog;
  const main = document.querySelector('main[data-page="edit"]');
  if (!L || !main) return;

  // data.js를 읽지 못했으면(파일이 없거나 잘못 적힌 곳이 있으면) 빈 글칸을 보여 주지 않아요.
  // 빈 내용으로 파일을 받아 올리면 사이트의 내용이 모두 사라지니까요
  if (typeof LIBRARY_DATA !== "object" || LIBRARY_DATA === null) {
    const lead = main.querySelector(".page-lead");
    if (lead) lead.textContent = "data.js를 읽지 못해서 편집할 내용을 보여 드리지 못했어요. 파일에 잘못 적힌 곳이 없는지 확인해 주세요.";
    main.querySelectorAll(".edit-section, .choice-row").forEach(function (part) {
      part.hidden = true;
    });
    return;
  }

  const el = L.el;
  const counts = L.counts || { events: 3, books: 6, notices: 3 };
  const DRAFT_KEY = "library-edit-draft";      // 작성 중인 내용을 이 기기에 기억해 두는 이름

  function byId(id) {
    return document.getElementById(id);
  }


  /* 1. 편집할 내용 준비 ---------------------------------------
     data.js의 값을 글칸에 넣기 좋은 모양으로 바꿔요.
     여러 줄짜리 값(책 속 한 문장, 공지 글)은 줄 바꿈으로 이은 글 하나가 돼요. */

  // 이 화면이 다루는 이름들. 여기에 없는 이름으로 적힌 값은 건드리지 않고 그대로 지켜요
  const KNOWN = {
    top: ["monthlyPicks", "pickShelf", "events", "newBooks", "notices", "guide", "shelves", "shelfCells", "places"],
    pick: ["year", "month", "title", "author", "cover", "quote", "quoteFrom", "intro", "note", "together", "comments"],
    together: ["title", "author", "reason"],
    event: ["date", "title", "place", "desc"],
    book: ["title", "author", "cover"],
    notice: ["date", "title", "body"],
    guide: ["loan", "loanNote", "request"],   // request(예전의 희망 도서 신청 글)는 이제 쓰지 않아서 새 파일에 담지 않아요
  };

  let lastId = 0;
  function newId() {
    lastId += 1;
    return "n" + lastId;
  }

  function text(value) {
    return value === undefined || value === null ? "" : String(value);
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  // 목록 → 줄 바꿈으로 이은 글. 목록이 아니라 글 하나로 적혀 있으면 그 글을 그대로 써요
  function toLines(value) {
    if (typeof value === "string") return value;
    return list(value).map(text).join("\n");
  }

  // 줄 바꿈으로 이은 글 → 목록 (빈 줄은 빼요)
  function fromLines(value) {
    return text(value).split(/\r?\n/).map(function (line) {
      return line.trim();
    }).filter(Boolean);
  }

  // 앞뒤 빈칸을 떼고, 줄 바꿈은 띄어쓰기 한 칸으로
  function clean(value) {
    return text(value).split(/\s*\r?\n\s*/).join(" ").trim();
  }

  // 아는 이름을 뺀 나머지 값
  function rest(object, known) {
    const left = {};
    Object.keys(object || {}).forEach(function (name) {
      if (known.indexOf(name) === -1) left[name] = object[name];
    });
    return left;
  }

  function emptyTogether() {
    return { title: "", author: "", reason: "", more: {} };
  }

  function readPick(pick) {
    pick = pick || {};
    const together = list(pick.together).map(function (book) {
      book = book || {};
      return { title: text(book.title), author: text(book.author), reason: text(book.reason), more: rest(book, KNOWN.together) };
    });
    while (together.length < 3) together.push(emptyTogether());
    return {
      id: newId(),
      year: text(pick.year),
      month: text(pick.month),
      title: text(pick.title),
      author: text(pick.author),
      cover: text(pick.cover),
      quote: toLines(pick.quote),
      quoteFrom: text(pick.quoteFrom),
      intro: text(pick.intro),
      note: text(pick.note),
      together: together,
      comments: toLines(pick.comments),
      more: rest(pick, KNOWN.pick),
    };
  }

  function readData(data) {
    data = data || {};
    const guide = data.guide || {};
    return {
      events: list(data.events).map(function (event) {
        event = event || {};
        return { id: newId(), date: text(event.date), title: text(event.title), place: text(event.place), desc: text(event.desc), more: rest(event, KNOWN.event) };
      }),
      notices: list(data.notices).map(function (notice) {
        notice = notice || {};
        return { id: newId(), date: text(notice.date), title: text(notice.title), body: toLines(notice.body), more: rest(notice, KNOWN.notice) };
      }),
      picks: list(data.monthlyPicks).map(readPick),
      newBooks: list(data.newBooks).map(function (book) {
        book = book || {};
        return { id: newId(), title: text(book.title), author: text(book.author), cover: text(book.cover), more: rest(book, KNOWN.book) };
      }),
      loan: list(guide.loan).map(function (row) {
        row = list(row);
        return { id: newId(), name: text(row[0]), value: text(row[1]) };
      }),
      guide: { id: "guide", loanNote: text(guide.loanNote), more: rest(guide, KNOWN.guide) },
      // 이 화면에서 고치지 않는 것(책장 사진, 서가, 배치도)은 그대로 들고 있다가 파일에 다시 담아요
      keep: { pickShelf: data.pickShelf, shelves: data.shelves, shelfCells: data.shelfCells, places: data.places, more: rest(data, KNOWN.top) },
    };
  }


  /* 2. 파일 글 만들기 -----------------------------------------
     글칸의 내용을 data.js 파일의 글로 적어요. 사람이 읽고 직접 고칠 수도 있게
     설명(주석)과 줄 맞춤도 함께 적어요. */

  // 따옴표 안에 들어갈 글. 따옴표나 줄 바꿈이 있어도 파일이 깨지지 않게 바꿔요
  function quote(value) {
    return JSON.stringify(text(value)).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  }

  function keyName(name) {
    return /^[A-Za-z_$][\w$]*$/.test(name) ? name : quote(name);
  }

  // 값 하나를 한 줄짜리 자바스크립트 글로
  function literal(value) {
    if (typeof value === "string") return quote(value);
    if (typeof value === "number") return isFinite(value) ? String(value) : "0";
    if (typeof value === "boolean") return String(value);
    if (value === null || value === undefined) return "null";
    if (Array.isArray(value)) return "[" + value.map(literal).join(", ") + "]";
    const names = Object.keys(value);
    if (names.length === 0) return "{}";
    return "{ " + names.map(function (name) {
      return keyName(name) + ": " + literal(value[name]);
    }).join(", ") + " }";
  }

  // 한 줄로 적는 항목 끝에 덧붙이는 나머지 값: ', 이름: 값'
  function moreInline(more) {
    return Object.keys(more || {}).map(function (name) {
      return ", " + keyName(name) + ": " + literal(more[name]);
    }).join("");
  }

  function number(value) {
    const found = Number(text(value).trim());
    return isFinite(found) ? String(found) : "0";
  }

  // 글이 화면에서 차지하는 칸 수. 한글과 한자, 「」 같은 글자는 두 칸으로 세요
  function shownWidth(value) {
    let width = 0;
    for (let i = 0; i < value.length; i += 1) {
      width += value.charCodeAt(i) >= 0x1100 ? 2 : 1;
    }
    return width;
  }

  // 코드 옆에 설명 달기. 설명이 같은 자리에서 시작하게 빈칸으로 맞춰요
  function noted(code, note) {
    if (!note) return code;
    const width = shownWidth(code);
    return code + (width < 38 ? " ".repeat(38 - width) : "  ") + "// " + note;
  }

  // 최근 달부터
  function sortedPicks(picks) {
    return picks.slice().sort(function (a, b) {
      return (Number(b.year) - Number(a.year)) || (Number(b.month) - Number(a.month)) || 0;
    });
  }

  // 날짜순. direction이 1이면 빠른 날부터, -1이면 늦은 날부터. 날짜가 없는 것은 맨 뒤
  function byDate(items, direction) {
    return items.slice().sort(function (a, b) {
      if (!a.date || !b.date) return (a.date ? 0 : 1) - (b.date ? 0 : 1);
      return a.date < b.date ? -direction : a.date > b.date ? direction : 0;
    });
  }

  function filledTogether(pick) {
    return pick.together.filter(function (book) {
      return clean(book.title) || clean(book.author) || clean(book.reason);
    });
  }

  function filledLoan(rows) {
    return rows.filter(function (row) {
      return clean(row.name) || clean(row.value);
    });
  }

  const SHELF_NOTES = {
    image: "또렷한 책장 그림",
    soft: "같은 그림을 흐리게 줄여 둔 것 (책을 펼친 뒤의 배경)",
    width: "그림의 가로",
    height: "그림의 세로",
    slot: "이달의 책이 꽂힐 자리: 책등의 오른쪽 끝, 선반 윗면, 책의 키, 책등의 두께",
    focus: "스크롤 장면에서 그림이 넘칠 때 보여 줄 곳 (가로 %, 세로 %)",
    bandFocus: "멈춘 장면의 책장 띠에서 보여 줄 곳",
    credit: "페이지 맨 아래에 작게 적는 출처. 직접 찍은 사진으로 바꾸면 지워요",
  };

  function makeFile(content) {
    const out = [];
    function add() {
      for (let i = 0; i < arguments.length; i += 1) out.push(arguments[i]);
    }

    add(
      "/* ============================================================",
      "   data.js  화면에 보이는 내용은 모두 이 파일에 있어요.",
      "",
      "   내용을 바꾸려면 이 파일만 고치면 돼요. 화면은 스크립트가 다시 그려요.",
      "   직접 고쳐도 되고, 내용 편집 화면(edit.html)에서 고친 뒤 새 파일로 받아도 돼요.",
      "   내용 편집 화면에서 받은 파일에는 손으로 적어 둔 설명이 남지 않아요.",
      "   (자료 검색에 나오는 책 목록은 books.js에 따로 있어요.)",
      "",
      "   날짜는 \"2026-12-18\"처럼 연-월-일로 적어요.",
      "   요일과 \"12.18\" 같은 표시는 스크립트가 날짜를 보고 만들어요.",
      "",
      "   차례",
      "    1. 이달의 책        4. 공지",
      "    2. 행사            5. 이용 안내",
      "    3. 새로 들어온 책    6. 서가와 배치도 (실제 책장과 칸)",
      "   ============================================================ */",
      "",
      "const LIBRARY_DATA = {",
      ""
    );

    // 1. 이달의 책
    add(
      "  /* 1. 이달의 책: 한 달에 한 권. 순서는 상관없어요.",
      "        메인 화면에는 이번 달 책이 나오고, 이달의 책 페이지에서는 달 버튼으로 지난달 책도 볼 수 있어요.",
      "        이번 달 책이 아직 없으면 가장 최근 달의 책을 보여 줘요. */",
      "  monthlyPicks: ["
    );
    sortedPicks(content.picks).forEach(function (pick, index) {
      const first = index === 0;             // 설명은 첫 책에만 달아요
      add(
        "    {",
        "      year: " + number(pick.year) + ",",
        "      month: " + number(pick.month) + ",",
        "      title: " + quote(clean(pick.title)) + ",",
        "      author: " + quote(clean(pick.author)) + ",",
        noted("      cover: " + quote(clean(pick.cover)) + ",", first && "표지 그림 경로. 비워 두면 임시 표지가 나와요"),
        noted("      quote: [", first && "책 속 한 문장. 한 칸이 화면의 한 줄")
      );
      fromLines(pick.quote).forEach(function (line) {
        add("        " + quote(line) + ",");
      });
      add(
        "      ],",
        noted("      quoteFrom: " + quote(clean(pick.quoteFrom)) + ",", first && "그 문장이 나온 곳")
      );
      if (first) add("      // intro는 \"이런 책이에요\"에, note는 \"사서 선생님 추천\"에 나오는 글");
      add(
        "      intro: " + quote(clean(pick.intro)) + ",",
        "      note: " + quote(clean(pick.note)) + ",",
        noted("      together: [", first && "함께 읽으면 좋은 책 3권: 제목, 지은이, 추천 이유")
      );
      filledTogether(pick).forEach(function (book) {
        add("        { title: " + quote(clean(book.title)) + ", author: " + quote(clean(book.author)) + ", reason: " + quote(clean(book.reason)) + moreInline(book.more) + " },");
      });
      add(
        "      ],",
        noted("      comments: [", first && "처음부터 보여 줄 한 줄 감상")
      );
      fromLines(pick.comments).forEach(function (line) {
        add("        " + quote(line) + ",");
      });
      add("      ],");
      Object.keys(pick.more || {}).forEach(function (name) {
        add("      " + keyName(name) + ": " + literal(pick.more[name]) + ",");
      });
      add("    },");
    });
    add("  ],", "");

    // 책장 사진: 이 화면에서는 고치지 않고 그대로 옮겨 적어요
    const shelf = content.keep.pickShelf;
    if (shelf && typeof shelf === "object") {
      add(
        "  /* 이달의 책 페이지에서 책을 꺼내는 책장 그림. 내용 편집 화면에서는 바꾸지 않는 부분이에요.",
        "        image를 비워 두면(\"\") 그림 없이 코드로 그린 책장이 나와요.",
        "        다른 사진(예: 우리 도서관 서가)으로 바꾸려면 파일 경로와 아래 숫자를 그 사진에 맞게 고쳐요.",
        "        숫자는 모두 그림의 왼쪽 위에서 잰 픽셀이에요. */",
        "  pickShelf: {"
      );
      Object.keys(shelf).forEach(function (name) {
        add(noted("    " + keyName(name) + ": " + literal(shelf[name]) + ",", SHELF_NOTES[name]));
      });
      add("  },", "");
    }

    // 2. 행사
    add(
      "  /* 2. 행사: 순서는 상관없어요. 지난 행사는 알아서 빠져요.",
      "        메인 화면에는 오늘부터 가까운 " + counts.events + "개, 행사 페이지에는 남은 행사가 모두 나와요.",
      "        desc(한 줄 설명)는 행사 페이지에만 나와요. 없으면 비워 둬도 돼요. */",
      "  events: ["
    );
    byDate(content.events, 1).forEach(function (event) {
      add("    { date: " + quote(clean(event.date)) + ", title: " + quote(clean(event.title)) + ", place: " + quote(clean(event.place)) + ", desc: " + quote(clean(event.desc)) + moreInline(event.more) + " },");
    });
    add("  ],", "");

    // 3. 새로 들어온 책
    add(
      "  /* 3. 새로 들어온 책: 메인 화면에는 위에서부터 " + counts.books + "권, 새로 들어온 책 페이지에는 모두 나와요.",
      "        표지 그림이 생기면 cover에 경로만 적으면 돼요. 예) cover: \"images/covers/almond.jpg\"",
      "        제목이 books.js의 책과 같으면, 누를 때 그 책의 정보 페이지로 가요.",
      "        목록에 \"아몬드 : 손원평 장편소설\"처럼 길게 적힌 책은 \"아몬드\"라고만 적어도 돼요. */",
      "  newBooks: ["
    );
    content.newBooks.forEach(function (book) {
      add("    { title: " + quote(clean(book.title)) + ", author: " + quote(clean(book.author)) + ", cover: " + quote(clean(book.cover)) + moreInline(book.more) + " },");
    });
    add("  ],", "");

    // 4. 공지
    add(
      "  /* 4. 공지: 순서는 상관없어요. 메인 화면에는 최근 " + counts.notices + "개, 공지 페이지에는 모두 나와요.",
      "        body는 공지 글이에요. 한 칸이 한 문단이고, 없으면 제목과 날짜만 보여요.",
      "        poster가 있는 공지는 도서관 앞에 붙인 안내판 모양으로 보여요. 그때는 body의 한 칸이 안내판의 한 줄이고,",
      "        [휴관안내]처럼 대괄호로 묶은 줄은 종이 띠 제목, •로 시작하는 줄은 점을 찍은 줄이에요. */",
      "  notices: ["
    );
    byDate(content.notices, -1).forEach(function (notice) {
      add(
        "    {",
        "      date: " + quote(clean(notice.date)) + ",",
        "      title: " + quote(clean(notice.title)) + ",",
        "      body: ["
      );
      fromLines(notice.body).forEach(function (line) {
        add("        " + quote(line) + ",");
      });
      add("      ],");
      Object.keys(notice.more || {}).forEach(function (name) {
        add("      " + keyName(name) + ": " + literal(notice.more[name]) + ",");
      });
      add("    },");
    });
    add("  ],", "");

    // 5. 이용 안내
    add(
      "  /* 5. 이용 안내 */",
      "  guide: {",
      "    // 대출·반납 안내: [\"이름\", \"내용\"]",
      "    loan: ["
    );
    filledLoan(content.loan).forEach(function (row) {
      add("      [" + quote(clean(row.name)) + ", " + quote(clean(row.value)) + "],");
    });
    add(
      "    ],",
      "    loanNote: " + quote(clean(content.guide.loanNote)) + ","
    );
    Object.keys(content.guide.more || {}).forEach(function (name) {
      add("    " + keyName(name) + ": " + literal(content.guide.more[name]) + ",");
    });
    add("  },", "");

    // 6. 서가와 배치도: 이 화면에서는 고치지 않고 그대로 옮겨 적어요
    add(
      "  /* 6. 서가와 배치도. 내용 편집 화면에서는 바꾸지 않는 부분이에요.",
      "        shelves는 책장이에요. 배치도에 그리고, 책 정보의 \"위치\"와 서가 지도에 이름이 나와요.",
      "          id      주소에 쓰는 이름 (영어와 숫자). 칸 범위(shelfCells)의 앞부분과 같아요",
      "          name    화면에 나오는 이름",
      "          faces   양면 책장의 칸 수 (왼쪽 면과 오른쪽 면에 각각). 1칸이 위쪽 벽 쪽이에요",
      "          sides   양면 책장의 면에 붙은 이름표 [왼쪽 면, 오른쪽 면]. 책의 위치를 \"M면 3칸\"처럼 이 이름으로 알려 줘요",
      "          wall    벽 책장. 칸 범위 없이 통으로 그려요. 시리즈물처럼 벽에 꽂힌 책이 있어서,",
      "                  책 위치를 보여 줄 때마다 벽 책장에도 늘 불을 켜요",
      "          map     배치도에서의 자리. 모눈 위에 col(왼쪽에서 몇째 칸), row(위에서 몇째 줄),",
      "                  wide(가로 몇 칸), tall(세로 몇 줄)로 적어요. 모눈의 크기는 가장 먼 자리에 맞춰져요",
      "        칸 범위(shelfCells)가 없으면 서가마다 적은 분류 번호 from~to로 책의 자리를 정해요. */",
      "  shelves: ["
    );
    // 이름에서 번호를 뺀 부분("위쪽 벽", "가운데")이 바뀔 때마다 한 줄을 띄우고 무리 이름을 적어요
    let group = null;
    list(content.keep.shelves).forEach(function (place) {
      const key = place && place.name ? String(place.name).replace(/\s*\d+번\s*책장$/, "").trim() : "";
      if (key && key !== group) {
        const count = list(content.keep.shelves).filter(function (other) {
          return other && other.name && String(other.name).replace(/\s*\d+번\s*책장$/, "").trim() === key;
        }).length;
        if (group !== null) add("");
        add("    // " + key + " 책장 " + count + "개");
        group = key;
      }
      if (place && place.newBooks) {
        add("", "    // 새로 들어온 책(위 3번 목록)은 분류 번호와 상관없이 이 서가에 있다고 보여 줘요");
      }
      add("    " + literal(place) + ",");
    });
    add("  ],");

    // 가운데 책장의 칸 범위: 칸 하나에 한 줄, 책장이 바뀔 때 한 줄을 띄워요
    const cells = content.keep.shelfCells;
    if (cells && typeof cells === "object" && !Array.isArray(cells)) {
      add(
        "",
        "  /* 가운데 책장의 칸마다 꽂혀 있는 책의 청구기호 범위: s(처음 책)부터 e(끝 책)까지.",
        "     이름은 책장 id 뒤에 면(L 왼쪽, R 오른쪽)과 칸 번호를 붙여요(F01-L1).",
        "     서가 위치 입력 화면에서 복사한 cells를 그대로 붙여 넣으면 돼요(벽 책장 칸은 쓰지 않아요).",
        "     청구기호는 앞의 분류 번호를 숫자로 먼저 견주고, 같으면 뒷부분을 가나다순으로 견줘요.",
        "     두 칸 사이에 드는 책은 앞 칸에 있다고 보여 줘요. 청구기호가 숫자로 시작하지 않거나 맨 앞 칸보다",
        "     앞인 책은 벽 책장에 있다고 보여 줘요. 책 자리를 보여 줄 때는 늘 벽 책장에도 불을 켜요. */",
        "  shelfCells: {"
      );
      let bookcase = null;
      Object.keys(cells).forEach(function (code) {
        const owner = String(code).split("-")[0];
        if (bookcase !== null && owner !== bookcase) add("");
        bookcase = owner;
        add("    " + quote(code) + ": " + literal(cells[code]) + ",");
      });
      add("  },");
    } else if (cells !== undefined) {
      add("", "  shelfCells: " + literal(cells) + ",");
    }

    add(
      "",
      "  // 배치도에 함께 그리는 곳 (서가가 아닌 곳: 입구, 대출대 같은 곳). 자리는 shelves의 map과 같이 적어요"
    );
    if (list(content.keep.places).length === 0) {
      add("  places: [],");
    } else {
      add("  places: [");
      list(content.keep.places).forEach(function (place) {
        add("    " + literal(place) + ",");
      });
      add("  ],");
    }

    // 그 밖에 적혀 있던 값
    Object.keys(content.keep.more || {}).forEach(function (name, index) {
      if (index === 0) add("", "  // 그 밖에 적혀 있던 값");
      add("  " + keyName(name) + ": " + literal(content.keep.more[name]) + ",");
    });

    add("", "};", "");
    return out.join("\n");
  }


  /* 3. 고칠 곳 찾기 -------------------------------------------
     파일로 받기 전에 빠진 날짜나 제목이 없는지 살펴요.
     결과는 [{ field: 글칸의 id, where: "행사 2", text: "날짜를 적어 주세요" }] 모양이에요. */

  function fieldId(item, name) {
    return "f-" + item.id + "-" + name;
  }

  function isDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && L.toDate(value) !== null &&
      L.toDate(value).getMonth() === Number(value.slice(5, 7)) - 1;
  }

  function pickName(pick) {
    const year = Number(pick.year);
    const month = Number(pick.month);
    return year > 0 && month >= 1 && month <= 12 ? year + "년 " + month + "월의 책" : "이달의 책";
  }

  function findProblems() {
    const found = [];
    function need(item, name, where, message) {
      found.push({ field: fieldId(item, name), where: where, text: message });
    }

    model.events.forEach(function (event, index) {
      const where = "행사 " + (index + 1);
      if (!isDate(event.date)) need(event, "date", where, "날짜를 골라 주세요");
      if (!clean(event.title)) need(event, "title", where, "이름을 적어 주세요");
    });

    model.notices.forEach(function (notice, index) {
      const where = "공지 " + (index + 1);
      if (!isDate(notice.date)) need(notice, "date", where, "날짜를 골라 주세요");
      if (!clean(notice.title)) need(notice, "title", where, "제목을 적어 주세요");
    });

    const months = {};
    model.picks.forEach(function (pick) {
      const where = pickName(pick);
      const year = Number(pick.year);
      const month = Number(pick.month);
      const yearOk = /^\d{4}$/.test(pick.year.trim()) && year >= 2000 && year <= 2100;
      const monthOk = /^\d{1,2}$/.test(pick.month.trim()) && month >= 1 && month <= 12;
      if (!yearOk) need(pick, "year", where, "해를 2026처럼 네 자리 숫자로 적어 주세요");
      if (!monthOk) need(pick, "month", where, "달을 골라 주세요");
      if (yearOk && monthOk) {
        const name = year + "-" + month;
        if (months[name]) need(pick, "month", where, "같은 달의 책이 이미 있어요. 한 달에 한 권만 적어 주세요");
        months[name] = true;
      }
      if (!clean(pick.title)) need(pick, "title", where, "제목을 적어 주세요");
      if (!clean(pick.author)) need(pick, "author", where, "지은이를 적어 주세요");
      pick.together.forEach(function (book, index) {
        if (!clean(book.title) && (clean(book.author) || clean(book.reason))) {
          found.push({ field: fieldId(pick, "together-" + index + "-title"), where: where, text: "함께 읽으면 좋은 책 " + (index + 1) + "의 제목을 적어 주세요" });
        }
      });
    });

    model.newBooks.forEach(function (book, index) {
      if (!clean(book.title)) need(book, "title", "새로 들어온 책 " + (index + 1), "제목을 적어 주세요");
    });

    model.loan.forEach(function (row, index) {
      const where = "대출·반납 안내 " + (index + 1);
      if (!clean(row.name) && clean(row.value)) need(row, "name", where, "이름을 적어 주세요");
      if (clean(row.name) && !clean(row.value)) need(row, "value", where, "내용을 적어 주세요");
    });

    return found;
  }

  let problemsShown = false;   // 고칠 곳을 한 번 알려 준 뒤에는, 고칠 때마다 다시 살펴서 안내를 지워요

  // 글칸마다 안내를 달거나 지워요
  function paintProblems(problems) {
    const byField = {};
    problems.forEach(function (problem) {
      if (!byField[problem.field]) byField[problem.field] = problem.text;
    });
    main.querySelectorAll(".field-error").forEach(function (note) {
      const input = byId(note.id.replace(/-error$/, ""));
      const message = byField[input ? input.id : ""] || "";
      note.textContent = message ? message + "." : "";
      note.hidden = !message;
      if (!input) return;
      const others = (input.getAttribute("aria-describedby") || "").split(" ").filter(function (id) {
        return id && id !== note.id;
      });
      if (message) {
        input.setAttribute("aria-invalid", "true");
        others.push(note.id);
      } else {
        input.removeAttribute("aria-invalid");
      }
      if (others.length > 0) input.setAttribute("aria-describedby", others.join(" "));
      else input.removeAttribute("aria-describedby");
    });
  }

  // 파일 받기 칸에 고칠 곳을 목록으로 보여 줘요. 누르면 그 글칸으로 가요
  function listProblems(problems) {
    const box = byId("edit-problems");
    const title = byId("edit-problems-title");
    const items = byId("edit-problems-list");
    items.textContent = "";
    box.hidden = problems.length === 0;
    if (problems.length === 0) return;
    title.textContent = "고칠 곳이 " + problems.length + "군데 있어요. 고친 뒤에 다시 눌러 주세요.";
    problems.forEach(function (problem) {
      const row = el("li");
      const link = el("a", "text-link", problem.where + ": " + problem.text);
      link.href = "#" + problem.field;
      link.addEventListener("click", function (event) {
        event.preventDefault();
        goToField(problem.field);
      });
      row.append(link);
      items.append(row);
    });
  }

  // 글칸으로 가기. 접혀 있는 칸 안에 있으면 먼저 펼쳐요
  function goToField(id) {
    const input = byId(id);
    if (!input) return;
    const fold = input.closest("details");
    if (fold && !fold.open) {
      fold.open = true;
      openIds[fold.getAttribute("data-id")] = true;
    }
    input.focus();
    input.scrollIntoView({ block: "center" });
  }

  function refreshProblems() {
    if (!problemsShown) return;
    const problems = findProblems();
    paintProblems(problems);
    listProblems(problems);
    if (problems.length === 0) problemsShown = false;
  }


  /* 4. 글칸과 버튼 만들기 ------------------------------------- */

  // 제목 칸 아래의 안내. 책 목록(books.js)에 없는 제목이면 알려 주고, 목록에는 다르게
  // (띄어쓰기가 다르게, 또는 부제나 권 번호까지 길게) 적혀 있으면 어느 책이 열리는지 알려 줘요.
  // 그런 책이 여럿이면 지은이에 따라 열리는 책이 달라져서 지은이도 함께 봐요
  function titleHint(title, author) {
    if (!C || !clean(title)) return "";
    const book = C.find(clean(title), { author: clean(author) });
    if (!book) return "책 목록(books.js)에 없는 제목이에요. 누르면 책 정보를 찾지 못했다고 나와요.";
    if (book.title === clean(title)) return "";
    return "책 목록에는 \"" + book.title + "\" 책이 있어요. 누르면 그 책이 열려요.";
  }

  // 다른 글칸의 값에 따라 달라지는 안내를 다시 적게 해요: 지은이를 고치면 제목 칸 아래의 안내가 달라져요
  function hintAgain(id) {
    return function () {
      const input = byId(id);
      if (input) input.dispatchEvent(new Event("hint"));
    };
  }

  /* 이름표가 달린 글칸 하나.
     options.kind  "text"(기본), "date", "year", "month", "area"
     options.id    글칸의 id (없으면 항목과 이름으로 만들어요)
     options.get, options.set  값을 읽고 쓰는 곳이 item[name]이 아닐 때
     options.help  글칸 아래에 늘 보이는 도움말
     options.hint  값에 따라 달라지는 안내를 돌려주는 함수 (글칸이 "hint" 신호를 받으면 다시 적어요)
     options.after 값이 바뀐 뒤에 할 일 */
  function makeField(item, name, label, options) {
    options = options || {};
    const id = options.id || fieldId(item, name);
    const get = options.get || function () {
      return item[name];
    };
    const set = options.set || function (value) {
      item[name] = value;
    };

    const box = el("div", "field");
    const tag = el("label", "field-label", label);
    tag.htmlFor = id;

    let input;
    if (options.kind === "area") {
      input = document.createElement("textarea");
      input.className = "text-input text-area";
      input.rows = options.rows || 3;
    } else if (options.kind === "month") {
      input = document.createElement("select");
      input.className = "text-input";
      const none = el("option", null, "고르기");
      none.value = "";
      input.append(none);
      for (let month = 1; month <= 12; month += 1) {
        const option = el("option", null, month + "월");
        option.value = String(month);
        input.append(option);
      }
    } else {
      input = document.createElement("input");
      input.className = "text-input";
      input.type = options.kind === "date" ? "date" : "text";
      if (options.kind === "year") {
        input.inputMode = "numeric";
        input.maxLength = 4;
      }
      input.autocomplete = "off";
    }
    input.id = id;
    input.value = get();
    // 날짜 칸은 잘못 적힌 날짜를 받지 않고 비워 둬요. 그러면 값도 비워서 고칠 곳으로 알려 줘요
    if (input.value !== get() && (options.kind === "date" || options.kind === "month")) set(input.value);

    const described = [];
    box.append(tag, input);

    if (options.help) {
      const help = el("p", "field-help", options.help);
      help.id = id + "-help";
      described.push(help.id);
      box.append(help);
    }

    let hint = null;
    if (options.hint) {
      hint = el("p", "field-hint");
      hint.id = id + "-hint";
      described.push(hint.id);
      box.append(hint);
    }
    function showHint() {
      if (!hint) return;
      const message = options.hint(get());
      hint.textContent = message;
      hint.hidden = !message;
    }
    showHint();
    if (hint) input.addEventListener("hint", showHint);

    const error = el("p", "field-error");
    error.id = id + "-error";
    error.hidden = true;
    box.append(error);

    if (described.length > 0) input.setAttribute("aria-describedby", described.join(" "));

    input.addEventListener("input", function () {
      set(input.value);
      showHint();
      if (options.after) options.after();
      changed();
    });
    if (options.onLeave) {
      input.addEventListener("change", function () {
        options.onLeave(input);
      });
    }
    return box;
  }

  // 제목을 적고 칸을 떠날 때, 지은이가 비어 있고 책 목록에 그 책이 있으면 지은이를 채워 줘요
  function fillAuthor(getTitle, getAuthor, setAuthor, authorId) {
    return function () {
      if (!C || clean(getAuthor())) return;
      const book = C.find(clean(getTitle()));
      if (!book) return;
      setAuthor(book.author);
      const input = byId(authorId);
      if (input) input.value = book.author;
      changed();
    };
  }

  // 항목 하나를 감싸는 칸
  function makeItem(className, label) {
    const box = el("div", "edit-item" + (className ? " " + className : ""));
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    return box;
  }

  // 접었다 펼치는 항목 (공지, 이달의 책). 펼친 것은 다시 그려도 펼쳐 둬요
  const openIds = {};

  // labelText는 낭독기가 읽는 이름("공지 1"), summaryText는 접힌 줄에 보이는 글을 돌려주는 함수예요
  function makeFold(item, labelText, summaryText, onRemove) {
    const fold = document.createElement("details");
    fold.className = "edit-item edit-fold";
    fold.setAttribute("data-id", item.id);
    fold.open = openIds[item.id] === true;
    const head = el("summary", "edit-fold-head");
    const name = el("span", "edit-fold-name", summaryText());
    head.append(name, L.hideFromReader(el("span", "edit-chevron")));
    const body = el("div", "edit-fold-body");
    body.setAttribute("role", "group");
    const remove = makeRemove(labelText(), onRemove);
    fold.append(head, body);
    fold.addEventListener("toggle", function () {
      openIds[item.id] = fold.open;
    });
    // 날짜나 제목을 고치면 접힌 줄의 글과 이름도 따라 바꿔요
    function rename() {
      name.textContent = summaryText();
      body.setAttribute("aria-label", labelText());
      remove.setAttribute("aria-label", labelText() + " 지우기");
    }
    rename();
    return { node: fold, body: body, remove: remove, rename: rename };
  }

  function makeRemove(label, onRemove) {
    const button = el("button", "text-button edit-remove", "지우기");
    button.type = "button";
    button.setAttribute("aria-label", label + " 지우기");
    button.addEventListener("click", onRemove);
    return button;
  }

  // 위로, 아래로 옮기는 버튼
  function makeMove(label, up, disabled, onMove) {
    const button = el("button", "edit-move");
    button.type = "button";
    button.setAttribute("aria-label", label + (up ? " 위로 옮기기" : " 아래로 옮기기"));
    button.disabled = disabled;
    button.setAttribute("data-move", up ? "up" : "down");
    button.append(L.hideFromReader(el("span", "edit-move-arrow" + (up ? " edit-move-arrow--up" : ""))));
    button.addEventListener("click", onMove);
    return button;
  }

  function todayText() {
    const now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  }


  /* 5. 화면 그리기 -------------------------------------------- */

  let model = null;            // 지금 글칸에 있는 내용
  let original = null;         // data.js에 적혀 있던 내용
  let originalFile = "";       // 그 내용으로 만든 파일 글 (고친 곳이 있는지 견줘 볼 때 써요)

  const lists = {
    events: byId("events-list"),
    notices: byId("notices-list"),
    picks: byId("picks-list"),
    newBooks: byId("newbooks-list"),
    loan: byId("loan-list"),
  };

  function emptyNote(box, message) {
    box.append(el("p", "edit-empty", message));
  }

  // 행사
  function pastEvents() {
    const today = todayText();
    return model.events.filter(function (event) {
      return isDate(event.date) && event.date < today;
    });
  }

  function updatePastButton() {
    const button = byId("events-clear-past");
    const past = pastEvents().length;
    button.hidden = past === 0;
    button.textContent = "지난 행사 " + past + "개 지우기";
  }

  function eventSummary(event, today) {
    const date = isDate(event.date) ? L.shortDate(L.toDate(event.date)) + " " : "";
    const past = isDate(event.date) && event.date < today ? " (지난 행사)" : "";
    return date + (clean(event.title) || "이름 없는 행사") + past;
  }

  function drawEvents() {
    const box = lists.events;
    box.textContent = "";
    const today = todayText();
    model.events.forEach(function (event, index) {
      const fold = makeFold(event, function () {
        return "행사 " + (index + 1);
      }, function () {
        return eventSummary(event, today);
      }, function () {
        removeItems("events", [event]);
      });
      const fields = el("div", "edit-fields edit-fields--event");
      fields.append(
        makeField(event, "date", "날짜", {
          kind: "date",
          after: function () {
            fold.rename();
            updatePastButton();
          },
        }),
        makeField(event, "title", "이름", { after: fold.rename }),
        makeField(event, "place", "장소"),
        makeField(event, "desc", "한 줄 설명")
      );
      const foot = el("div", "edit-foot");
      foot.append(fold.remove);
      fold.body.append(fields, foot);
      box.append(fold.node);
    });
    if (model.events.length === 0) emptyNote(box, "적어 둔 행사가 없어요.");
    updatePastButton();
    refreshProblems();
  }

  // 공지
  // 안내판 모양 공지(poster)의 글칸 도움말. 안내판의 모양과 큰 제목은 data.js의 poster에 적혀 있고, 여기서는 그대로 지켜요
  const POSTER_HELP = "안내판 모양으로 보이는 공지예요. 한 줄이 안내판의 한 줄이고, [휴관안내]처럼 대괄호로 묶은 줄은 종이 띠 제목, •로 시작하는 줄은 점을 찍은 줄이에요.";

  function noticeSummary(notice) {
    const date = isDate(notice.date) ? L.shortDate(L.toDate(notice.date)) + " " : "";
    return date + (clean(notice.title) || "제목 없는 공지");
  }

  function drawNotices() {
    const box = lists.notices;
    box.textContent = "";
    model.notices.forEach(function (notice, index) {
      const fold = makeFold(notice, function () {
        return "공지 " + (index + 1);
      }, function () {
        return noticeSummary(notice);
      }, function () {
        removeItems("notices", [notice]);
      });
      const fields = el("div", "edit-fields edit-fields--notice");
      fields.append(
        makeField(notice, "date", "날짜", { kind: "date", after: fold.rename }),
        makeField(notice, "title", "제목", { after: fold.rename }),
        makeField(notice, "body", "글", { kind: "area", rows: notice.more.poster ? 7 : 4, help: notice.more.poster ? POSTER_HELP : "한 줄이 한 문단이에요. 비워 두면 제목과 날짜만 보여요." })
      );
      const foot = el("div", "edit-foot");
      foot.append(fold.remove);
      fold.body.append(fields, foot);
      box.append(fold.node);
    });
    if (model.notices.length === 0) emptyNote(box, "적어 둔 공지가 없어요.");
    refreshProblems();
  }

  // 이달의 책
  function pickSummary(pick) {
    const year = Number(pick.year);
    const month = Number(pick.month);
    const when = year > 0 && month >= 1 && month <= 12 ? year + "년 " + month + "월" : "달 없음";
    return when + " · " + (clean(pick.title) || "제목 없는 책");
  }

  function drawPicks() {
    const box = lists.picks;
    box.textContent = "";
    model.picks.forEach(function (pick) {
      const fold = makeFold(pick, function () {
        return pickName(pick);
      }, function () {
        return pickSummary(pick);
      }, function () {
        removeItems("picks", [pick]);
      });
      const authorId = fieldId(pick, "author");

      const basics = el("div", "edit-fields edit-fields--pick");
      basics.append(
        makeField(pick, "year", "해", { kind: "year", after: fold.rename }),
        makeField(pick, "month", "달", { kind: "month", after: fold.rename }),
        makeField(pick, "title", "제목", {
          after: fold.rename,
          hint: function (title) {
            return titleHint(title, pick.author);
          },
          onLeave: fillAuthor(function () {
            return pick.title;
          }, function () {
            return pick.author;
          }, function (value) {
            pick.author = value;
          }, authorId),
        }),
        makeField(pick, "author", "지은이", { after: hintAgain(fieldId(pick, "title")) }),
        makeField(pick, "cover", "표지 그림 경로", { help: "비워 두면 임시 표지가 나와요. 예: images/covers/almond.jpg" })
      );

      const words = el("div", "edit-fields edit-fields--words");
      words.append(
        makeField(pick, "quote", "책 속 한 문장", { kind: "area", rows: 3, help: "한 줄이 화면의 한 줄이에요." }),
        makeField(pick, "quoteFrom", "문장이 나온 곳", { help: "예: 「서시」에서" }),
        makeField(pick, "intro", "이런 책이에요", { kind: "area", rows: 3 }),
        makeField(pick, "note", "사서 선생님 추천", { kind: "area", rows: 3 })
      );

      // 함께 읽으면 좋은 책 세 권
      const together = el("div", "edit-group");
      together.setAttribute("role", "group");
      const togetherTitle = el("p", "edit-group-title", "함께 읽으면 좋은 책");
      togetherTitle.id = fieldId(pick, "together-title");
      together.setAttribute("aria-labelledby", togetherTitle.id);
      together.append(togetherTitle);
      pick.together.forEach(function (book, index) {
        const row = el("div", "edit-fields edit-fields--together");
        const base = "together-" + index + "-";
        const bookAuthorId = fieldId(pick, base + "author");
        function part(name, label, more) {
          return makeField(book, name, label + " " + (index + 1), Object.assign({ id: fieldId(pick, base + name) }, more || {}));
        }
        row.append(
          part("title", "제목", {
            hint: function (title) {
              return titleHint(title, book.author);
            },
            onLeave: fillAuthor(function () {
              return book.title;
            }, function () {
              return book.author;
            }, function (value) {
              book.author = value;
            }, bookAuthorId),
          }),
          part("author", "지은이", { after: hintAgain(fieldId(pick, base + "title")) }),
          part("reason", "추천 이유")
        );
        together.append(row);
      });

      const last = el("div", "edit-fields");
      last.append(makeField(pick, "comments", "한 줄 감상", { kind: "area", rows: 3, help: "처음부터 보여 줄 감상이에요. 한 줄에 하나씩 적어요." }));

      const foot = el("div", "edit-foot");
      foot.append(fold.remove);
      fold.body.append(basics, words, together, last, foot);
      box.append(fold.node);
    });
    if (model.picks.length === 0) emptyNote(box, "적어 둔 이달의 책이 없어요.");
    refreshProblems();
  }

  // 새로 들어온 책
  function drawNewBooks() {
    const box = lists.newBooks;
    box.textContent = "";
    model.newBooks.forEach(function (book, index) {
      const label = "새로 들어온 책 " + (index + 1);
      const item = makeItem("edit-item--row edit-item--numbered", label);
      const authorId = fieldId(book, "author");
      const fields = el("div", "edit-fields edit-fields--book");
      fields.append(
        makeField(book, "title", "제목", {
          hint: function (title) {
            return titleHint(title, book.author);
          },
          onLeave: fillAuthor(function () {
            return book.title;
          }, function () {
            return book.author;
          }, function (value) {
            book.author = value;
          }, authorId),
        }),
        makeField(book, "author", "지은이", { after: hintAgain(fieldId(book, "title")) }),
        makeField(book, "cover", "표지 그림 경로")
      );
      const foot = el("div", "edit-foot");
      const moves = el("div", "edit-moves");
      moves.append(
        makeMove(label, true, index === 0, function () {
          moveItem("newBooks", index, -1);
        }),
        makeMove(label, false, index === model.newBooks.length - 1, function () {
          moveItem("newBooks", index, 1);
        })
      );
      foot.append(moves, makeRemove(label, function () {
        removeItems("newBooks", [book]);
      }));
      item.append(L.hideFromReader(el("p", "edit-number", String(index + 1))), fields, foot);
      box.append(item);
      // 메인 화면에 나오는 책과 나머지 사이에 금을 그어요
      if (index === counts.books - 1 && model.newBooks.length > counts.books) {
        box.append(el("p", "edit-divider", "여기까지가 메인 화면에 나오는 " + counts.books + "권이에요"));
      }
    });
    if (model.newBooks.length === 0) emptyNote(box, "적어 둔 책이 없어요.");
    refreshProblems();
  }

  // 이용 안내
  function drawLoan() {
    const box = lists.loan;
    box.textContent = "";
    model.loan.forEach(function (row, index) {
      const label = "대출·반납 안내 " + (index + 1);
      const item = makeItem("edit-item--row", label);
      const fields = el("div", "edit-fields edit-fields--loan");
      fields.append(makeField(row, "name", "이름"), makeField(row, "value", "내용"));
      const foot = el("div", "edit-foot");
      const moves = el("div", "edit-moves");
      moves.append(
        makeMove(label, true, index === 0, function () {
          moveItem("loan", index, -1);
        }),
        makeMove(label, false, index === model.loan.length - 1, function () {
          moveItem("loan", index, 1);
        })
      );
      foot.append(moves, makeRemove(label, function () {
        removeItems("loan", [row]);
      }));
      item.append(fields, foot);
      box.append(item);
    });
    if (model.loan.length === 0) emptyNote(box, "적어 둔 안내가 없어요.");
    refreshProblems();
  }

  function drawGuideTexts() {
    const box = byId("guide-texts");
    box.textContent = "";
    box.append(
      makeField(model.guide, "loanNote", "대출·반납 안내 아래에 덧붙이는 글", { kind: "area", rows: 2 })
    );
  }

  const draw = {
    events: drawEvents,
    notices: drawNotices,
    picks: drawPicks,
    newBooks: drawNewBooks,
    loan: drawLoan,
  };

  // 목록 하나를 다시 그려요. 방금 지운 것이 그 목록에 있으면 되돌리기 줄도 다시 놓아요
  function redraw(kind) {
    draw[kind]();
    return placeUndo(kind);
  }

  function drawAll() {
    Object.keys(draw).forEach(redraw);
    drawGuideTexts();
    refreshProblems();
    showState();
  }


  /* 6. 추가, 지우기, 순서 바꾸기, 되돌리기 -------------------- */

  const NAMES = {
    events: "행사",
    notices: "공지",
    picks: "이달의 책",
    newBooks: "새로 들어온 책",
    loan: "대출·반납 안내",
  };

  const ADDED = {
    events: "행사를 추가했어요.",
    notices: "공지를 추가했어요.",
    picks: "이달의 책을 추가했어요.",
    newBooks: "새로 들어온 책을 추가했어요.",
    loan: "대출·반납 안내에 줄을 추가했어요.",
  };

  // 화면 낭독기에 방금 한 일을 알려요
  let sayTimer = 0;
  function say(message) {
    const live = byId("edit-live");
    window.clearTimeout(sayTimer);
    live.textContent = "";                   // 같은 말이 이어져도 다시 읽게, 비웠다가 적어요
    sayTimer = window.setTimeout(function () {
      live.textContent = message;
    }, 60);
  }

  // 새 항목의 처음 모양
  function blank(kind) {
    if (kind === "events") return { id: newId(), date: "", title: "", place: "", desc: "", more: {} };
    if (kind === "notices") return { id: newId(), date: todayText(), title: "", body: "", more: {} };
    if (kind === "newBooks") return { id: newId(), title: "", author: "", cover: "", more: {} };
    if (kind === "loan") return { id: newId(), name: "", value: "" };
    // 이달의 책: 적어 둔 달 가운데 가장 늦은 달의 다음 달
    const latest = sortedPicks(model.picks)[0];
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1;
    if (latest && Number(latest.year) > 0 && Number(latest.month) >= 1) {
      year = Number(latest.year);
      month = Number(latest.month) + 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return readPick({ year: year, month: month });
  }

  // 그 항목의 첫 글칸으로 가요
  function focusItem(kind, item) {
    goToField(fieldId(item, kind === "events" ? "date" : kind === "loan" ? "name" : "title"));
  }

  function addItem(kind) {
    const item = blank(kind);
    // 대출·반납 안내의 줄은 맨 아래에, 나머지는 맨 위에 넣어요
    if (kind === "loan") model.loan.push(item);
    else model[kind].unshift(item);
    openIds[item.id] = true;
    forgetRemoved();
    redraw(kind);
    changed();
    focusItem(kind, item);
    say(ADDED[kind]);
  }

  // 방금 지운 것. 되돌리기는 가장 최근에 지운 것 한 번만 돼요
  let removed = null;          // { kind: "events", gone: [{ index: 지우기 전의 자리, item: 지운 항목 }] }

  function forgetRemoved() {
    removed = null;
    main.querySelectorAll(".edit-undo").forEach(function (row) {
      row.remove();
    });
  }

  // 지운 자리에 "지웠어요"라는 글과 되돌리기 버튼을 놓아요
  function placeUndo(kind) {
    if (!removed || removed.kind !== kind) return null;
    const box = lists[kind];
    const count = removed.gone.length;
    const row = el("div", "edit-undo");
    const button = el("button", "text-button", "되돌리기");
    button.type = "button";
    button.addEventListener("click", undoRemove);
    row.append(el("p", null, count === 1 ? NAMES[kind] + " 하나를 지웠어요." : NAMES[kind] + " " + count + "개를 지웠어요."), button);
    const items = box.querySelectorAll(":scope > .edit-item");
    box.insertBefore(row, items[removed.gone[0].index] || (items.length === 0 ? box.firstChild : null));
    return button;
  }

  function removeItems(kind, items) {
    forgetRemoved();
    const kept = [];
    const gone = [];
    model[kind].forEach(function (item, index) {
      if (items.indexOf(item) === -1) kept.push(item);
      else gone.push({ index: index, item: item });
    });
    if (gone.length === 0) return;
    model[kind] = kept;
    removed = { kind: kind, gone: gone };
    const undo = redraw(kind);
    changed();
    say(gone.length === 1 ? NAMES[kind] + " 하나를 지웠어요." : NAMES[kind] + " " + gone.length + "개를 지웠어요.");
    if (undo) undo.focus();
  }

  function undoRemove() {
    if (!removed) return;
    const kind = removed.kind;
    const gone = removed.gone;
    gone.forEach(function (entry) {
      model[kind].splice(Math.min(entry.index, model[kind].length), 0, entry.item);
    });
    removed = null;
    redraw(kind);
    changed();
    say("되돌렸어요.");
    focusItem(kind, gone[0].item);
  }

  function moveItem(kind, index, step) {
    const target = index + step;
    if (target < 0 || target >= model[kind].length) return;
    const item = model[kind][index];
    model[kind].splice(index, 1);
    model[kind].splice(target, 0, item);
    forgetRemoved();
    redraw(kind);
    changed();
    // 옮긴 줄의 같은 버튼에 그대로 있게 해요. 더 갈 곳이 없으면 반대쪽 버튼으로 가요
    const row = lists[kind].querySelectorAll(":scope > .edit-item")[target];
    if (row) {
      const same = row.querySelector('[data-move="' + (step < 0 ? "up" : "down") + '"]');
      const other = row.querySelector('[data-move="' + (step < 0 ? "down" : "up") + '"]');
      (same && !same.disabled ? same : other).focus();
    }
    say(NAMES[kind] + " " + (index + 1) + "번을 " + (target + 1) + "번 자리로 옮겼어요.");
  }


  /* 7. 파일 받기와 복사 --------------------------------------- */

  const output = byId("edit-output");
  const outputBox = byId("edit-output-box");
  const result = byId("edit-result");

  function isChanged() {
    return makeFile(model) !== originalFile;
  }

  function showState() {
    const state = byId("edit-state");
    const fileText = makeFile(model);
    const message = fileText !== originalFile
      ? "고친 곳이 있어요. 파일로 받아서 올려야 사이트가 바뀌어요."
      : "아직 고친 곳이 없어요.";
    if (state.textContent !== message) state.textContent = message;   // 글자를 칠 때마다 다시 읽지 않게
    if (outputBox.open) fillOutput(fileText);
  }

  // 만든 파일 글을 실제로 읽어 봐서, 깨진 파일을 주는 일이 없게 해요.
  // 읽어 볼 수 없는 곳(그런 기능을 막아 둔 곳)에서는 건너뛰어요
  function fileWorks(fileText) {
    let read;
    try {
      read = new Function(fileText + "\nreturn LIBRARY_DATA;");
    } catch (error) {
      return error instanceof SyntaxError ? false : true;
    }
    try {
      const data = read();
      return typeof data === "object" && data !== null && Array.isArray(data.events) && Array.isArray(data.notices) &&
        Array.isArray(data.monthlyPicks) && Array.isArray(data.newBooks);
    } catch (error) {
      return false;
    }
  }

  // 고칠 곳이 없으면 파일 글을, 있으면 안내를 보여 주고 null을 돌려줘요
  function readyFile() {
    const problems = findProblems();
    problemsShown = problems.length > 0;
    paintProblems(problems);
    listProblems(problems);
    if (problems.length > 0) {
      result.textContent = "";
      byId("edit-problems-title").focus();
      return null;
    }
    const fileText = makeFile(model);
    if (!fileWorks(fileText)) {
      result.textContent = "파일을 만들지 못했어요. 고친 내용은 이 기기에 남아 있어요.";
      return null;
    }
    return fileText;
  }

  function download() {
    const fileText = readyFile();
    if (fileText === null) return;
    const blob = new Blob([fileText], { type: "text/javascript;charset=utf-8" });
    const address = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = address;
    link.download = "data.js";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(address);
    }, 2000);
    result.textContent = "data.js를 받았어요. 아래 순서대로 올리면 사이트가 바뀌어요.";
  }

  // 파일 글을 보는 칸을 채워요. 글의 처음부터 보이게 해 둬요
  function fillOutput(fileText) {
    if (output.value === fileText) return;
    output.value = fileText;
    output.setSelectionRange(0, 0);
    output.scrollTop = 0;
  }

  // 손으로 복사할 수 있게, 칸을 펼치고 글을 모두 골라 둬요
  function showOutput(fileText) {
    outputBox.open = true;
    fillOutput(fileText);
    output.focus({ preventScroll: true });
    output.select();
    output.scrollTop = 0;
    outputBox.scrollIntoView({ block: "nearest" });
  }

  function copy() {
    const fileText = readyFile();
    if (fileText === null) return;
    function done() {
      result.textContent = "파일 내용을 복사했어요. 저장소의 data.js에 붙여 넣으면 돼요.";
    }
    function byHand() {
      showOutput(fileText);
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (error) {
        ok = false;
      }
      if (ok) done();
      else result.textContent = "복사하지 못했어요. 아래에 펼친 글을 직접 복사해 주세요.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fileText).then(done, byHand);
    } else {
      byHand();
    }
  }


  /* 8. 작성 중인 내용 기억하기 --------------------------------
     고치는 중에 창을 닫아도 이어서 쓸 수 있게, 고친 내용을 이 기기의 이 브라우저에 적어 둬요.
     파일로 받아 사이트에 올린 뒤에는 사이트의 내용과 같아지니까 알아서 지워요. */

  // 글을 짧은 표시로 (어느 내용에서 고치기 시작했는지 알아보는 데 써요)
  function mark(value) {
    let mixed = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      mixed = Math.imul(mixed ^ value.charCodeAt(i), 16777619) >>> 0;
    }
    return mixed.toString(16) + "-" + value.length;
  }

  let saveTimer = 0;
  let draftWaiting = false;    // 전에 고치던 내용을 불러올지 버릴지 아직 고르지 않았을 때

  function saveDraft() {
    window.clearTimeout(saveTimer);
    if (draftWaiting) return;                // 고르기 전에는 전에 적어 둔 것을 건드리지 않아요
    try {
      if (!isChanged()) {
        localStorage.removeItem(DRAFT_KEY);
      } else {
        // 고치지 않는 부분(책장 사진, 서가, 배치도)은 빼고 적어요. 불러올 때 늘 사이트의 것을 써요
        const content = Object.assign({}, model, { keep: undefined });
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ base: mark(originalFile), content: content }));
      }
    } catch (error) {
      /* 저장할 수 없는 곳에서는 기억하지 않아요 */
    }
  }

  function dropDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      /* 지울 것이 없어요 */
    }
  }

  // 적어 둔 내용을 다시 읽어요. 모양이 맞지 않으면 쓰지 않아요
  function readDraft() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    } catch (error) {
      saved = null;
    }
    if (!saved || typeof saved !== "object" || !saved.content) return null;
    const content = saved.content;
    const ok = ["events", "notices", "picks", "newBooks", "loan"].every(function (name) {
      return Array.isArray(content[name]) && content[name].every(function (item) {
        return item && typeof item === "object";
      });
    }) && content.guide && typeof content.guide === "object";
    if (!ok) return null;

    // 빠진 값은 빈 글로 채우고, 항목의 이름표(id)는 새로 붙여요
    function fill(item, names) {
      const filled = { id: newId(), more: item.more && typeof item.more === "object" ? item.more : {} };
      names.forEach(function (name) {
        filled[name] = text(item[name]);
      });
      return filled;
    }
    return {
      base: text(saved.base),
      content: {
        events: content.events.map(function (item) {
          return fill(item, ["date", "title", "place", "desc"]);
        }),
        notices: content.notices.map(function (item) {
          return fill(item, ["date", "title", "body"]);
        }),
        picks: content.picks.map(function (item) {
          const pick = fill(item, ["year", "month", "title", "author", "cover", "quote", "quoteFrom", "intro", "note", "comments"]);
          pick.together = list(item.together).map(function (book) {
            book = book && typeof book === "object" ? book : {};
            return { title: text(book.title), author: text(book.author), reason: text(book.reason), more: book.more && typeof book.more === "object" ? book.more : {} };
          });
          while (pick.together.length < 3) pick.together.push(emptyTogether());
          return pick;
        }),
        newBooks: content.newBooks.map(function (item) {
          return fill(item, ["title", "author", "cover"]);
        }),
        loan: content.loan.map(function (item) {
          return { id: newId(), name: text(item.name), value: text(item.value) };
        }),
        guide: { id: "guide", loanNote: text(content.guide.loanNote), more: content.guide.more && typeof content.guide.more === "object" ? content.guide.more : {} },
        // 고치지 않는 부분은 늘 지금 사이트의 것을 써요
        keep: original.keep,
      },
    };
  }

  // 글칸이 바뀔 때마다 불러요
  function changed() {
    showState();
    if (problemsShown) refreshProblems();
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveDraft, 300);
  }

  const draftBox = byId("edit-draft");
  const draftText = byId("edit-draft-text");
  const draftUse = byId("edit-draft-use");
  const draftDrop = byId("edit-draft-drop");

  function start() {
    original = readData(LIBRARY_DATA);
    originalFile = makeFile(original);
    model = readData(LIBRARY_DATA);

    const draft = readDraft();
    if (draft && makeFile(draft.content) === originalFile) {
      dropDraft();                           // 사이트의 내용과 같아졌으면 더 기억할 것이 없어요
    } else if (draft && draft.base === mark(originalFile)) {
      model = draft.content;
      draftBox.hidden = false;
      draftText.textContent = "이 기기에서 고치던 내용을 이어서 보여 드려요. 버리려면 맨 아래의 처음 내용으로 되돌리기를 눌러요.";
    } else if (draft) {
      // 고치기 시작한 뒤에 사이트의 내용이 바뀌었어요. 어느 쪽으로 할지 물어보고,
      // 고르기 전에는 적어 둔 것을 지우지도 덮어쓰지도 않아요
      draftWaiting = true;
      draftBox.hidden = false;
      draftText.textContent = "이 기기에 고치던 내용이 남아 있는데, 그 뒤에 사이트의 내용이 바뀌었어요. 지금은 사이트의 내용을 보여 드리고 있어요. 고치던 내용을 불러올지 버릴지 골라 주세요.";
      draftUse.hidden = false;
      draftDrop.hidden = false;
      draftUse.addEventListener("click", function () {
        draftWaiting = false;
        model = draft.content;
        draftUse.hidden = true;
        draftDrop.hidden = true;
        draftText.textContent = "고치던 내용을 불러왔어요.";
        forgetRemoved();
        openFirst();
        drawAll();
        saveDraft();
        draftText.focus();
      });
      draftDrop.addEventListener("click", function () {
        draftWaiting = false;
        dropDraft();
        saveDraft();                         // 그 사이에 고친 것이 있으면 그것을 적어 둬요
        draftUse.hidden = true;
        draftDrop.hidden = true;
        draftText.textContent = "고치던 내용을 버렸어요.";
        draftText.focus();
      });
    }

    openFirst();
    drawAll();
  }

  // 맨 위에 있는 공지와 이달의 책은 펼쳐 둬요. 나머지는 접어 두고 눌러서 펼쳐요
  function openFirst() {
    if (model.notices[0]) openIds[model.notices[0].id] = true;
    if (model.picks[0]) openIds[model.picks[0].id] = true;
  }

  // 처음 내용으로 되돌리기: 한 번 더 물어본 뒤에 해요
  const resetButton = byId("edit-reset");
  const resetAsk = byId("edit-reset-ask");

  resetButton.addEventListener("click", function () {
    resetAsk.hidden = false;
    resetButton.hidden = true;
    byId("edit-reset-yes").focus();
  });

  byId("edit-reset-no").addEventListener("click", function () {
    resetAsk.hidden = true;
    resetButton.hidden = false;
    resetButton.focus();
  });

  byId("edit-reset-yes").addEventListener("click", function () {
    window.clearTimeout(saveTimer);
    // 전에 고치던 내용을 아직 고르지 않았으면 그것은 그대로 두고, 지금 화면에서 고친 것만 버려요
    if (!draftWaiting) {
      dropDraft();
      draftBox.hidden = true;
    }
    model = readData(LIBRARY_DATA);
    forgetRemoved();
    problemsShown = false;
    listProblems([]);
    paintProblems([]);
    resetAsk.hidden = true;
    resetButton.hidden = false;
    openFirst();
    drawAll();
    result.textContent = "처음 내용으로 되돌렸어요.";
    say("처음 내용으로 되돌렸어요.");
    resetButton.focus();
  });

  // 버튼 잇기
  main.querySelectorAll("[data-add]").forEach(function (button) {
    button.addEventListener("click", function () {
      addItem(button.getAttribute("data-add"));
    });
  });

  byId("events-clear-past").addEventListener("click", function () {
    removeItems("events", pastEvents());
  });

  byId("edit-download").addEventListener("click", download);
  byId("edit-copy").addEventListener("click", copy);

  outputBox.addEventListener("toggle", function () {
    if (outputBox.open) fillOutput(makeFile(model));
  });

  // 탭 키로 여러 줄 글칸에 들어가면 칸 전체가 보이게 해요.
  // (브라우저는 글자 커서만 보이게 맞춰서, 칸의 아래쪽이 화면 밖에 걸릴 때가 있어요)
  let cameByTab = false;
  document.addEventListener("keydown", function (event) {
    if (event.key === "Tab") cameByTab = true;
  }, true);
  document.addEventListener("pointerdown", function () {
    cameByTab = false;
  }, true);
  main.addEventListener("focusin", function (event) {
    const box = event.target;
    if (!cameByTab || box.tagName !== "TEXTAREA") return;
    const rect = box.getBoundingClientRect();
    if (rect.height <= window.innerHeight && (rect.top < 0 || rect.bottom > window.innerHeight)) {
      box.scrollIntoView({ block: "nearest" });
    }
  });

  // 글자를 치자마자 창을 닫아도 남게, 화면을 떠날 때 한 번 더 적어 둬요
  window.addEventListener("pagehide", saveDraft);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") saveDraft();
  });

  // 사이트를 확인할 때 쓰려고, 파일 글 만들기와 고칠 곳 찾기를 밖에서도 부를 수 있게 해 둬요
  window.LibraryEdit = {
    makeFile: function () {
      return makeFile(model);
    },
    originalFile: function () {
      return originalFile;
    },
    problems: findProblems,
  };

  start();
})();
