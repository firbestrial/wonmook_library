/* ============================================================
   picks.js  이달의 책 페이지를 그리고, 책장에서 책을 꺼내 펼치는 움직임을 맡아요.

   내용은 data.js의 monthlyPicks, 책장 그림은 data.js의 pickShelf에 있어요.
   달 버튼을 누르면 그 달의 책으로 바뀌어요.
   data.js, books.js, main.js, catalog.js 다음에 불러요.

   책장의 이달의 책을 누르면:
    - 넓은 화면: 책이 책장에서 빠져나와 화면 가운데로 날아오고, 표지가 열려 펼친 책이 돼요.
    - 휴대폰 등 좁거나 낮은 화면: 책을 위로 빼내고, 책장 아래에 펼친 책이 떠올라요.
    - 움직임 줄이기가 켜져 있으면: 움직임 없이 바로 펼쳐요.
   펼친 책의 왼쪽 쪽은 도서 정보, 오른쪽 쪽은 책 설명이에요. "책장에 다시 꽂기"로 덮어요.

   차례
    0. 준비                       5. 펼치기와 덮기
    1. 달 고르기                   6. 함께 읽으면 좋은 책
    2. 책장 그리기                 7. 한 줄 감상
    3. 꽂혀 있는 책                8. 한 달 치를 모두 그리기
    4. 펼친 책의 내용
   ============================================================ */

