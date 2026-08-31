"use strict";

/* ==========================================================================
   AI組織シミュレーター — 2Dレトロドット絵のワークフロー可視化
   フロントエンドのみ。ブラウザから直接 Anthropic API (Claude) を呼び出す。
   ========================================================================== */

const API_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const STORAGE_KEY = "ai_org_app_api_key";

// --------------------------------------------------------------------------
// キャラクター定義（座標はアイソメトリック床の (d, p) から算出。d=奥行き, p=左右位置）
// --------------------------------------------------------------------------
const CHARACTERS = {
  ceo: {
    name: "社長",
    palette: { hair: "#d9b23c", skin: "#f4c99a", shirt: "#1c2a4a", pants: "#10182c", accent: "#c0392b" },
    hasTie: true,
  },
  pm: {
    name: "PM",
    palette: { hair: "#5b3a29", skin: "#f4c99a", shirt: "#2e6da4", pants: "#1c2a4a", accent: "#e8e8e8" },
    hasClipboard: true,
  },
  eng: {
    name: "エンジニア",
    palette: { hair: "#2b2b2b", skin: "#e8b98a", shirt: "#3aa655", pants: "#22304d", accent: "#111" },
    hasGlasses: true,
  },
  des: {
    name: "デザイナー",
    palette: { hair: "#a94fae", skin: "#f4c99a", shirt: "#e07bb0", pants: "#3a2a4a", accent: "#f7d51d" },
    hasBeret: true,
  },
  qa: {
    name: "QA",
    palette: { hair: "#4a4a4a", skin: "#e8b98a", shirt: "#d9a441", pants: "#2a2a2a", accent: "#111" },
    hasHeadset: true,
  },
};

// --------------------------------------------------------------------------
// アイソメトリック座標系
// --------------------------------------------------------------------------
const ISO = { tileW: 100, tileH: 50, originX: 450, originY: 70 };
function isoPos(d, p) {
  return { x: ISO.originX + p * (ISO.tileW / 2), y: ISO.originY + d * (ISO.tileH / 2) };
}

// デスク配置（d=奥行き, p=左右位置） screenColor はモニター画面の色
const DESKS = [
  { id: "ceo", d: 3, p: -3, screen: "#f7d51d" },
  { id: "pm", d: 3, p: 3, screen: "#4fd6be" },
  { id: "eng", d: 7, p: -4, screen: "#3aa655" },
  { id: "des", d: 7, p: 0, screen: "#e07bb0" },
  { id: "qa", d: 7, p: 4, screen: "#d9a441" },
];
for (const cfg of DESKS) {
  const pos = isoPos(cfg.d, cfg.p);
  CHARACTERS[cfg.id].x = pos.x;
  CHARACTERS[cfg.id].y = pos.y;
  CHARACTERS[cfg.id].deskScreenColor = cfg.screen;
}

// 観葉植物・本棚・自販機などの小物（見た目だけの装飾）
const PROPS = [
  { kind: "plant", d: 1, p: -1 },
  { kind: "bookshelf", d: 4, p: -6.2 },
  { kind: "vending", d: 4, p: 6.2 },
  { kind: "plant", d: 8.5, p: -5.5 },
];

// 作業工程の各レーンの目印座標（カードのアニメーション先）
const LANES = {
  backlog: { x: CHARACTERS.pm.x, y: CHARACTERS.pm.y - 78 },
  eng: { x: CHARACTERS.eng.x, y: CHARACTERS.eng.y - 62 },
  des: { x: CHARACTERS.des.x, y: CHARACTERS.des.y - 62 },
  pmwork: { x: CHARACTERS.pm.x, y: CHARACTERS.pm.y - 62 },
  qa: { x: CHARACTERS.qa.x, y: CHARACTERS.qa.y - 62 },
  done: { x: isoPos(1, 5.5).x, y: isoPos(1, 5.5).y - 40 },
};

