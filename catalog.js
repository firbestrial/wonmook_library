/* ============================================================
   catalog.js  책 목록(books.js)을 읽어서 청구기호, 서가 위치, 대출 상태를 정하고, 책을 찾아 줘요.

   자료 검색, 책 정보, 이달의 책, 이용 안내 페이지가 함께 써요.
   data.js, books.js, main.js 다음에 불러요.

   지금은 예시 자료라서 청구기호의 뒷부분(저자 기호)과 반납 날짜를 여기서 만들어 붙여요.
   학교 도서 자료가 연결되면 1번(책 한 권 정리하기)이 그 자료를 읽도록 바꾸면 돼요.

   차례
    1. 책 한 권 정리하기 (청구기호, 서가, 대출 상태)
    2. 책 찾기
    3. 화면에 쓰는 조각 (상태 배지, 청구기호 라벨)
   ============================================================ */

(function () {
  "use strict";

  const L = window.Library;
  const data = L.data;
  const rawBooks = typeof LIBRARY_BOOKS !== "undefined" && Array.isArray(LIBRARY_BOOKS) ? LIBRARY_BOOKS : [];
  const shelves = [].concat(data.shelves || []);
  const newTitles = (data.newBooks || []).map(function (book) {
    return book.title;
  });

  // 책과 대출 상태가 예시라는 것을 알리는 한 줄. 실제 자료가 연결되면 빈 글("")로 바꿔요
  const SAMPLE_NOTE = "지금 보이는 책과 대출 상태는 예시 자료예요.";


  /* 1. 책 한 권 정리하기 --------------------------------------- */

  // 한글 첫 글자의 첫소리: "하늘" → "ㅎ". 영어는 소문자 한 글자, 그 밖에는 빈 글
  const FIRST_SOUNDS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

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

  // 분류 번호를 보고 서가를 정해요. 새로 들어온 책은 새 책 서가에 있어요
  function shelfFor(book) {
    const isNew = newTitles.indexOf(book.title) !== -1;
    const number = Math.floor(parseFloat(book.kdc));
    let found = null;
    shelves.forEach(function (shelf) {
      if (shelf.newBooks) {
        if (isNew) found = shelf;
      } else if (!found && number >= shelf.from && number <= shelf.to) {
        found = shelf;
      }
    });
    return found;
  }

  function shelfName(shelf) {
    return shelf ? shelf.name || shelf.id + " 서가" : "";
  }

  // 서가 지도에서 그 서가를 가리키는 주소
  function shelfLink(shelf) {
    return shelf ? "guide.html#shelf-" + shelf.id : "guide.html#map";
  }

  // 서가의 분류 번호 범위: "800~812"
  function shelfRange(shelf) {
    if (!shelf || shelf.newBooks) return "";
    const from = String(shelf.from).padStart(3, "0");
    const to = String(shelf.to).padStart(3, "0");
    return from === to ? from : from + "~" + to;
  }

  // 오늘부터 며칠 뒤의 날짜
  function daysFromToday(days) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return date;
  }

  // 검색할 때 비교하기 쉽게: 소문자로 바꾸고 띄어쓰기와 문장 부호를 빼요
  function plain(text) {
    return String(text || "").toLowerCase().replace(/[\s.,:;!?'"·\-~()「」『』]/g, "");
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
    const digits = String(kdc || "").split(".")[0].padStart(3, "0");
    let words = [];
    for (let length = 1; length <= 3; length += 1) {
      const found = SUBJECTS[digits.slice(0, length)];
      if (found) words = words.concat(found.split(" "));
    }
    return words;
  }

  function prepare(book) {
    const copies = Math.max(1, Number(book.copies) || 1);
    const out = [].concat(book.out || []).slice(0, copies).sort(function (a, b) {
      return a - b;
    });
    const shelf = shelfFor(book);
    return {
      title: book.title,
      author: book.author,
      publisher: book.publisher || "",
      year: book.year || "",
      cover: book.cover || "",
      kdc: String(book.kdc),
      callNumber: book.kdc + " " + (book.mark || makeMark(book)),
      shelf: shelf,
      shelfName: shelfName(shelf),
      copies: copies,                        // 도서관에 있는 권수
      available: copies - out.length,        // 지금 빌릴 수 있는 권수
      due: out.map(daysFromToday),           // 대출 중인 책이 돌아오는 날 (빠른 날부터)
      // 아래는 검색할 때 쓰는 글
      plainTitle: plain(book.title),
      plainAuthor: plain(book.author),
      titleWords: String(book.title || "").split(/\s+/).map(plain),   // 제목을 낱말로 나눈 것
      subjects: subjectWords(book.kdc),
    };
  }

  const books = rawBooks.map(prepare);


  /* 2. 책 찾기 ------------------------------------------------- */

  // 제목으로 책 한 권 찾기
  function find(title) {
    const wanted = plain(title);
    if (!wanted) return null;
    for (let i = 0; i < books.length; i += 1) {
      if (books[i].title === title) return books[i];
    }
    for (let i = 0; i < books.length; i += 1) {
      if (books[i].plainTitle === wanted) return books[i];
    }
    return null;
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

    // 두 글자부터: 제목 첫머리 4, 제목 3, 지은이 2, 주제나 분류 번호 1
    if (book.plainTitle.indexOf(term) === 0) return 4;
    if (book.plainTitle.indexOf(term) !== -1) return 3;
    if (book.plainAuthor.indexOf(term) !== -1) return 2;
    // 주제는 낱말의 첫머리가 맞을 때만 ("과학"으로 찾을 때 "사회과학" 책이 딸려 나오지 않게)
    const bySubject = book.subjects.some(function (word) {
      return word.indexOf(term) === 0;
    });
    if (bySubject) return 1;
    if (/^\d+$/.test(term) && book.kdc.indexOf(term) === 0) return 1;
    return 0;
  }

  // 검색: 띄어 쓴 낱말이 모두 맞는 책만, 잘 맞는 순서로
  function search(query, options) {
    const terms = String(query || "").split(/\s+/).map(plain).filter(Boolean);
    if (terms.length === 0) return [];
    const availableOnly = Boolean(options && options.availableOnly);

    const found = [];
    books.forEach(function (book) {
      if (availableOnly && book.available === 0) return;
      let total = 0;
      const matched = terms.every(function (term) {
        const score = scoreOf(book, term);
        total += score;
        return score > 0;
      });
      if (matched) found.push({ book: book, score: total });
    });

    found.sort(function (a, b) {
      return b.score - a.score || a.book.title.localeCompare(b.book.title, "ko");
    });
    return found.map(function (item) {
      return item.book;
    });
  }


  /* 3. 화면에 쓰는 조각 ---------------------------------------- */

  // 대출 상태 배지: "대출 가능" 또는 "대출 중"
  function statusBadge(book) {
    const free = book.available > 0;
    return L.el("span", "status " + (free ? "status--ok" : "status--out"), free ? "대출 가능" : "대출 중");
  }

  // 배지 옆에 덧붙이는 글: "3권 중 1권 남음" 또는 "12월 24일 반납 예정". 모두 남아 있으면 덧붙이지 않아요
  function statusDetail(book) {
    if (book.available === 0) return book.due.length > 0 ? L.spokenDate(book.due[0], false) + " 반납 예정" : "";
    if (book.available < book.copies) return book.copies + "권 중 " + book.available + "권 남음";
    return "";
  }

  // 청구기호 라벨. 옆에 "청구기호"라는 이름이 따로 없는 곳에서는 withName을 true로 줘서
  // 화면 낭독기가 "청구기호 811.6 ..."라고 읽게 해요
  function callNumberLabel(book, withName) {
    const label = L.el("span", "callno", book.callNumber);
    if (withName) label.prepend(L.el("span", "visually-hidden", "청구기호 "));
    return label;
  }

  window.Catalog = {
    books: books,
    shelves: shelves,
    find: find,
    search: search,
    shelfName: shelfName,
    shelfLink: shelfLink,
    shelfRange: shelfRange,
    statusBadge: statusBadge,
    statusDetail: statusDetail,
    callNumberLabel: callNumberLabel,
    SAMPLE_NOTE: SAMPLE_NOTE,
  };
})();