(function () {
  "use strict";

  /* 0. 준비 ---------------------------------------------------- */

  const L = window.Library;
  const C = window.Catalog;
  const data = L.data;
  const el = L.el;
  const root = document.documentElement;

  const main = document.getElementById("main");
  const scene = document.getElementById("scene");
  const stage = document.getElementById("tome-stage");
  const view = document.getElementById("tome-view");
  const shelf = document.getElementById("shelf");
  const slotBox = document.getElementById("tome-slot");
  const spread = document.getElementById("info");
  const bookBox = document.getElementById("tome-book");
  const titleNode = document.getElementById("tome-title");
  const authorNode = document.getElementById("tome-author");
  const infoBox = document.getElementById("pick-info");
  const aboutBox = document.getElementById("tome-about");
  const closeButton = document.getElementById("tome-close");
  if (!main || !scene || !stage || !view || !shelf || !slotBox || !spread || !bookBox || !titleNode || !infoBox || !aboutBox) return;

  // 이달의 책 목록 (최근 달부터). 한 권만 적는 예전 방식도 읽어요
  const picks = L.sortedPicks();
  if (picks.length === 0 && data.monthlyPick && data.monthlyPick.title) {
    const now = new Date();
    picks.push(Object.assign({ year: now.getFullYear(), month: now.getMonth() + 1 }, data.monthlyPick));
  }

  let current = null;        // 지금 보여 주는 달의 책
  let isOpen = false;        // 책을 펼쳤는지
  let motion = null;         // 지금 움직이는 중이면 그 움직임

  function clamp(value) {
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  function between(value, low, high) {
    return Math.min(Math.max(value, low), high);
  }

  function mix(from, to, amount) {
    return from + (to - from) * amount;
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

  // 0에서 1로, 처음과 끝이 더 느려요 (표지가 열릴 때)
  function easeInOut(value) {
    const t = clamp(value);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function keyOf(pick) {
    return pick.year + "-" + String(pick.month).padStart(2, "0");
  }

  // 움직여도 되는지: 기기나 설정의 움직임 줄이기가 꺼져 있을 때만
  function mayMove() {
    if (root.getAttribute("data-motion") === "reduce") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // 넓은 화면: 책장 앞에서 펼쳐요. picks.css의 9번과 같은 조건이에요
  const WIDE = "screen and (min-width: 900px) and (min-height: 620px)";

  function isWide() {
    return window.matchMedia(WIDE).matches;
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
      - 사진 책장: data.js의 pickShelf에 그림이 적혀 있으면 그 그림을 깔고,
        그림 속 빈자리(slot)에 이달의 책을 꽂아요.
      - 그린 책장: 그림이 없거나 불러오지 못하면, 책등을 하나씩 만들어 세 줄로 꽂아요.
     그림은 화면을 꽉 채우게 커지고, 이달의 책 자리가 가운데쯤 오도록 넘치는 쪽을 잘라요. */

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

  let photo = null;          // 사진 책장일 때: data.js의 pickShelf. 그린 책장이면 null
  let photos = [];           // 또렷한 그림과 흐린 그림
  let drawnSlot = null;      // 그린 책장의 빈자리
  let softLayer = null;
  let veil = null;

  function buildShelf() {
    shelf.textContent = "";
    photos = [];
    drawnSlot = null;
    const wanted = data.pickShelf;
    const slot = wanted && wanted.slot;
    if (wanted && wanted.image && wanted.width > 0 && wanted.height > 0 && slot && slot.height > 0) {
      buildPhotoShelf(wanted);
    } else {
      buildDrawnShelf();
    }
    softLayer = shelf.querySelector(".tome-layer--soft");
    veil = el("div", "tome-veil");
    shelf.append(el("div", "tome-light"), veil);
  }

  function makePhoto(source) {
    const image = new Image();
    image.className = "tome-photo";
    image.alt = "";
    image.decoding = "async";
    image.draggable = false;
    image.src = source;
    photos.push(image);
    return image;
  }

  function buildPhotoShelf(wanted) {
    photo = wanted;
    const sharp = el("div", "tome-layer");
    const image = makePhoto(wanted.image);
    sharp.append(image);
    const soft = el("div", "tome-layer tome-layer--soft");
    soft.append(makePhoto(wanted.soft || wanted.image));
    shelf.append(sharp, soft);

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
      if (credit) credit.hidden = true;
      shelf.textContent = "";
      photos = [];
      buildDrawnShelf();
      softLayer = shelf.querySelector(".tome-layer--soft");
      veil = el("div", "tome-veil");
      shelf.append(el("div", "tome-light"), veil);
      layout();
    });
  }

  function buildDrawnShelf() {
    const random = makeRandom(20261218);
    const layer = el("div", "tome-layer tome-drawn");
    let lastColor = 0;

    for (let rowIndex = 0; rowIndex < 3; rowIndex += 1) {
      const row = el("div", "tome-row");
      let filled = 0;                          // 지금까지 꽂은 두께 (한 줄이 100)
      let slotPlaced = rowIndex !== 2;         // 빈자리는 맨 아래 줄에만

      while (filled < 100) {
        if (!slotPlaced && filled >= 44) {
          const gap = el("i", "slot");
          row.append(gap);
          drawnSlot = gap;
          slotPlaced = true;
          filled += 4;
        }
        const width = 2.4 + random() * 2.2;
        let color = 1 + Math.floor(random() * 8);
        if (color === lastColor) color = (color % 8) + 1;   // 같은 색이 나란히 서지 않게
        lastColor = color;
        const spine = el("i", "spine");
        spine.style.setProperty("--w", width.toFixed(2));
        spine.style.setProperty("--h", String(Math.round(70 + random() * 26)));
        spine.style.setProperty("--c", "var(--spine-" + color + ")");
        row.append(spine);
        filled += width;
      }
      layer.append(row);
    }

    const soft = layer.cloneNode(true);
    soft.classList.add("tome-layer--soft");
    soft.style.filter = "blur(6px)";
    shelf.append(layer, soft);
  }

  // 그림의 크기와 자리를 정하고, 그림 속 빈자리에 책(.tome-slot)을 맞춰요
  function layout() {
    const header = document.querySelector(".site-header");
    if (header) main.style.setProperty("--tome-top", header.offsetHeight + "px");
    const head = view.querySelector(".tome-head");
    if (head) main.style.setProperty("--head-h", Math.ceil(head.offsetTop + head.offsetHeight + 18) + "px");

    const width = view.clientWidth;
    const height = view.clientHeight;
    if (width === 0 || height === 0) return;

    if (photo) {
      const slot = photo.slot;
      const spineW = slot.width > 0 ? Number(slot.width) : slot.height * 0.24;
      const scale = Math.max(width / photo.width, height / photo.height);
      const w = photo.width * scale;
      const h = photo.height * scale;
      // 책 자리가 가로 가운데, 세로 58%쯤에 오게. 그림이 화면 밖으로 비지 않는 만큼만 움직여요
      const left = between(width * 0.5 - (slot.right - spineW / 2) * scale, width - w, 0);
      const top = between(height * 0.58 - (slot.bottom - slot.height / 2) * scale, height - h, 0);
      photos.forEach(function (image) {
        image.style.width = w.toFixed(1) + "px";
        image.style.height = h.toFixed(1) + "px";
        image.style.left = left.toFixed(1) + "px";
        image.style.top = top.toFixed(1) + "px";
      });
      place(left + (slot.right - spineW) * scale, top + (slot.bottom - slot.height) * scale, spineW * scale, slot.height * scale, width);
    } else if (drawnSlot) {
      const gapH = drawnSlot.offsetHeight;
      drawnSlot.style.setProperty("--slot-w", (gapH * 0.24).toFixed(1) + "px");
      const gap = drawnSlot.getBoundingClientRect();
      const box = view.getBoundingClientRect();
      place(gap.left - box.left, gap.top - box.top, gap.width, gap.height, width);
    }
  }

  function place(x, y, w, h, viewW) {
    slotBox.style.left = x.toFixed(1) + "px";
    slotBox.style.top = y.toFixed(1) + "px";
    slotBox.style.width = w.toFixed(1) + "px";
    slotBox.style.height = h.toFixed(1) + "px";
    stage.style.setProperty("--sw", w.toFixed(2) + "px");
    view.style.setProperty("--lx", (x + w / 2).toFixed(0) + "px");
    view.style.setProperty("--ly", (y + h / 2).toFixed(0) + "px");

    // 쪽지는 자리가 넉넉한 쪽에: 오른쪽, 왼쪽, 위 차례로
    const tag = slotBox.querySelector(".tome-tag");
    if (!tag) return;
    const reach = w * 1.25 + 18 + tag.offsetWidth + 12;
    const center = x + w / 2;
    slotBox.classList.toggle("tag-left", center + reach > viewW && center - reach >= 0);
    slotBox.classList.toggle("tag-top", center + reach > viewW && center - reach < 0);
    fitSpine();
  }


  /* 3. 꽂혀 있는 책 --------------------------------------------
     책장의 빈자리에 꽂힌 가죽 책 한 권. 누르면 꺼내서 펼쳐요.
     손으로 그은 듯한 동그라미와 "이 책을 눌러 꺼내 보세요" 쪽지로 눌러 보라고 알려 줘요. */

  // 가죽 색 다섯 가지. 책 제목으로 하나를 골라서, 같은 책은 늘 같은 색이에요
  const LEATHERS = ["#6B231D", "#223E31", "#202D48", "#5B3B23", "#46273D"];

  function leatherOf(title) {
    let hash = 0;
    String(title).split("").forEach(function (letter) {
      hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
    });
    return LEATHERS[hash % LEATHERS.length];
  }

  let spine = null;          // 책등 버튼

  function svg(name, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.keys(attributes).forEach(function (key) {
      node.setAttribute(key, attributes[key]);
    });
    return node;
  }

  function buildSpine(pick) {
    slotBox.textContent = "";
    slotBox.classList.remove("is-pulling");

    spine = el("button", "tome-spine");
    spine.type = "button";
    spine.setAttribute("aria-expanded", String(isOpen));
    spine.setAttribute("aria-controls", "info");
    const face = el("span", "spine-look");
    const words = el("span", "spine-title");
    words.append(el("span", "spine-words", pick.title));
    face.append(words);
    // 화면 낭독기에는 "하늘과 바람과 별과 시 꺼내서 펼치기"로 읽혀요
    spine.append(face, el("span", "visually-hidden", " 꺼내서 펼치기"));
    spine.addEventListener("click", openBook);

    // 손으로 그은 듯한 동그라미: 오른쪽 위에서 시작해 한 바퀴 돌고 조금 더 지나가요
    const ring = svg("svg", { class: "tome-ring", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    ring.append(svg("path", {
      d: "M60 4 C86 6 97 28 96 52 C95 79 77 97 50 97 C22 97 4 78 4 50 C4 21 25 3 52 3 C67 3 80 9 87 17",
      pathLength: "1",
    }));

    const tag = el("span", "tome-tag");
    tag.setAttribute("aria-hidden", "true");
    tag.append("이 책을 눌러", el("br"), "꺼내 보세요");

    slotBox.append(ring, spine, tag);
  }

  // 책등의 제목 글씨: 책등 너비에 맞춰 가장 크게. 길면 두 줄(세로 두 칸)로 나눠요
  function fitSpine() {
    if (!spine) return;
    const words = spine.querySelector(".spine-words");
    const box = words && words.parentNode;
    if (!box || box.clientWidth === 0) return;
    let ratio = 0.44;
    for (; ratio > 0.2; ratio -= 0.02) {
      stage.style.setProperty("--spine-ratio", ratio.toFixed(2));
      if (words.scrollWidth <= box.clientWidth + 0.5 && words.scrollHeight <= box.clientHeight + 0.5) break;
    }
  }


  /* 4. 펼친 책의 내용 ------------------------------------------
     왼쪽 쪽: 제목, 지은이, 출판사, 청구기호, 위치, 대출 상태, 서가 위치 보기.
     오른쪽 쪽: 이런 책이에요, 책 속 한 문장, 사서 선생님 추천. */

  function addInfo(rows, name, content) {
    if (content === "" || content === null || content === undefined) return;
    const value = el("dd");
    value.append(content);
    rows.append(el("dt", null, name), value);
  }

  function renderInfo(pick) {
    titleNode.textContent = pick.title;
    if (authorNode) {
      authorNode.textContent = pick.author || "";
      authorNode.hidden = !pick.author;
    }
    infoBox.textContent = "";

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
    infoBox.append(rows);

    const actions = el("div", "tome-actions");
    if (found && found.shelf) {
      const where = el("a", "tome-button", "서가 위치 보기");
      where.href = C.shelfLink(found.shelf);
      actions.append(where);
    }
    if (found && C.stateNote) actions.append(el("p", "small-note", C.stateNote));
    if (actions.children.length > 0) infoBox.append(actions);
  }

  function makePart(label) {
    const part = el("section", "tome-part");
    part.append(el("h3", null, label));
    return part;
  }

  function renderAbout(pick) {
    // 맨 위의 머리글("책 설명")만 남기고 새로 그려요
    Array.prototype.slice.call(aboutBox.children).forEach(function (child) {
      if (!child.classList.contains("tome-running")) child.remove();
    });

    if (pick.intro) {
      const part = makePart("이런 책이에요");
      part.append(el("p", null, pick.intro));
      aboutBox.append(part);
    }

    const quoteLines = [].concat(pick.quote || []).filter(Boolean);
    if (quoteLines.length > 0) {
      const part = makePart("책 속 한 문장");
      const quote = el("blockquote", "tome-quote");
      const paragraph = el("p");
      quoteLines.forEach(function (line) {
        paragraph.append(el("span", null, line));
      });
      quote.append(paragraph);
      part.append(quote);
      if (pick.quoteFrom) part.append(el("p", "tome-from", pick.quoteFrom));
      aboutBox.append(part);
    }

    if (pick.note) {
      const part = makePart("사서 선생님 추천");
      part.append(el("p", null, pick.note));
      aboutBox.append(part);
    }
  }


  /* 5. 펼치기와 덮기 -------------------------------------------
     넓은 화면에서는 잠깐 "날아가는 책"(.tome-fly)을 만들어 책등 자리에서 펼친 책의 오른쪽 반쪽 자리까지
     옮기고, 표지를 열어요. 표지가 다 열리면 날아가는 책을 지우고 진짜 펼친 책을 보여 줘요.
     덮을 때는 같은 움직임을 거꾸로 돌려요. */

  // duration(밀리초) 동안 draw(0~1)를 부르고, 끝나면 done을 불러요
  function run(duration, draw, done) {
    const startedAt = window.performance.now();
    let frame = 0;
    const handle = {
      finish: function () {
        window.cancelAnimationFrame(frame);
        draw(1);
        motion = null;
        done();
      },
    };
    function step(time) {
      const t = clamp((time - startedAt) / duration);
      draw(t);
      if (t < 1) {
        frame = window.requestAnimationFrame(step);
      } else {
        motion = null;
        done();
      }
    }
    motion = handle;
    draw(0);
    frame = window.requestAnimationFrame(step);
    return handle;
  }

  // 날아가는 책: 표지(바깥 가죽, 안쪽 종이), 표지 밑의 종이, 책등, 윗면
  function buildFly(size) {
    const fly = el("div", "tome-fly");
    fly.setAttribute("aria-hidden", "true");
    fly.style.setProperty("--fw", size.w.toFixed(1) + "px");
    fly.style.setProperty("--fh", size.h.toFixed(1) + "px");
    fly.style.setProperty("--fd", size.d.toFixed(1) + "px");

    const cover = el("div", "fly-cover");
    const outside = el("div", "fly-face fly-face--out");
    outside.append(el("p", "fly-title", current.title));
    if (current.author) outside.append(el("p", "fly-author", current.author));
    cover.append(outside, el("div", "fly-face fly-face--in"));

    const side = el("div", "fly-spine spine-look");
    side.style.setProperty("--sw", size.d.toFixed(1) + "px");
    const words = el("span", "spine-title");
    words.append(el("span", "spine-words", current.title));
    side.append(words);

    fly.append(el("div", "fly-block"), cover, side, el("div", "fly-top"));
    return { node: fly, cover: cover };
  }

  // 책등 자리(rest)와 펼친 책의 자리(goal)를 무대 기준으로 재요
  function measure() {
    const box = stage.getBoundingClientRect();
    const book = bookBox.getBoundingClientRect();
    const face = spine.querySelector(".spine-look").getBoundingClientRect();
    const w = book.width / 2;
    const h = book.height;
    return {
      w: w,
      h: h,
      d: h * (face.width / Math.max(face.height, 1)),     // 두께: 책장에 꽂혀 있던 책등과 같은 비율
      rest: { x: face.left - box.left + face.width / 2, y: face.top - box.top + face.height / 2, scale: face.height / h },
      goal: { x: book.left - box.left + w, y: book.top - box.top },
    };
  }

  // 날아가는 책을 진행도 t(0~1)에 맞춰 그려요. 0은 책장에 꽂힌 자리, 1은 다 펼친 자리예요
  function drawFly(fly, size, t) {
    const pull = easeOut(t / 0.18);                    // 책장에서 앞으로 빼기
    const move = smooth((t - 0.16) / 0.46);            // 가운데로 날아오며 표지가 보이게 돌기
    const open = easeInOut((t - 0.6) / 0.4);           // 표지 열기

    const rest = size.rest;
    const scale = mix(rest.scale, 1, move);
    const angle = 90 * (1 - move);                     // 90도는 책등이 정면, 0도는 표지가 정면
    // 꽂혀 있을 때 책등이 화면 바로 앞(z=0)에 오게 맞춘 깊이에서 시작해요
    const restZ = size.d / 2 - (rest.scale * size.w) / 2;
    const lift = Math.sin(Math.PI * move);
    const z = mix(restZ, 0, move) + pull * 36 * (1 - move) + lift * 90;
    const x = mix(rest.x - size.w / 2, size.goal.x, move);
    const y = mix(rest.y - size.h / 2, size.goal.y, move) - pull * (1 - move) * size.h * rest.scale * 0.05 - lift * 24;

    fly.node.style.transform =
      "translate3d(" + x.toFixed(2) + "px, " + y.toFixed(2) + "px, " + z.toFixed(2) + "px) " +
      "rotateY(" + angle.toFixed(2) + "deg) scale3d(" + scale.toFixed(4) + ", " + scale.toFixed(4) + ", " + scale.toFixed(4) + ")";
    fly.cover.style.transform = "rotateY(" + (-180 * open).toFixed(2) + "deg)";

    // 책장은 흐려지고 어두워져요
    const dim = smooth((t - 0.1) / 0.45);
    if (softLayer) softLayer.style.opacity = dim.toFixed(3);
    if (veil) veil.style.opacity = dim.toFixed(3);
  }

  function clearShelfStyle() {
    if (softLayer) softLayer.style.opacity = "";
    if (veil) veil.style.opacity = "";
  }

  // 펼친 책이 화면 안에 들어오게: 이미 다 보이면 그대로 두고, 잘리면 그 윗부분이 화면 맨 위에 오게 옮겨요
  function bringIntoView(top, bottom, smoothly) {
    const from = top.getBoundingClientRect().top;
    const to = bottom.getBoundingClientRect().bottom;
    if (from >= 0 && to <= window.innerHeight) return;
    window.scrollTo({ top: window.scrollY + from - 12, behavior: smoothly ? "smooth" : "auto" });
  }

  function focusTitle() {
    try {
      titleNode.focus({ preventScroll: true });
    } catch (error) {
      titleNode.focus();
    }
  }

  function openBook() {
    if (isOpen || motion || !current) return;
    isOpen = true;
    spine.setAttribute("aria-expanded", "true");

    if (!mayMove()) {
      scene.classList.add("is-open");
      spread.hidden = false;
      bringIntoView(bookBox, closeButton || bookBox, false);
      focusTitle();
      return;
    }

    if (!isWide()) {
      // 좁은 화면: 책을 위로 빼내고, 책장 아래에 펼친 책이 떠올라요
      slotBox.classList.add("is-pulling");
      window.setTimeout(function () {
        scene.classList.add("is-open");
        slotBox.classList.remove("is-pulling");
        spread.classList.remove("is-rising");
        spread.hidden = false;
        bringIntoView(bookBox, closeButton || bookBox, true);   // 떠오르기 전에 재요 (떠오르는 동안은 24px 아래에 있어요)
        void spread.offsetWidth;                   // 움직임을 처음부터 다시 하게
        spread.classList.add("is-rising");
        focusTitle();
      }, 300);
      return;
    }

    // 넓은 화면: 펼친 책을 보이지 않게 먼저 놓아서 자리를 재고, 날아가는 책을 띄워요
    spread.hidden = false;
    spread.classList.add("is-ghost");
    spread.classList.remove("is-fresh");
    const size = measure();
    const fly = buildFly(size);
    stage.append(fly.node);
    scene.classList.add("is-open");
    bringIntoView(bookBox, closeButton || bookBox, true);

    run(1700, function (t) {
      drawFly(fly, size, t);
    }, function () {
      fly.node.remove();
      clearShelfStyle();
      spread.classList.remove("is-ghost");
      spread.classList.add("is-fresh");
      focusTitle();
    });
  }

  function closeBook(instant) {
    if (!isOpen) return;
    if (motion) motion.finish();
    isOpen = false;

    function settle() {
      spread.hidden = true;
      spread.classList.remove("is-ghost", "is-fresh", "is-rising");
      scene.classList.remove("is-open");
      clearShelfStyle();
      if (spine) spine.setAttribute("aria-expanded", "false");
      layout();
    }

    if (instant === true) {
      settle();
      return;
    }

    if (!mayMove() || !isWide()) {
      settle();
      if (spine) bringIntoView(view, spine, mayMove());
      if (spine) spine.focus({ preventScroll: true });
      return;
    }

    // 넓은 화면: 표지를 닫고 책장 자리로 날아가요
    const size = measure();
    const fly = buildFly(size);
    stage.append(fly.node);
    spread.classList.add("is-ghost");
    drawFly(fly, size, 1);

    run(1300, function (t) {
      drawFly(fly, size, 1 - t);
    }, function () {
      fly.node.remove();
      settle();
      if (spine) spine.focus({ preventScroll: true });
    });
  }


  /* 6. 함께 읽으면 좋은 책 -------------------------------------
     세 권. 옛 도서관의 목록 카드처럼: 청구기호, 제목, 지은이, 추천 이유. */

  function renderTogether(pick) {
    const list = document.getElementById("together");
    if (!list) return;
    list.textContent = "";

    const items = [].concat(pick.together || []).slice(0, 3);
    list.closest("section").hidden = items.length === 0;

    items.forEach(function (item) {
      const card = el("li", "catalog-card reveal-item");
      const top = el("p", "catalog-top");
      const found = C.find(item.title, { author: item.author });
      const number = found ? C.callNumberLabel(found, true) : null;
      top.append(number || "");

      // 제목 링크 하나가 카드 전체를 덮어요 (style.css의 .card-link::after)
      const title = el("h3", "catalog-title");
      const link = el("a", "card-link", item.title);
      link.href = L.bookLink(item.title);
      title.append(link);

      card.append(top, title);
      if (item.author) card.append(el("p", "catalog-author", item.author));
      if (item.reason) card.append(el("p", "catalog-reason", item.reason));
      card.append(L.hideFromReader(el("span", "catalog-hole")));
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
    if (motion) motion.finish();
    current = pick;

    const heading = document.getElementById("pick-heading");
    if (heading) heading.textContent = pick.month + "월의 책";
    document.title = pick.month + "월의 책 | 원묵 도서관";

    markMonth();
    stage.style.setProperty("--leather", leatherOf(pick.title));
    main.style.setProperty("--leather", leatherOf(pick.title));
    buildSpine(pick);
    renderInfo(pick);
    renderAbout(pick);
    renderTogether(pick);
    renderComments(pick);
    say(HELP_TEXT);
    layout();
    L.refreshReveal();
  }

  function setUpScene() {
    if (closeButton) closeButton.addEventListener("click", function () {
      closeBook();
    });

    // 크기가 바뀌면 책 자리를 다시 맞춰요 (창 크기, 글자 크기, 늦게 들어온 글꼴)
    let pending = 0;
    function later() {
      window.cancelAnimationFrame(pending);
      pending = window.requestAnimationFrame(layout);
    }
    if ("ResizeObserver" in window) {
      new ResizeObserver(later).observe(view);
    }
    window.addEventListener("resize", later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);

    // 인쇄할 때는 움직이던 것을 끝까지 마쳐요 (종이에는 펼친 책의 내용이 늘 나와요)
    window.addEventListener("beforeprint", function () {
      if (motion) motion.finish();
    });
  }


  /* 실행 ------------------------------------------------------- */

  if (picks.length === 0) {
    // 이달의 책이 하나도 없으면 안내 한 줄만 보여 줘요
    document.querySelectorAll("main > section").forEach(function (section) {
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