const state = {
  charState: {}, // id -> { mode: 'idle'|'thinking'|'working'|'happy'|'error', since }
  running: false,
  generation: 0,
};
for (const id of Object.keys(CHARACTERS)) state.charState[id] = { mode: "idle", since: performance.now() };

// --------------------------------------------------------------------------
// キャンバス描画（アイソメトリック風オフィス + ドット絵キャラクター）
// --------------------------------------------------------------------------
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

function polyFill(pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

// 床タイル1枚（ひし形）
function drawFloorTile(gx, gy, color) {
  const cx = ISO.originX + (gx - gy) * (ISO.tileW / 2);
  const cy = ISO.originY + (gx + gy) * (ISO.tileH / 2);
  const hw = ISO.tileW / 2, hh = ISO.tileH / 2;
  const pts = [{ x: cx, y: cy - hh }, { x: cx + hw, y: cy }, { x: cx, y: cy + hh }, { x: cx - hw, y: cy }];
  polyFill(pts, color);
  ctx.strokeStyle = "rgba(0,0,0,0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
}

// アイソメトリックな箱（天面 + 左右2面）。baseX,baseY はタイル中心（床レベル）
function drawIsoBox(baseX, baseY, halfW, halfH, ht, colTop, colLeft, colRight) {
  const topCy = baseY - ht;
  const N = { x: baseX, y: topCy - halfH };
  const E = { x: baseX + halfW, y: topCy };
  const S = { x: baseX, y: topCy + halfH };
  const W = { x: baseX - halfW, y: topCy };
  polyFill([W, S, { x: S.x, y: S.y + ht }, { x: W.x, y: W.y + ht }], colLeft);
  polyFill([S, E, { x: E.x, y: E.y + ht }, { x: S.x, y: S.y + ht }], colRight);
  polyFill([N, E, S, W], colTop);
}

function drawDeskUnit(cfg, bubbles, timeMs) {
  const pos = isoPos(cfg.d, cfg.p);
  const info = drawChar(cfg.id, timeMs);
  if (info.bubbleText) bubbles.push({ id: cfg.id, ...info });

  drawIsoBox(pos.x, pos.y, 46, 20, 24, "#9a7a52", "#5c4530", "#7a5a3a");

  // モニター（顔の横にオフセットした小さな平面パネル）
  const monX = pos.x + 22;
  const monY = pos.y - 24 - 20; // デスク奥端の高さ
  ctx.fillStyle = "#232323";
  ctx.fillRect(monX - 10, monY - 16, 20, 14);
  ctx.fillStyle = cfg.screen;
  ctx.fillRect(monX - 7, monY - 13, 14, 8);
  ctx.fillStyle = "#232323";
  ctx.fillRect(monX - 3, monY - 2, 6, 3);

  // キーボード
  drawIsoBox(pos.x - 16, pos.y + 2, 9, 5, 2, "#e8e4da", "#c9c3b3", "#d8d2c0");
}

function drawProp(prop) {
  const pos = isoPos(prop.d, prop.p);
  if (prop.kind === "plant") {
    drawIsoBox(pos.x, pos.y, 12, 7, 12, "#8a5a34", "#5a3a20", "#6f4527");
    ctx.fillStyle = "#2f8f4e";
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - 34, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3aa655";
    ctx.beginPath();
    ctx.ellipse(pos.x - 8, pos.y - 40, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === "bookshelf") {
    drawIsoBox(pos.x, pos.y, 24, 12, 46, "#6b4a2c", "#3f2b18", "#57391f");
    ["#c0392b", "#4fd6be", "#f7d51d", "#2e6da4"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(pos.x - 16 + i * 8, pos.y - 60, 5, 14);
    });
  } else if (prop.kind === "vending") {
    drawIsoBox(pos.x, pos.y, 16, 9, 40, "#2e6da4", "#1c3f5e", "#255580");
    ctx.fillStyle = "#dff3ff";
    ctx.fillRect(pos.x - 8, pos.y - 46, 16, 20);
    ["#f7d51d", "#e07bb0", "#4fd6be"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(pos.x - 6 + i * 5, pos.y - 20, 3, 3);
    });
  }
}

