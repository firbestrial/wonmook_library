/* ============================================================
   catalog.js  책 목록(books.js)을 읽어서 청구기호, 서가 위치, 대출 상태를 정하고, 책을 찾아 줘요.

   자료 검색, 책 정보, 이달의 책, 이용 안내 페이지가 함께 써요.
   data.js, books.js, main.js 다음에 불러요.

   예시 자료(books.js의 LIBRARY_BOOKS_AS_OF가 비어 있을 때)는 청구기호의 뒷부분(저자 기호)과
   반납 날짜를 여기서 만들어 붙여요. 도서관의 목록으로 만든 books.js는 적힌 그대로 보여 줘요.

   차례
    1. 책 한 권 정리하기 (청구기호, 서가, 대출 상태)
    2. 책 찾기 (제목이 같은 책 가리기, 검색, 좁히기, 정렬)
    3. 자동 완성과 비슷한 책
    4. 화면에 쓰는 조각 (상태 배지, 청구기호 라벨)
   ============================================================ */

(function () {
  "use strict";

  const L = window.Library;
  const data = L.data;
  // 목록에 책이 아닌 것(null, 쉼표만 있는 빈 자리, 제목이 없는 줄)이 끼어 있으면 빼요
  const rawBooks = (typeof LIBRARY_BOOKS !== "undefined" && Array.isArray(LIBRARY_BOOKS) ? LIBRARY_BOOKS : []).filter(function (book) {
    return Boolean(book) && typeof book === "object" && String(book.title || "").trim() !== "";
  });
  const shelves = [].concat(data.shelves || []);

  // "2026-12-24"나 "2026.12.24", "2026/12/24"로 적은 날짜 읽기. 날짜가 아니면 null
  function readDay(text) {
    const parts = /^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})(?!\d)/.exec(String(text || "").trim());
    if (!parts) return null;
    const date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
    // 13월이나 32일처럼 없는 날짜는 버려요
    if (date.getMonth() !== Number(parts[2]) - 1 || date.getDate() !== Number(parts[3])) return null;
    return date;
  }

  // 책 목록 아래에 덧붙이는 한 줄. books.js의 LIBRARY_BOOKS_AS_OF에 목록을 만든 때가 적혀 있으면
  // "대출 상태는 12월 16일 10:20 기준이에요.", 비어 있으면 예시 자료라는 안내가 돼요
  const asOf = typeof LIBRARY_BOOKS_AS_OF === "string" ? LIBRARY_BOOKS_AS_OF.trim() : "";

  function asOfText(text) {
    // 날짜만, 또는 날짜 뒤에 시각(10:20)까지 적은 글인지 봐요
    const parts = /^[\d\s\-./]+?(?:[ T]+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(text);
    const day = parts ? readDay(text) : null;
    if (!day) return text;                   // 다르게 적었으면 적은 그대로 보여 줘요
    const year = day.getFullYear() === new Date().getFullYear() ? "" : day.getFullYear() + "년 ";
    return year + L.spokenDate(day, false) + (parts[1] ? " " + parts[1].padStart(2, "0") + ":" + parts[2] : "");
  }

  // 이 목록에 대출 상태가 들어 있는지. books.js에 LIBRARY_BOOKS_HAS_STATUS = false라고 적혀 있으면
  // "대출 가능" 같은 표시를 하지 않고, 도서관에서 확인해 달라고 안내해요
  const hasStatus = typeof LIBRARY_BOOKS_HAS_STATUS === "undefined" || LIBRARY_BOOKS_HAS_STATUS !== false;

  // 책 목록을 읽지 않는 설정 페이지도 알 수 있게 적어 둬요 (prefs.js). 목록을 못 읽었을 때는 적지 않아요
  if (typeof LIBRARY_BOOKS !== "undefined" && window.LibraryPrefs && window.LibraryPrefs.noteStatus) {
    window.LibraryPrefs.noteStatus(hasStatus);
  }

  const stateNote = !hasStatus
    ? (asOf ? "책 목록은 " + asOfText(asOf) + " 기준이에요. " : "") + "빌릴 수 있는지는 도서관에서 확인해 주세요."
    : asOf ? "대출 상태는 " + asOfText(asOf) + " 기준이에요." : "지금 보이는 책과 대출 상태는 예시 자료예요.";


  /* 1. 책 한 권 정리하기 --------------------------------------- */

  // 한글 첫 글자의 첫소리: "하늘" → "ㅎ". 영어는 소문자 한 글자, 그 밖에는 빈 글
  const FIRST_SOUNDS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

  // 분류 번호 첫 자리의 이름 (한국십진분류)
  const CLASS_NAMES = ["총류", "철학", "종교", "사회과학", "자연과학", "기술과학", "예술", "언어", "문학", "역사"];

  function firstSound(text) {
    const letter = String(text || "").trim().charAt(0);
    const code = letter.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return FIRST_SOUNDS.charAt(Math.floor((code - 0xac00) / 588));
    if (/[a-z]/i.test(letter)) return letter.toLowerCase();
    return "";
  }

  // 청구기호 뒷부분(저자 기호)을 예시로 만들어요: 지은이 첫 글자 + 숫자 두 자리 + 제목 첫소리
  function makeMark(book) {
    const author = String(book.author || "").trim();
    let sum = 0;
    for (let i = 0; i < author.length; i += 1) sum += author.charCodeAt(i);
    return author.charAt(0).toUpperCase() + (10 + (sum % 90)) + firstSound(book.title);
  }

  /* 서가: 책이 꽂힌 자리를 정해요 ---------------------------------
     도서관의 실제 배치(data.js 6번)에서는 가운데 양면 책장의 칸마다 청구기호 범위(shelfCells)가 있어요.
     책의 청구기호가 든 칸이 그 책의 자리예요. 청구기호가 숫자로 시작하지 않거나 맨 앞 칸보다 앞이면
     벽 책장에 있다고 봐요 (벽 책장은 칸 범위 없이 통으로 다뤄요. 시리즈물처럼 벽에 꽂힌 책이 있어요).
     칸 범위가 없는 예전 모양의 data.js(서가마다 분류 번호 from~to)도 그대로 읽어요. */

  // 청구기호 견주기: 앞의 분류 번호는 숫자로, 같으면 뒷부분(저자 기호)을 가나다순으로.
  // 서가 위치 입력 화면과 같은 규칙이에요
  const collator = typeof Intl !== "undefined" && Intl.Collator ? new Intl.Collator("ko", { numeric: true }) : null;

  // "813.7-손66ㅇ"과 "813.7 손66ㅇ"과 "813.7손66ㅇ"은 같은 청구기호로 봐요
  function splitCall(text) {
    const call = String(text || "").trim().replace(/\s+/g, " ");
    const parts = /^(\d+(?:\.\d+)?)[\s\-_/]*(.*)$/.exec(call);
    return parts ? { n: parseFloat(parts[1]), number: parts[1], rest: parts[2] } : { n: Infinity, number: "", rest: call };
  }

  function compareCall(a, b, numberOnly) {
    if (a.n !== b.n) return a.n < b.n ? -1 : 1;
    if (numberOnly) return 0;
    if (collator) return collator.compare(a.rest, b.rest);
    return a.rest < b.rest ? -1 : a.rest > b.rest ? 1 : 0;
  }

  const FACES = { L: "왼쪽", R: "오른쪽" };

  // 양면 책장의 면 이름: 이름표(sides)가 있으면 "M면", 없으면 "왼쪽 면"
  function faceName(bookcase, face) {
    const sides = bookcase && Array.isArray(bookcase.sides) ? bookcase.sides : [];
    const label = String(sides[face === "R" ? 1 : 0] || "").trim();
    return label ? label + "면" : FACES[face] + " 면";
  }
  const walls = shelves.filter(function (shelf) {
    return shelf.wall;
  });
  // 벽 책장 전체를 가리키는 자리 (guide.html#shelf-wall)
  const wallPlace = walls.length ? { id: "wall", name: "벽 책장", wall: true } : null;

  // 가운데 책장의 칸들: 처음 책의 청구기호 순서로 줄 세워 둬요
  const cells = [];
  const cellData = data.shelfCells && typeof data.shelfCells === "object" ? data.shelfCells : {};
  Object.keys(cellData).forEach(function (code) {
    const parts = /^([A-Za-z0-9]+)-([LR])(\d+)$/.exec(code);
    const range = cellData[code];
    if (!parts || !range || !range.s || !range.e) return;
    const bookcase = shelves.filter(function (shelf) {
      return shelf.id === parts[1] && shelf.faces;
    })[0];
    if (!bookcase) return;
    cells.push({
      s: splitCall(range.s),
      e: splitCall(range.e),
      bookcase: bookcase,
      place: {
        id: code,
        name: shelfName(bookcase) + " " + faceName(bookcase, parts[2]) + " " + Number(parts[3]) + "칸",
        bookcase: bookcase,
        face: parts[2],
        cell: Number(parts[3]),
      },
    });
  });
  cells.sort(function (a, b) {
    return compareCall(a.s, b.s) || compareCall(a.e, b.e);
  });

  // 책장 하나 전체를 가리키는 자리 (분류 번호만 있어서 칸까지는 모를 때)
  function bookcasePlace(bookcase) {
    return { id: bookcase.id, name: shelfName(bookcase), bookcase: bookcase };
  }

  // 처음 책이 이 청구기호보다 앞이거나 같은 칸 가운데 마지막 칸의 순서. 없으면 -1
  function lastStartingBefore(call, numberOnly) {
    let low = 0, high = cells.length - 1, at = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (compareCall(cells[middle].s, call, numberOnly) <= 0) {
        at = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return at;
  }

  // 청구기호가 든 칸의 자리. 맨 앞 칸보다 앞이면 null
  // 두 칸 사이에 드는 책(앞 칸의 끝 책과 다음 칸의 처음 책 사이)은 앞 칸의 끝에 꽂혀 있다고 봐요.
  // 칸 범위는 적을 때 꽂혀 있던 처음과 끝 책이라, 그때 빌려 간 책이나 새로 들어온 책은 칸 사이에 들어요
  function cellPlace(callNumber) {
    const call = splitCall(callNumber);
    if (call.n === Infinity || cells.length === 0) return null;
    if (call.rest) {
      const at = lastStartingBefore(call, false);
      if (at < 0) return null;
      for (let i = at; i >= 0 && i >= at - 3; i -= 1) {
        if (compareCall(call, cells[i].e) <= 0) return cells[i].place;
      }
      return cells[at].place;
    }
    // 분류 번호만 있을 때: 그 번호가 드는 칸이 한 칸이면 그 칸, 여러 칸이면 첫 칸의 책장
    const found = cells.filter(function (cell) {
      return compareCall(cell.s, call, true) <= 0 && compareCall(call, cell.e, true) <= 0;
    });
    if (found.length === 1) return found[0].place;
    if (found.length > 1) return bookcasePlace(found[0].bookcase);
    const at = lastStartingBefore(call, true);
    return at < 0 ? null : cells[at].place;
  }

  // 청구기호만으로 자리 찾기 (칸 범위가 있을 때만. 없으면 null)
  function placeOf(callNumber) {
    if (!cells.length || !callNumber) return null;
    return cellPlace(callNumber) || wallPlace;
  }

  // 책의 자리. 새로 들어온 책을 새 책 서가로 옮기는 일은 아래 2에서 해요
  // (제목이 같은 책이 여럿이면 그중 어느 책이 새 책인지 가려야 해서요)
  function shelfFor(book, callNumber) {
    if (cells.length) return placeOf(callNumber);
    const number = Math.floor(parseFloat(book.kdc));
    for (let i = 0; i < shelves.length; i += 1) {
      const shelf = shelves[i];
      if (!shelf.newBooks && number >= shelf.from && number <= shelf.to) return shelf;
    }
    return null;
  }

  function shelfName(shelf) {
    return shelf ? shelf.name || shelf.id + " 서가" : "";
  }

  // 서가 지도에서 그 자리를 가리키는 주소
  function shelfLink(shelf) {
    return shelf ? "guide.html#shelf-" + shelf.id : "guide.html#map";
  }

  // 주소의 이름(F07-L3, F07, wall, 예전 모양의 C1)으로 자리를 찾아요. 서가 지도가 써요
  function placeById(id) {
    if (!id) return null;
    if (id === "wall") return wallPlace;
    for (let i = 0; i < cells.length; i += 1) {
      if (cells[i].place.id === id) return cells[i].place;
    }
    const shelf = shelves.filter(function (item) {
      return item.id === id;
    })[0];
    if (!shelf) return null;
    if (shelf.wall) return wallPlace;
    return shelf.faces ? bookcasePlace(shelf) : shelf;
  }

  // 서가의 분류 번호 범위: "800~812". 가운데 책장은 칸 범위의 처음과 끝
  function shelfRange(shelf) {
    if (!shelf || shelf.newBooks || shelf.wall) return "";
    if (shelf.faces) {
      const own = cells.filter(function (cell) {
        return cell.bookcase === shelf;
      });
      if (own.length === 0) return "";
      let first = own[0].s, last = own[0].e;
      own.forEach(function (cell) {
        if (compareCall(cell.s, first) < 0) first = cell.s;
        if (compareCall(cell.e, last) > 0) last = cell.e;
      });
      return first.number === last.number ? first.number : first.number + "~" + last.number;
    }
    const from = String(shelf.from).padStart(3, "0");
    const to = String(shelf.to).padStart(3, "0");
    return from === to ? from : from + "~" + to;
  }

  // 가운데 책장에 있는 책의 분류: "총류, 철학"
  function shelfClasses(shelf) {
    const range = shelfRange(shelf).split("~");
    if (!shelf || !shelf.faces || !range[0]) return "";
    const first = Math.floor(parseFloat(range[0]) / 100), last = Math.floor(parseFloat(range[range.length - 1]) / 100);
    const names = [];
    for (let i = first; i <= last && i <= 9; i += 1) names.push(CLASS_NAMES[i]);
    return names.join(", ");
  }

  // 책 정보의 "위치"에 덧붙이는 말: 가운데 책장에 있어도 시리즈물은 벽 책장에 있을 수 있어요
  function wallNote(place) {
    return wallPlace && place && !place.wall && place.bookcase ? "시리즈물은 벽 책장에 있을 수도 있어요." : "";
  }

  // 대출 중인 책이 돌아오는 날. 숫자는 "오늘부터 며칠 뒤"(예시 자료), 글은 "2026-12-24" 같은 날짜예요.
  // 날짜를 모르면 null이 돼요
  function dueDate(value) {
    if (typeof value === "number" && isFinite(value)) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() + value);
      return date;
    }
    return readDay(value);
  }

  // 검색할 때 비교하기 쉽게: 소문자로 바꾸고 띄어쓰기와 문장 부호를 빼요
  function plain(text) {
    return String(text || "").toLowerCase().replace(/[\s.,:;!?'"·\-~()「」『』]/g, "");
  }

  // 한글을 낱자로 풀어요: "별" → "ㅂㅕㄹ". 글자를 치는 도중("하느")에도 "하늘"을 찾고,
  // 한 글자 틀린 말("대미안")과 비슷한 책("데미안")을 찾을 때 써요
  const MIDDLE_SOUNDS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
  const LAST_SOUNDS = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ",
    "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

  function letters(text) {
    const source = plain(text);
    let out = "";
    for (let i = 0; i < source.length; i += 1) {
      const code = source.charCodeAt(i);
      if (code >= 0xac00 && code <= 0xd7a3) {
        const index = code - 0xac00;
        out += FIRST_SOUNDS.charAt(Math.floor(index / 588)) + MIDDLE_SOUNDS.charAt(Math.floor((index % 588) / 28)) + LAST_SOUNDS[index % 28];
      } else {
        out += source.charAt(i);
      }
    }
    return out;
  }

  // 글자마다 첫소리만: "하늘과 바람" → "ㅎㄴㄱㅂㄹ". "ㅎㄴㄱ"처럼 첫소리만 적어도 찾을 수 있게 해요
  function firstSounds(text) {
    const source = plain(text);
    let out = "";
    for (let i = 0; i < source.length; i += 1) out += firstSound(source.charAt(i)) || source.charAt(i);
    return out;
  }

  // 분류 번호 앞자리 → 주제 낱말. "수학"으로 찾으면 제목에 수학이 없어도 410번대 책이 나와요
  const SUBJECTS = {
    "0": "총류", "001": "지식 공부 학문", "004": "컴퓨터 인공지능", "005": "컴퓨터 프로그래밍 코딩",
    "02": "독서 책 도서관", "07": "언론 신문 글쓰기",
    "1": "철학", "15": "동양 철학 고전", "16": "서양 철학 고전", "18": "심리 심리학", "19": "윤리 자기 계발",
    "2": "종교", "21": "신화",
    "3": "사회 사회과학", "32": "경제 돈", "33": "사회 문제", "34": "정치 국제 지리", "36": "법 법률 헌법", "37": "교육",
    "4": "과학 자연과학", "41": "수학", "42": "물리", "43": "화학", "44": "천문 우주 별",
    "47": "생명 생물 진화", "48": "식물", "49": "동물",
    "5": "기술 기술과학", "51": "의학 건강 몸", "53": "환경", "55": "기계 공학",
    "6": "예술", "60": "미술", "65": "미술 그림", "657": "만화", "67": "음악", "68": "영화",
    "7": "언어", "70": "언어 말", "71": "국어 우리말 한국어", "74": "영어",
    "8": "문학", "81": "한국 문학", "811": "시 시집", "813": "소설", "814": "수필 에세이",
    "83": "일본 문학 소설", "84": "영미 문학 소설", "85": "독일 문학 소설", "86": "프랑스 문학 소설",
    "87": "스페인 포르투갈 문학 소설",
    "9": "역사", "90": "세계사", "91": "한국사", "98": "지리 여행 답사", "99": "전기 인물",
  };

  function subjectWords(kdc) {
    if (!kdc) return [];                     // 분류 번호가 없는 책
    const digits = String(kdc).split(".")[0].padStart(3, "0");
    let words = [];
    for (let length = 1; length <= 3; length += 1) {
      const found = SUBJECTS[digits.slice(0, length)];
      if (found) words = words.concat(found.split(" "));
    }
    return words;
  }

  // 청구기호: 적혀 있으면 그대로(callNumber), 아니면 분류 번호 뒤에 저자 기호(mark)를 붙여요.
  // 저자 기호를 만들어 붙이는 것은 예시 자료뿐이에요. 분류 번호가 없는 책은 빈 글이 돼요
  function callNumberOf(book, kdc) {
    if (book.callNumber) return String(book.callNumber).trim();
    if (!kdc) return "";
    const mark = book.mark || (asOf ? "" : makeMark(book));
    return mark ? kdc + " " + mark : kdc;
  }

  function prepare(book) {
    const copies = Math.max(1, Math.floor(Number(book.copies)) || 1);
    const kdc = book.kdc === undefined || book.kdc === null ? "" : String(book.kdc).trim();
    // 돌아오는 날이 빠른 것부터. 날짜를 모르는 것은 맨 뒤로 보내요.
    // 목록에 대출 상태가 없으면 대출 중인 책도, 도서관 안에서만 보는 책도 세지 않아요
    const lent = !hasStatus ? [] : Array.isArray(book.out) ? book.out : typeof book.out === "number" || book.out ? [book.out] : [];
    const due = lent.slice(0, copies).map(dueDate).sort(function (a, b) {
      if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
      return a - b;
    });
    const inside = hasStatus ? Math.min(copies - due.length, Math.max(0, Math.floor(Number(book.inside)) || 0)) : 0;
    const callNumber = callNumberOf(book, kdc);
    const shelf = shelfFor(book, callNumber);
    return {
      title: String(book.title || "").trim(),
      author: String(book.author || "").trim(),
      publisher: book.publisher || "",
      year: book.year || "",
      isbn: book.isbn || "",
      summary: book.summary || "",           // 책 소개 한두 문장
      cover: book.cover || "",
      kdc: kdc,                              // 분류 번호 (없으면 빈 글)
      callNumber: callNumber,
      shelf: shelf,                          // 꽂혀 있는 자리 (가운데 책장의 칸, 벽 책장, 예전 모양의 서가)
      shelfName: shelfName(shelf),
      copies: copies,                        // 도서관에 있는 권수
      available: copies - due.length - inside,   // 지금 빌릴 수 있는 권수
      inside: inside,                        // 도서관 안에서만 보는 권수 (빌려 갈 수 없는 책)
      due: due,                              // 대출 중인 책이 돌아오는 날 (빠른 날부터, 모르면 null)
      // 아래는 검색할 때 쓰는 글
      plainTitle: plain(book.title),
      plainAuthor: plain(book.author),
      plainPublisher: plain(book.publisher),
      titleWords: String(book.title || "").split(/\s+/).map(plain),   // 제목을 낱말로 나눈 것
      titleSounds: firstSounds(book.title),                           // 제목의 첫소리
      subjects: subjectWords(kdc),
    };
  }

  const books = rawBooks.map(prepare);


  /* 2. 책 찾기 ------------------------------------------------- */

  // 제목이 같은 책들. 도서관의 목록에는 출판사나 판이 다른 같은 제목의 책이 따로 들어 있어요.
  // 처음 쓸 때 한 번만 만들어 둬요: 제목 → 그 제목의 책들(목록에 적힌 차례)
  let titleGroups = null;

  function groupOf(title) {
    if (!titleGroups) {
      titleGroups = new Map();
      books.forEach(function (book) {
        if (!titleGroups.has(book.title)) titleGroups.set(book.title, []);
        titleGroups.get(book.title).push(book);
      });
    }
    return titleGroups.get(title) || [];
  }

  // 지은이 이름이 그 책과 맞는지: 이름의 낱말이 모두 책의 지은이 글에 들어 있으면 맞아요.
  // "헤르만 헤세"는 "헤르만 헤세 지음"과도, "헤세, 헤르만"과도 맞아요
  function authorFits(book, name) {
    const words = String(name || "").split(/[\s,]+/).map(plain).filter(Boolean);
    return words.length > 0 && words.every(function (word) {
      return book.plainAuthor.indexOf(word) !== -1;
    });
  }

  // data.js가 제목과 함께 적어 둔 지은이들: 새로 들어온 책, 이달의 책, 함께 읽으면 좋은 책 차례로.
  // 처음 쓸 때 한 번만 만들어 둬요: 제목(띄어쓰기와 문장 부호를 뺀 것) → 지은이들
  let namedAuthors = null;

  function authorsNamedFor(title) {
    if (!namedAuthors) {
      namedAuthors = new Map();
      const note = function (entry) {
        if (!entry || !entry.title || !entry.author) return;
        const key = plain(entry.title);
        if (!namedAuthors.has(key)) namedAuthors.set(key, []);
        namedAuthors.get(key).push(entry.author);
      };
      const picks = [].concat(data.monthlyPicks || []);
      [].concat(data.newBooks || []).forEach(note);
      picks.forEach(note);
      picks.forEach(function (pick) {
        [].concat((pick && pick.together) || []).forEach(note);
      });
    }
    return namedAuthors.get(plain(title)) || [];
  }

  // 여러 책 가운데 지은이가 맞는 책들. 이름을 적힌 차례로 보다가 맞는 책이 있는 첫 이름에서 멈춰요.
  // 어느 이름도 맞지 않으면 모두를 그대로 돌려줘요. of는 묶음의 한 칸에서 책을 꺼내는 함수예요
  function fitting(items, names, of) {
    for (let i = 0; i < names.length; i += 1) {
      const fits = items.filter(function (item) {
        return authorFits(of ? of(item) : item, names[i]);
      });
      if (fits.length > 0) return fits;
    }
    return items;
  }

  // 제목이 같은 책들 가운데, 제목만으로 가리킬 때 열리는 한 권.
  // 지은이(author, 그다음은 data.js가 그 제목과 함께 적어 둔 지은이)가 맞는 책이 있으면 그 책들 가운데,
  // 없으면 모두 가운데 가장 최근에 나온 책이에요. 펴낸 해가 같거나 적혀 있지 않으면 목록에서 먼저 나오는 책
  function leadOf(group, author) {
    const pool = fitting(group, (author ? [author] : []).concat(authorsNamedFor(group[0].title)));
    let lead = pool[0];
    pool.forEach(function (book) {
      if ((Number(book.year) || 0) > (Number(lead.year) || 0)) lead = book;
    });
    return lead;
  }

  /* 목록에 길게 적힌 제목의 짧은 이름.
     도서관의 목록은 제목을 "아몬드 : 손원평 장편소설", "코스모스 = Cosmos", "데미안 [큰글자도서]",
     "(만화로 보는) 그리스 로마 신화. 2, 영웅 이야기"처럼 길게 적을 때가 많아요.
     data.js에 "아몬드"라고만 적어도 그 책을 찾을 수 있게, 긴 제목에서 짧은 이름을 뽑아요.
       1. 괄호로 묶은 말은 빼요. 맨 앞의 괄호는 괄호만 벗긴 이름도 따로 만들어요.
          괄호 안에 권 번호만 있으면("(상)", "(2)") 3의 권 번호로 읽어요
       2. 부제가 시작되는 곳에서 잘라요: 쌍점, 그리고 앞뒤를 띄어 쓴 = / ; -
       3. 권 번호를 떼요: 끝에 붙은 " 1", ". 2", " 3권", " 제4권", " v.5", " 상"과 ". 1, 권 제목"
     권 번호는 따로 적어 둬요. 짧은 이름이 같은 책이 여럿이면 권 번호가 가장 낮은 책을 고르려고요 */

  const BRACKETED = /\([^()]*\)|\[[^[\]]*\]|（[^（）]*）/g;
  const BRACKET_FIRST = /^(?:\(([^()]*)\)|\[([^[\]]*)\]|（([^（）]*)）)/;
  // 앞뒤를 띄어 썼을 때만 부제의 시작으로 보는 부호: = / ; 그리고 줄표 세 가지(-, 조금 긴 것, 긴 것)
  const SPACED_MARKS = "=/;-" + String.fromCharCode(0x2013, 0x2014);
  // 숫자로 적은 권 번호: 1, 제1권, 2부, 卷3, v.4, vol. 5
  const NUMBERED = "(?:(?:제|卷)\\s*)?(\\d{1,3})\\s*(?:권|부|편|집)?|v(?:ol)?\\.?\\s*(\\d{1,3})";
  // 제목 끝의 권 번호. 상, 중, 하는 마침표나 쉼표 뒤에 있을 때 권 번호로 보고,
  // 띄어 쓰기만 했을 때는 상과 하만 봐요 ("지금은 수업 중" 같은 제목이 많아서요)
  const VOLUME_LAST = new RegExp("(?:[\\s.,]+(?:" + NUMBERED + ")|\\s*[.,]\\s*([상중하上中下])|\\s+([상하上中下]))[\\s.]*$", "i");
  // 권 번호 뒤에 쉼표와 권 제목이 이어질 때: "먼나라 이웃나라. 1, 네덜란드"
  const VOLUME_THEN_PART = new RegExp("(?:[\\s.]+(?:" + NUMBERED + ")|\\s*\\.\\s*([상중하上中下]))\\s*,\\s", "i");

  function volumeIn(match) {
    if (match[1] || match[2]) return Number(match[1] || match[2]);
    return "상중하上中下".indexOf(match[3] || match[4]) % 3 + 1;
  }

  // 괄호로 묶은 말을 뺀 글. 겹친 괄호는 안쪽부터 빼요.
  // volumes가 참이면 권 번호만 든 괄호는 괄호만 벗겨서 권 번호로 남겨요: "수학의 정석(상)" → "수학의 정석. 상"
  function withoutBrackets(text, volumes) {
    let rest = text;
    for (let turn = 0; turn < 3; turn += 1) {
      const next = rest.replace(BRACKETED, function (bracket) {
        const inside = bracket.slice(1, -1).trim();
        return volumes && onlyVolume(inside) ? ". " + inside + " " : " ";
      });
      if (next === rest) break;
      rest = next;
    }
    return rest.replace(/\s+/g, " ").trim();
  }

  // 부제가 시작되는 곳 앞까지. "3:10 투 유마"처럼 숫자 사이에 있는 쌍점은 시각이라서 자르지 않아요
  function beforeSubtitle(text) {
    for (let i = 1; i < text.length; i += 1) {
      const mark = text.charAt(i);
      const before = text.charAt(i - 1);
      const after = text.charAt(i + 1);
      const colon = (mark === ":" || mark === "：") && !(/\d/.test(before) && /\d/.test(after));
      const spaced = SPACED_MARKS.indexOf(mark) !== -1 && /\s/.test(before) && (after === "" || /\s/.test(after));
      if (colon || spaced) return text.slice(0, i).trim() || text;
    }
    return text;
  }

  // 글 끝의 권 번호를 하나씩 떼어 본 것들: "토지 1부 2권" → [{ text: "토지 1부", volume: 2 }, { text: "토지", volume: 1002 }].
  // 번호가 겹쳐 있으면 앞의 번호가 큰 자리가 돼요. 번호가 없으면 빈 목록이에요.
  // 번호 뒤에 권 제목이 있으면 그것부터 떼요: "태백산맥. 2, 한의 모닥불" → [{ text: "태백산맥", volume: 2 }]
  function volumeCuts(text) {
    const cuts = [];
    let rest = text;
    let volume = 0;
    let scale = 1;
    const part = VOLUME_THEN_PART.exec(rest);
    if (part && part.index > 0) {
      volume = volumeIn(part);
      scale = 1000;
      rest = rest.slice(0, part.index);
      cuts.push({ text: rest, volume: volume });
    }
    for (let turn = 0; turn < 3; turn += 1) {
      const last = VOLUME_LAST.exec(rest);
      if (!last || last.index === 0) break;
      volume += volumeIn(last) * scale;
      scale *= 1000;
      rest = rest.slice(0, last.index);
      cuts.push({ text: rest, volume: volume });
    }
    return cuts;
  }

  // 괄호 안이 통째로 권 번호인지: "상", "2", "제3권", "1부 2권".
  // 마침표 뒤에 놓고 권 번호를 떼어 봐서, 남는 것이 없으면 그래요
  function onlyVolume(inside) {
    const cuts = volumeCuts("가. " + inside);
    return cuts.length > 0 && cuts[cuts.length - 1].text === "가";
  }

  // 짧은 이름을 뽑을 글들: 괄호로 묶은 말을 뺀 제목, 그리고 맨 앞의 괄호만 벗긴 제목.
  // "(만화로 보는) 그리스 로마 신화" → ["그리스 로마 신화", "만화로 보는 그리스 로마 신화"]
  // 권 번호만 든 괄호가 있으면 그 번호를 남긴 글이 먼저예요: "수학의 정석(상)" → ["수학의 정석. 상", "수학의 정석"]
  const HAS_BRACKET = /[(\[（]/;

  function titleTexts(title) {
    if (!HAS_BRACKET.test(title)) return [title];
    const texts = [];
    const first = BRACKET_FIRST.exec(title);
    const inside = first ? (first[1] || first[2] || first[3] || "").trim() : "";
    const after = first ? title.slice(first[0].length) : "";
    [true, false].forEach(function (volumes) {
      const bare = withoutBrackets(title, volumes);
      const rest = inside ? withoutBrackets(after, volumes) : "";
      if (bare && texts.indexOf(bare) === -1) texts.push(bare);
      if (rest && texts.indexOf(inside + " " + rest) === -1) texts.push(inside + " " + rest);
    });
    return texts;
  }

  // 제목 하나의 짧은 이름들: [{ name: 띄어쓰기와 문장 부호를 뺀 이름, volume: 권 번호 }].
  // 다듬어도 달라지지 않은 글은 다시 보지 않아요
  function shortNames(title) {
    const names = [];
    const seen = [title];
    let whole = null;
    const add = function (text, volume) {
      if (!text || seen.indexOf(text) !== -1) return;
      seen.push(text);
      if (whole === null) whole = plain(title);
      const name = plain(text);
      const known = names.some(function (other) {
        return other.name === name;
      });
      if (name && name !== whole && !known) names.push({ name: name, volume: volume });
    };

    titleTexts(title).forEach(function (text) {
      const head = beforeSubtitle(text);
      const tail = volumeCuts(text);          // 제목 맨 끝의 권 번호: "신과 함께 : 저승편 1"의 1
      add(text, 0);
      tail.forEach(function (cut) {
        add(cut.text, cut.volume);
      });
      if (head === text) return;
      add(head, tail.length > 0 ? tail[tail.length - 1].volume : 0);
      volumeCuts(head).forEach(function (cut) {   // 부제 앞에 있는 권 번호: "태백산맥 1 : 한의 모닥불"의 1
        add(cut.text, cut.volume);
      });
    });
    return names;
  }

  // 그 짧은 이름으로 부를 수 있는 책들(목록에 적힌 차례)과 권 번호: [{ book, volume }].
  // 짧은 이름은 늘 제목의 앞부분이라서, 제목이 그 이름으로 시작하는 책만 자세히 봐요.
  // 괄호가 든 제목은 괄호를 다듬은 글로 견줘야 해서, 그 글을 처음 쓸 때 한 번만 만들어 둬요
  let bracketTexts = null;

  function shortGroupOf(name) {
    if (!bracketTexts) {
      bracketTexts = books.map(function (book) {
        return HAS_BRACKET.test(book.title) ? titleTexts(book.title).map(plain) : null;
      });
    }
    const found = [];
    books.forEach(function (book, index) {
      const texts = bracketTexts[index];
      const starts = texts ? texts.some(function (text) {
        return text.startsWith(name);
      }) : book.plainTitle.startsWith(name);
      if (!starts) return;
      shortNames(book.title).forEach(function (short) {
        if (short.name === name) found.push({ book: book, volume: short.volume });
      });
    });
    return found;
  }

  // 짧은 이름이 같은 책들 가운데 한 권. 지은이가 맞는 책이 있으면 그 책들 가운데 골라요.
  // 권 번호가 없는 책이 먼저이고(여럿이면 가장 최근에 나온 책), 그다음은 권 번호가 가장 낮은 책이에요.
  // 그래도 같으면 목록에서 먼저 나오는 책
  function leadByShortName(found, names) {
    const pool = fitting(found, names, function (item) {
      return item.book;
    });
    let lead = pool[0];
    pool.forEach(function (item) {
      const newer = (Number(item.book.year) || 0) > (Number(lead.book.year) || 0);
      if (item.volume < lead.volume || (item.volume === 0 && lead.volume === 0 && newer)) lead = item;
    });
    return lead.book;
  }

  // 제목으로 책 한 권 찾기. 차례대로 찾고, 찾으면 거기서 멈춰요.
  //   1. 제목이 똑같은 책
  //   2. 띄어쓰기나 문장 부호만 다르게 적힌 책
  //   3. 목록에는 부제나 권 번호까지 길게 적혀 있는 책 (위의 짧은 이름이 같은 책)
  //   4. 권 번호를 다르게 적은 책: "태백산맥 2권"으로 "태백산맥. 2, 한의 모닥불"을 찾아요
  // 찾은 책이 여럿이면 청구기호(which.callNumber)나 몇 번째인지(which.number, 1부터)로 골라요.
  // 둘 다 없거나 맞는 것이 없으면 지은이(which.author)를 보고 한 권을 골라요
  function find(title, which) {
    const wanted = plain(title);
    if (!wanted) return null;
    let group = groupOf(String(title));
    if (group.length === 0) {
      for (let i = 0; i < books.length; i += 1) {
        if (books[i].plainTitle === wanted) {
          group = groupOf(books[i].title);
          break;
        }
      }
    }
    // 1이나 2로 찾은 책이 한 권이라도 있으면 짧은 이름으로는 찾지 않아요
    let short = group.length === 0 ? shortGroupOf(wanted) : null;
    if (short && short.length === 0) {
      const asked = volumeCuts(String(title).trim());
      for (let i = 0; i < asked.length && short.length === 0; i += 1) {
        short = shortGroupOf(plain(asked[i].text)).filter(function (item) {
          return item.volume === asked[i].volume;
        });
      }
    }
    if (short) {
      group = short.map(function (item) {
        return item.book;
      });
    }
    if (group.length === 0) return null;
    if (group.length === 1) return group[0];

    const callNumber = String((which && which.callNumber) || "").trim();
    if (callNumber) {
      for (let i = 0; i < group.length; i += 1) {
        if (group[i].callNumber === callNumber) return group[i];
      }
    }
    const number = which && /^\d+$/.test(String(which.number || "")) ? Number(which.number) : 0;
    if (number >= 1 && number <= group.length) return group[number - 1];

    const author = which && which.author;
    if (short) return leadByShortName(short, (author ? [author] : []).concat(authorsNamedFor(title)));
    return leadOf(group, author);
  }

  // 새로 들어온 책(data.js의 newBooks)은 새 책 서가에 있어요. 제목이 같은 책이 여럿이어도
  // 새 책 서가로 옮기는 것은 한 권뿐이에요: 새로 들어온 책 목록에서 그 제목을 누르면 열리는 책
  const newShelf = shelves.filter(function (shelf) {
    return shelf.newBooks;
  }).pop() || null;

  if (newShelf) {
    [].concat(data.newBooks || []).forEach(function (entry) {
      const book = entry ? find(entry.title, { author: entry.author }) : null;
      if (!book) return;
      book.shelf = newShelf;
      book.shelfName = shelfName(newShelf);
    });
  }

  // 이 책과 제목이 같은 책 모두 (이 책도 들어 있어요). 목록에 적힌 차례 그대로예요
  function sameTitle(book) {
    return groupOf(book.title).slice();
  }

  // 책 정보로 가는 주소. 제목이 하나뿐이면 book.html?t=제목.
  // 제목이 같은 책이 여럿이면 그 책이 열리도록 청구기호(&c=)를 덧붙이고,
  // 청구기호가 없거나 그것마저 같으면 몇 번째 책인지(&n=)를 덧붙여요
  function linkFor(book) {
    const base = L.bookLink(book.title);
    const group = groupOf(book.title);
    if (group.length < 2) return base;
    const sameCall = group.filter(function (other) {
      return other.callNumber === book.callNumber;
    }).length;
    if (book.callNumber && sameCall === 1) return base + "&c=" + encodeURIComponent(book.callNumber);
    return base + "&n=" + (group.indexOf(book) + 1);
  }

  // 첫소리만 적은 말인지: "ㅎㄴㄱ"
  function isSoundsOnly(term) {
    return term.length >= 2 && /^[ㄱ-ㅎ]+$/.test(term);
  }

  // 낱말 하나가 책과 얼마나 잘 맞는지를 점수로 매겨요. 안 맞으면 0
  function scoreOf(book, term) {
    // 한 글자 낱말("시")은 그 글자가 들어간 제목과 이름이 너무 많아요.
    // 그래서 제목 속 낱말과 똑같은 책(5), 주제가 맞는 책(4), 그 글자로 시작하는 낱말이 제목에 있는 책(3)을
    // 앞에 두고, 글자만 들어 있는 책은 뒤로 보내요
    if (term.length === 1) {
      const inTitle = book.plainTitle.indexOf(term) !== -1;
      if (book.titleWords.indexOf(term) !== -1) return 5;
      if (book.subjects.indexOf(term) !== -1) return inTitle ? 4.5 : 4;
      const startsWord = book.titleWords.some(function (word) {
        return word.indexOf(term) === 0;
      });
      if (startsWord) return 3;
      if (inTitle) return 2;
      if (book.plainAuthor.indexOf(term) !== -1) return 1;
      if (/^\d$/.test(term) && book.kdc.indexOf(term) === 0) return 1;
      return 0;
    }

    // 두 글자부터: 제목 첫머리 4, 제목 3, 지은이 2, 주제나 분류 번호나 출판사 1
    if (book.plainTitle.indexOf(term) === 0) return 4;
    if (book.plainTitle.indexOf(term) !== -1) return 3;
    if (book.plainAuthor.indexOf(term) !== -1) return 2;
    if (isSoundsOnly(term) && book.titleSounds.indexOf(term) !== -1) return book.titleSounds.indexOf(term) === 0 ? 1.8 : 1.4;
    // 주제는 낱말의 첫머리가 맞을 때만 ("과학"으로 찾을 때 "사회과학" 책이 딸려 나오지 않게)
    const bySubject = book.subjects.some(function (word) {
      return word.indexOf(term) === 0;
    });
    if (bySubject) return 1;
    if (/^\d+$/.test(term) && book.kdc.indexOf(term) === 0) return 1;
    // 출판사는 이름을 다 적었을 때만 ("문학"으로 찾을 때 문학동네의 책이 모두 딸려 나오지 않게)
    if (book.plainPublisher && book.plainPublisher === term) return 1;
    return 0;
  }

  // 찾는 곳을 하나로 정했을 때의 점수
  function scoreIn(book, term, scope) {
    if (scope === "title") {
      if (book.plainTitle.indexOf(term) === 0) return 4;
      if (book.plainTitle.indexOf(term) !== -1) return 3;
      if (isSoundsOnly(term) && book.titleSounds.indexOf(term) !== -1) return 1.5;
      return 0;
    }
    if (scope === "author") return book.plainAuthor.indexOf(term) === 0 ? 3 : book.plainAuthor.indexOf(term) !== -1 ? 2 : 0;
    if (scope === "publisher") return book.plainPublisher.indexOf(term) === 0 ? 3 : book.plainPublisher.indexOf(term) !== -1 ? 2 : 0;
    if (scope === "subject") {
      const bySubject = book.subjects.some(function (word) {
        return word.indexOf(term) === 0;
      });
      if (bySubject) return 2;
      return /^\d+$/.test(term) && book.kdc.indexOf(term) === 0 ? 1 : 0;
    }
    return scoreOf(book, term);
  }

  // 찾는 곳: 검색 페이지의 "전체에서, 제목에서 ..." 와 설정의 검색 기본값이 함께 써요
  const SCOPES = [
    { id: "all", name: "전체" },
    { id: "title", name: "제목" },
    { id: "author", name: "지은이" },
    { id: "publisher", name: "출판사" },
    { id: "subject", name: "주제" },
  ];

  // 분류: 분류 번호의 첫 자리
  const CLASSES = [
    { id: "0", name: "총류" }, { id: "1", name: "철학" }, { id: "2", name: "종교" }, { id: "3", name: "사회과학" },
    { id: "4", name: "자연과학" }, { id: "5", name: "기술과학" }, { id: "6", name: "예술" }, { id: "7", name: "언어" },
    { id: "8", name: "문학" }, { id: "9", name: "역사" },
  ];

  function classOf(book) {
    return book.kdc ? book.kdc.split(".")[0].padStart(3, "0").charAt(0) : "";
  }

  function knownScope(scope) {
    return SCOPES.some(function (item) {
      return item.id === scope;
    }) ? scope : "all";
  }

  // 찾는 말에 맞는 책과 점수. 대출 가능한 책만(availableOnly), 찾는 곳(scope)까지 봐요
  function matches(query, options) {
    const terms = String(query || "").split(/\s+/).map(plain).filter(Boolean);
    if (terms.length === 0) return [];
    const availableOnly = Boolean(options && options.availableOnly);
    const scope = knownScope(options && options.scope);

    const found = [];
    books.forEach(function (book) {
      if (availableOnly && book.available === 0) return;
      let total = 0;
      const matched = terms.every(function (term) {
        const score = scoreIn(book, term, scope);
        total += score;
        return score > 0;
      });
      if (matched) found.push({ book: book, score: total });
    });
    return found;
  }

  const byTitle = function (a, b) {
    return a.book.title.localeCompare(b.book.title, "ko");
  };

  // 검색: 띄어 쓴 낱말이 모두 맞는 책만.
  //   options.availableOnly  대출 가능한 책만
  //   options.scope          찾는 곳: all, title, author, publisher, subject
  //   options.kdc            분류 번호 첫 자리 "0"~"9" (비우면 모든 분류)
  //   options.sort           match(잘 맞는 순), title(제목순), new(최근에 나온 순)
  function search(query, options) {
    const wanted = options && options.kdc !== undefined && options.kdc !== null ? String(options.kdc) : "";
    const sort = options && options.sort;
    let found = matches(query, options);
    if (wanted !== "") {
      found = found.filter(function (item) {
        return classOf(item.book) === wanted;
      });
    }

    if (sort === "title") {
      found.sort(byTitle);
    } else if (sort === "new") {
      found.sort(function (a, b) {
        return (Number(b.book.year) || 0) - (Number(a.book.year) || 0) || byTitle(a, b);
      });
    } else {
      found.sort(function (a, b) {
        return b.score - a.score || byTitle(a, b);
      });
    }
    return found.map(function (item) {
      return item.book;
    });
  }

  // 찾는 말에 맞는 책이 분류마다 몇 권인지: { "8": 12, "4": 3 }
  function countByClass(query, options) {
    const counts = {};
    matches(query, options).forEach(function (item) {
      const id = classOf(item.book);
      counts[id] = (counts[id] || 0) + 1;
    });
    return counts;
  }

  // 같은 주제의 다른 책: 분류 번호가 가까운 순서로
  function sameSubject(book, limit) {
    if (!book.kdc) return [];
    const digits = book.kdc.split(".")[0].padStart(3, "0");
    const scored = [];
    books.forEach(function (other) {
      // 제목이 같은 책은 책 정보에 따로 보여 주니까 여기서는 빼요
      if (other === book || !other.kdc || other.title === book.title) return;
      const theirs = other.kdc.split(".")[0].padStart(3, "0");
      let same = 0;
      while (same < 3 && theirs.charAt(same) === digits.charAt(same)) same += 1;
      if (same === 0) return;
      scored.push({ book: other, score: same + (other.kdc === book.kdc ? 1 : 0) });
    });
    scored.sort(function (a, b) {
      return b.score - a.score || byTitle(a, b);
    });
    return scored.slice(0, limit || 4).map(function (item) {
      return item.book;
    });
  }


  /* 3. 자동 완성과 비슷한 책 ----------------------------------- */

  // 처음 쓸 때 한 번만 만들어 두는 목록
  let hintList = null;      // 자동 완성에 쓰는 제목과 지은이
  let letterList = null;    // 비슷한 책을 찾을 때 쓰는 낱자

  // 글의 각 낱말에서 시작하는 뒷부분을 낱자로: "하늘과 바람" → ["ㅎㅏㄴㅡㄹㄱㅘㅂㅏㄹㅏㅁ", "ㅂㅏㄹㅏㅁ"]
  function tails(text) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    return words.map(function (word, index) {
      return letters(words.slice(index).join(""));
    });
  }

  function buildHints() {
    hintList = [];
    const seen = {};
    const add = function (text, kind) {
      const key = kind + ":" + text;
      if (!text || seen[key]) return;
      seen[key] = true;
      hintList.push({ text: text, kind: kind, tails: tails(text) });
    };
    books.forEach(function (book) {
      add(book.title, "제목");
    });
    books.forEach(function (book) {
      String(book.author || "").split(",").forEach(function (name) {
        add(name.trim(), "지은이");
      });
    });
  }

  // 자동 완성: 두 글자부터, 제목이나 지은이의 낱말 첫머리가 맞는 것을 많아야 limit개.
  // 낱자로 견주기 때문에 "하느"까지만 쳐도 "하늘과 바람과 별과 시"가 나와요
  function suggest(text, limit) {
    const typed = plain(text);
    if (typed.length < 2) return [];
    if (!hintList) buildHints();
    const wanted = letters(typed);
    const soundsOnly = isSoundsOnly(typed);

    const found = [];
    hintList.forEach(function (hint) {
      let rank = -1;
      for (let i = 0; i < hint.tails.length; i += 1) {
        if (hint.tails[i].indexOf(wanted) === 0) {
          rank = (i === 0 ? 0 : 2) + (hint.kind === "제목" ? 0 : 1);   // 제목 첫머리 0, 지은이 첫머리 1, 제목 속 낱말 2, 이름 속 낱말 3
          break;
        }
      }
      if (rank < 0 && soundsOnly && hint.kind === "제목" && firstSounds(hint.text).indexOf(typed) === 0) rank = 4;
      if (rank >= 0) found.push({ text: hint.text, kind: hint.kind, rank: rank });
    });
    found.sort(function (a, b) {
      return a.rank - b.rank || a.text.length - b.text.length || a.text.localeCompare(b.text, "ko");
    });
    return found.slice(0, limit || 5).map(function (item) {
      return { text: item.text, kind: item.kind };
    });
  }

  // 두 글이 얼마나 다른지: 한 글자를 넣거나 빼거나 바꾸는 횟수
  function distance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let previous = [];
    for (let j = 0; j <= b.length; j += 1) previous.push(j);
    for (let i = 1; i <= a.length; i += 1) {
      const row = [i];
      for (let j = 1; j <= b.length; j += 1) {
        const change = previous[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1);
        row.push(Math.min(previous[j] + 1, row[j - 1] + 1, change));
      }
      previous = row;
    }
    return previous[b.length];
  }

  function likeness(a, b) {
    const longest = Math.max(a.length, b.length);
    return longest === 0 ? 0 : 1 - distance(a, b) / longest;
  }

  // 찾는 책이 없을 때 보여 줄 비슷한 책: 글자가 조금 틀려도 제목이나 지은이가 닮은 책을 골라요
  function similar(query, limit) {
    const wanted = letters(query);
    if (wanted.length < 4) return [];
    if (!letterList) {
      letterList = books.map(function (book) {
        return {
          book: book,
          title: letters(book.title),
          words: String(book.title || "").split(/\s+/).map(letters).filter(function (word) {
            return word.length >= 4;
          }),
          authors: String(book.author || "").split(",").map(letters),
        };
      });
    }

    const found = [];
    letterList.forEach(function (item) {
      let best = Math.max(likeness(wanted, item.title), likeness(wanted, item.title.slice(0, wanted.length)));
      item.words.concat(item.authors).forEach(function (part) {
        best = Math.max(best, likeness(wanted, part));
      });
      if (best >= 0.72) found.push({ book: item.book, score: best });
    });
    found.sort(function (a, b) {
      return b.score - a.score || byTitle(a, b);
    });
    // 제목이 같은 책은 하나만 보여 줘요. 똑같이 닮았으면 그 제목만으로 가리킬 때 열리는 책을 골라요
    const picked = [];
    found.forEach(function (item) {
      const taken = picked.some(function (book) {
        return book.title === item.book.title;
      });
      if (taken || picked.length >= (limit || 3)) return;
      const lead = find(item.book.title);
      const leadToo = lead !== item.book && found.some(function (other) {
        return other.book === lead && other.score === item.score;
      });
      picked.push(leadToo ? lead : item.book);
    });
    return picked;
  }


  /* 4. 화면에 쓰는 조각 ---------------------------------------- */

  // 책 정보의 "위치" 칸: "가운데 7번 책장 왼쪽 면 3칸"과 그 아래 "시리즈물은 벽 책장에 있을 수도 있어요." 한 줄
  function whereLine(place) {
    const box = L.el("span", "where", shelfName(place) + (place.label ? " (" + place.label + ")" : ""));
    const note = wallNote(place);
    if (note) box.append(" ", L.el("span", "where-note", note));
    return box;
  }

  // 대출 상태 배지: "대출 가능", "대출 중", 빌려 갈 수 없는 책만 남았으면 "도서관에서만".
  // 목록에 대출 상태가 없으면(hasStatus가 false) 배지를 만들지 않고 null을 돌려줘요
  const INSIDE = "도서관에서만";

  function statusBadge(book) {
    if (!hasStatus) return null;
    if (book.available > 0) return L.el("span", "status status--ok", "대출 가능");
    if (book.due.length > 0) return L.el("span", "status status--out", "대출 중");
    return L.el("span", "status status--inside", INSIDE);
  }

  // 배지 옆에 덧붙이는 글: "3권 중 1권 남음", "2권 모두 남음", "12월 24일 반납 예정".
  // 한 권뿐인 책이 남아 있으면 덧붙이지 않아요
  function statusDetail(book) {
    if (!hasStatus) return "";
    if (book.available === 0) {
      if (book.due.length === 0) return "빌려 갈 수 없는 책이에요";
      return book.due[0] ? L.spokenDate(book.due[0], false) + " 반납 예정" : "";
    }
    if (book.available < book.copies) return book.copies + "권 중 " + book.available + "권 남음";
    return book.copies > 1 ? book.copies + "권 모두 남음" : "";
  }

  // 권마다의 상태: [{ name: "1번 책", state: "free", text: "대출 가능", due: null }, ...].
  // 빌릴 수 있는 책, 도서관 안에서만 보는 책, 대출 중인 책 차례로 적어요
  function copyStates(book) {
    const list = [];
    for (let number = 1; number <= book.copies; number += 1) {
      const lent = number - book.available - book.inside;      // 대출 중인 책 가운데 몇 번째인지
      const state = number <= book.available ? "free" : lent <= 0 ? "inside" : "out";
      list.push({
        name: number + "번 책",
        state: state,
        text: state === "free" ? "대출 가능" : state === "inside" ? INSIDE : "대출 중",
        due: state === "out" ? book.due[lent - 1] || null : null,
      });
    }
    return list;
  }

  // 청구기호 라벨. 옆에 "청구기호"라는 이름이 따로 없는 곳에서는 withName을 true로 줘서
  // 화면 낭독기가 "청구기호 811.6 ..."라고 읽게 해요. 청구기호가 없는 책은 null을 돌려줘요
  function callNumberLabel(book, withName) {
    if (!book.callNumber) return null;
    const label = L.el("span", "callno", book.callNumber);
    if (withName) label.prepend(L.el("span", "visually-hidden", "청구기호 "));
    return label;
  }

  window.Catalog = {
    books: books,
    shelves: shelves,
    scopes: SCOPES,
    classes: CLASSES,
    find: find,
    sameTitle: sameTitle,
    linkFor: linkFor,
    search: search,
    countByClass: countByClass,
    sameSubject: sameSubject,
    suggest: suggest,
    similar: similar,
    shelfName: shelfName,
    faceName: faceName,
    shelfLink: shelfLink,
    shelfRange: shelfRange,
    shelfClasses: shelfClasses,
    placeById: placeById,
    placeOf: placeOf,
    wallNote: wallNote,
    whereLine: whereLine,
    walls: walls,
    statusBadge: statusBadge,
    statusDetail: statusDetail,
    copyStates: copyStates,
    callNumberLabel: callNumberLabel,
    hasStatus: hasStatus,
    stateNote: stateNote,
  };
})();
