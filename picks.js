/* ============================================================
   picks.js  이달의 책 페이지를 그리고, 책장에서 책을 꺼내는 장면을 움직여요.

   내용은 data.js의 monthlyPicks에 있어요. 달 버튼을 누르면 그 달의 책으로 바뀌어요.
   data.js, books.js, main.js, catalog.js 다음에 불러요.

   장면은 그림이나 영상 없이 코드로 그려요. 스크롤 영상이 준비되면 책장(2번)만 바꾸면 돼요.

   차례
    0. 준비                     5. 책 정보
    1. 달 고르기                 6. 함께 읽으면 좋은 책
    2. 책장 그리기               7. 한 줄 감상
    3. 책과 글 그리기             8. 한 달 치를 모두 그리기
    4. 스크롤 장면 움직이기
   ============================================================ */

(function () {
  "use strict";

  /* 0. 준비 ---------------------------------------------------- */

  const L = window.Library;
  const C = window.Catalog;
  const data = L.data;
  const el = L.el;
  const root = document.documentElement;

  const scene = document.getElementById("scene");
  const stage = document.getElementById("scene-stage");
  const shelf = document.getElementById("shelf");
  const book = document.getElementById("scene-book");
  const hint = document.getElementById("scene-hint");
  const textBox = document.getElementById("scene-texts");
  const progress = document.getElementById("scene-progress");
  if (!scene || !stage || !shelf || !book || !textBox) return;

  // 이달의 책 목록 (최근 달부터). 한 권만 적는 예전 방식도 읽어요
  const picks = L.sortedPicks();
  if (picks.length === 0 && data.monthlyPick && data.monthlyPick.title) {
    const now = new Date();
    picks.push(Object.assign({ year: now.getFullYear(), month: now.getMonth() + 1 }, data.monthlyPick));
  }

  let current = null;        // 지금 보여 주는 달의 책

  function clamp(value) {
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  // 0에서 1로 부드럽게 (처음과 끝이 느려요)
  function smooth(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  // 0에서 1로, 끝에서 느려져요
  function easeOut(value) {
    const t = clamp(value);
    return 1 - Math.pow(1 - t, 3);
  }

  function keyOf(pick) {
    return pick.year + "-" + String(pick.month).padStart(2, "0");
  }


  /* 1. 달 고르기 -----------------------------------------------
     주소 끝에 #2026-11처럼 붙이면 그 달의 책으로 열려요. */

  function pickFromHash() {
    const match = /^#(\d{4})-(\d{2})$/.exec(window.location.hash);
    if (!match) return null;
    for (let i = 0; i < picks.length; i += 1) {
      if (keyOf(picks[i]) === match[1] + "-" + match[2]) return picks[i];
    }
    return null;
  }

  const monthButtons = [];   // 달 버튼과 그 달의 책: { pick, button }

  // 달 버튼은 한 번만 만들어요. (누를 때마다 새로 만들면 키보드로 누른 사람이 자리를 잃어요)
  function buildMonthButtons() {
    const box = document.getElementById("month-buttons");
    if (!box) return;
    if (picks.length < 2) {
      box.hidden = true;
      return;
    }
    // 왼쪽이 지난달, 오른쪽이 최근 달
    picks.slice().reverse().forEach(function (pick) {
      const button = el("button", "choice", pick.month + "월");
      button.type = "button";
      // 화면 낭독기에는 연도까지 읽어 줘요. 눈에 보이는 "12월"이 그대로 들어 있어야 말로 누르는 사람도 쓸 수 있어요
      button.setAttribute("aria-label", pick.year + "년 " + pick.month + "월");
      button.addEventListener("click", function () {
        if (pick === current) return;
        showPick(pick);
        try {
          window.history.replaceState(null, "", "#" + keyOf(pick));
        } catch (error) {
          /* 주소를 못 바꿔도 화면은 바뀌어요 */
        }
      });
      box.append(button);
      monthButtons.push({ pick: pick, button: button });
    });
  }

  // 지금 보고 있는 달의 버튼에 표시해요
  function markMonth() {
    monthButtons.forEach(function (item) {
      item.button.setAttribute("aria-pressed", String(item.pick === current));
    });
  }


  /* 2. 책장 그리기 ---------------------------------------------
     책장은 두 가지예요.
      - 사진 책장: data.js의 pickShelf에 그림 파일이 적혀 있으면 그 그림을 깔고,
        그림 속 빈자리에 이달의 책을 꽂아요.
      - 그린 책장: 그림 파일이 없거나 불러오지 못하면, 책등을 하나씩 만들어 세 줄로 꽂아요.
        두께, 키, 색은 정해진 순서로 뽑아서 열 때마다 같은 책장이 나와요.
     어느 쪽이든 이달의 책이 꽂혀 있는 자리(.slot)가 하나 있어요. */

  // 씨앗 숫자가 같으면 늘 같은 순서로 나오는 무작위 수
  function makeRandom(seed) {
    let state = seed;
    return function () {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let sharpLayer = null;     // 또렷한 책장
  let softLayer = null;      // 미리 흐리게 해 둔 사본
  let veil = null;
  let slot = null;           // 또렷한 책장에서, 꽂혀 있는 책등이 차지하는 자리
  let photo = null;          // 사진 책장일 때: data.js의 pickShelf. 그린 책장이면 null

  function buildShelf() {
    const wanted = data.pickShelf;
    if (wanted && wanted.image && wanted.width > 0 && wanted.height > 0 && wanted.slot) {
      buildPhotoShelf(wanted);
    } else {
      buildDrawnShelf();
    }
  }

  // 그림에서 보여 줄 곳: [가로 %, 세로 %] → "50% 30%"
  function focusText(focus, fallback) {
    const list = Array.isArray(focus) && focus.length === 2 ? focus : fallback;
    return Number(list[0]) + "% " + Number(list[1]) + "%";
  }

  function makePhoto(source) {
    const image = new Image();
    image.className = "shelf-photo";
    image.alt = "";
    image.decoding = "async";
    image.src = source;
    return image;
  }

  function buildPhotoShelf(wanted) {
    photo = wanted;
    shelf.classList.add("shelf--photo");
    shelf.style.setProperty("--focus", focusText(wanted.focus, [50, 50]));
    shelf.style.setProperty("--focus-band", focusText(wanted.bandFocus, [50, 50]));

    sharpLayer = el("div", "shelf-layer");
    const image = makePhoto(wanted.image);
    const gap = el("i", "slot");
    gap.append(el("b"));
    sharpLayer.append(image, gap);

    softLayer = el("div", "shelf-layer shelf-layer--soft");
    softLayer.append(makePhoto(wanted.soft || wanted.image));

    veil = el("div", "shelf-veil");
    slot = gap.firstChild;
    shelf.append(sharpLayer, softLayer, veil);

    // 그림의 출처를 페이지 맨 아래에 작게 적어요
    const credit = document.getElementById("shelf-credit");
    if (credit && wanted.credit) {
      credit.textContent = wanted.credit;
      credit.hidden = false;
    }

    // 그림을 불러오지 못하면 그린 책장으로 바꿔요
    image.addEventListener("error", function () {
      if (!photo) return;
      photo = null;
      shelf.classList.remove("shelf--photo");
      shelf.textContent = "";
      if (credit) credit.hidden = true;
      buildDrawnShelf();
      updateMode();
    });
  }

  // 무대 크기에 맞춰 그림이 얼마나 커지고 어디가 잘리는지 계산해서, 그림 속 빈자리에 .slot을 맞춰요.
  // (그림은 무대를 꽉 채우게 커지고, 넘치는 부분은 focus에 적힌 비율로 잘려요)
  function placePhotoSlot() {
    const box = sharpLayer.getBoundingClientRect();
    const scale = Math.max(box.width / photo.width, box.height / photo.height);
    const focus = Array.isArray(photo.focus) && photo.focus.length === 2 ? photo.focus : [50, 50];
    const left = ((box.width - photo.width * scale) * Number(focus[0])) / 100;
    const top = ((box.height - photo.height * scale) * Number(focus[1])) / 100;
    const gap = slot.parentNode;
    gap.style.height = (photo.slot.height * scale).toFixed(2) + "px";
    gap.style.top = (top + (photo.slot.bottom - photo.slot.height) * scale).toFixed(2) + "px";
    gap.style.right = (box.width - (left + photo.slot.right * scale)).toFixed(2) + "px";
  }

  function buildDrawnShelf() {
    const random = makeRandom(20261216);
    const layer = el("div", "shelf-layer");
    let lastColor = 0;

    for (let rowIndex = 0; rowIndex < 3; rowIndex += 1) {
      const row = el("div", "shelf-row");
      let filled = 0;                          // 지금까지 꽂은 두께 (한 줄이 100)
      let slotPlaced = rowIndex !== 1;         // 빈자리는 가운데 줄에만

      while (filled < 100) {
        if (!slotPlaced && filled >= 56) {
          const gap = el("i", "slot");
          gap.append(el("b"));
          row.append(gap);
          slotPlaced = true;
        }
        const width = 2.2 + random() * 2.4;
        const kind = random();
        let color = 1 + Math.floor(random() * 8);
        if (color === lastColor) color = (color % 8) + 1;   // 같은 색이 나란히 서지 않게
        lastColor = color;

        const spine = el("i", "spine" + (kind < 0.3 ? " spine--label" : kind < 0.5 ? " spine--lines" : ""));
        spine.style.setProperty("--w", width.toFixed(2));
        spine.style.setProperty("--h", String(Math.round(62 + random() * 32)));
        spine.style.setProperty("--c", "var(--spine-" + color + ")");
        row.append(spine);
        filled += width;
      }
      layer.append(row);
    }

    sharpLayer = layer;
    softLayer = layer.cloneNode(true);
    softLayer.classList.add("shelf-layer--soft");
    veil = el("div", "shelf-veil");
    slot = sharpLayer.querySelector(".slot b");
    shelf.append(sharpLayer, softLayer, veil);
  }


  /* 3. 책과 글 그리기 ------------------------------------------ */

  let shadow = null;         // 꺼낸 책 아래 그림자
  let texts = [];            // 제목과 글 세 장: { node, move, lines }

  function buildBook(pick) {
    book.textContent = "";
    const front = el("div", "book-front");
    front.append(L.makeCover(pick));
    const spine = el("div", "book-spine");
    spine.append(el("span", "book-spine-title", pick.title));
    book.append(front, spine);

    // 책등은 임시 표지와 같은 색으로 칠해요
    const color = L.COVER_COLORS[L.coverColor(pick.title)];
    book.style.setProperty("--cover-from", color.from);
    book.style.setProperty("--cover-to", color.to);
    book.style.setProperty("--cover-ink", color.ink);

    if (!shadow) {
      shadow = el("div", "scene-book-shadow");
      stage.insertBefore(shadow, book);
    }
  }

  function makeCard(label, move) {
    const card = el("article", "card scene-text");
    card.append(el("h3", "scene-label", label));
    return { node: card, move: move, lines: [] };
  }

  function buildTexts(pick) {
    textBox.textContent = "";
    texts = [];

    // 제목과 지은이
    const title = { node: el("div", "card scene-text scene-text--title"), move: "rise", lines: [] };
    title.node.append(el("h2", "scene-title", pick.title), el("p", "scene-author", pick.author));
    texts.push(title);

    // 글 1: 이런 책이에요 (오른쪽에서 밀려 들어와요)
    if (pick.intro) {
      const card = makeCard("이런 책이에요", "slide");
      card.node.append(el("p", "scene-body", pick.intro));
      texts.push(card);
    }

    // 글 2: 책 속 한 문장 (한 줄씩 떠올라요)
    const quoteLines = [].concat(pick.quote || []);
    if (quoteLines.length > 0) {
      const card = makeCard("책 속 한 문장", "lines");
      const quote = el("blockquote", "scene-quote");
      const paragraph = el("p");
      quoteLines.forEach(function (line) {
        const span = el("span", "quote-line", line);
        paragraph.append(span);
        card.lines.push(span);
      });
      quote.append(paragraph);
      card.node.append(quote);
      if (pick.quoteFrom) {
        const from = el("p", "scene-from", pick.quoteFrom);
        card.node.append(from);
        card.lines.push(from);
      }
      texts.push(card);
    }

    // 글 3: 사서 선생님 추천 (멀리서 다가와요)
    if (pick.note) {
      const card = makeCard("사서 선생님 추천", "near");
      card.node.append(el("p", "scene-body", pick.note));
      texts.push(card);
    }

    texts.forEach(function (item) {
      textBox.append(item.node);
    });

    // 글이 몇 장째인지 보여 주는 줄표
    if (progress) {
      progress.textContent = "";
      for (let i = 1; i < texts.length; i += 1) progress.append(el("span"));
    }
  }


  /* 4. 스크롤 장면 움직이기 ------------------------------------
     스크롤이 얼마나 지나갔는지를 0~1의 숫자(진행도)로 바꾸고,
     그 숫자에 맞춰 책의 위치와 글의 투명도를 정해요.
     휴대폰이거나 움직임 줄이기가 켜져 있으면 이 부분은 쉬고, 멈춘 장면을 보여 줘요. */

  // 이 가운데 하나라도 맞으면 멈춘 장면을 보여 줘요
  const STILL_WHEN = [
    "(max-width: 720px)",
    "(orientation: portrait) and (max-width: 1024px)",
    "(orientation: portrait) and (pointer: coarse)",
    "(orientation: landscape) and (pointer: coarse) and (max-height: 560px)",
    "(max-height: 520px)",
    "(prefers-reduced-motion: reduce)",
    "print",                                       // 종이에 뽑을 때
  ];

  let printing = false;      // 인쇄할 화면을 그리는 동안

  function wantsStill() {
    if (printing) return true;
    if (root.getAttribute("data-motion") === "reduce") return true;      // 설정의 움직임 줄이기
    if (!(window.CSS && CSS.supports && CSS.supports("overflow", "clip"))) return true;   // 화면에 붙이기가 안 되는 옛 브라우저
    return STILL_WHEN.some(function (query) {
      return window.matchMedia(query).matches;
    });
  }

  let isScrub = false;       // 지금 스크롤 장면인지
  let bands = null;          // 진행도의 어느 구간에 무엇이 나오는지
  let size = null;           // 무대와 책의 크기, 책이 출발하는 자리와 도착하는 자리
  let target = 0;            // 스크롤이 가리키는 진행도
  let shown = 0;             // 화면에 보여 주는 진행도 (target을 부드럽게 따라가요)
  let running = false;
  let lastTime = 0;
  let onScreen = true;

  // 같은 값을 다시 쓰지 않게 해요
  function put(node, name, value) {
    if (!node) return;
    const memory = node.sceneMemory || (node.sceneMemory = {});
    if (memory[name] === value) return;
    memory[name] = value;
    node.style[name] = value;
  }

  function forget(node) {
    if (!node) return;
    node.sceneMemory = {};
    node.style.transform = "";
    node.style.opacity = "";
  }

  // 글이 몇 장인지에 따라 스크롤 길이와 구간을 정해요 (단위는 화면 높이의 %)
  function planBands() {
    const cards = texts.length - 1;
    const travel = 150 + cards * 105;
    scene.style.setProperty("--travel", travel + "vh");

    const titleEnd = cards > 0 ? 150 / travel : 1;
    const list = [[78 / travel, titleEnd]];
    for (let i = 0; i < cards; i += 1) {
      list.push([titleEnd + ((1 - titleEnd) * i) / cards, titleEnd + ((1 - titleEnd) * (i + 1)) / cards]);
    }
    bands = {
      hint: 30 / travel,                       // 안내는 여기까지만 보여요
      pull: [22 / travel, 125 / travel],       // 책을 꺼내는 구간
      texts: list,                             // 제목, 글 1, 글 2, 글 3이 보이는 구간
      fade: 11 / travel,                       // 나타나고 사라지는 데 걸리는 길이
      ramp: 20 / travel,                       // 들어오는 움직임이 끝나는 길이
    };
  }

  // 무대 크기를 재서 책 크기와 출발, 도착 자리를 정해요
  function measure() {
    put(sharpLayer, "transform", "none");
    const box = stage.getBoundingClientRect();
    const bookH = Math.round(Math.min(box.height * 0.62, box.width * 0.45));
    const bookW = Math.round((bookH * 2) / 3);
    const bookD = Math.round(bookH * 0.15);
    scene.style.setProperty("--book-w", bookW + "px");
    scene.style.setProperty("--book-h", bookH + "px");
    scene.style.setProperty("--book-d", bookD + "px");

    // 책등의 제목 글씨: 책등 두께에 맞추되, 제목이 길면 다 들어가게 줄여요
    const letters = Math.max(1, String(current.title).length);
    scene.style.setProperty("--spine-font", Math.min(bookD * 0.46, (bookH * 0.86) / (letters * 1.05)).toFixed(1) + "px");

    // 빈자리의 키에 맞춰, 꽂혀 있을 때의 책 크기(scale)를 정하고 빈자리의 너비를 책등 너비에 맞춰요
    if (photo) placePhotoSlot();
    const restScale = slot.getBoundingClientRect().height / bookH;
    shelf.style.setProperty("--slot-w", (bookD * restScale).toFixed(2) + "px");
    const gap = slot.getBoundingClientRect();

    size = {
      stageH: box.height,
      bookW: bookW,
      bookH: bookH,
      rest: { x: gap.left - box.left + gap.width / 2, y: gap.top - box.top + gap.height / 2, scale: restScale },
      goal: { x: box.width * 0.27, y: box.height * 0.5 },
    };

    // 카메라가 빈자리 쪽으로 다가가게, 책장이 커지는 중심을 빈자리에 둬요
    const origin = size.rest.x.toFixed(1) + "px " + size.rest.y.toFixed(1) + "px";
    sharpLayer.style.transformOrigin = origin;
    softLayer.style.transformOrigin = origin;

    if (shadow) {
      put(shadow, "transform", "translate(" + (size.goal.x - bookW * 0.575).toFixed(1) + "px, " + (size.goal.y + bookH / 2 - 14).toFixed(1) + "px)");
    }
  }

  // 진행도 p(0~1)에 맞춰 장면을 그려요
  function draw(p) {
    if (!size || !bands) return;

    /* 책: 책장에서 앞으로 나온 다음, 왼쪽으로 옮겨 가며 표지가 보이게 돌아요 */
    const k = clamp((p - bands.pull[0]) / (bands.pull[1] - bands.pull[0]));
    const out = easeOut(k / 0.35);                 // 앞으로 빼기
    const move = smooth((k - 0.18) / 0.82);        // 옮기기
    const turn = smooth((k - 0.3) / 0.7);          // 돌리기

    const rest = size.rest;
    const goal = size.goal;
    const scale = rest.scale * (1 + 0.15 * out) + (1 - rest.scale * (1 + 0.15 * out)) * move;
    const x = rest.x + (goal.x - rest.x) * move;
    const y = rest.y + (goal.y - rest.y) * move - Math.sin(Math.PI * move) * size.stageH * 0.02;
    const angle = 90 - 73 * turn;                  // 90도는 책등이 정면, 17도는 표지가 거의 정면
    const depth = (-(size.bookW * rest.scale) / 2) * (1 - out);

    put(book, "transform",
      "translate(" + (x - size.bookW / 2).toFixed(2) + "px, " + (y - size.bookH / 2).toFixed(2) + "px) " +
      "perspective(2200px) translateZ(" + depth.toFixed(2) + "px) " +
      "rotateY(" + angle.toFixed(2) + "deg) scale3d(" + scale.toFixed(4) + ", " + scale.toFixed(4) + ", " + scale.toFixed(4) + ")");
    put(shadow, "opacity", smooth((move - 0.6) / 0.4).toFixed(3));

    /* 책장: 천천히 다가가고, 책이 나오면 흐린 사본이 덮어요 */
    const zoom = "scale(" + (1 + 0.06 * smooth(k)).toFixed(4) + ")";
    const blur = smooth((k - 0.4) / 0.5);
    put(sharpLayer, "transform", zoom);
    put(softLayer, "transform", zoom);
    put(softLayer, "opacity", blur.toFixed(3));
    put(veil, "opacity", (blur * 0.3).toFixed(3));

    /* 안내: 처음부터 보이고, 내리기 시작하면 사라져요 */
    put(hint, "opacity", (1 - smooth((p - (bands.hint - bands.fade)) / bands.fade)).toFixed(3));

    /* 글: 한 장씩 차례로 */
    let now = -1;
    texts.forEach(function (item, index) {
      const band = bands.texts[index];
      const isLast = index === texts.length - 1;
      const fadeIn = smooth((p - band[0]) / bands.fade);
      const fadeOut = isLast ? 0 : smooth((p - (band[1] - bands.fade)) / bands.fade);   // 마지막 글은 끝까지 남아요
      const enter = clamp((p - band[0]) / bands.ramp);
      const settle = easeOut(enter);
      const lift = -12 * fadeOut;                  // 나갈 때는 위로 살짝

      let transform = "translate3d(0, " + lift.toFixed(2) + "px, 0)";
      if (item.move === "rise") {
        transform = "translate3d(0, " + ((1 - settle) * 24 + lift).toFixed(2) + "px, 0)";
      } else if (item.move === "slide") {
        transform = "translate3d(" + ((1 - settle) * 48).toFixed(2) + "px, " + lift.toFixed(2) + "px, 0)";
      } else if (item.move === "near") {
        transform = "translate3d(0, " + lift.toFixed(2) + "px, 0) scale(" + (0.92 + 0.08 * settle).toFixed(4) + ")";
      }
      put(item.node, "transform", transform);
      put(item.node, "opacity", (fadeIn * (1 - fadeOut)).toFixed(3));

      // 책 속 한 문장은 한 줄씩 떠올라요
      item.lines.forEach(function (line, lineIndex) {
        const up = easeOut((enter - lineIndex * 0.22) / 0.5);
        put(line, "transform", "translate3d(0, " + ((1 - up) * 16).toFixed(2) + "px, 0)");
        put(line, "opacity", up.toFixed(3));
      });

      if (index > 0 && p >= band[0]) now = index - 1;
    });

    /* 줄표: 지금 몇 번째 글인지 */
    if (progress) {
      progress.classList.toggle("is-on", now >= 0);
      Array.prototype.forEach.call(progress.children, function (dash, index) {
        dash.classList.toggle("is-now", index === now);
      });
    }
  }

  // 스크롤 위치 → 진행도. 무대가 화면에 붙는 순간이 0, 떨어지는 순간이 1
  function readTarget() {
    if (!size) return;
    const box = scene.getBoundingClientRect();
    const stickyTop = (window.innerHeight - size.stageH) / 2;
    const travel = box.height - size.stageH;
    target = travel > 0 ? clamp((stickyTop - box.top) / travel) : 0;
  }

  // 보여 주는 진행도가 스크롤을 부드럽게 따라가요. 다 따라가면 쉬어요
  function frame(time) {
    const passed = Math.min(time - lastTime, 100);
    lastTime = time;
    shown += (target - shown) * (1 - Math.pow(1 - 0.16, passed / 16.667));
    if (Math.abs(target - shown) < 0.0005) shown = target;
    draw(shown);
    if (shown !== target && isScrub && onScreen) {
      window.requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function wake() {
    if (!isScrub) return;
    readTarget();
    if (!running && shown !== target && onScreen) {
      running = true;
      lastTime = window.performance.now();
      window.requestAnimationFrame(frame);
    }
  }

  // 스크롤 장면과 멈춘 장면 사이를 오가요. 창 크기나 설정이 바뀔 때마다 다시 봐요
  function updateMode() {
    const scrub = !wantsStill() && texts.length > 0;
    isScrub = scrub;
    scene.classList.toggle("is-scrub", scrub);

    if (scrub) {
      planBands();
      measure();
      readTarget();
      shown = target;
      draw(shown);
    } else {
      [sharpLayer, softLayer, veil, book, shadow, hint].forEach(forget);
      texts.forEach(function (item) {
        forget(item.node);
        item.lines.forEach(forget);
      });
      if (progress) progress.classList.remove("is-on");
      // 책 크기를 picks.css에 적힌 멈춘 장면의 크기로 되돌려요
      ["--book-w", "--book-h", "--book-d", "--spine-font"].forEach(function (name) {
        scene.style.removeProperty(name);
      });
      size = null;
    }
  }

  function setUpScene() {
    window.addEventListener("scroll", wake, { passive: true });

    let resizeTimer = 0;
    window.addEventListener("resize", function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(updateMode, 80);
    });

    // 화면 크기, 방향, 기기의 동작 줄이기가 바뀌면 바로 따라가요
    STILL_WHEN.forEach(function (query) {
      const list = window.matchMedia(query);
      if (list.addEventListener) list.addEventListener("change", updateMode);
    });

    // 설정의 움직임 줄이기가 바뀌어도 (다른 탭에서 바꿔도) 바로 따라가요
    if ("MutationObserver" in window) {
      new MutationObserver(updateMode).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
    }

    // 인쇄: 브라우저가 인쇄할 화면을 그리기 직전에 멈춘 장면으로 바꾸고, 끝나면 보던 자리로 돌아와요.
    // (멈춘 장면은 스크롤 장면보다 훨씬 짧아서, 그대로 두면 인쇄한 뒤에 보던 자리가 달라져요)
    let scrollBeforePrint = 0;
    window.addEventListener("beforeprint", function () {
      if (!printing) scrollBeforePrint = window.scrollY;
      printing = true;
      updateMode();
    });
    window.addEventListener("afterprint", function () {
      if (!printing) return;
      printing = false;
      updateMode();
      window.scrollTo(0, scrollBeforePrint);
      if (isScrub) {
        readTarget();
        shown = target;
        draw(shown);
      }
    });

    // 장면이 화면 밖에 있을 때는 쉬어요
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        if (onScreen) wake();
      }).observe(scene);
    }

    // 글꼴이 늦게 들어오면 자리가 조금 달라질 수 있어서 한 번 더 재요
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (isScrub) updateMode();
      });
    }
  }


  /* 5. 책 정보 -------------------------------------------------
     지은이, 출판사, 청구기호, 위치, 대출 상태와 "서가 위치 보기" 버튼 하나. */

  function addInfo(rows, name, content) {
    if (content === "" || content === null || content === undefined) return;
    const value = el("dd");
    value.append(content);
    rows.append(el("dt", null, name), value);
  }

  function renderInfo(pick) {
    const box = document.getElementById("pick-info");
    if (!box) return;
    box.textContent = "";

    // 제목이 같은 책이 여럿이면 지은이가 맞는 책의 정보를 보여 줘요
    const found = C.find(pick.title, { author: pick.author });
    const rows = el("dl", "info-rows");
    addInfo(rows, "지은이", pick.author);

    if (found) {
      addInfo(rows, "출판사", found.publisher);
      addInfo(rows, "청구기호", C.callNumberLabel(found, false));
      if (found.shelf) addInfo(rows, "위치", found.shelfName + (found.shelf.label ? " (" + found.shelf.label + ")" : ""));
      const badge = C.statusBadge(found);        // 책 목록에 대출 상태가 없으면 이 줄은 나오지 않아요
      if (badge) {
        const line = el("div", "status-line");
        line.append(badge);
        const detail = C.statusDetail(found);
        if (detail) line.append(el("span", null, detail));
        addInfo(rows, "대출 상태", line);
      }
    }
    box.append(rows);

    if (found && found.shelf) {
      const actions = el("div", "book-actions");
      const where = el("a", "button", "서가 위치 보기");
      where.href = C.shelfLink(found.shelf);
      actions.append(where);
      if (C.stateNote) actions.append(el("p", "small-note", C.stateNote));
      box.append(actions);
    }
  }


  /* 6. 함께 읽으면 좋은 책 -------------------------------------
     세 권. 제목과 추천 이유를 늘 보여 줘요. */

  function renderTogether(pick) {
    const list = document.getElementById("together");
    if (!list) return;
    list.textContent = "";

    const items = [].concat(pick.together || []).slice(0, 3);
    list.closest("section").hidden = items.length === 0;

    items.forEach(function (item) {
      const card = el("li", "card together-item reveal-item");
      const cover = el("div", "together-cover");
      cover.append(L.makeCover(item));

      // 제목 링크 하나가 카드 전체를 덮어요 (style.css의 .card-link::after)
      const title = el("h3", "together-title");
      const link = el("a", "card-link", item.title);
      link.href = L.bookLink(item.title);
      title.append(link);

      card.append(
        cover,
        L.hideFromReader(el("div", "together-shelf")),
        title,
        el("p", "together-author", item.author),
        el("p", "together-reason", item.reason)
      );
      list.append(card);
    });
  }


  /* 7. 한 줄 감상 ----------------------------------------------
     이름 없이 한 줄을 남겨요. 아직 서버가 없어서, 남긴 글은 이 기기의 브라우저에만 저장돼요.
     서버가 연결되면 readMine과 saveMine만 바꾸면 돼요. */

  const COMMENT_STORE = "library-comments";
  const HELP_TEXT = "이름 없이 남겨요. 아직은 이 기기에서만 보여요.";

  function readMine() {
    try {
      return JSON.parse(window.localStorage.getItem(COMMENT_STORE) || "{}") || {};
    } catch (error) {
      return {};
    }
  }

  function saveMine(all) {
    try {
      window.localStorage.setItem(COMMENT_STORE, JSON.stringify(all));
      return true;
    } catch (error) {
      return false;
    }
  }

  function renderComments(pick) {
    const list = document.getElementById("comment-list");
    if (!list) return;
    list.textContent = "";

    const mine = [].concat(readMine()[keyOf(pick)] || []);
    mine.forEach(function (text, index) {
      const row = el("li", "comment");
      const remove = el("button", "comment-delete", "지우기");
      remove.type = "button";
      remove.setAttribute("aria-label", "내가 남긴 글 지우기: " + text);
      remove.addEventListener("click", function () {
        const all = readMine();
        const left = [].concat(all[keyOf(pick)] || []);
        left.splice(index, 1);
        all[keyOf(pick)] = left;
        saveMine(all);
        renderComments(pick);
        say("지웠어요.");
        // 지우기 버튼이 사라졌으니 글칸으로 자리를 옮겨요
        const input = document.getElementById("comment-input");
        if (input) input.focus();
      });
      row.append(el("span", "comment-text", text), el("span", "comment-mine", "내가 남긴 글"), remove);
      list.append(row);
    });

    [].concat(pick.comments || []).forEach(function (text) {
      const row = el("li", "comment");
      row.append(el("span", "comment-text", text));
      list.append(row);
    });

    if (list.children.length === 0) {
      list.append(el("li", "comment", "아직 남긴 글이 없어요."));
    }
  }

  function say(text) {
    const help = document.getElementById("comment-help");
    if (help) help.textContent = text;
  }

  function setUpComments() {
    const form = document.getElementById("comment-form");
    const input = document.getElementById("comment-input");
    if (!form || !input) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const text = input.value.replace(/\s+/g, " ").trim();
      if (text === "") {
        say("한 줄을 적어 주세요.");
        input.focus();
        return;
      }
      const all = readMine();
      all[keyOf(current)] = [text].concat(all[keyOf(current)] || []);
      // 저장이 안 되는 브라우저에서는 적은 글을 지우지 않고 그대로 둬요
      if (!saveMine(all)) {
        say("이 브라우저에서는 저장할 수 없어서 남기지 못했어요.");
        return;
      }
      input.value = "";
      renderComments(current);
      say("남겼어요. 아직은 이 기기에서만 보여요.");
    });

    input.addEventListener("input", function () {
      say(HELP_TEXT);
    });
  }


  /* 8. 한 달 치를 모두 그리기 ---------------------------------- */

  function showPick(pick) {
    current = pick;

    const heading = document.getElementById("pick-heading");
    if (heading) heading.textContent = pick.month + "월의 책";
    document.title = pick.month + "월의 책 | 원묵 도서관";
    scene.setAttribute("aria-label", pick.month + "월의 책 『" + pick.title + "』 소개");

    markMonth();
    buildBook(pick);
    buildTexts(pick);
    updateMode();
    renderInfo(pick);
    renderTogether(pick);
    renderComments(pick);
    say(HELP_TEXT);
    L.refreshReveal();
  }


  /* 실행 ------------------------------------------------------- */

  if (picks.length === 0) {
    // 이달의 책이 하나도 없으면 안내 한 줄만 보여 줘요
    document.querySelectorAll("main > .section").forEach(function (section) {
      section.hidden = true;
    });
    const empty = el("p", "container empty", "이달의 책이 아직 없어요.");
    document.querySelector("main").append(empty);
    return;
  }

  buildMonthButtons();
  buildShelf();
  setUpScene();
  setUpComments();
  showPick(pickFromHash() || L.currentPick() || picks[0]);

  window.addEventListener("hashchange", function () {
    const pick = pickFromHash();
    if (pick && pick !== current) showPick(pick);
  });
})();