// --------------------------------------------------------------------------
// ドット絵スプライト定義
// 半身分（外側→中心）9列 x 19行のテンプレートを左右反転して 18列の
// 対称なキャラクターを作る、昔ながらのチビキャラ風ピクセルアート。
// トークン: .=透明 h=髪 s=肌 e=目 b=シャツ B=シャツ影 l=ズボン L=ズボン影 f=靴
// --------------------------------------------------------------------------
const SPRITE_PX = 3;
const HALF_TEMPLATE = [
  "......hhh", // 0  髪（頭頂）
  "....hhhhh", // 1  髪
  "...hhhhhh", // 2  髪
  "..hhsssss", // 3  生え際・額
  "..hhssess", // 4  目
  "..sssssss", // 5  頬
  "...ssssss", // 6  あご
  "....sssss", // 7  あご先
  ".BBbbbbbb", // 8  肩
  ".BBbbbbbb", // 9  肩
  "..Bbbbbbb", // 10 二の腕
  "..sbbbbbb", // 11 手
  "..bbbbbbb", // 12 腰
  "..BBBBBBB", // 13 ベルト
  "...llll..", // 14 脚
  "...LLLL..", // 15 脚（影）
  "...llll..", // 16 脚
  "...ffff..", // 17 靴
  "...ffff..", // 18 靴
];
const SPRITE_ROWS = HALF_TEMPLATE.length;
const SPRITE_COLS = HALF_TEMPLATE[0].length * 2;

