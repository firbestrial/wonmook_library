/* ============================================================
   import.js  도서 목록 가져오기 화면(import.html)을 움직여요.

   도서관 프로그램에서 받은 책 목록 파일(xlsx, CSV)이나 엑셀에서 복사한 표를 읽어서
   사이트가 쓰는 책 목록 파일(books.js)로 바꿔요.

   지키는 것
    - 파일은 이 기기의 브라우저 안에서만 읽어요. 어디에도 보내지 않고, 기기에 적어 두지도 않아요.
    - 대출자 이름, 학번, 대출일처럼 사람이나 대출 기록에 대한 열은 읽자마자 버려요.
      만든 books.js에는 책에 대한 것만 들어가요.

   data.js, books.js, main.js 다음에 불러요.

   차례
    1. 표로 읽기 (CSV, 붙여 넣은 표, 웹 표)
    2. xlsx 읽기 (압축 풀기, 시트 읽기)
    3. 열 맞추기 (열 이름 줄 찾기, 어느 열이 무엇인지 짐작하기)
    4. 칸의 글 읽기 (청구기호, 펴낸 해, ISBN, 날짜, 대출 상태)
    5. 책으로 묶기 (같은 책의 여러 권을 한 덩어리로)
    6. books.js 글 만들기
    7. 화면: 파일 고르기
    8. 화면: 열 맞추기와 읽은 책
    9. 화면: 파일 받기와 복사
   ============================================================ */