function shade(hex, amt) {
  const num = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((num >> 16) + amt);
  const g = clamp(((num >> 8) & 0xff) + amt);
  const b = clamp((num & 0xff) + amt);
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function tokenColor(token, p) {
  switch (token) {
    case "h": return p.hair;
    case "s": return p.skin;
    case "e": return "#1a1a2e";
    case "b": return p.shirt;
    case "B": return shade(p.shirt, -35);
    case "l": return p.pants;
    case "L": return shade(p.pants, -25);
    case "f": return "#161616";
    case "a": return "#1a1a1a";
    case "t": return p.accent;
    case "d": return "#1a1a1a";
    case "c": return "#d9d2c0";
    default: return null;
  }
}

function buildGrid(def) {
  const grid = HALF_TEMPLATE.map((row) => {
    const half = row.split("");
    return half.concat(half.slice().reverse());
  });
  if (def.hasGlasses) {
    for (const c of [7, 8, 9, 10]) grid[3][c] = "a";
  }
  if (def.hasTie) {
    for (const r of [9, 10, 11]) for (const c of [8, 9]) grid[r][c] = "t";
  }
  if (def.hasHeadset) {
    for (const r of [4, 5]) for (const c of [0, 17]) grid[r][c] = "d";
  }
  if (def.hasClipboard) {
    for (const r of [10, 11]) for (const c of [16, 17]) grid[r][c] = "c";
  }
  return grid;
}

function drawChar(id, timeMs) {
  const def = CHARACTERS[id];
  const cs = state.charState[id];
  const p = def.palette;
  if (!def.__grid) def.__grid = buildGrid(def);
  const grid = def.__grid;

  let bob = Math.sin(timeMs / 400 + def.x) * 2;
  let bubbleText = null;
  let bubbleClass = "";

  if (cs.mode === "working") {
    bob += Math.sin(timeMs / 90) * 3;
  } else if (cs.mode === "thinking") {
    bubbleText = "…";
    bubbleClass = "thinking";
  } else if (cs.mode === "happy") {
    bob -= Math.abs(Math.sin(timeMs / 150)) * 8;
  } else if (cs.mode === "error") {
    bubbleText = "!";
    bubbleClass = "error";
  }

  const cx = def.x;
  const groundY = def.y;
  const w = SPRITE_COLS * SPRITE_PX;
  const h = SPRITE_ROWS * SPRITE_PX;
  const left = cx - w / 2;
  const topY = groundY - h + bob;

  ctx.save();
  for (let r = 0; r < SPRITE_ROWS; r++) {
    for (let c = 0; c < SPRITE_COLS; c++) {
      const token = grid[r][c];
      if (token === ".") continue;
      const color = tokenColor(token, p);
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(left + c * SPRITE_PX, topY + r * SPRITE_PX, SPRITE_PX, SPRITE_PX);
    }
  }
  ctx.restore();

  return { bubbleText, bubbleClass, cx, topY };
}

function drawScene(timeMs) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 壁
  ctx.fillStyle = "#cfe0ee";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#bcd2e6";
  ctx.fillRect(0, 0, canvas.width, ISO.originY + 4);
  // 窓
  ctx.fillStyle = "#eef7ff";
  ctx.fillRect(40, 18, 70, 40);
  ctx.fillRect(780, 18, 70, 40);
  ctx.strokeStyle = "#9fb9d1";
  ctx.strokeRect(40, 18, 70, 40);
  ctx.strokeRect(780, 18, 70, 40);
  ctx.beginPath();
  ctx.moveTo(75, 18); ctx.lineTo(75, 58); ctx.moveTo(815, 18); ctx.lineTo(815, 58);
  ctx.stroke();

  // 床タイル（市松模様）
  for (let gx = 0; gx <= 9; gx++) {
    for (let gy = 0; gy <= 8; gy++) {
      const color = (gx + gy) % 2 === 0 ? "#e7ddc8" : "#ddd2b8";
      drawFloorTile(gx, gy, color);
    }
  }

  // 完了棚
  const donePos = isoPos(1, 5.5);
  drawIsoBox(donePos.x, donePos.y, 26, 13, 34, "#6b5a3f", "#453a28", "#584a34");
  ctx.fillStyle = "#fff8dc";
  ctx.fillRect(donePos.x - 14, donePos.y - 46, 28, 6);
  ctx.fillRect(donePos.x - 14, donePos.y - 36, 28, 6);

  // 奥行き順（d の小さい方から）に、小物とデスク+キャラクターを描画
  const bubbles = [];
  const objects = [
    ...PROPS.map((p) => ({ d: p.d, draw: () => drawProp(p) })),
    ...DESKS.map((cfg) => ({ d: cfg.d, draw: () => drawDeskUnit(cfg, bubbles, timeMs) })),
  ];
  objects.sort((a, b) => a.d - b.d);
  for (const obj of objects) obj.draw();

  syncOverlayBubbles(bubbles);
}

function loop(t) {
  drawScene(t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// --------------------------------------------------------------------------
// オーバーレイ（DOM）: 吹き出し・デスク名・タスクカード
// --------------------------------------------------------------------------
const overlay = document.getElementById("overlay");
const scaleRef = () => canvas.getBoundingClientRect().width / canvas.width;

function toCssX(x) { return x; }
function toCssY(y) { return y; }

// デスク名ラベル（一度だけ設置）
for (const id of Object.keys(CHARACTERS)) {
  const def = CHARACTERS[id];
  const label = document.createElement("div");
  label.className = "desk-name";
  label.style.left = toCssX(def.x) + "px";
  label.style.top = toCssY(def.y) + 6 + "px";
  label.textContent = def.name;
  overlay.appendChild(label);
}

let bubbleEls = {};
function syncOverlayBubbles(bubbles) {
  const activeIds = new Set(bubbles.map((b) => b.id));
  for (const id of Object.keys(bubbleEls)) {
    if (!activeIds.has(id)) { bubbleEls[id].remove(); delete bubbleEls[id]; }
  }
  for (const b of bubbles) {
    let el = bubbleEls[b.id];
    if (!el) {
      el = document.createElement("div");
      el.className = "bubble";
      overlay.appendChild(el);
      bubbleEls[b.id] = el;
    }
    el.className = "bubble " + b.bubbleClass;
    el.style.left = toCssX(b.cx) + "px";
    el.style.top = toCssY(b.topY) - 6 + "px";
    el.textContent = b.bubbleText;
  }
}

// タスク吹き出し（一時的なテキスト表示。同一キャラクターの表示中の吹き出しは差し替える）
const statusBubbleEls = {};
function showStatusBubble(id, text, ms = 2200) {
  if (statusBubbleEls[id]) {
    clearTimeout(statusBubbleEls[id].timer);
    statusBubbleEls[id].el.remove();
  }
  const def = CHARACTERS[id];
  const el = document.createElement("div");
  el.className = "bubble";
  el.style.left = toCssX(def.x) + "px";
  el.style.top = (toCssY(def.y) - SPRITE_ROWS * SPRITE_PX - 10) + "px";
  el.textContent = text;
  overlay.appendChild(el);
  const timer = setTimeout(() => { el.remove(); delete statusBubbleEls[id]; }, ms);
  statusBubbleEls[id] = { el, timer };
}

let cardCounter = 0;
function createCard(task) {
  const el = document.createElement("div");
  el.className = "card type-" + task.type;
  el.id = "card-" + (cardCounter++);
  el.style.left = toCssX(LANES.backlog.x) + "px";
  el.style.top = toCssY(LANES.backlog.y) + "px";
  el.innerHTML = `<span class="card-type">${typeLabel(task.type)}</span><div>${escapeHtml(task.title)}</div>`;
  overlay.appendChild(el);
  return el;
}
function moveCard(el, lane) {
  el.style.left = toCssX(lane.x) + "px";
  el.style.top = toCssY(lane.y) + "px";
}
function removeCard(el) {
  el.style.opacity = "0";
  setTimeout(() => el.remove(), 900);
}
function typeLabel(t) {
  return { engineering: "実装", design: "デザイン", qa: "QA", general: "対応" }[t] || "対応";
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function setMode(id, mode) {
  state.charState[id] = { mode, since: performance.now() };
}

// --------------------------------------------------------------------------
// ログ
// --------------------------------------------------------------------------
const logEl = document.getElementById("log");
function log(text, cls = "") {
  const line = document.createElement("div");
  line.className = "log-line " + cls;
  const ts = new Date().toLocaleTimeString("ja-JP", { hour12: false });
  line.innerHTML = `<span class="ts">[${ts}]</span>${escapeHtml(text)}`;
  logEl.appendChild(line);
  logEl.scrollTop = logEl.scrollHeight;
}

// --------------------------------------------------------------------------
// Claude API 呼び出し
// --------------------------------------------------------------------------
function getApiKey() {
  return document.getElementById("apiKey").value.trim();
}
function getModel() {
  return document.getElementById("model").value;
}

async function callClaude(system, userPrompt, maxTokens = 700) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("APIキーが入力されていません。");

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: getModel(),
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!res.ok) {
    let detail = "";
    try { detail = (await res.json()).error?.message || ""; } catch (_) { /* noop */ }
    throw new Error(`API エラー (${res.status}) ${detail}`);
  }
  const data = await res.json();
  return (data.content || []).map((b) => b.text || "").join("").trim();
}

function extractJson(text) {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("JSON配列が見つかりませんでした");
  return JSON.parse(match[0]);
}

// --------------------------------------------------------------------------
// オーケストレーション（組織の作業工程）
// --------------------------------------------------------------------------
function workerForType(type) {
  if (type === "design") return "des";
  if (type === "engineering") return "eng";
  return "pm"; // general / qa(生成側) は PM が担当し、最終的に QA desk がレビュー
}
function deskKindLane(id) {
  return { eng: LANES.eng, des: LANES.des, pm: LANES.pmwork }[id];
}

// QA は単一担当なので直列化するロック
let qaLock = Promise.resolve();
function withQaLock(fn) {
  const result = qaLock.then(fn, fn);
  qaLock = result.catch(() => {});
  return result;
}

async function processWorkerQueue(deskId, tasks, topic, myGeneration) {
  for (const task of tasks) {
    if (myGeneration !== state.generation) return;
    const lane = deskKindLane(deskId);
    moveCard(task.el, lane);
    setMode(deskId, "working");
    log(`${CHARACTERS[deskId].name}: 「${task.title}」に着手しました`);
    showStatusBubble(deskId, `${task.title} に着手`);

    let output;
    try {
      output = await callClaude(
        workerSystemPrompt(deskId),
        buildWorkPrompt(topic, task)
      );
    } catch (e) {
      setMode(deskId, "error");
      log(`${CHARACTERS[deskId].name}: エラー — ${e.message}`, "err");
      showStatusBubble(deskId, "エラーが発生しました");
      task.output = `(エラーのため生成できませんでした: ${e.message})`;
      setMode(deskId, "idle");
      continue;
    }
    if (myGeneration !== state.generation) return;
    task.output = output;
    setMode(deskId, "idle");
    log(`${CHARACTERS[deskId].name}: 「${task.title}」完了 → ${truncate(output, 60)}`, "ok");

    // QA レビュー（直列）
    await withQaLock(() => reviewTask(deskId, task, topic, myGeneration));
    if (myGeneration !== state.generation) return;
  }
}

async function reviewTask(fromDeskId, task, topic, myGeneration) {
  if (myGeneration !== state.generation) return;
  moveCard(task.el, LANES.qa);
  setMode("qa", "working");
  log(`QA: 「${task.title}」をレビュー中です`);
  showStatusBubble("qa", `${task.title} をレビュー`);

  let verdict = { verdict: "PASS", comment: "" };
  try {
    const raw = await callClaude(qaSystemPrompt(), buildReviewPrompt(topic, task));
    verdict = parseVerdict(raw);
  } catch (e) {
    log(`QA: レビュー中にエラー — ${e.message}（そのまま完了扱いにします）`, "err");
  }
  if (myGeneration !== state.generation) return;

  if (verdict.verdict === "REVISE" && !task.revised) {
    task.revised = true;
    setMode("qa", "error");
    log(`QA: 差し戻し — ${verdict.comment || "修正が必要です"}`, "err");
    showStatusBubble("qa", "差し戻し: " + truncate(verdict.comment || "要修正", 40));
    setMode("qa", "idle");

    moveCard(task.el, deskKindLane(fromDeskId));
    setMode(fromDeskId, "working");
    showStatusBubble(fromDeskId, "修正対応中");
    try {
      task.output = await callClaude(
        workerSystemPrompt(fromDeskId),
        buildRevisionPrompt(topic, task, verdict.comment)
      );
      log(`${CHARACTERS[fromDeskId].name}: 修正完了 → ${truncate(task.output, 60)}`, "ok");
    } catch (e) {
      log(`${CHARACTERS[fromDeskId].name}: 修正中にエラー — ${e.message}`, "err");
    }
    setMode(fromDeskId, "idle");
    if (myGeneration !== state.generation) return;
    moveCard(task.el, LANES.qa);
    setMode("qa", "working");
  }

  setMode("qa", "idle");
  log(`QA: 「${task.title}」承認 ✔`, "ok");
  moveCard(task.el, LANES.done);
  task.done = true;
}

function parseVerdict(raw) {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const obj = JSON.parse(match[0]);
      return { verdict: (obj.verdict || "PASS").toUpperCase(), comment: obj.comment || "" };
    }
  } catch (_) { /* fallthrough */ }
  return { verdict: /revise|差し戻|要修正/i.test(raw) ? "REVISE" : "PASS", comment: raw.slice(0, 80) };
}