(function () {
  "use strict";

  const L = window.Library;
  const main = document.getElementById("main");
  if (!L || !main) return;
  const el = L.el;

  const MAX_FILE = 60 * 1024 * 1024;         // 이보다 큰 파일은 읽지 않아요
  const MAX_UNPACKED = 200 * 1024 * 1024;    // xlsx 하나를 풀었을 때의 한도 (안에 든 파일을 모두 더해서)
  const MAX_ROWS = 300000;                   // 표의 줄 수 한도
  const MAX_COLUMNS = 200;                   // 표의 열 수 한도
  const MAX_SHEETS = 40;                     // xlsx에서 읽는 시트 수 한도


  /* 1. 표로 읽기 -----------------------------------------------
     어떤 파일이든 "줄들의 목록, 줄은 칸들의 목록"으로 바꿔요. 칸은 모두 글이에요. */

  // 글자 번호의 범위를 정규식에 넣을 글로 바꿔요: letters(0x200b, 0x200f)
  function letters(from, to) {
    return String.fromCharCode(from) + "-" + String.fromCharCode(to);
  }

  // 칸의 글에서 지우는 글자들. 화면에는 안 보이는데 글을 다르게 만드는 것들이에요:
  // 제어 글자, 폭이 없는 글자, 글의 방향을 뒤집는 글자
  const HIDDEN = new RegExp("[" + letters(0x00, 0x08) + letters(0x0e, 0x1f) + letters(0x7f, 0x9f) + String.fromCharCode(0xad) +
    letters(0x200b, 0x200f) + letters(0x202a, 0x202e) + letters(0x2060, 0x2069) + String.fromCharCode(0xfeff) + "]", "g");

  // 칸 하나의 글 다듬기: 보이지 않는 글자를 지우고, 앞뒤 빈칸을 떼고, 줄 바꿈과 여러 빈칸은 빈칸 하나로
  function tidy(text) {
    return String(text === undefined || text === null ? "" : text).replace(HIDDEN, "").replace(/\s+/g, " ").trim();
  }

  // 파일의 글자 읽기. 엑셀이 저장한 CSV는 한글을 옛 방식(EUC-KR)으로 적은 경우가 많아서,
  // UTF-8로 읽어서 깨지면 EUC-KR로 다시 읽어요
  function decodeText(bytes) {
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch (error) {
      return new TextDecoder("euc-kr").decode(bytes);
    }
  }

  // 칸을 나누는 글자 짐작하기: 탭이 있는 줄이 많으면 탭, 아니면 쉼표와 쌍반점 가운데 많은 쪽
  function findDivider(text) {
    const sample = text.slice(0, 20000);
    const lines = sample.split(/\r\n|\n|\r/).filter(function (line) {
      return line.trim() !== "";
    }).slice(0, 20);
    const withTab = lines.filter(function (line) {
      return line.indexOf("\t") !== -1;
    }).length;
    if (lines.length > 0 && withTab * 2 > lines.length) return "\t";

    let commas = 0;
    let semicolons = 0;
    let quoted = false;
    for (let i = 0; i < sample.length; i += 1) {
      const letter = sample.charAt(i);
      if (letter === '"') quoted = !quoted;
      else if (!quoted && letter === ",") commas += 1;
      else if (!quoted && letter === ";") semicolons += 1;
    }
    return semicolons > commas ? ";" : ",";
  }

  // 글을 표로 나눠요. 큰따옴표로 묶은 칸 안의 쉼표, 줄 바꿈, 겹친 큰따옴표("")도 읽어요
  function splitTable(text, divider) {
    const cut = divider || findDivider(text);
    const length = text.length;
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    let i = 0;

    while (i < length) {
      const letter = text.charAt(i);
      if (quoted) {
        // 닫는 큰따옴표까지 한 번에 읽어요
        const end = text.indexOf('"', i);
        if (end === -1) {
          cell += text.slice(i);
          i = length;
        } else if (text.charAt(end + 1) === '"') {
          cell += text.slice(i, end + 1);
          i = end + 2;
        } else {
          cell += text.slice(i, end);
          quoted = false;
          i = end + 1;
        }
      } else if (letter === '"' && cell === "") {
        quoted = true;
        i += 1;
      } else if (letter === cut) {
        row.push(cell);
        cell = "";
        i += 1;
      } else if (letter === "\n" || letter === "\r") {
        if (letter === "\r" && text.charAt(i + 1) === "\n") i += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i += 1;
      } else {
        // 다음 나누는 글자나 줄 끝까지 한 번에 읽어요
        let end = i + 1;
        while (end < length) {
          const next = text.charAt(end);
          if (next === cut || next === "\n" || next === "\r") break;
          end += 1;
        }
        cell += text.slice(i, end);
        i = end;
      }
    }
    if (cell !== "" || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  // 엑셀 파일처럼 보이지만 속은 웹 표(html)인 파일: 줄이 가장 많은 표를 읽어요.
  // 이렇게 읽은 문서는 그림을 불러오지도, 안에 든 스크립트를 돌리지도 않아요
  function readHtmlTable(text) {
    const page = new DOMParser().parseFromString(text, "text/html");
    let best = null;
    page.querySelectorAll("table").forEach(function (found) {
      if (!best || found.rows.length > best.rows.length) best = found;
    });
    if (!best) return [];

    // 칸 속의 글. 줄 바꿈(br)이나 문단 사이는 빈칸으로 잇고, 칸 속에 든 스크립트와 모양(style)의 글은 빼요
    function textOf(node) {
      let found = "";
      Array.prototype.forEach.call(node.childNodes, function (child) {
        if (child.nodeType === 3) {
          found += child.nodeValue;
        } else if (child.nodeType === 1 && child.tagName !== "SCRIPT" && child.tagName !== "STYLE") {
          const apart = /^(BR|P|DIV|LI|H[1-6])$/.test(child.tagName) ? " " : "";
          found += apart + textOf(child) + apart;
        }
      });
      return found;
    }

    return Array.prototype.map.call(best.rows, function (line) {
      const cells = [];
      Array.prototype.forEach.call(line.cells, function (cell) {
        cells.push(textOf(cell));
        for (let extra = 1; extra < cell.colSpan && extra < MAX_COLUMNS; extra += 1) cells.push("");   // 합친 칸
      });
      return cells;
    });
  }

  // 표 다듬기: 칸의 글을 다듬고, 끝의 빈 칸과 빈 줄을 떼요
  function cleanRows(rows) {
    const cleaned = rows.slice(0, MAX_ROWS).map(function (row) {
      const cells = row.slice(0, MAX_COLUMNS).map(function (cell) {
        const text = tidy(cell);
        // 엑셀이 앞자리 0을 지키려고 ="0123"처럼 적은 칸은 속의 글만 써요
        const wrapped = /^="(.*)"$/.exec(text);
        return wrapped ? tidy(wrapped[1]) : text;
      });
      while (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
      return cells;
    });
    while (cleaned.length > 0 && cleaned[cleaned.length - 1].length === 0) cleaned.pop();
    return cleaned;
  }


  /* 2. xlsx 읽기 -----------------------------------------------
     xlsx는 여러 개의 XML 파일을 zip으로 묶은 것이에요. 필요한 파일만 풀어서 읽어요.
       xl/workbook.xml       시트 이름과 차례
       xl/sharedStrings.xml  칸에 적힌 글 (칸에는 "몇 번째 글"이라고만 적혀 있어요)
       xl/styles.xml         칸의 모양 (어느 숫자가 날짜인지 알아내는 데 써요)
       xl/worksheets/...     시트의 칸들 */

  function number16(bytes, at) {
    return bytes[at] | (bytes[at + 1] << 8);
  }

  function number32(bytes, at) {
    return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
  }

  // zip 안에 든 파일들의 이름과 자리. zip이 아니면 null
  function listZip(bytes) {
    let end = -1;
    for (let at = bytes.length - 22; at >= 0 && at >= bytes.length - 65557; at -= 1) {
      if (number32(bytes, at) === 0x06054b50) {
        end = at;
        break;
      }
    }
    if (end < 0) return null;

    const count = number16(bytes, end + 10);
    const files = new Map();
    let at = number32(bytes, end + 16);
    for (let n = 0; n < count && at + 46 <= bytes.length; n += 1) {
      if (number32(bytes, at) !== 0x02014b50) break;
      const nameLength = number16(bytes, at + 28);
      const name = new TextDecoder("utf-8").decode(bytes.subarray(at + 46, at + 46 + nameLength));
      files.set(name, { method: number16(bytes, at + 10), packed: number32(bytes, at + 20), start: number32(bytes, at + 42) });
      at += 46 + nameLength + number16(bytes, at + 30) + number16(bytes, at + 32);
    }
    return files;
  }

  // zip 안의 파일 하나를 풀어요. budget.left는 이 xlsx에서 더 풀어도 되는 크기예요 (작게 압축해 둔 아주 큰 파일을 막아요)
  async function unpack(bytes, file, budget) {
    const at = file.start;
    if (at + 30 > bytes.length || number32(bytes, at) !== 0x04034b50) throw new Error("broken");
    const from = at + 30 + number16(bytes, at + 26) + number16(bytes, at + 28);
    const packed = bytes.subarray(from, from + file.packed);
    if (file.method === 0) {                                   // 압축하지 않고 담은 파일
      budget.left -= packed.length;
      if (budget.left < 0) throw new Error("big");
      return packed;
    }
    if (file.method !== 8) throw new Error("broken");
    if (typeof DecompressionStream === "undefined") throw new Error("unzip");

    let stream = null;
    try {
      stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    } catch (error) {
      throw new Error("unzip");
    }
    const reader = stream.getReader();
    const parts = [];
    let total = 0;
    for (;;) {
      let step = null;
      try {
        step = await reader.read();
      } catch (error) {
        throw new Error("broken");
      }
      if (step.done) break;
      total += step.value.length;
      budget.left -= step.value.length;
      if (budget.left < 0) {
        reader.cancel();
        throw new Error("big");
      }
      parts.push(step.value);
    }
    const whole = new Uint8Array(total);
    let offset = 0;
    parts.forEach(function (part) {
      whole.set(part, offset);
      offset += part.length;
    });
    return whole;
  }

  function readXml(bytes) {
    const page = new DOMParser().parseFromString(new TextDecoder("utf-8").decode(bytes), "application/xml");
    if (page.getElementsByTagName("parsererror").length > 0) throw new Error("broken");
    return page;
  }

  // 이름이 name인 첫 자식. xlsx는 이름 앞에 꼬리표(x:)가 붙기도 해서 꼬리표를 뗀 이름으로 봐요
  function kid(node, name) {
    for (let child = node.firstElementChild; child; child = child.nextElementSibling) {
      if (child.localName === name) return child;
    }
    return null;
  }

  function everyNode(page, name) {
    return page.getElementsByTagNameNS("*", name);
  }

  // "_x000D_"처럼 적어 둔 글자를 되돌려요
  function unescapeCell(text) {
    if (text.indexOf("_x") === -1) return text;
    return text.replace(/_x([0-9A-Fa-f]{4})_/g, function (whole, hex) {
      return String.fromCharCode(parseInt(hex, 16));
    });
  }

  // 글 덩어리(si, is)에서 글만 꺼내요. 읽는 법을 적어 둔 부분(rPh)은 빼요
  function richText(node) {
    let text = "";
    for (let child = node.firstElementChild; child; child = child.nextElementSibling) {
      if (child.localName === "t") {
        text += child.textContent;
      } else if (child.localName === "r") {
        const inner = kid(child, "t");
        if (inner) text += inner.textContent;
      }
    }
    return unescapeCell(text);
  }

  // 숫자 모양이 날짜인지: 따옴표로 묶은 글과 [ ] 안의 것을 빼고 y, m, d, h, s가 남으면 날짜예요
  function isDateCode(code) {
    const bare = String(code || "").replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "").replace(/\\./g, "").replace(/[_*]./g, "");
    return /[ymdhs]/i.test(bare);
  }

  // 엑셀이 미리 정해 둔 날짜 모양의 번호
  function isDateNumber(id) {
    return (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58);
  }

  function two(number) {
    return String(number).padStart(2, "0");
  }

  // 엑셀이 숫자로 적어 둔 날짜를 "2026-12-24"로. 날짜가 될 수 없는 숫자면 빈 글
  function serialDate(serial, from1904) {
    const days = Math.floor(serial + 1e-7) + (from1904 ? 1462 : 0);
    if (!(days >= 1 && days <= 2958465)) return "";
    const date = new Date(Date.UTC(1899, 11, 30) + days * 86400000);
    return date.getUTCFullYear() + "-" + two(date.getUTCMonth() + 1) + "-" + two(date.getUTCDate());
  }

  // 숫자를 글로: 9788936434267 → "9788936434267", 813.70000000000005 → "813.7"
  function numberText(number) {
    return Number.isInteger(number) ? String(number) : String(parseFloat(number.toPrecision(12)));
  }

  // 칸의 자리("C5")에서 열 번호(0부터)를 구해요
  function columnOf(place) {
    let number = 0;
    for (let i = 0; i < place.length; i += 1) {
      const code = place.charCodeAt(i) & ~32;                  // 소문자도 대문자처럼
      if (code < 65 || code > 90) break;
      number = number * 26 + (code - 64);
    }
    return number - 1;
  }

  // 칸 하나의 글. book에는 글 목록(strings), 날짜 모양인지(dateStyles), 1904년부터 세는지(from1904)가 있어요
  function cellText(cell, book) {
    const type = cell.getAttribute("t") || "n";
    if (type === "inlineStr") {
      const inside = kid(cell, "is");
      return inside ? richText(inside) : "";
    }
    const valueNode = kid(cell, "v");
    if (!valueNode) return "";
    const value = valueNode.textContent;
    if (type === "s") return book.strings[Number(value)] || "";
    if (type === "str") return unescapeCell(value);
    if (type === "b") return value === "1" ? "TRUE" : "FALSE";
    if (type === "e") return "";
    if (type === "d") return value.slice(0, 10);               // "2026-12-24T00:00:00"
    const number = Number(value);
    if (value.trim() === "" || !isFinite(number)) return value;
    if (book.dateStyles[Number(cell.getAttribute("s")) || 0]) return serialDate(number, book.from1904) || numberText(number);
    return numberText(number);
  }

  // 시트 하나를 표로
  function readSheet(page, book) {
    const rows = [];
    const lines = everyNode(page, "row");
    let nextRow = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const numbered = parseInt(line.getAttribute("r"), 10);
      const rowIndex = numbered > 0 ? numbered - 1 : nextRow;
      nextRow = rowIndex + 1;
      if (rowIndex >= MAX_ROWS) break;

      const cells = [];
      let nextColumn = 0;
      for (let cell = line.firstElementChild; cell; cell = cell.nextElementSibling) {
        if (cell.localName !== "c") continue;
        const place = cell.getAttribute("r");
        const column = place ? columnOf(place) : nextColumn;
        nextColumn = column + 1;
        if (column < 0 || column >= MAX_COLUMNS) continue;
        const text = cellText(cell, book);
        if (text === "") continue;
        while (cells.length < column) cells.push("");
        cells[column] = text;
      }
      while (rows.length < rowIndex) rows.push([]);            // 건너뛴 빈 줄
      rows[rowIndex] = cells;
    }
    return rows;
  }

  // 관계 파일(.rels)에 적힌 자리를 zip 안의 이름으로: ("xl/", "worksheets/sheet1.xml") → "xl/worksheets/sheet1.xml"
  function joinPath(folder, target) {
    if (target.charAt(0) === "/") return target.slice(1);
    const parts = (folder + target).split("/");
    const kept = [];
    parts.forEach(function (part) {
      if (part === "..") kept.pop();
      else if (part !== "." && part !== "") kept.push(part);
    });
    return kept.join("/");
  }

  // xlsx를 열어서 시트들을 표로 읽어요: [{ name: "Sheet1", rows: [...] }, ...]
  async function readWorkbook(bytes) {
    const files = listZip(bytes);
    if (!files) throw new Error("broken");

    const budget = { left: MAX_UNPACKED };
    async function open(name) {
      return files.has(name) ? readXml(await unpack(bytes, files.get(name), budget)) : null;
    }

    // 통합 문서 파일의 자리 (보통 xl/workbook.xml)
    let bookPath = "xl/workbook.xml";
    const rootLinks = await open("_rels/.rels");
    if (rootLinks) {
      Array.prototype.forEach.call(everyNode(rootLinks, "Relationship"), function (link) {
        if (/\/officeDocument$/.test(link.getAttribute("Type") || "")) bookPath = joinPath("", link.getAttribute("Target") || "");
      });
    }
    const bookPage = await open(bookPath);
    if (!bookPage) throw new Error("other");                   // zip이지만 엑셀 파일이 아니에요

    const folder = bookPath.slice(0, bookPath.lastIndexOf("/") + 1);
    const links = await open(folder + "_rels/" + bookPath.slice(folder.length) + ".rels");
    const targets = new Map();
    let stringsPath = folder + "sharedStrings.xml";
    let stylesPath = folder + "styles.xml";
    if (links) {
      Array.prototype.forEach.call(everyNode(links, "Relationship"), function (link) {
        const path = joinPath(folder, link.getAttribute("Target") || "");
        const type = link.getAttribute("Type") || "";
        targets.set(link.getAttribute("Id"), path);
        if (/\/sharedStrings$/.test(type)) stringsPath = path;
        if (/\/styles$/.test(type)) stylesPath = path;
      });
    }

    const book = { strings: [], dateStyles: [], from1904: false };
    const settings = everyNode(bookPage, "workbookPr")[0];
    if (settings) book.from1904 = /^(1|true)$/.test(settings.getAttribute("date1904") || "");

    const stringsPage = await open(stringsPath);
    if (stringsPage) {
      const items = everyNode(stringsPage, "si");
      for (let i = 0; i < items.length; i += 1) book.strings.push(richText(items[i]));
    }

    const stylesPage = await open(stylesPath);
    if (stylesPage) {
      const custom = new Map();
      Array.prototype.forEach.call(everyNode(stylesPage, "numFmt"), function (format) {
        custom.set(Number(format.getAttribute("numFmtId")), format.getAttribute("formatCode"));
      });
      const cellStyles = everyNode(stylesPage, "cellXfs")[0];
      if (cellStyles) {
        for (let style = cellStyles.firstElementChild; style; style = style.nextElementSibling) {
          const id = Number(style.getAttribute("numFmtId")) || 0;
          book.dateStyles.push(custom.has(id) ? isDateCode(custom.get(id)) : isDateNumber(id));
        }
      }
    }

    const sheets = [];
    sheets.skipped = 0;                                        // 시트가 너무 많아서 읽지 않은 수
    const sheetNodes = everyNode(bookPage, "sheet");
    for (let i = 0; i < sheetNodes.length; i += 1) {
      const node = sheetNodes[i];
      if (/hidden/i.test(node.getAttribute("state") || "")) continue;   // 숨겨 둔 시트는 읽지 않아요
      if (sheets.length >= MAX_SHEETS) {
        sheets.skipped += 1;
        continue;
      }
      let linkId = "";
      Array.prototype.forEach.call(node.attributes, function (attribute) {
        if (attribute.localName === "id" && attribute.namespaceURI) linkId = attribute.value;
      });
      const page = targets.has(linkId) ? await open(targets.get(linkId)) : null;
      if (page) sheets.push({ name: node.getAttribute("name") || "", rows: cleanRows(readSheet(page, book)) });
    }
    return sheets;
  }


  /* 3. 열 맞추기 -----------------------------------------------
     파일마다 열 이름이 달라요("서명", "자료명", "도서명"이 모두 제목). 흔히 쓰는 이름을 적어 두고,
     열 이름을 보고 어느 열이 무엇인지 짐작해요. 틀리면 화면에서 고칠 수 있어요. */

  // 열 이름을 견주기 쉽게: 소문자로 바꾸고 빈칸과 문장 부호를 빼요. "서명 (자료명)" → "서명자료명"
  function plainName(text) {
    return String(text || "").toLowerCase().replace(/[\s()\[\]{}<>.,:;·\/\\_\-*'"`~!?#]+/g, "");
  }

  // 사이트가 쓰는 것들. same은 똑같을 때, starts는 그 말로 시작할 때 그 열로 짐작해요.
  // extra는 화면에서 "그 밖의 열" 안에 넣어 두는 것, hint는 열을 고르지 않았을 때 보여 주는 설명이에요
  const FIELDS = [
    { id: "title", name: "제목", must: true,
      same: ["서명", "자료명", "도서명", "제목", "책제목", "책이름", "표제", "본서명", "서명사항", "title", "booktitle"],
      starts: ["서명", "도서명", "자료명", "제목", "표제"] },
    { id: "author", name: "지은이",
      same: ["저자", "저작자", "지은이", "저자명", "글쓴이", "작가", "저자사항", "author", "writer"],
      starts: ["저자", "저작자", "지은이"] },
    { id: "publisher", name: "출판사",
      same: ["출판사", "발행자", "발행처", "출판사명", "발행인", "펴낸곳", "publisher"],
      starts: ["출판사", "발행자", "발행처"] },
    { id: "year", name: "펴낸 해",
      same: ["출판년도", "출판연도", "출판년", "발행년", "발행년도", "발행연도", "발행연", "펴낸해", "간행년", "출판일", "발행일", "출판일자", "발행일자", "year", "pubyear"],
      starts: ["출판년", "출판연", "발행년", "발행연"] },
    { id: "callNumber", name: "청구기호",
      same: ["청구기호", "청구번호", "callnumber", "callno"],
      starts: ["청구기호", "청구번호"] },
    { id: "isbn", name: "ISBN",
      same: ["isbn", "국제표준도서번호", "표준도서번호", "표준번호"],
      starts: ["isbn"] },
    { id: "status", name: "대출 상태",
      same: ["자료상태", "대출상태", "상태", "도서상태", "소장상태", "이용상태", "대출여부", "대출가능여부", "status"],
      starts: ["자료상태", "대출상태", "도서상태"] },
    { id: "due", name: "반납 예정일",
      same: ["반납예정일", "반납예정일자", "반납예정", "반납기한", "duedate"],
      starts: ["반납예정"] },
    { id: "kdc", name: "분류 번호", extra: true, hint: "청구기호 열이 없을 때 골라요.",
      same: ["분류기호", "분류번호", "분류", "kdc"],
      starts: ["분류기호", "분류번호", "kdc"] },
    { id: "mark", name: "저자 기호", extra: true, hint: "분류 번호 뒤에 붙는 기호예요.",
      same: ["저자기호", "도서기호"],
      starts: ["저자기호", "도서기호"] },
    { id: "volume", name: "권 번호", extra: true, hint: "1, 2 같은 권 번호가 따로 있으면 제목 뒤에 붙여요.",
      same: ["권차", "권책기호", "권차기호", "권호", "권책", "편권차"],
      starts: ["권차", "권책"] },
    { id: "count", name: "권수", extra: true, hint: "한 줄에 여러 권을 적은 목록일 때 골라요.",
      same: ["권수", "책수", "소장권수", "복본수", "수량", "소장수"],
      starts: ["소장권수"] },
  ];

  // 사람이나 대출 기록이 적혀 있을 수 있는 열. 이름에 이 말이 들어 있거나(PERSON_PARTS) 이름이 이 말과 같으면(PERSON_NAMES) 읽지 않아요.
  // 비고나 메모처럼 무엇이든 적는 열도 읽지 않아요. 누가 빌려 갔는지가 적혀 있기도 해서요.
  // "반납일"은 읽지 않고 "반납예정일"은 읽어요. 앞의 것은 지난 대출 기록이고, 뒤의 것은 사이트가 보여 주는 날짜예요
  const PERSON_PARTS = ["대출자", "이용자", "회원", "신청자", "예약자", "반납자", "성명", "성함", "학번", "학년", "학생", "교사", "교직원",
    "출석", "연락처", "전화", "휴대", "핸드폰", "주민", "생년", "생일", "주소", "메일", "보호자", "담임", "아이디", "닉네임", "비밀번호",
    "패스워드", "대출증", "user", "member", "borrower", "student", "patron", "password", "mail", "phone",
    "대출일", "반납일", "예약일", "대출횟수", "대출건수", "대출이력", "대출기록", "연체"];
  const PERSON_NAMES = ["이름", "반", "학급", "성별", "나이", "소속", "부서", "학과", "직위", "직급", "id", "비고", "메모", "특이사항"];

  function isPersonName(plain) {
    if (!plain) return false;
    if (PERSON_NAMES.indexOf(plain) !== -1) return true;
    return PERSON_PARTS.some(function (part) {
      return plain.indexOf(part) !== -1;
    });
  }

  // 열 이름이 그 항목과 얼마나 맞는지: 똑같으면 3, 그 말로 시작하면 2, 아니면 0
  function scoreName(field, plain) {
    if (!plain) return 0;
    if (field.same.indexOf(plain) !== -1) return 3;
    const starts = field.starts.some(function (word) {
      return plain.indexOf(word) === 0;
    });
    return starts ? 2 : 0;
  }

  function isKnownName(plain) {
    return isPersonName(plain) || FIELDS.some(function (field) {
      return scoreName(field, plain) > 0;
    });
  }

  // 열 이름이 적힌 줄 찾기: 앞쪽 30줄 가운데 아는 열 이름이 가장 많은 줄. 없으면 -1
  function findHead(rows) {
    let best = -1;
    let most = 0;
    for (let i = 0; i < rows.length && i < 30; i += 1) {
      const known = rows[i].filter(function (cell) {
        return isKnownName(plainName(cell));
      }).length;
      if (known > most) {
        best = i;
        most = known;
      }
    }
    return best;
  }

  // 열 이름들을 보고 짐작해요: { map: { title: 2, author: 3, ... }, blocked: [7, 8] }
  // map의 값은 열 번호(0부터), 짝이 없으면 -1. blocked는 사람이나 대출 기록에 대한 열이에요
  function guessColumns(names) {
    const plains = names.map(plainName);
    const blocked = [];
    plains.forEach(function (plain, index) {
      if (isPersonName(plain)) blocked.push(index);
    });

    const pairs = [];
    FIELDS.forEach(function (field, order) {
      plains.forEach(function (plain, index) {
        if (blocked.indexOf(index) !== -1) return;
        const score = scoreName(field, plain);
        if (score > 0) pairs.push({ field: field.id, index: index, score: score, order: order });
      });
    });
    // 잘 맞는 짝부터 정해요. 그래야 "저자기호"가 지은이가 아니라 저자 기호가 돼요
    pairs.sort(function (a, b) {
      return b.score - a.score || a.order - b.order || a.index - b.index;
    });

    const map = {};
    const taken = {};
    FIELDS.forEach(function (field) {
      map[field.id] = -1;
    });
    pairs.forEach(function (pair) {
      if (map[pair.field] !== -1 || taken[pair.index]) return;
      map[pair.field] = pair.index;
      taken[pair.index] = true;
    });
    return { map: map, blocked: blocked };
  }


  /* 4. 칸의 글 읽기 -------------------------------------------- */

  // 견주기 쉽게: 소문자로 바꾸고 띄어쓰기와 문장 부호를 빼요 (catalog.js의 것과 같아요)
  function plain(text) {
    return String(text || "").toLowerCase().replace(/[\s.,:;!?'"·\-~()「」『』]/g, "");
  }

  // 글에서 분류 번호 찾기. 앞에 별치 기호("아", "참")가 있어도 돼요
  //   "813.7-김64ㅅ" → "813.7"    "아 813.7 김64ㅅ" → "813.7"    "5.1 마88ㅋ" → "005.1"    "김64ㅅ" → ""
  function findClass(text) {
    const found = /(?:^|[\s\-\/])(\d{1,3})(\.\d+)?(?!\d)/.exec(text) || /^[^\d\s]{1,3}(\d{3})(\.\d+)?(?!\d)/.exec(text);
    return found ? found[1].padStart(3, "0") + (found[2] || "") : "";
  }

  // 청구기호 읽기: { text: 라벨에 적힌 글, kdc: 분류 번호 }
  // 같은 책이 여러 권일 때 끝에 붙는 표시(=2, c.2)는 떼요. 권마다 다른 것은 이 표시뿐이라서 떼야 한 책으로 묶여요
  function readCallNumber(text) {
    const whole = tidy(text).replace(/(?:\s*=\s*\d+|[\s\-]+c\.?\s*\d+)$/i, "").trim();
    return { text: whole, kdc: findClass(whole) };
  }

  // 펴낸 해: "2020", "2020.", "c2020", "2020-03-05", "20200305" → 2020. 읽지 못하면 빈 글
  function readYear(text) {
    const value = tidy(text);
    const found = /(?:^|\D)(1[5-9]\d\d|20\d\d)(?!\d)/.exec(value) || /^(1[5-9]\d\d|20\d\d)(?:0[1-9]|1[0-2])(?:[0-2]\d|3[01])$/.exec(value);
    return found ? Number(found[1]) : "";
  }

  // ISBN: 13자리(978, 979로 시작)를 먼저 찾고, 없으면 10자리. 줄표와 빈칸은 빼요
  function readIsbn(text) {
    const value = tidy(text);
    const long = /97[89]\d{10}/.exec(value.replace(/[\s\-]/g, ""));
    if (long) return long[0];
    const short = /(?:^|\D)(\d{9}[\dXx])(?!\d)/.exec(value.replace(/-/g, ""));
    return short ? short[1].toUpperCase() : "";
  }

  // 날짜를 "2026-12-24"로: "2026.12.24.", "2026/12/24", "2026년 12월 24일", "20261224", 엑셀의 날짜 숫자(46380).
  // 날짜가 아니면 빈 글
  function readDay(text) {
    const value = tidy(text);
    const parts = /(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(value) || /^(\d{4})(\d{2})(\d{2})$/.exec(value);
    if (parts) {
      const year = Number(parts[1]);
      const month = Number(parts[2]);
      const day = Number(parts[3]);
      const date = new Date(year, month - 1, day);
      // 13월이나 32일처럼 없는 날짜는 버려요
      if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
      return year + "-" + two(month) + "-" + two(day);
    }
    if (/^\d{5}(\.\d+)?$/.test(value) && Number(value) >= 30000 && Number(value) <= 80000) return serialDate(Number(value), false);
    return "";
  }

  // 대출 상태 열에 적힌 말을 사이트가 아는 네 가지 뜻 가운데 하나로 바꿔요
  const MEANINGS = [
    { id: "shelf", name: "대출 가능" },
    { id: "out", name: "대출 중" },
    { id: "inside", name: "도서관에서만 (빌려 갈 수 없는 책)" },
    { id: "gone", name: "목록에서 빼기 (없는 책)" },
  ];

  // 말의 뜻 짐작하기: { id: "out", sure: true }. 짐작하지 못하면 대출 가능으로 두고 sure를 false로 해요
  function guessMeaning(text) {
    const said = plainName(text);
    if (!said) return { id: "shelf", sure: true };
    if (/분실|제적|폐기|파손|훼손|망실|행방불명|제본|수리|정리중|변상|이관|제외|삭제|매각/.test(said)) return { id: "gone", sure: true };
    if (/불가|열람|관내|참고|금지/.test(said)) return { id: "inside", sure: true };
    if (/대출중|미반납|연체|예약중|예약도서|대여중/.test(said)) return { id: "out", sure: true };
    if (/가능|비치|소장|배가|정상|재실|서가|반납/.test(said)) return { id: "shelf", sure: true };
    if (/대출|대여|예약/.test(said)) return { id: "out", sure: true };
    return { id: "shelf", sure: false };
  }


  /* 5. 책으로 묶기 ---------------------------------------------
     도서관의 목록은 한 줄이 책 한 "권"이에요. 같은 책이 세 권이면 세 줄이에요.
     사이트는 책 한 "가지"를 한 덩어리로 보여 주니까, 같은 책의 줄들을 묶어서 권수와 대출 상태를 세요.

     같은 책으로 보는 줄: 제목이 같고, ISBN이 같고(ISBN이 없으면 지은이와 출판사가 같고), 청구기호가 같은 줄.

     rows     열 이름 줄 다음부터의 줄들
     map      어느 열이 무엇인지 ({ title: 2, author: 3, ... }, 없으면 -1)
     options  meanings: 상태 말 → 뜻(Map), existing: 지금 사이트의 책 목록(책 소개와 표지를 옮겨 적을 때) */

  function makeBooks(rows, map, options) {
    const meanings = options && options.meanings instanceof Map ? options.meanings : new Map();
    const existing = options && Array.isArray(options.existing) ? options.existing : [];
    function cell(row, name) {
      const index = map[name];
      return index >= 0 && index < row.length ? row[index] || "" : "";
    }

    // 대출 상태를 알 수 있는 목록인지: 반납 예정일 열이 있거나, 대출 상태 열에 한 칸이라도 적혀 있어야 해요.
    // 대출 상태 열이 통째로 비어 있으면 아무것도 모르는 것이라서, 모두 "대출 가능"이라고 하지 않아요
    const emptyStatus = map.status >= 0 && map.due < 0 && !rows.some(function (row) {
      return cell(row, "status");
    });
    const hasStatus = (map.status >= 0 || map.due >= 0) && !emptyStatus;

    const groups = new Map();                // 묶는 열쇠 → 책
    const said = new Map();                  // 상태 말 → 줄 수
    const stats = {
      hasStatus: hasStatus,                  // 대출 상태를 알 수 있는 목록인지
      emptyStatus: emptyStatus,              // 대출 상태 열을 골랐는데 통째로 비어 있는지
      books: 0, copies: 0, out: 0, inside: 0,
      noTitle: 0,                            // 제목이 비어서 뺀 줄
      goneCopies: 0,                         // 없는 책으로 보고 뺀 권
      unknownDue: 0,                         // 대출 중인데 반납 예정일을 읽지 못한 권
      noClass: 0,                            // 분류 번호가 없는 책
      sameTitle: 0,                          // 제목이 같은 책 묶음
      carried: 0,                            // 지금 사이트의 책 소개나 표지를 옮겨 적은 책
      statuses: [],                          // 상태 말들: [{ text, count, meaning, sure }]
      first: [],                             // 파일의 앞쪽 책 몇 가지 (화면에서 미리 보여 줘요)
    };

    rows.forEach(function (row) {
      const word = map.status >= 0 && !emptyStatus ? cell(row, "status") : null;
      let meaning = "shelf";
      if (word !== null) meaning = meanings.get(word) || guessMeaning(word).id;
      else if (map.due >= 0) meaning = cell(row, "due") ? "out" : "shelf";

      // 제목: 끝에 붙은 "/"를 떼고, 지은이 열이 없는데 "제목 / 지은이"로 적혀 있으면 둘로 나눠요
      let title = cell(row, "title").replace(/\s*\/$/, "");
      let author = cell(row, "author");
      if (map.author < 0 && title.indexOf(" / ") !== -1) {
        author = title.slice(title.indexOf(" / ") + 3).trim();
        title = title.slice(0, title.indexOf(" / ")).trim();
      }
      if (!title) {
        stats.noTitle += 1;
        return;
      }
      if (word !== null) said.set(word, (said.get(word) || 0) + 1);       // 제목이 없어서 뺀 줄의 말은 세지 않아요
      const volume = cell(row, "volume");
      if (volume && title.slice(-volume.length) !== volume) title += " " + volume;

      const publisher = cell(row, "publisher");
      const isbn = readIsbn(cell(row, "isbn"));
      const call = readCallNumber(cell(row, "callNumber"));
      const kdc = (map.kdc >= 0 ? findClass(cell(row, "kdc")) : "") || call.kdc;
      const mark = cell(row, "mark");
      const count = map.count >= 0 ? Math.max(1, Math.min(999, parseInt(cell(row, "count"), 10) || 1)) : 1;

      const key = plain(title) + "|" + (isbn || plain(author) + "|" + plain(publisher)) + "|" + plain(call.text || kdc + mark);
      let book = groups.get(key);
      if (!book) {
        book = { title: title, author: "", publisher: "", year: "", isbn: "", kdc: "", callNumber: "", mark: "", copies: 0, out: [], inside: 0 };
        groups.set(key, book);
      }
      // 빈 칸은 같은 책의 다른 줄에 적힌 것으로 채워요
      book.author = book.author || author;
      book.publisher = book.publisher || publisher;
      book.year = book.year || readYear(cell(row, "year"));
      book.isbn = book.isbn || isbn;
      book.kdc = book.kdc || kdc;
      book.callNumber = book.callNumber || call.text;
      book.mark = book.mark || mark;

      if (meaning === "gone") {
        stats.goneCopies += count;
        return;
      }
      book.copies += count;
      if (meaning === "inside") book.inside += count;
      if (meaning === "out") {
        const due = readDay(cell(row, "due"));
        if (!due && map.due >= 0) stats.unknownDue += count;
        for (let n = 0; n < count; n += 1) book.out.push(due);
      }
    });

    // 지금 사이트의 책 소개와 표지: 제목이 같고 지은이가 서로 겹치는 책에 옮겨 적어요
    const kept = new Map();
    existing.forEach(function (old) {
      if (!old || typeof old !== "object" || !(old.summary || old.cover)) return;
      const name = plain(old.title);
      if (!kept.has(name)) kept.set(name, []);
      kept.get(name).push(old);
    });

    const books = [];
    const titles = new Map();                // 제목 → 그 제목의 책 수
    groups.forEach(function (book) {
      if (book.copies === 0) return;         // 한 권도 남지 않은 책 (모두 분실, 제적)
      if (stats.first.length < 5) stats.first.push(book);
      if (book.callNumber) book.mark = "";   // 청구기호가 통째로 있으면 저자 기호는 따로 적지 않아요
      book.out.sort(function (a, b) {
        if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);        // 날짜를 모르는 것은 뒤로
        return a < b ? -1 : a > b ? 1 : 0;
      });

      const name = plain(book.title);
      const olds = kept.get(name) || [];
      const theirs = plain(book.author);
      const old = olds.filter(function (item) {
        const mine = plain(item.author);
        return !mine || !theirs || mine.indexOf(theirs) !== -1 || theirs.indexOf(mine) !== -1;
      })[0];
      if (old) {
        if (old.summary) book.summary = String(old.summary);
        if (old.cover) book.cover = String(old.cover);
        stats.carried += 1;
      }

      titles.set(name, (titles.get(name) || 0) + 1);
      stats.copies += book.copies;
      stats.out += book.out.length;
      stats.inside += book.inside;
      if (!book.kdc) stats.noClass += 1;
      books.push(book);
    });
    titles.forEach(function (count) {
      if (count > 1) stats.sameTitle += 1;
    });
    stats.books = books.length;

    // 분류 번호 순서로, 같으면 제목 순서로. 분류 번호가 없는 책은 맨 뒤에 둬요
    books.sort(function (a, b) {
      const byClass = !a.kdc || !b.kdc ? (a.kdc ? 0 : 1) - (b.kdc ? 0 : 1) : parseFloat(a.kdc) - parseFloat(b.kdc);
      return byClass || a.title.localeCompare(b.title, "ko") || a.author.localeCompare(b.author, "ko") || a.publisher.localeCompare(b.publisher, "ko");
    });

    said.forEach(function (count, word) {
      const guess = guessMeaning(word);
      stats.statuses.push({ text: word, count: count, meaning: meanings.get(word) || guess.id, sure: meanings.has(word) || guess.sure });
    });
    stats.statuses.sort(function (a, b) {
      return b.count - a.count || a.text.localeCompare(b.text, "ko");
    });

    return { books: books, stats: stats };
  }


  /* 6. books.js 글 만들기 --------------------------------------
     지금의 books.js와 같은 모양으로 적어요. 책 한 가지가 한 줄이고, 분류마다 이름을 달아요. */

  // 글을 따옴표로 묶어요. 줄을 나누는 특수 글자 두 가지는 파일을 깨뜨릴 수 있어서 따로 바꿔 적어요
  const BREAKS = new RegExp("[" + String.fromCharCode(0x2028, 0x2029) + "]", "g");

  function quote(text) {
    return JSON.stringify(String(text)).replace(BREAKS, function (letter) {
      return "\\u" + letter.charCodeAt(0).toString(16);
    });
  }

  const CLASS_NAMES = ["총류", "철학", "종교", "사회과학", "자연과학", "기술과학", "예술", "언어", "문학", "역사"];

  function bookLine(book) {
    const parts = [];
    if (book.kdc) parts.push("kdc: " + quote(book.kdc));
    if (book.callNumber) parts.push("callNumber: " + quote(book.callNumber));
    if (book.mark) parts.push("mark: " + quote(book.mark));
    parts.push("title: " + quote(book.title));
    if (book.author) parts.push("author: " + quote(book.author));
    if (book.publisher) parts.push("publisher: " + quote(book.publisher));
    if (Number.isInteger(book.year) && book.year > 0) parts.push("year: " + book.year);
    if (book.isbn) parts.push("isbn: " + quote(book.isbn));
    if (Number.isInteger(book.copies) && book.copies > 1) parts.push("copies: " + book.copies);
    if (Array.isArray(book.out) && book.out.length > 0) parts.push("out: [" + book.out.map(quote).join(", ") + "]");
    if (Number.isInteger(book.inside) && book.inside > 0) parts.push("inside: " + book.inside);

    const more = [];
    if (book.summary) more.push("summary: " + quote(book.summary));
    if (book.cover) more.push("cover: " + quote(book.cover));
    return "  { " + parts.join(", ") + (more.length > 0 ? ",\n    " + more.join(", ") : "") + " },";
  }

  // options.asOf: 목록을 받은 때("2026-12-17 09:30"), options.hasStatus: 대출 상태가 들어 있는지
  function makeFile(books, options) {
    const lines = [
      "/* ============================================================",
      "   books.js  자료 검색과 책 정보에 쓰는 책 목록이에요.",
      "",
      "   도서 목록 가져오기 화면(import.html)이 도서관의 책 목록 파일을 읽어서 만든 파일이에요.",
      "   목록이 바뀌면 그 화면에서 새로 만들어서 이 파일과 바꿔요.",
      "   책 소개(summary)와 표지(cover)는 여기에 손으로 적어 두면, 새로 만들 때 같은 책에 옮겨 적어 줘요.",
      "",
      "   { }로 묶은 한 덩어리가 책 한 가지예요.",
      "     kdc        분류 번호 (어느 서가에 있는지는 data.js의 shelves가 이 번호로 정해요)",
      "     callNumber 청구기호 (책등의 라벨에 적힌 그대로)",
      "     mark       청구기호의 뒷부분 (목록에 분류 번호와 저자 기호가 따로 적혀 있을 때)",
      "     title      제목",
      "     author     지은이",
      "     publisher  출판사",
      "     year       펴낸 해",
      "     isbn       ISBN",
      "     copies     도서관에 있는 권수 (적지 않으면 1권)",
      "     out        대출 중인 책이 돌아오는 날. out: [\"2026-12-24\"]는 한 권이 대출 중이고 그날 돌아온다는 뜻이에요.",
      "                날짜를 모르면 out: [\"\"]",
      "     inside     도서관 안에서만 보는 권수 (사전처럼 빌려 갈 수 없는 책)",
      "     summary    책 소개 한두 문장 (비워 두면 책 정보에 소개가 안 나와요)",
      "     cover      표지 그림 경로 (비워 두면 임시 표지)",
      "   ============================================================ */",
      "",
      "// 이 목록을 받은 때. 책 정보와 검색 결과 아래에 이때를 기준으로 한 목록이라고 나와요.",
      "const LIBRARY_BOOKS_AS_OF = " + quote(options.asOf) + ";",
      "",
    ];
    if (!options.hasStatus) {
      lines.push(
        "// 이 목록에는 대출 상태가 없어요. 그래서 사이트는 \"대출 가능\" 같은 표시를 하지 않고,",
        "// 빌릴 수 있는지는 도서관에서 확인해 달라고 안내해요.",
        "const LIBRARY_BOOKS_HAS_STATUS = false;",
        ""
      );
    }
    lines.push("const LIBRARY_BOOKS = [");
    let section = "";
    books.forEach(function (book) {
      const name = book.kdc ? book.kdc.charAt(0) + "00 " + CLASS_NAMES[Number(book.kdc.charAt(0))] : "분류 번호가 없는 책";
      if (name !== section) {
        lines.push("  /* " + name + " */");
        section = name;
      }
      lines.push(bookLine(book));
    });
    lines.push("];", "");
    return lines.join("\n");
  }

  // 만든 글이 값만 담은 파일인지 한 줄씩 봐요. 실행해 보지 않고 모양만 봐요.
  // 책 한 가지는 { 이름: 값, ... } 꼴이고, 값은 따옴표로 묶은 글, 숫자, 따옴표 글의 목록뿐이어야 해요.
  // 책 수도 맞아야 해요. 하나라도 어긋나면 파일을 내주지 않아요
  const TEXT_SHAPE = '"(?:[^"\\\\]|\\\\.)*"';
  const VALUE_SHAPE = "(?:" + TEXT_SHAPE + "|\\d+|\\[(?:" + TEXT_SHAPE + "(?:, " + TEXT_SHAPE + ")*)?\\])";
  const BOOK_SHAPE = new RegExp("^\\{ [A-Za-z]+: " + VALUE_SHAPE + "(?:, [A-Za-z]+: " + VALUE_SHAPE + ")* \\},$");
  const AS_OF_SHAPE = new RegExp("^const LIBRARY_BOOKS_AS_OF = " + TEXT_SHAPE + ";$");
  const SECTION_SHAPE = new RegExp("^/\\* [0-9가-힣 ]+ \\*/$");

  function fileWorks(fileText, count) {
    const lines = fileText.split("\n");
    const start = lines.indexOf("const LIBRARY_BOOKS = [");
    const end = lines.lastIndexOf("];");
    if (start < 0 || end < start) return false;
    if (!lines.slice(0, start).some(function (line) {
      return AS_OF_SHAPE.test(line);
    })) return false;
    let found = 0;
    for (let i = start + 1; i < end; i += 1) {
      let line = lines[i].trim();
      if (SECTION_SHAPE.test(line)) continue;                  // 분류 이름
      if (line.slice(-3) !== " }," && i + 1 < end) {           // 책 소개와 표지는 다음 줄에 이어져요
        i += 1;
        line += " " + lines[i].trim();
      }
      if (!BOOK_SHAPE.test(line)) return false;
      found += 1;
    }
    return found === count;
  }


  /* 7. 화면: 파일 고르기 ---------------------------------------- */

  const input = document.getElementById("import-input");
  const pickButton = document.getElementById("import-pick");
  const fileCard = document.getElementById("import-file-card");
  const fileName = document.getElementById("import-file-name");
  const stateLine = document.getElementById("import-state");
  const pasteBox = document.getElementById("import-paste");
  const pasteRead = document.getElementById("import-paste-read");
  const columnsSection = document.getElementById("import-columns");
  const sheetField = document.getElementById("import-sheet-field");
  const sheetPick = document.getElementById("import-sheet");
  const sheetHelp = document.getElementById("import-sheet-help");
  const fieldsBox = document.getElementById("import-fields");
  const moreBox = document.getElementById("import-more");
  const moreFields = document.getElementById("import-more-fields");
  const unreadBox = document.getElementById("import-unread");
  const statusBox = document.getElementById("import-status");
  const statusList = document.getElementById("import-status-list");
  const statusNote = document.getElementById("import-status-note");
  const resultSection = document.getElementById("import-result");
  const countLine = document.getElementById("import-count");
  const notesList = document.getElementById("import-notes");
  const previewTitle = document.getElementById("import-preview-title");
  const previewList = document.getElementById("import-preview");
  const saveSection = document.getElementById("import-save");
  const asOfInput = document.getElementById("import-asof");
  const keepBox = document.getElementById("import-keep");
  const downloadButton = document.getElementById("import-download");
  const copyButton = document.getElementById("import-copy");
  const doneLine = document.getElementById("import-done");
  const outputBox = document.getElementById("import-output-box");
  const output = document.getElementById("import-output");
  const outputNote = document.getElementById("import-output-note");

  // 바깥에서 쓸 수 있게 내놓아요 (확인 도구가 써요)
  window.LibraryImport = {
    decodeText: decodeText, splitTable: splitTable, readHtmlTable: readHtmlTable, cleanRows: cleanRows,
    readWorkbook: readWorkbook, findHead: findHead, guessColumns: guessColumns,
    readCallNumber: readCallNumber, readYear: readYear, readIsbn: readIsbn, readDay: readDay, guessMeaning: guessMeaning,
    makeBooks: makeBooks, makeFile: makeFile, fileWorks: fileWorks,
  };

  const needed = [input, pickButton, fileCard, fileName, stateLine, pasteBox, pasteRead, columnsSection, sheetField, sheetPick, sheetHelp,
    fieldsBox, moreBox, moreFields, unreadBox, statusBox, statusList, statusNote, resultSection, countLine, notesList,
    previewTitle, previewList, saveSection, asOfInput, keepBox, downloadButton, copyButton, doneLine, outputBox, output, outputNote];
  if (needed.indexOf(null) !== -1) return;

  // 지금 사이트의 책 목록: 책 소개와 표지를 같은 책에 옮겨 적을 때 써요
  const siteBooks = typeof LIBRARY_BOOKS !== "undefined" && Array.isArray(LIBRARY_BOOKS) ? LIBRARY_BOOKS : [];

  let sheets = [];             // 읽은 표들 (xlsx는 시트마다 하나, 그 밖에는 하나)
  let table = null;            // 그 가운데 지금 쓰는 표
  let made = null;             // 지금 표로 만든 책 목록과 셈
  let turn = 0;                // 읽기 번호. 읽는 도중에 다른 파일을 고르면 앞의 것은 버려요
  let shownStatus = "";        // 지금 화면에 그려 둔 상태 말들

  const PROBLEMS = {
    empty: "내용이 없는 파일이에요.",
    large: "파일이 너무 커요. 60MB보다 작은 파일만 읽어요.",
    big: "파일 속 내용이 너무 커서 읽지 못했어요.",
    old: "옛 엑셀 파일(xls)이나 암호가 걸린 파일은 읽지 못해요. 엑셀에서 암호 없이 xlsx나 CSV로 다시 저장하거나, 표를 복사해서 아래에 붙여 넣어 주세요.",
    other: "엑셀 파일(xlsx)이나 CSV가 아니에요. 책 목록을 xlsx나 CSV로 저장해서 다시 골라 주세요.",
    unzip: "이 브라우저에서는 xlsx를 열지 못해요. CSV로 저장하거나, 표를 복사해서 아래에 붙여 넣어 주세요.",
    broken: "파일이 깨져 있어서 읽지 못했어요. 엑셀에서 다시 저장해서 골라 주세요.",
    nohead: "열 이름(제목, 지은이 같은 말)이 적힌 줄을 찾지 못했어요. 표의 첫 줄에 열 이름을 적어서 다시 골라 주세요.",
  };

  function say(text, isProblem) {
    stateLine.textContent = text;
    stateLine.classList.toggle("is-problem", Boolean(isProblem));
  }

  function fail(code) {
    say(PROBLEMS[code] || PROBLEMS.broken, true);
    return false;
  }

  // 숫자에 쉼표 넣기: 1280 → "1,280"
  function commas(number) {
    return Number(number).toLocaleString("ko-KR");
  }

  // 읽은 것을 모두 버리고 처음 모습으로
  function clearAll() {
    sheets = [];
    table = null;
    made = null;
    shownStatus = "";
    columnsSection.hidden = true;
    resultSection.hidden = true;
    saveSection.hidden = true;
    outputBox.open = false;
    output.value = "";
    doneLine.textContent = "";
  }

  // 파일의 첫머리를 보고 무슨 파일인지 가려서 표로 읽어요
  async function readBytes(bytes) {
    if (bytes.length === 0) throw new Error("empty");
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return readWorkbook(bytes);   // zip: xlsx
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) throw new Error("old");       // 옛 엑셀, 암호가 걸린 파일
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) throw new Error("other");     // PDF
    const text = decodeText(bytes);
    if (text.slice(0, 4000).indexOf(String.fromCharCode(0)) !== -1) throw new Error("other");                           // 글이 아닌 파일
    return [{ name: "", rows: cleanRows(/<table[\s>]/i.test(text.slice(0, 200000)) ? readHtmlTable(text) : splitTable(text)) }];
  }

  // 표 하나를 쓸 수 있게 준비해요: 열 이름 줄을 찾고, 어느 열이 무엇인지 짐작하고,
  // 사람이나 대출 기록에 대한 열은 여기서 칸을 모두 비워서 버려요. 열 이름 줄이 없으면 null
  function prepare(sheet) {
    const head = findHead(sheet.rows);
    if (head < 0) return null;
    const names = sheet.rows[head].slice();
    const guess = guessColumns(names);
    const plains = names.map(plainName);
    // 인쇄용으로 뽑은 긴 목록은 열 이름 줄이 쪽마다 되풀이되기도 해요. 그런 줄은 책이 아니라서 빼요
    const rows = sheet.rows.slice(head + 1).filter(function (row) {
      let same = 0;
      for (let i = 0; i < plains.length; i += 1) {
        if (!plains[i]) continue;
        if (plainName(row[i]) !== plains[i]) return true;
        same += 1;
      }
      return same === 0;
    });
    rows.forEach(function (row) {
      guess.blocked.forEach(function (index) {
        if (index < row.length) row[index] = "";
      });
    });
    return {
      name: sheet.name,
      names: names,
      rows: rows.filter(function (row) {
        return row.some(Boolean);
      }),
      blocked: guess.blocked,
      map: guess.map,
      meanings: new Map(),
    };
  }

  // 열 이름이 모두 같은 시트들을 한 표로 이어 붙여요. 책을 시트 여러 개에 나눠 적은 목록을 위한 것이에요.
  // 열 이름이 하나라도 다르면 null
  function joinSheets(list) {
    if (list.length < 2) return null;
    const key = function (sheet) {
      return sheet.names.map(plainName).join("|").replace(/\|+$/, "");
    };
    const first = key(list[0]);
    if (!list.every(function (sheet) {
      return key(sheet) === first;
    })) return null;
    let rows = [];
    list.forEach(function (sheet) {
      rows = rows.concat(sheet.rows);
    });
    return {
      name: "모든 시트 (" + list.length + "개)",
      names: list[0].names,
      rows: rows,
      blocked: list[0].blocked,
      map: Object.assign({}, list[0].map),
      meanings: new Map(),
      all: true,
    };
  }

  // 몇 줄을 읽었는지. 시트가 여럿이면 지금 어느 시트를 읽었는지도 말해요
  function readLine() {
    const lines = commas(table.rows.length) + "줄";
    const real = sheets.filter(function (sheet) {
      return !sheet.all;
    });
    if (real.length < 2) return lines + "을 읽었어요.";
    if (table.all) return "시트 " + real.length + "개에서 모두 " + lines + "을 읽었어요.";
    return "시트가 " + real.length + "개 있어요. 지금은 " + sheetPick.selectedOptions[0].textContent + " 시트의 " + lines + "만 읽었어요.";
  }

  function stamp(date) {
    return date.getFullYear() + "-" + two(date.getMonth() + 1) + "-" + two(date.getDate()) + "T" + two(date.getHours()) + ":" + two(date.getMinutes());
  }

  // 읽은 표들을 화면에 올려요. when은 목록을 받은 때로 미리 적어 둘 날짜예요 (파일이면 파일을 고친 때)
  function useSheets(list, when) {
    if (list.every(function (sheet) {
      return sheet.rows.length === 0;
    })) return fail("empty");
    const ready = list.map(prepare).filter(Boolean);
    if (ready.length === 0) return fail("nohead");

    const all = joinSheets(ready);
    sheets = all ? ready.concat([all]) : ready;
    table = ready.filter(function (sheet) {
      return sheet.map.title >= 0;
    })[0] || ready[0];
    asOfInput.value = stamp(when);

    sheetPick.textContent = "";
    sheets.forEach(function (sheet, index) {
      sheetPick.append(new Option(sheet.name || "시트 " + (index + 1), String(index)));
    });
    sheetPick.value = String(sheets.indexOf(table));
    sheetField.hidden = sheets.length < 2;
    sheetHelp.textContent = (all
      ? "책이 여러 시트에 나뉘어 있으면 모든 시트를 골라요."
      : "한 번에 한 시트만 읽어요. 책이 여러 시트에 나뉘어 있으면 엑셀에서 한 시트로 모아 주세요.")
      + (list.skipped > 0 ? " 시트가 많아서 앞의 " + MAX_SHEETS + "개까지만 읽었어요." : "");

    columnsSection.hidden = false;
    resultSection.hidden = false;
    saveSection.hidden = false;
    drawColumns();
    refresh();
    say(readLine());
    return true;
  }

  async function readFile(file) {
    turn += 1;
    const mine = turn;
    clearAll();
    fileName.textContent = file.name;
    fileName.classList.add("is-chosen");
    say("읽는 중이에요.");
    if (file.size > MAX_FILE) {
      fail("large");
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const list = await readBytes(bytes);
      if (mine !== turn) return;             // 그사이 다른 파일을 골랐어요
      useSheets(list, new Date(file.lastModified || Date.now()));
    } catch (error) {
      if (mine === turn) fail(error && error.message);
    }
  }

  function readPaste() {
    const text = pasteBox.value;
    if (text.trim() === "") {
      say("붙여 넣은 표가 없어요. 엑셀에서 표를 복사해서 붙여 넣어 주세요.", true);
      pasteBox.focus();
      return;
    }
    turn += 1;
    clearAll();
    fileName.textContent = "붙여 넣은 표";
    fileName.classList.add("is-chosen");
    const rows = cleanRows(/<table[\s>]/i.test(text) ? readHtmlTable(text) : splitTable(text));
    // 읽고 나면 붙여 넣은 글은 지워요. 사람에 대한 열이 화면에 남지 않게요
    if (useSheets([{ name: "", rows: rows }], new Date())) pasteBox.value = "";
  }

  pickButton.addEventListener("click", function () {
    input.click();
  });

  input.addEventListener("change", function () {
    const file = input.files && input.files[0];
    input.value = "";                        // 같은 파일을 다시 골라도 읽게요
    if (file) readFile(file);
  });

  pasteRead.addEventListener("click", readPaste);

  // 파일을 화면에 끌어다 놓아도 읽어요 (그냥 두면 브라우저가 그 파일을 열면서 이 화면을 떠나요)
  function hasFiles(event) {
    return Boolean(event.dataTransfer) && Array.prototype.indexOf.call(event.dataTransfer.types || [], "Files") !== -1;
  }

  window.addEventListener("dragover", function (event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    fileCard.classList.add("is-dropping");
  });

  window.addEventListener("dragleave", function (event) {
    if (!event.relatedTarget) fileCard.classList.remove("is-dropping");
  });

  window.addEventListener("drop", function (event) {
    fileCard.classList.remove("is-dropping");
    if (!hasFiles(event)) return;
    event.preventDefault();
    const file = event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) readFile(file);
  });


  /* 8. 화면: 열 맞추기와 읽은 책 -------------------------------- */

  const STATUS_LIMIT = 12;     // 상태 말을 이만큼까지만 보여 줘요

  // 열 번호를 엑셀의 열 이름으로: 0 → "A", 27 → "AB"
  function columnLetter(index) {
    let name = "";
    for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
      name = String.fromCharCode(65 + ((number - 1) % 26)) + name;
    }
    return name;
  }

  // 그 열에 적힌 첫 글 (고른 열이 맞는지 알아보라고 보여 줘요)
  function sampleOf(index) {
    for (let i = 0; i < table.rows.length; i += 1) {
      const text = table.rows[i][index];
      if (text) return "예: " + (text.length > 40 ? text.slice(0, 40) + "…" : text);
    }
    return "이 열은 비어 있어요.";
  }

  // 항목 하나의 고르는 칸: 이름표, 파일의 열 목록, 그 아래의 예
  function makePick(field) {
    const box = el("div", "field");
    const id = "map-" + field.id;
    const label = el("label", "field-label", field.name);
    label.htmlFor = id;

    const select = document.createElement("select");
    select.id = id;
    select.append(new Option("쓰지 않음", "-1"));
    table.names.forEach(function (name, index) {
      if (table.blocked.indexOf(index) !== -1) return;         // 사람이나 대출 기록에 대한 열은 고를 수 없어요
      select.append(new Option(name || columnLetter(index) + "열 (이름 없음)", String(index)));
    });
    select.value = String(table.map[field.id]);
    select.setAttribute("aria-describedby", id + "-help");
    select.addEventListener("change", function () {
      table.map[field.id] = Number(select.value);
      if (field.id === "status") table.meanings.clear();       // 열이 바뀌면 말도 바뀌니까 고른 뜻은 버려요
      refresh();
    });

    const wrap = el("span", "pick");
    wrap.append(select);
    const help = el("p", "field-help");
    help.id = id + "-help";
    box.append(label, wrap, help);
    return box;
  }

  function drawColumns() {
    fieldsBox.textContent = "";
    moreFields.textContent = "";
    FIELDS.forEach(function (field) {
      (field.extra ? moreFields : fieldsBox).append(makePick(field));
    });
    // 그 밖의 열 가운데 짐작해 둔 것이 있으면 펼쳐서 보여 줘요
    moreBox.open = FIELDS.some(function (field) {
      return field.extra && table.map[field.id] >= 0;
    });
  }

  // 고른 열 아래의 글: 그 열의 예, 고르지 않았을 때의 설명, 제목을 고르지 않았을 때의 안내
  function drawHelps() {
    FIELDS.forEach(function (field) {
      const select = document.getElementById("map-" + field.id);
      const help = document.getElementById("map-" + field.id + "-help");
      if (!select || !help) return;
      const index = table.map[field.id];
      const missing = Boolean(field.must) && index < 0;
      if (field.must) select.setAttribute("aria-invalid", missing ? "true" : "false");
      help.className = missing ? "field-error" : "field-help";
      help.textContent = missing ? "제목이 적힌 열을 골라 주세요." : index >= 0 ? sampleOf(index) : field.hint || "";
    });
  }

  function nameList(names) {
    const shown = names.slice(0, 12).join(", ");
    return names.length > 12 ? shown + " 외 " + (names.length - 12) + "개" : shown;
  }

  // 읽지 않은 열과 쓰지 않는 열
  function drawUnread() {
    unreadBox.textContent = "";
    const blocked = table.blocked.map(function (index) {
      return table.names[index];
    }).filter(Boolean);
    if (blocked.length > 0) {
      const line = el("p");
      line.append(el("strong", null, "읽지 않은 열"), " " + nameList(blocked) + ". 사람이나 대출 기록이 적혀 있을 수 있는 열이라서 읽자마자 버렸어요.");
      unreadBox.append(line);
    }
    const used = FIELDS.map(function (field) {
      return table.map[field.id];
    });
    const unused = table.names.filter(function (name, index) {
      return name && table.blocked.indexOf(index) === -1 && used.indexOf(index) === -1;
    });
    if (unused.length > 0) {
      const line = el("p");
      line.append(el("strong", null, "쓰지 않는 열"), " " + nameList(unused) + ". 사이트에 필요하지 않아서 파일에 넣지 않아요.");
      unreadBox.append(line);
    }
    unreadBox.hidden = unreadBox.childNodes.length === 0;
  }

  // 대출 상태 열에 적힌 말들과 그 뜻을 고르는 칸
  function drawStatus() {
    const all = made.stats.statuses;
    statusBox.hidden = table.map.status < 0 || all.length === 0 || made.stats.emptyStatus;
    if (statusBox.hidden) {
      statusList.textContent = "";
      shownStatus = "";
      return;
    }
    const shown = all.slice(0, STATUS_LIMIT);
    const mark = sheets.indexOf(table) + "/" + table.map.status + "/" + shown.map(function (item) {
      return item.text;
    }).join("\n");

    // 말이 그대로면 고르는 칸을 다시 만들지 않아요 (고르던 칸에서 초점이 떠나지 않게요)
    if (mark !== shownStatus) {
      shownStatus = mark;
      statusList.textContent = "";
      shown.forEach(function (item, order) {
        const row = el("div", "import-said");
        const id = "said-" + order;
        const label = el("label", "import-said-name");
        label.htmlFor = id;
        label.append(el("span", "import-said-text", item.text || "(빈칸)"), el("span", "import-said-count"));

        const select = document.createElement("select");
        select.id = id;
        MEANINGS.forEach(function (meaning) {
          select.append(new Option(meaning.name, meaning.id));
        });
        select.addEventListener("change", function () {
          table.meanings.set(item.text, select.value);
          refresh();
        });
        const wrap = el("span", "pick");
        wrap.append(select);
        row.append(label, wrap);
        statusList.append(row);
      });
    }

    // 줄 수와 고른 뜻, 아직 확인하지 않은 말의 표시를 맞춰요
    let unsure = 0;
    shown.forEach(function (item, order) {
      const row = statusList.children[order];
      row.querySelector("select").value = item.meaning;
      row.querySelector(".import-said-count").textContent = commas(item.count) + "줄" + (item.sure ? "" : " · 뜻을 골라 주세요");
      if (!item.sure) unsure += 1;
    });

    const notes = [];
    if (unsure > 0) notes.push("뜻을 짐작하지 못한 말은 '대출 가능'으로 뒀어요. 맞는 뜻을 골라 주세요.");
    if (all.length > STATUS_LIMIT) {
      notes.push("말이 " + commas(all.length - STATUS_LIMIT) + "가지 더 있어요. 많이 나온 말만 보여 드리고 나머지는 짐작한 대로 넣었어요. 대출 상태 열을 맞게 골랐는지 확인해 주세요.");
    }
    statusNote.textContent = notes.join(" ");
    statusNote.hidden = notes.length === 0;
  }

  // 책 한 가지의 권수와 대출 상태를 글로: "3권, 대출 중 1권"
  function copiesText(book) {
    const parts = [commas(book.copies) + "권"];
    if (made.stats.hasStatus) {
      if (book.out.length > 0) parts.push("대출 중 " + commas(book.out.length) + "권");
      if (book.inside > 0) parts.push("도서관에서만 " + commas(book.inside) + "권");
    }
    return parts.join(", ");
  }

  // 읽은 책: 몇 가지 몇 권인지, 알아 둘 것, 앞쪽 책 몇 가지
  function drawResult() {
    const stats = made.stats;
    notesList.textContent = "";
    previewList.textContent = "";

    if (table.map.title < 0) {
      countLine.textContent = "제목 열을 고르면 읽은 책을 보여 드려요.";
    } else if (stats.books === 0) {
      countLine.textContent = "책을 한 권도 읽지 못했어요. 제목 열을 맞게 골랐는지 확인해 주세요.";
    } else {
      countLine.textContent = "책 " + commas(stats.books) + "가지, 모두 " + commas(stats.copies) + "권을 읽었어요.";
    }

    const notes = [];
    if (stats.books > 0) {
      if (!stats.hasStatus) {
        notes.push((stats.emptyStatus ? "대출 상태 열이 비어 있어요." : "대출 상태 열이 없어요.") + " 그래서 사이트는 '대출 가능' 표시 없이 어떤 책이 있는지만 보여 줘요.");
      } else {
        if (stats.out > 0) notes.push("지금 대출 중인 책은 " + commas(stats.out) + "권이에요.");
        if (stats.inside > 0) notes.push("도서관 안에서만 보는 책은 " + commas(stats.inside) + "권이에요.");
        if (stats.unknownDue > 0) notes.push("대출 중인 책 가운데 " + commas(stats.unknownDue) + "권은 반납 예정일을 읽지 못했어요. 날짜 없이 '대출 중'으로만 나와요.");
      }
      if (stats.goneCopies > 0) notes.push("분실이나 제적처럼 없는 책으로 본 " + commas(stats.goneCopies) + "권은 뺐어요.");
      if (stats.noTitle > 0) notes.push("제목이 비어 있는 " + commas(stats.noTitle) + "줄은 뺐어요.");
      if (stats.noClass > 0) notes.push("분류 번호를 읽지 못한 책이 " + commas(stats.noClass) + "가지 있어요. 이 책들은 서가 위치가 나오지 않아요.");
      if (stats.sameTitle > 0) notes.push("제목이 같은 책이 " + commas(stats.sameTitle) + "묶음 있어요. 출판사나 판이 다른 책이면 따로 나와요.");
      if (stats.carried > 0) notes.push("지금 사이트에 적혀 있던 책 소개와 표지를 " + commas(stats.carried) + "가지 책에 옮겨 적었어요.");
    }
    notes.forEach(function (note) {
      notesList.append(el("li", null, note));
    });
    notesList.hidden = notes.length === 0;

    stats.first.forEach(function (book) {
      const item = el("li", "import-book");
      item.append(el("p", "import-book-title", book.title));
      const about = [book.author, book.publisher, book.year ? book.year + "년" : ""].filter(Boolean).join(" · ");
      if (about) item.append(el("p", "import-book-about", about));
      const line = el("p", "import-book-state");
      const callNumber = book.callNumber || [book.kdc, book.mark].filter(Boolean).join(" ");
      if (callNumber) line.append(el("span", "callno", callNumber));
      line.append(el("span", null, copiesText(book)));
      item.append(line);
      previewList.append(item);
    });
    previewTitle.hidden = stats.first.length === 0;
    previewList.hidden = stats.first.length === 0;
  }

  // 고른 것이 바뀔 때마다: 책을 다시 묶고 화면을 맞춰요
  function refresh() {
    made = makeBooks(table.rows, table.map, { meanings: table.meanings, existing: keepBox.checked ? siteBooks : [] });
    drawHelps();
    drawUnread();
    drawStatus();
    drawResult();
    doneLine.textContent = "";
    if (outputBox.open) fillOutput();
  }

  sheetPick.addEventListener("change", function () {
    table = sheets[Number(sheetPick.value)] || sheets[0];
    shownStatus = "";
    drawColumns();
    refresh();
    say(readLine());
  });

  keepBox.addEventListener("change", refresh);


  /* 9. 화면: 파일 받기와 복사 ------------------------------------ */

  const OUTPUT_LINES = 400;    // 파일 내용 보기에는 이만큼까지만 보여 줘요 (큰 목록은 수만 줄이에요)

  // 목록을 받은 때: "2026-12-17 09:30". 칸을 비웠으면 지금으로 해요
  function asOfText() {
    const parts = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(asOfInput.value) || /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(stamp(new Date()));
    return parts[1] + " " + parts[2];
  }

  function fileText() {
    return makeFile(made.books, { asOf: asOfText(), hasStatus: made.stats.hasStatus });
  }

  // 파일로 만들 수 있는지 보고, 되면 파일의 글을 돌려줘요. 안 되면 까닭을 적고 null
  function readyFile() {
    if (!table || !made) return null;
    if (table.map.title < 0) {
      doneLine.textContent = "제목 열을 골라야 파일을 만들 수 있어요.";
      const select = document.getElementById("map-title");
      if (select) select.focus();
      return null;
    }
    if (made.books.length === 0) {
      doneLine.textContent = "읽은 책이 없어서 파일을 만들지 못했어요.";
      return null;
    }
    const text = fileText();
    if (!fileWorks(text, made.books.length)) {
      doneLine.textContent = "파일을 만드는 중에 문제가 생겼어요. 다른 파일로 다시 해 보세요.";
      return null;
    }
    return text;
  }

  function download() {
    const text = readyFile();
    if (text === null) return;
    const address = URL.createObjectURL(new Blob([text], { type: "text/javascript;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = address;
    link.download = "books.js";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(address);
    }, 2000);
    doneLine.textContent = "books.js를 받았어요. 아래 순서대로 올리면 사이트의 책 목록이 바뀌어요.";
  }

  // 파일 내용 보기 칸을 채워요. 큰 파일은 앞부분만 보여 줘요
  function fillOutput() {
    let text = "";
    let cut = false;
    if (table && made && table.map.title >= 0 && made.books.length > 0) {
      const whole = fileText();
      // 받기와 복사가 내주지 않을 글은 여기에도 보여 주지 않아요
      if (fileWorks(whole, made.books.length)) {
        const lines = whole.split("\n");
        cut = lines.length > OUTPUT_LINES;
        text = cut ? lines.slice(0, OUTPUT_LINES).join("\n") + "\n" : lines.join("\n");
      }
    }
    outputNote.hidden = !cut;
    if (output.value === text) return;
    output.value = text;
    output.setSelectionRange(0, 0);
    output.scrollTop = 0;
  }

  function copy() {
    const text = readyFile();
    if (text === null) return;
    function done() {
      doneLine.textContent = "파일 내용을 복사했어요. 저장소의 books.js에 붙여 넣으면 돼요.";
    }
    function byHand() {
      // 복사할 수 없는 곳: 글을 펼쳐서 모두 골라 둬요. 큰 파일은 여기에 다 담지 못하니 받기를 쓰라고 해요
      outputBox.open = true;
      fillOutput();
      if (!outputNote.hidden) {
        doneLine.textContent = "복사하지 못했어요. 파일이 커서 여기에는 앞부분만 보여요. books.js 받기를 써 주세요.";
        return;
      }
      output.focus({ preventScroll: true });
      output.select();
      output.scrollTop = 0;
      outputBox.scrollIntoView({ block: "nearest" });
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (error) {
        ok = false;
      }
      if (ok) done();
      else doneLine.textContent = "복사하지 못했어요. 아래에 펼친 글을 직접 복사해 주세요.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, byHand);
    } else {
      byHand();
    }
  }

  downloadButton.addEventListener("click", download);
  copyButton.addEventListener("click", copy);

  outputBox.addEventListener("toggle", function () {
    if (outputBox.open) fillOutput();
  });

  asOfInput.addEventListener("change", function () {
    doneLine.textContent = "";
    if (outputBox.open) fillOutput();
  });

  // 글칸으로 탭해서 들어가면 칸 전체가 보이게 해요 (브라우저는 글자가 있는 줄만 보이게 맞춰요)
  let tabbed = false;
  document.addEventListener("keydown", function (event) {
    tabbed = event.key === "Tab";
  });
  document.addEventListener("pointerdown", function () {
    tabbed = false;
  });
  main.addEventListener("focusin", function (event) {
    if (tabbed && event.target.tagName === "TEXTAREA") event.target.scrollIntoView({ block: "nearest" });
  });
})();