function truncate(s, n) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n) + "…" : s;
}

// --- プロンプト定義 ---------------------------------------------------

function pmBreakdownSystemPrompt() {
  return "あなたは優秀なプロジェクトマネージャーです。依頼されたタスクを、実際に作業する担当者に割り振れる具体的なサブタスクに分解します。出力は必ずJSON配列のみで、説明文やコードブロックの記号は付けないでください。";
}
function buildBreakdownPrompt(topic) {
  return `依頼: 「${topic}」

このタスクを3〜5個のサブタスクに分解してください。各要素は次の形式のオブジェクトにしてください:
{"type": "engineering" | "design" | "qa" | "general", "title": "20字以内の短いタイトル"}

JSON配列のみを出力してください（前後の説明文は不要）。`;
}

function workerSystemPrompt(deskId) {
  const map = {
    eng: "あなたは経験豊富なソフトウェアエンジニアです。与えられたサブタスクに対して、実装方針・コード例・技術的なポイントを簡潔にまとめます。",
    des: "あなたはプロのUI/UXデザイナーです。与えられたサブタスクに対して、デザインの方向性・配色・レイアウトの要点を簡潔にまとめます。",
    pm: "あなたは有能なプロジェクトマネージャーです。与えられたサブタスクに対して、対応方針や結論を簡潔にまとめます。",
  };
  return map[deskId] || map.pm;
}
function buildWorkPrompt(topic, task) {
  return `全体の依頼: 「${topic}」
担当するサブタスク: 「${task.title}」

このサブタスクの成果物を、日本語で200字程度で簡潔に出力してください。前置きや挨拶は不要です。`;
}
function buildRevisionPrompt(topic, task, comment) {
  return `全体の依頼: 「${topic}」
担当するサブタスク: 「${task.title}」
これまでの成果物: ${task.output}

QAからの指摘: 「${comment}」

指摘を踏まえて成果物を修正し、日本語で200字程度で出力してください。前置きは不要です。`;
}

function qaSystemPrompt() {
  return "あなたは品質保証(QA)の専門家です。提出された成果物を厳しくも公正にレビューします。出力は必ずJSONオブジェクトのみで、説明文は付けないでください。";
}
function buildReviewPrompt(topic, task) {
  return `全体の依頼: 「${topic}」
サブタスク: 「${task.title}」
成果物: ${task.output}

この成果物をレビューし、次の形式のJSONのみを出力してください:
{"verdict": "PASS" または "REVISE", "comment": "40字以内の一言コメント"}

明らかに不十分な場合のみ REVISE としてください。`;
}

function ceoSummarySystemPrompt() {
  return "あなたは会社の社長です。チームからの報告を受けて、依頼者向けに簡潔で前向きな完了報告をまとめます。";
}
function buildSummaryPrompt(topic, tasks) {
  const bullets = tasks.map((t) => `- [${typeLabel(t.type)}] ${t.title}: ${t.output}`).join("\n");
  return `依頼: 「${topic}」

チームからの成果:
${bullets}

これらを踏まえて、依頼者向けの完了報告を日本語で300字程度でまとめてください。`;
}

// --------------------------------------------------------------------------
// 実行フロー
// --------------------------------------------------------------------------
async function runOrganization(topic) {
  const myGeneration = ++state.generation;
  state.running = true;
  setButtonsRunning(true);
  document.getElementById("reportPanel").classList.add("hidden");

  log(`社長: 「${topic}」を進めてください`);
  setMode("ceo", "working");
  await sleep(600);
  setMode("ceo", "idle");

  setMode("pm", "thinking");
  showStatusBubble("pm", "タスクを分解中…", 4000);
  let subtasks;
  try {
    const raw = await callClaude(pmBreakdownSystemPrompt(), buildBreakdownPrompt(topic));
    subtasks = extractJson(raw).map((t, i) => ({
      id: i,
      type: ["engineering", "design", "qa", "general"].includes(t.type) ? t.type : "general",
      title: String(t.title || `サブタスク${i + 1}`).slice(0, 40),
      output: "",
      done: false,
      revised: false,
    }));
  } catch (e) {
    setMode("pm", "error");
    log(`PM: タスク分解に失敗しました — ${e.message}`, "err");
    showStatusBubble("pm", "分解に失敗しました");
    setMode("pm", "idle");
    setButtonsRunning(false);
    state.running = false;
    return;
  }
  if (myGeneration !== state.generation) return;
  setMode("pm", "idle");
  log(`PM: ${subtasks.length}件のサブタスクに分解しました`, "ok");

  for (const t of subtasks) {
    t.el = createCard(t);
  }
  await sleep(500);

  const groups = { eng: [], des: [], pm: [] };
  for (const t of subtasks) groups[workerForType(t.type)].push(t);

  await Promise.all([
    processWorkerQueue("eng", groups.eng, topic, myGeneration),
    processWorkerQueue("des", groups.des, topic, myGeneration),
    processWorkerQueue("pm", groups.pm, topic, myGeneration),
  ]);
  if (myGeneration !== state.generation) return;

  setMode("ceo", "thinking");
  showStatusBubble("ceo", "報告をまとめています…", 4000);
  let summary = "";
  try {
    summary = await callClaude(ceoSummarySystemPrompt(), buildSummaryPrompt(topic, subtasks));
  } catch (e) {
    summary = `(報告の生成に失敗しました: ${e.message})`;
  }
  if (myGeneration !== state.generation) return;

  for (const t of subtasks) removeCard(t.el);

  for (const id of Object.keys(CHARACTERS)) setMode(id, "happy");
  log("社長: 全員お疲れ様でした！完了報告をまとめました 🎉", "ok");
  document.getElementById("reportBody").textContent = summary;
  document.getElementById("reportPanel").classList.remove("hidden");
  document.getElementById("reportPanel").scrollIntoView({ behavior: "smooth", block: "nearest" });

  setTimeout(() => {
    if (myGeneration !== state.generation) return;
    for (const id of Object.keys(CHARACTERS)) setMode(id, "idle");
  }, 1500);

  state.running = false;
  setButtonsRunning(false);
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function setButtonsRunning(running) {
  document.getElementById("startBtn").disabled = running;
  document.getElementById("startBtn").textContent = running ? "⏳ 作業中…" : "🚀 組織に依頼する";
}

function resetAll() {
  state.generation++;
  state.running = false;
  overlay.querySelectorAll(".card, .bubble").forEach((el) => el.remove());
  bubbleEls = {};
  for (const id of Object.keys(statusBubbleEls)) {
    clearTimeout(statusBubbleEls[id].timer);
    delete statusBubbleEls[id];
  }
  for (const id of Object.keys(CHARACTERS)) setMode(id, "idle");
  logEl.innerHTML = "";
  document.getElementById("reportPanel").classList.add("hidden");
  setButtonsRunning(false);
  log("リセットしました。新しいタスクを依頼できます。");
}

// --------------------------------------------------------------------------
// UI 配線
// --------------------------------------------------------------------------
document.getElementById("settingsToggle").addEventListener("click", () => {
  const body = document.getElementById("settingsBody");
  const open = !body.classList.contains("hidden");
  body.classList.toggle("hidden", open);
  document.getElementById("settingsToggle").textContent = "⚙ 設定 " + (open ? "▸" : "▾");
});

document.getElementById("sampleBtn").addEventListener("click", () => {
  document.getElementById("taskInput").value = "新商品のランディングページを作る";
});

document.getElementById("resetBtn").addEventListener("click", resetAll);

document.getElementById("startBtn").addEventListener("click", () => {
  const topic = document.getElementById("taskInput").value.trim();
  if (!topic) { alert("依頼したいタスクを入力してください。"); return; }
  if (!getApiKey()) { alert("Anthropic APIキーを設定してください。"); return; }
  if (state.running) return;
  if (document.getElementById("saveKey").checked) {
    localStorage.setItem(STORAGE_KEY, getApiKey());
  }
  runOrganization(topic);
});

// 保存済みAPIキーの復元
(function restoreKey() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      document.getElementById("apiKey").value = saved;
      document.getElementById("saveKey").checked = true;
    }
  } catch (_) { /* localStorage無効環境では無視 */ }
})();

log("準備完了。APIキーを設定してタスクを依頼してください。");
