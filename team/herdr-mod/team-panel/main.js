// Team panel: the multi-agent development team, live, in Herdr's right-hand panel.
// Layout: title and Live; overview, messages, members and a
// tree relationship graph with a replay bar: rounded-rectangle member cards arranged in a
// tree under the PM, animated connection ports with breathing/ripple rings, smooth curved
// connector lines, and comet-trail flight animations whenever members send messages.
// Each workspace maps to an hc shared document mirrored atomically to
// ~/.config/herdr-team/workspaces/<id>.json. Local Spaces are watched natively
// with watchFolder + readTextFile (zero persistent Python subprocesses); active
// remote Spaces poll their remote mirror every ~2s.

import { View, div, image, svg, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex, Slider, SliderTrack, SliderIndicator, SliderThumb, SliderState } from "gpui-base";
import { exec, appHome, home, spaces, terminals, theme, run, checking, watchFolder, readTextFile, window as hostWindow, props as hostProps } from "herdr";

const VENDOR = { codex: "#10A37F", agy: "#4285F4", pi: "#A855F7" };
const VENDOR_NAME = { codex: "Codex", agy: "Antigravity", pi: "Pi" };
const PROGRAM = { codex: "codex", agy: "antigravity", pi: "pi" };
const LEAD = "pm";
const ROLE = {
  pm: "项目协调",
  senior: "技术负责人",
  engineer: "全栈工程师",
  designer: "产品设计",
  visual: "视觉设计",
  reviewer: "代码审查",
  qa: "测试验收",
  architect: "架构师",
};
const ROLE_ORDER = ["senior", "engineer", "designer", "visual", "reviewer", "qa", "architect"];
const STATE = { working: "工作中", blocked: "待审批", done: "完成", idle: "待命", killed: "已退出", gone: "已离线", live: "在线" };

const GREEN = "#5E8F3F", GREEN_FILL = "#EEF4E7", GREEN_DARK_FILL = "#18281D";
const BLUE = "#3D7BD9";
const AMBER = "#D2961B", AMBER_FILL = "#FFF6E3", AMBER_DARK_FILL = "#2D2312";
const GREY = "#C8CDD4", LIVE = "#3FA34D";
const FLIGHT_MS = 950;    // comet packet flight duration
const ARRIVAL_MS = 600;   // destination port arrival ripple duration
const FRESH_MS = 12000;   // how long the newest post's highlighted route stays up when live
const CARD_RADIUS = 12;

// ---- geometry, curves & polyline sampling ----

function makeNode(left, top, w, h, row, col) {
  const x = left + w / 2;
  const y = top + h / 2;
  return {
    x, y, w, h,
    left, top, right: left + w, bottom: top + h,
    row, col,
    topPort: [x, top],
    bottomPort: [x, top + h],
    leftPort: [left, y],
    rightPort: [left + w, y],
  };
}

function treeLayout(width, childCount) {
  const count = Math.max(1, childCount);
  const canvasW = Math.min(540, Math.max(280, Math.round(width - 28)));
  const padLeft = 10;
  const trunkX = padLeft + 14;
  const branchGap = 24;
  const rightLane = 64;
  const rootW = Math.max(200, canvasW - padLeft - rightLane);
  const rootH = 62;
  const root = makeNode(padLeft, 10, rootW, rootH, 0, 0);
  root.trunkOut = [trunkX, root.bottom];

  const childLeft = trunkX + branchGap;
  const childW = Math.max(176, (padLeft + rootW) - childLeft);
  const childH = 62;
  const rootGapY = 18;
  const gapY = 12;
  const slots = [];
  for (let i = 0; i < count; i++) {
    const top = root.bottom + rootGapY + i * (childH + gapY);
    slots.push(makeNode(childLeft, top, childW, childH, i + 1, 0));
  }
  const last = slots[slots.length - 1];
  return {
    mode: "left-trunk",
    trunkX,
    rightLane,
    w: canvasW,
    h: Math.round(last.bottom + 18),
    root,
    slots,
    rows: count,
  };
}

function sampleCubic(p0, p1, p2, p3, steps = 32) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
}

// Convert orthogonal or multi-segment waypoints into a smoothly rounded polyline.
function sampleRoundedPolyline(raw, radius = 9, arcSteps = 6) {
  const waypoints = [];
  for (const pt of raw) {
    const prev = waypoints[waypoints.length - 1];
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 0.5) waypoints.push(pt);
  }
  if (waypoints.length <= 2) return waypoints;
  const pts = [waypoints[0]];
  for (let i = 1; i < waypoints.length - 1; i++) {
    const a = waypoints[i - 1], b = waypoints[i], c = waypoints[i + 1];
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (d1 < 0.5 || d2 < 0.5) continue;
    const u1x = (a[0] - b[0]) / d1, u1y = (a[1] - b[1]) / d1;
    const u2x = (c[0] - b[0]) / d2, u2y = (c[1] - b[1]) / d2;
    // Skip rounding if collinear
    if (Math.abs(u1x * u2y - u1y * u2x) < 0.01) {
      pts.push(b);
      continue;
    }
    const r = Math.min(radius, d1 * 0.45, d2 * 0.45);
    const pStart = [b[0] + u1x * r, b[1] + u1y * r];
    const pEnd = [b[0] + u2x * r, b[1] + u2y * r];
    pts.push(pStart);
    for (let s = 1; s <= arcSteps; s++) {
      const t = s / arcSteps, u = 1 - t;
      pts.push([
        u * u * pStart[0] + 2 * u * t * b[0] + t * t * pEnd[0],
        u * u * pStart[1] + 2 * u * t * b[1] + t * t * pEnd[1],
      ]);
    }
  }
  pts.push(waypoints[waypoints.length - 1]);
  return pts;
}

function measurePolyline(pts) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum.push(total);
  }
  return { cum, total: Math.max(0.001, total) };
}

function pointAt(pts, cum, total, t) {
  const target = Math.max(0, Math.min(1, t)) * total;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < target) i++;
  const a = pts[i - 1], b = pts[i];
  const segLen = Math.max(0.001, cum[i] - cum[i - 1]);
  const f = Math.max(0, Math.min(1, (target - cum[i - 1]) / segLen));
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * f, y: a[1] + dy * f, ux: dx / d, uy: dy / d };
}

function slicePolyline(pts, cum, total, t0, t1) {
  const a = Math.max(0, Math.min(1, t0));
  const b = Math.max(a, Math.min(1, t1));
  if (b - a < 0.0005) return [];
  const d0 = a * total, d1 = b * total;
  const out = [];
  const start = pointAt(pts, cum, total, a);
  out.push([start.x, start.y]);
  for (let i = 1; i < pts.length - 1; i++) {
    if (cum[i] > d0 && cum[i] < d1) out.push(pts[i]);
  }
  const end = pointAt(pts, cum, total, b);
  out.push([end.x, end.y]);
  return out;
}

function treeRoute(layout, childNode) {
  const start = layout.root.trunkOut;
  const end = childNode.leftPort;
  const pts = sampleRoundedPolyline([start, [layout.trunkX, childNode.y], end], 10);
  return { pts, fromPort: start, toPort: end, isPeer: false };
}

function messageRoute(layout, fromKey, toKey, nodeMap) {
  const a = nodeMap[fromKey], b = nodeMap[toKey];
  if (!a || !b) return null;
  if (fromKey === LEAD) return treeRoute(layout, b);
  if (toKey === LEAD) {
    const r = treeRoute(layout, a);
    return { pts: [...r.pts].reverse(), fromPort: r.toPort, toPort: r.fromPort, isPeer: false };
  }
  // Peer-to-peer communication routed along the dedicated right lane, layered by row span
  const p0 = a.rightPort, p3 = b.rightPort;
  const rowSpan = Math.abs(a.row - b.row);
  const bow = Math.min(layout.rightLane - 10, 22 + Math.max(0, rowSpan - 1) * 14);
  const pts = sampleCubic(p0, [p0[0] + bow, p0[1]], [p3[0] + bow, p3[1]], p3, 36);
  return { pts, fromPort: p0, toPort: p3, isPeer: true };
}

function polylinePath(pts, width, dash) {
  if (!pts || pts.length < 2) return null;
  let b = PathBuilder.stroke(width);
  if (dash) b = b.dash_array(dash);
  b = b.move_to(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) b = b.line_to(pts[i][0], pts[i][1]);
  return b.build();
}

function roundedRectStrokePath(w, h, r, inset, stroke, dash) {
  const x = inset, y = inset;
  const rw = Math.max(2, w - inset * 2);
  const rh = Math.max(2, h - inset * 2);
  const rad = Math.min(r, rw / 2, rh / 2);
  let b = PathBuilder.stroke(stroke);
  if (dash) b = b.dash_array(dash);
  return b
    .move_to(x + rad, y)
    .line_to(x + rw - rad, y)
    .curve_to(x + rw, y + rad, x + rw, y)
    .line_to(x + rw, y + rh - rad)
    .curve_to(x + rw - rad, y + rh, x + rw, y + rh)
    .line_to(x + rad, y + rh)
    .curve_to(x, y + rh - rad, x, y + rh)
    .line_to(x, y + rad)
    .curve_to(x + rad, y, x, y)
    .close()
    .build();
}

const paint = (path, color, alpha = 1) =>
  window.paint_path(path, alpha < 1 ? Background.solid(color).opacity(alpha) : Background.solid(color))
    .absolute().top(0).left(0).size_full();

// ---- board helpers ----

const clock = (at) => (at ?? "").slice(11, 16);
const ms = (at) => (at ? Date.parse(at) : NaN);
const strip = (text) => text.replace(/^(@[a-z0-9_-]+[\s,，、]*)+/, "");
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const closedRun = (posts) => posts.some((p) => p.from === LEAD && p.done);
const roleOf = (members, n) => ROLE[members[n]?.role ?? n] ?? n;
const named = (p, members) => (p.to?.length ? p.to : Object.keys(members).filter((n) => n !== p.from));

function isDarkHex(hex) {
  if (typeof hex !== "string" || !hex.startsWith("#")) return false;
  const h = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  if (h.length < 7) return false;
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return Number.isFinite(r + g + b) && (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}

function span(a, b) {
  const s = Math.max(0, Math.round((b - a) / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} 小时 ${m % 60} 分钟` : `${m} 分 ${s % 60} 秒`;
}

function ordered(members) {
  const rank = (n) => { const i = ROLE_ORDER.indexOf(members[n]?.role ?? n); return i < 0 ? 99 : i; };
  return Object.keys(members).filter((n) => n !== LEAD).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

// Tasks: every post the PM addresses to a member (other than its closing post) is a
// task for them; a later [done] from that member settles every task it was given before,
// and the PM's own [done] closes the run and settles whatever is still open (members
// often answer a small fix without marking it [done]).
function progress(members, posts) {
  const p = {};
  for (const n of Object.keys(members)) p[n] = { given: 0, settled: 0, open: 0, posts: 0 };
  for (const post of posts) {
    if (p[post.from]) p[post.from].posts++;
    if (post.from === LEAD && post.done) {
      for (const n of Object.keys(p)) { p[n].settled += p[n].open; p[n].open = 0; }
    } else if (post.from === LEAD) {
      for (const n of post.to ?? []) if (p[n] && n !== LEAD) { p[n].given++; p[n].open++; }
    } else if (post.done && p[post.from]) {
      p[post.from].settled += p[post.from].open;
      p[post.from].open = 0;
    }
  }
  return p;
}

const shortWorkspaceId = (id) => {
  const s = String(id ?? "");
  return /^sp[0-9a-f]{8,}$/i.test(s) ? s.slice(2, 8) : s.slice(0, 8);
};
const safeWorkspaceId = (id) => String(id ?? "").replace(/[^A-Za-z0-9._-]/g, "_");
const stripMachinePrefix = (id, machine) =>
  (machine && typeof id === "string" && id.startsWith(`${machine}/`)) ? id.slice(machine.length + 1) : (id ?? "");
const qualifyTerminal = (addr, machine) => {
  if (!addr) return null;
  if (!machine || addr.includes("/")) return addr;
  return `${machine}/${addr}`;
};
const fileStem = (p) => {
  const s = String(p ?? "");
  const slash = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
  const name = slash >= 0 ? s.slice(slash + 1) : s;
  return name.endsWith(".json") ? name.slice(0, -5) : "";
};

function resolveTargetSpace(pinnedWorkspace) {
  if (pinnedWorkspace) {
    return {
      key: `ws:${pinnedWorkspace}`,
      localSpaceId: pinnedWorkspace,
      machine: null,
      cwd: null,
      label: pinnedWorkspace,
      branch: null,
      duplicateCount: 1,
      duplicateOrdinal: 0,
      distinctBranch: null,
    };
  }
  const all = spaces();
  const sp = all.find((s) => s.active) ?? all[0] ?? null;
  if (!sp) return null;
  const machine = sp.machine ?? null;
  const localSpaceId = stripMachinePrefix(sp.id, machine);
  const label = sp.name || localSpaceId;
  const sameName = all.filter((s) => (s.machine ?? null) === machine && (s.name || stripMachinePrefix(s.id, s.machine ?? null)) === label);
  const duplicateCount = sameName.length;
  const duplicateOrdinal = duplicateCount > 1 ? sameName.findIndex((s) => s.id === sp.id) + 1 : 0;
  const distinctBranch = duplicateCount > 1 && sp.branch && sameName.some((s) => s.id !== sp.id && s.branch !== sp.branch)
    ? sp.branch
    : null;
  return {
    key: sp.id,
    localSpaceId,
    machine,
    cwd: sp.folder || null,
    label,
    branch: sp.branch || null,
    duplicateCount,
    duplicateOrdinal,
    distinctBranch,
  };
}

export default class TeamPanel extends View {
  init(given, cx) {
    const props = { ...(hostProps() ?? {}), ...(given ?? {}) };
    const bundled = `${appHome()}/mods/team-panel/team/team`;
    this.teamCandidates = [...new Set([props.team, bundled, "team"].filter(Boolean))];
    this.team = this.teamCandidates[0];
    this.teamResolved = false;
    this.pinnedWorkspace = typeof props.workspace === "string" && props.workspace.trim() ? props.workspace.trim() : null;
    this.workspacesDir = `${home()}/.config/herdr-team/workspaces`;
    this.slots = new Map();
    this.activeKey = null;
    this.remoteHomes = new Map();
    this.folderWatch = null;
    this.closed = false;
    this.tab = props.tab ?? "graph";
    this.mode = "graph";     // graph | mentions
    this.initialCursor = Number.isInteger(props.cursor) ? props.cursor : null;
    this.pacing = "even";    // even | real
    this.speed = 1;
    this.icons = {};         // agent -> program icon, remembered from a live terminal
    this.width = 480;
    this.copiedWs = null;
    this.copyTimer = null;

    if (checking()) return;

    this.startLocalWatch(cx);
    this.syncActiveSpace(cx);

    // Unified tick: drives active-slot replay playback, gentle port/route animations
    // on the graph tab, ~1s live status refreshes, and ~2s remote mirror polls.
    let tickCount = 0;
    cx.timer.every(60, (cx) => {
      if (this.closed || hostWindow()?.visible === false) return;
      tickCount++;
      const slot = this.activeSlot();
      let shouldNotify = false;

      if (slot?.playing) {
        const posts = slot.board?.posts ?? [];
        const at = slot.cursor ?? posts.length;
        if (at >= posts.length) {
          slot.playing = false;
          slot.cursor = null;
          slot.slider?.set_value(posts.length);
          shouldNotify = true;
        } else {
          slot.playWait -= 60 * this.speed;
          if (slot.playWait <= 0) {
            slot.cursor = at + 1;
            slot.slider?.set_value(slot.cursor);
            this.fly(slot, posts[slot.cursor - 1], cx);
            const gap = posts[slot.cursor] && posts[slot.cursor - 1]
              ? (ms(posts[slot.cursor].at) - ms(posts[slot.cursor - 1].at)) / 60
              : 900;
            slot.playWait = this.pacing === "even" ? 1350 : Math.min(4000, Math.max(450, gap || 1350));
            shouldNotify = true;
          }
        }
      }

      if (slot?.machine && tickCount % 33 === 0) {
        this.loadRemoteSlot(slot, cx, { fromPoll: true });
      }

      // Smooth port pulse & residual route glow when viewing the relationship graph
      if (this.tab === "graph" && !slot?.flying) {
        shouldNotify = true;
      } else if (tickCount % 16 === 0) {
        // ~1s refresh for clocks, live terminal states, and approval banner on other tabs
        shouldNotify = true;
      }

      if (shouldNotify) cx.notify();
    });
  }

  close() {
    this.closed = true;
    this.folderWatch?.cancel();
    this.folderWatch = null;
    this.copyTimer?.cancel();
    this.copyTimer = null;
  }

  activeSlot() {
    return this.activeKey ? this.slots.get(this.activeKey) ?? null : null;
  }

  ensureSlot(target) {
    let slot = this.slots.get(target.key);
    if (!slot) {
      slot = {
        key: target.key,
        localSpaceId: target.localSpaceId,
        machine: target.machine,
        cwd: target.cwd,
        label: target.label,
        branch: target.branch ?? null,
        duplicateCount: target.duplicateCount ?? 1,
        duplicateOrdinal: target.duplicateOrdinal ?? 0,
        distinctBranch: target.distinctBranch ?? null,
        board: null,
        error: null,
        version: -1,
        initialized: false,
        loading: false,
        fallbackChecked: false,
        cursor: this.initialCursor,
        playing: false,
        playWait: 0,
        flight: null,
        flying: false,
        slider: null,
        sliderMax: -1,
        lastShownSeq: 0,
      };
      this.initialCursor = null;
      this.slots.set(target.key, slot);
    } else {
      slot.localSpaceId = target.localSpaceId;
      slot.machine = target.machine;
      slot.cwd = target.cwd;
      slot.label = target.label;
      slot.branch = target.branch ?? null;
      slot.duplicateCount = target.duplicateCount ?? 1;
      slot.duplicateOrdinal = target.duplicateOrdinal ?? 0;
      slot.distinctBranch = target.distinctBranch ?? null;
    }
    return slot;
  }

  syncActiveSpace(cx) {
    const target = resolveTargetSpace(this.pinnedWorkspace);
    if (!target) return null;
    const prev = this.activeSlot();
    const slot = this.ensureSlot(target);
    const switched = prev?.key !== slot.key;
    if (switched) {
      if (prev) prev.playing = false;
      this.activeKey = slot.key;
    }
    if (!checking() && !slot.initialized && !slot.loading) {
      if (slot.machine) {
        this.loadRemoteSlot(slot, cx, { fromPoll: false });
      } else {
        this.loadLocalSlot(slot, cx, { allowFallback: true, fromWatch: false });
      }
    }
    return slot;
  }

  applyBoard(slot, data, cx, { allowFly = true } = {}) {
    if (!data || typeof data !== "object") return;
    const incomingVer = Number.isInteger(data.version) ? data.version : -1;
    if (slot.initialized && slot.board && incomingVer >= 0 && slot.version >= 0) {
      if (incomingVer < slot.version) return;
      if (incomingVer === slot.version) return;
    }
    const posts = Array.isArray(data.posts) ? data.posts : [];
    const newLastSeq = posts.length ? (posts[posts.length - 1].seq ?? 0) : 0;
    const shouldFly = allowFly
      && this.activeKey === slot.key
      && slot.initialized
      && slot.cursor == null
      && newLastSeq > slot.lastShownSeq
      && posts.length > 0;

    slot.board = {
      workspace: data.workspace ?? slot.localSpaceId,
      version: incomingVer,
      title: data.title ?? "",
      cwd: data.cwd ?? "",
      members: data.members && typeof data.members === "object" ? data.members : {},
      posts,
    };
    slot.version = incomingVer;
    slot.error = null;
    slot.initialized = true;
    slot.lastShownSeq = newLastSeq;

    if (posts.length === 0) {
      slot.flight = null;
      slot.cursor = null;
      slot.playing = false;
    } else if (slot.cursor != null && slot.cursor > posts.length) {
      slot.cursor = null;
      slot.playing = false;
    }

    this.syncSlider(slot, posts.length);
    if (shouldFly) this.fly(slot, posts[posts.length - 1], cx);
    if (this.activeKey === slot.key) cx.notify();
  }

  clearSlotBoard(slot, cx) {
    slot.board = null;
    slot.error = null;
    slot.version = -1;
    slot.lastShownSeq = 0;
    slot.cursor = null;
    slot.playing = false;
    slot.flight = null;
    slot.initialized = true;
    this.syncSlider(slot, 0);
    if (this.activeKey === slot.key) cx.notify();
  }

  startLocalWatch(cx) {
    cx.spawn(async (cx) => {
      let ensuredDir = false;
      while (!this.closed) {
        try {
          const watch = watchFolder(this.workspacesDir);
          this.folderWatch = watch;
          const paths = await watch;
          if (this.folderWatch === watch) this.folderWatch = null;
          if (this.closed) break;
          if (paths && paths.length) this.handleWatchPaths(paths, cx);
        } catch {
          this.folderWatch = null;
          if (this.closed) break;
          if (!ensuredDir) {
            ensuredDir = true;
            await exec("mkdir", ["-p", this.workspacesDir], { timeout: 5000 }).catch(() => {});
          } else {
            await cx.sleep(2000);
          }
        }
      }
    });
  }

  handleWatchPaths(paths, cx) {
    const rootNorm = this.workspacesDir.replace(/\/+$/, "");
    let refreshAll = false;
    const changed = new Set();
    for (const raw of paths) {
      const p = String(raw ?? "").replace(/\/+$/, "");
      if (!p) continue;
      if (p === rootNorm) {
        refreshAll = true;
        break;
      }
      if (!p.endsWith(".json")) continue;
      const stem = fileStem(p);
      if (stem) changed.add(stem);
    }
    for (const slot of this.slots.values()) {
      if (slot.machine) continue;
      if (refreshAll || changed.has(safeWorkspaceId(slot.localSpaceId))) {
        this.loadLocalSlot(slot, cx, { allowFallback: false, fromWatch: true });
      }
    }
  }

  loadLocalSlot(slot, cx, { allowFallback = false, fromWatch = false } = {}) {
    if (slot.loading && !fromWatch) return;
    slot.loading = true;
    const mirrorPath = `${this.workspacesDir}/${safeWorkspaceId(slot.localSpaceId)}.json`;
    cx.spawn(async (cx) => {
      try {
        const text = await readTextFile(mirrorPath).catch(() => null);
        if (this.closed) return;
        if (text) {
          try {
            const parsed = JSON.parse(text);
            this.applyBoard(slot, parsed, cx, { allowFly: fromWatch });
            return;
          } catch {
            // Transient or corrupted mirror; ignore and wait for next atomic write.
          }
        }
        if (fromWatch && text === null) {
          this.clearSlotBoard(slot, cx);
          return;
        }
        if (allowFallback && !slot.fallbackChecked) {
          slot.fallbackChecked = true;
          try {
            const r = await this.readBoardViaCli(slot.localSpaceId);
            if (this.closed) return;
            if (r.code === 0) {
              const parsed = JSON.parse(r.stdout);
              if (parsed && (parsed.version > 0 || (parsed.posts?.length ?? 0) > 0 || Object.keys(parsed.members ?? {}).length > 0)) {
                this.applyBoard(slot, parsed, cx, { allowFly: false });
              } else {
                slot.error = null;
                slot.initialized = true;
                if (this.activeKey === slot.key) cx.notify();
              }
            } else {
              slot.error = (r.stderr || r.stdout).trim().slice(0, 300) || null;
              slot.initialized = true;
              if (this.activeKey === slot.key) cx.notify();
            }
          } catch (e) {
            slot.error = String(e.message ?? e).slice(0, 300);
            slot.initialized = true;
            if (this.activeKey === slot.key) cx.notify();
          }
          return;
        }
        if (!slot.initialized) {
          slot.initialized = true;
          if (this.activeKey === slot.key) cx.notify();
        }
      } finally {
        slot.loading = false;
      }
    });
  }

  async resolveRemoteHome(machine) {
    if (this.remoteHomes.has(machine)) return this.remoteHomes.get(machine);
    const r = await exec("sh", ["-lc", 'printf %s "$HOME"'], { on: machine, timeout: 10000 });
    const dir = r.code === 0 ? r.stdout.trim() : "";
    if (dir) {
      this.remoteHomes.set(machine, dir);
      return dir;
    }
    throw new Error(`无法获取远端机器 ${machine} 的 HOME 目录`);
  }

  loadRemoteSlot(slot, cx, { fromPoll = false } = {}) {
    if (slot.loading || !slot.machine) return;
    slot.loading = true;
    const machine = slot.machine;
    const wsFile = `${safeWorkspaceId(slot.localSpaceId)}.json`;
    cx.spawn(async (cx) => {
      try {
        const remoteHome = await this.resolveRemoteHome(machine);
        if (this.closed) return;
        const path = `${remoteHome.replace(/\/+$/, "")}/.config/herdr-team/workspaces/${wsFile}`;
        const text = await readTextFile(path, { on: machine }).catch(() => null);
        if (this.closed) return;
        if (text) {
          try {
            const parsed = JSON.parse(text);
            this.applyBoard(slot, parsed, cx, { allowFly: fromPoll });
            return;
          } catch {
            // Wait for next poll.
          }
        } else if (fromPoll && slot.board) {
          this.clearSlotBoard(slot, cx);
          return;
        }
        slot.error = null;
        if (!slot.initialized) {
          slot.initialized = true;
          if (this.activeKey === slot.key) cx.notify();
        }
      } catch (e) {
        if (!fromPoll) slot.error = String(e.message ?? e).slice(0, 300);
        slot.initialized = true;
        if (this.activeKey === slot.key) cx.notify();
      } finally {
        slot.loading = false;
      }
    });
  }

  async readBoardViaCli(wsId) {
    const args = ["read", "--json", "--workspace", wsId];
    if (this.teamResolved) {
      try {
        return await exec(this.team, args, { timeout: 15000 });
      } catch {
        this.teamResolved = false;
      }
    }
    for (const cmd of this.teamCandidates) {
      try {
        const r = await exec(cmd, args, { timeout: 15000 });
        this.team = cmd;
        this.teamResolved = true;
        return r;
      } catch {
        // Try next candidate when executable cannot be spawned.
      }
    }
    throw new Error(`未找到 team 命令（已尝试 ${this.teamCandidates.join("、")}）。请运行 team mod install 或将 team 加入 PATH。`);
  }

  syncSlider(slot, n) {
    if (n === slot.sliderMax) return;
    slot.sliderMax = n;
    slot.slider = SliderState.new({ min: 0, max: Math.max(1, n), step: 1, value: slot.cursor ?? n });
    slot.slider.on("change", (v, cx) => {
      const k = Math.round(Number(v));
      const posts = slot.board?.posts ?? [];
      slot.cursor = k >= posts.length ? null : k;
      slot.playing = false;
      if (k > 0 && posts[k - 1]) this.fly(slot, posts[k - 1], cx);
      cx.notify();
    });
  }

  // Send a post's comet packet on its way at ~30fps through flight + arrival ripple.
  fly(slot, post, cx) {
    if (!slot || !post) return;
    slot.flight = { seq: post.seq, start: Date.now() };
    if (slot.flying) return;
    slot.flying = true;
    cx.spawn(async (cx) => {
      while (!this.closed && slot.flight && Date.now() - slot.flight.start < FLIGHT_MS + ARRIVAL_MS + 100) {
        await cx.sleep(33);
        if (this.activeKey === slot.key) cx.notify();
      }
      slot.flying = false;
      if (this.activeKey === slot.key) cx.notify();
    });
  }

  seek(slot, k, cx, fly) {
    if (!slot) return;
    const posts = slot.board?.posts ?? [];
    const n = posts.length;
    slot.cursor = k >= n ? null : Math.max(0, k);
    slot.playing = false;
    slot.slider?.set_value(slot.cursor ?? n);
    const active = slot.cursor == null ? posts[n - 1] : posts[slot.cursor - 1];
    if (fly && active) this.fly(slot, active, cx);
    cx.notify();
  }

  replayPost(slot, seq, cx) {
    if (!slot) return;
    const posts = slot.board?.posts ?? [];
    const idx = posts.findIndex((p) => p.seq === seq);
    if (idx < 0) return;
    if (slot.cursor == null && idx === posts.length - 1) {
      this.fly(slot, posts[idx], cx);
      cx.notify();
      return;
    }
    this.seek(slot, idx + 1, cx, true);
  }

  goTo(terminal, machine) {
    const addr = qualifyTerminal(terminal, machine);
    if (!addr) return;
    Promise.resolve(run("pane.focus", { terminal: addr })).catch(() => run("terminal.peek", { terminal: addr }));
  }

  // ---- pieces ----

  icon(agent, size) {
    const p = this.icons[agent];
    if (p?.icon) return p.tint ? svg(p.icon).size(size).flex_none().text_color(VENDOR[agent] ?? "#888") : image(p.icon).w(size).h(size).flex_none();
    if (PROGRAM[agent]) return image(`icons/${PROGRAM[agent]}.svg`).w(size).h(size).flex_none();
    return div().w(size).h(size).rounded(size / 2).flex_none().bg(VENDOR[agent] ?? "#999")
      .flex().items_center().justify_center().text_size(Math.round(size * 0.5)).font_semibold().text_color("#FFFFFF")
      .child((agent ?? "?").slice(0, 1).toUpperCase());
  }

  liveState(m, live, machine = null) {
    if (!m) return "live";
    if (m.state === "killed") return "killed";
    const addr = qualifyTerminal(m.terminal, machine);
    const term = addr ? live.get(addr) : null;
    if (term?.program?.icon && !this.icons[m.agent]) this.icons[m.agent] = term.program;
    return term ? (term.status || term.state) : m.terminal ? "gone" : (m.state || "live");
  }

  copyWorkspaceId(wsId, cx) {
    if (!wsId) return;
    cx.write_to_clipboard(wsId);
    this.copiedWs = wsId;
    this.copyTimer?.cancel();
    this.copyTimer = cx.timer.after(1200, (cx) => {
      this.copyTimer = null;
      this.copiedWs = null;
      cx.notify();
    });
    cx.notify();
  }

  wsDisambigBadge(t, slot) {
    if (!slot || (slot.duplicateCount ?? 0) <= 1) return null;
    const wsId = slot.localSpaceId || "";
    const shortId = shortWorkspaceId(wsId);
    const isCopied = this.copiedWs === wsId;
    const text = isCopied
      ? `✓ ${shortId}`
      : slot.distinctBranch
        ? `${slot.distinctBranch} · ${shortId}`
        : `#${slot.duplicateOrdinal} · ${shortId}`;
    const tip = [
      `工作空间 ID：${wsId}`,
      slot.cwd ? `目录：${slot.cwd}` : null,
      "点击复制完整工作空间 ID（用于 team -w）",
    ].filter(Boolean).join("\n");
    return h_flex().id("ws-disambig").flex_none().h(18).px(6).items_center().rounded(5)
      .max_w(160)
      .bg(isCopied ? `${t.accent}24` : t.hover)
      .text_size(11).font_medium()
      .text_color(isCopied ? t.accent : t.muted)
      .cursor_pointer()
      .hover((s) => s.bg(t.selected ?? t.hover).text_color(t.foreground))
      .tooltip(tip).accessibility_label(tip)
      .on_click((_e, cx) => {
        cx.stop_propagation();
        this.copyWorkspaceId(wsId, cx);
      })
      .child(div().min_w(0).truncate().child(text));
  }

  header(t, slot) {
    const b = slot?.board;
    const members = b?.members ?? {};
    const vendors = [...new Set(Object.values(members).map((m) => m.agent).filter(Boolean))];
    const count = Object.keys(members).length;
    const wsLabel = slot?.label || slot?.localSpaceId || "";
    const title = (b?.title || "").trim();
    const hasDistinctTitle = Boolean(title && title !== wsLabel);
    const badge = this.wsDisambigBadge(t, slot);
    if (!hasDistinctTitle && count === 0) {
      return h_flex().px(18).pt(14).pb(8).gap(8).items_center()
        .child(div().min_w(0).truncate().text_size(15.5).font_semibold().line_height("22px")
          .text_color(t.foreground).child(wsLabel || "未启动团队"))
        .when(!!badge, (el) => el.child(badge))
        .child(div().flex_1())
        .child(this.liveBadge(t, "live-head", slot));
    }
    return v_flex().px(18).pt(14).pb(6).gap(6)
      .child(h_flex().gap(8).items_center()
        .when(!!wsLabel, (el) => el.child(div().max_w(160).min_w(0).truncate().text_size(11.5).font_semibold().text_color(t.muted).child(wsLabel)))
        .when(!!badge, (el) => el.child(badge))
        .when(vendors.length > 0, (el) => el.child(h_flex().gap(3).items_center().flex_none().children(vendors.map((a) => this.icon(a, 14)))))
        .when(count > 0, (el) => el.child(div().flex_none().text_size(11.5).text_color(t.dim)
          .child(vendors.length > 1 ? `${vendors.length} 家 · ${count} 位成员` : `${count} 位成员`)))
        .child(div().flex_1())
        .child(this.liveBadge(t, "live-head", slot)))
      .when(hasDistinctTitle, (el) =>
        el.child(div().text_size(15.5).font_semibold().line_height("22px").text_color(t.foreground).child(title)));
  }

  tabs(t, nPosts, nMembers) {
    const tab = (key, label, count) => {
      const on = this.tab === key;
      return h_flex().id(`tab-${key}`).gap(5).items_center().pb(8).cursor_pointer()
        .border_b(2).border_color(on ? t.foreground : t.surface ?? t.background)
        .on_click((_, cx) => { this.tab = key; cx.notify(); })
        .child(div().text_size(13.5).text_color(on ? t.foreground : t.muted).when(on, (el) => el.font_semibold()).child(label))
        .when(count != null, (el) => el.child(div().text_size(12.5).text_color(t.dim).child(String(count))));
    };
    return h_flex().gap(20).px(18).pt(4).border_b(1).border_color(t.border)
      .child(tab("overview", "总览"))
      .child(tab("messages", "消息", nPosts))
      .child(tab("members", "成员", nMembers))
      .child(tab("graph", "关系"));
  }

  liveBadge(t, id, slot) {
    const live = slot?.cursor == null;
    const tip = live ? "当前为实时状态" : "回到最新实时状态";
    return h_flex().id(id).flex_none().gap(6).items_center().cursor_pointer()
      .tooltip(tip).accessibility_label(tip)
      .on_click((_, cx) => this.seek(slot, Infinity, cx))
      .child(div().w(7).h(7).rounded(4).bg(live ? LIVE : t.dim))
      .child(div().text_size(12.5).text_color(live ? t.foreground : t.muted).child(live ? "Live" : "回到 Live"));
  }

  // Who is waiting for you to approve something; a click takes you to their terminal.
  waiting(t, slot, members, live, dark) {
    if (slot?.cursor != null) return null;
    const who = Object.entries(members).filter(([, m]) => this.liveState(m, live, slot.machine) === "blocked");
    if (!who.length) return null;
    const on = Math.floor(Date.now() / 650) % 2 === 0;
    const fill = dark ? AMBER_DARK_FILL : AMBER_FILL;
    const hoverFill = dark ? "#3A2D15" : "#FFEFCC";
    return v_flex().gap(6).px(16).pt(10).children(who.map(([n, m]) =>
      h_flex().id(`wait-${n}`).gap(10).items_center().px(12).py(9).rounded(10).bg(fill).border_1().border_color(AMBER)
        .cursor_pointer().hover((s) => s.bg(hoverFill))
        .on_click(() => this.goTo(m.terminal, slot.machine))
        .child(div().w(8).h(8).rounded(4).bg(AMBER).opacity(on ? 1 : 0.3))
        .child(this.icon(m.agent, 18))
        .child(div().flex_1().min_w(0).text_size(13).text_color(t.foreground).child(`${roleOf(members, n)}在等你同意`))
        .child(div().text_size(12.5).font_semibold().text_color(AMBER).child("切过去 →"))));
  }

  // ---- tree graph ----

  cardPalette(t, dark, state, complete, litColor) {
    const baseFill = dark ? (t.raised ?? t.background ?? "#1E222A") : "#FFFFFF";
    const baseBorder = dark ? (t.border ?? "#323846") : "#D6DCE5";
    let fill = baseFill;
    let border = baseBorder;
    let dash = null;
    let urgent = false;
    let borderWidth = 1.5;

    if (state === "blocked") {
      fill = dark ? AMBER_DARK_FILL : AMBER_FILL;
      border = AMBER;
      dash = [6, 4];
      urgent = true;
      borderWidth = 2;
    } else if (state === "killed" || state === "gone") {
      fill = dark ? (t.background ?? "#181B21") : "#F5F6F8";
      border = baseBorder;
      dash = [4, 4];
    } else if (state === "working") {
      fill = dark ? "#182334" : "#F4F8FE";
      border = dark ? "#345995" : "#B5CBEB";
    } else if (complete) {
      fill = dark ? GREEN_DARK_FILL : GREEN_FILL;
      border = dark ? "#3B6B40" : "#B3D1A0";
    }

    return {
      fill,
      border: litColor && !urgent ? litColor : border,
      dash,
      urgent,
      borderWidth: litColor ? 2 : borderWidth,
      litColor,
    };
  }

  nodeCard(key, node, look, part, body, onClick, dark, t) {
    const trackBg = dark ? "#2B313C" : "#E5E9F0";
    const pct = Math.max(0, Math.min(1, part || 0));
    const card = div().id(key).absolute()
      .left(Math.round(node.left)).top(Math.round(node.top))
      .w(Math.round(node.w)).h(Math.round(node.h))
      .rounded(CARD_RADIUS)
      .bg(look.fill)
      .overflow_hidden()
      .when(!look.dash, (el) => el.border(look.borderWidth).border_color(look.border))
      .when(!look.ghost, (el) => el.shadow_sm())
      .when(!!onClick, (el) => el.cursor_pointer().on_click(onClick))
      .when(!!look.dash, (el) => el.child(paint(roundedRectStrokePath(node.w, node.h, CARD_RADIUS, 1.25, look.borderWidth, look.dash), look.border)))
      .when(!!look.litColor && !look.urgent, (el) =>
        el.child(paint(roundedRectStrokePath(node.w, node.h, CARD_RADIUS, 1.25, 2.5, null), look.litColor, 0.9)))
      .child(v_flex().absolute().top(0).left(0).size_full().px(12).pt(8).pb(pct > 0 ? 11 : 8).justify_center().children(body))
      .when(pct > 0, (el) =>
        el.child(h_flex().absolute().left(12).right(12).bottom(5).h(3).rounded(2).bg(trackBg).overflow_hidden()
          .child(div().h_full().rounded(2).bg(GREEN).flex_grow(pct))
          .child(div().h_full().flex_grow(Math.max(0.0001, 1 - pct)))));
    return card;
  }

  pmBody(t, cap, state, settled, total, closed, dark) {
    const dot = state === "blocked" ? AMBER : state === "working" ? LIVE : state === "killed" || state === "gone" ? GREY : "#7BB661";
    const badgeBg = closed
      ? (dark ? "#1E3624" : GREEN_FILL)
      : (dark ? "#262C36" : "#F1F3F6");
    const badgeColor = closed ? (dark ? "#7FD17A" : GREEN) : t.muted;
    const cutout = dark ? (t.raised ?? t.background ?? "#1E222A") : "#FFFFFF";
    return [
      v_flex().flex_1().justify_center().w_full().child(
        h_flex().gap(9).items_center().w_full()
          .child(div().relative().flex_none()
            .child(this.icon(cap.agent, 28))
            .child(div().absolute().bottom(-1).right(-2).w(9).h(9).rounded(5).bg(dot).border_1().border_color(cutout)))
          .child(v_flex().flex_1().min_w(0).gap(2)
            .child(h_flex().gap(6).items_center().w_full()
              .child(div().text_size(13.5).font_semibold().text_color(t.foreground).child("PM"))
              .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(ROLE.pm))
              .child(div().px(6).py(1).rounded(6).bg(badgeBg).text_size(10.5).font_semibold().text_color(badgeColor)
                .child(closed ? `已完成 ${settled}/${total}` : total ? `${settled}/${total}` : "在线")))
            .child(div().truncate().text_size(11).text_color(t.dim)
              .child(cap.model ?? VENDOR_NAME[cap.agent] ?? cap.agent ?? "协调中"))),
      ),
    ];
  }

  memberBody(t, members, n, pg, state, dark) {
    const m = members[n];
    const dot = state === "blocked" ? AMBER : state === "working" ? LIVE : state === "killed" || state === "gone" ? GREY : "#7BB661";
    const cutout = dark ? (t.raised ?? t.background ?? "#1E222A") : "#FFFFFF";
    const complete = pg?.given > 0 && pg?.open === 0 && state !== "working";
    const pillBg = state === "blocked"
      ? (dark ? AMBER_DARK_FILL : AMBER_FILL)
      : state === "working"
        ? (dark ? "#1B2A42" : "#EFF4FC")
        : complete
          ? (dark ? "#1E3624" : GREEN_FILL)
          : (dark ? "#262B35" : "#F2F3F5");
    const pillColor = state === "blocked"
      ? AMBER
      : state === "working"
        ? BLUE
        : complete
          ? (dark ? "#7FD17A" : GREEN)
          : t.muted;
    const roleLabel = roleOf(members, n);
    return [
      h_flex().gap(10).items_center().w_full()
        .child(div().relative().flex_none()
          .child(this.icon(m.agent, 24))
          .child(div().absolute().bottom(-1).right(-2).w(8).h(8).rounded(4).bg(dot).border_1().border_color(cutout)))
        .child(v_flex().flex_1().min_w(0).gap(1)
          .child(h_flex().gap(5).items_center().w_full()
            .child(div().truncate().text_size(13).font_semibold().text_color(t.foreground).child(roleLabel))
            .when(n !== roleLabel, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(n))))
          .child(div().truncate().w_full().text_size(11.5).text_color(t.muted)
            .child(m.model ?? VENDOR_NAME[m.agent] ?? m.agent ?? n)))
        .child(v_flex().flex_none().items_end().gap(2)
          .child(div().px(6).py(1).rounded(5).bg(pillBg).text_size(10.5)
            .when(state === "blocked", (el) => el.font_semibold())
            .text_color(pillColor)
            .child(STATE[state] ?? state ?? ""))
          .when(!!pg?.given, (el) => el.child(div().text_size(10.5).text_color(t.dim).child(`${pg.settled}/${pg.given}`)))),
    ];
  }

  ghostCard(key, node, text, dark, t) {
    const fill = dark ? (t.background ?? "#16191F") : "#F8F9FB";
    const border = dark ? "#383F4D" : "#CFD6E0";
    const look = { fill, border, dash: [5, 4], borderWidth: 1.5, ghost: true };
    return this.nodeCard(key, node, look, 0, [
      v_flex().flex_1().items_center().justify_center().w_full()
        .child(div().text_size(12).text_color(t.dim).child(text)),
    ], null, dark, t);
  }

  // Animated connection port sitting on a card edge: core dot + breathing/ripple ring + optional burst ring.
  portDot(x, y, color, cutoutBg, now, phase, mode, burstP, burstColor) {
    const els = [];
    const px = Math.round(x), py = Math.round(y);

    // Ambient pulse ring
    if (mode === "urgent") {
      for (const offset of [0, 0.5]) {
        const c = ((now / 1100 + phase + offset) % 1);
        const r = 4 + 10 * easeOutCubic(c);
        const d = Math.round(r * 2);
        els.push(div().absolute().left(Math.round(px - r)).top(Math.round(py - r)).w(d).h(d).rounded(d / 2)
          .border_2().border_color(AMBER).opacity(Math.max(0, (1 - c) * 0.85)));
      }
    } else if (mode === "active") {
      const c = ((now / 1800 + phase) % 1);
      const r = 4 + 9 * easeOutCubic(c);
      const d = Math.round(r * 2);
      els.push(div().absolute().left(Math.round(px - r)).top(Math.round(py - r)).w(d).h(d).rounded(d / 2)
        .border_1().border_color(color).opacity(Math.max(0, (1 - c) * 0.78)));
    } else if (mode === "idle") {
      const c = ((now / 2800 + phase) % 1);
      const r = 3.5 + 6 * easeOutCubic(c);
      const d = Math.round(r * 2);
      els.push(div().absolute().left(Math.round(px - r)).top(Math.round(py - r)).w(d).h(d).rounded(d / 2)
        .border_1().border_color(color).opacity(Math.max(0, (1 - c) * 0.45)));
    }

    // Message send/receive burst ripple
    if (burstP != null && burstP >= 0 && burstP <= 1) {
      const bColor = burstColor ?? color;
      const r1 = 5 + 14 * easeOutCubic(burstP);
      const d1 = Math.round(r1 * 2);
      els.push(div().absolute().left(Math.round(px - r1)).top(Math.round(py - r1)).w(d1).h(d1).rounded(d1 / 2)
        .border_2().border_color(bColor).opacity(Math.max(0, (1 - burstP) * 0.92)));
      if (burstP > 0.16) {
        const sub = (burstP - 0.16) / 0.84;
        const r2 = 4 + 11 * easeOutCubic(sub);
        const d2 = Math.round(r2 * 2);
        els.push(div().absolute().left(Math.round(px - r2)).top(Math.round(py - r2)).w(d2).h(d2).rounded(d2 / 2)
          .border_1().border_color(bColor).opacity(Math.max(0, (1 - sub) * 0.65)));
      }
    }

    // Port core
    const enlarged = burstP != null && burstP >= 0 && burstP < 0.7;
    const core = enlarged ? 10 : 8;
    const coreColor = enlarged && burstColor ? burstColor : color;
    els.push(div().absolute().left(Math.round(px - core / 2)).top(Math.round(py - core / 2))
      .w(core).h(core).rounded(core / 2).bg(coreColor).border_2().border_color(cutoutBg));
    return els;
  }

  arrowHead(tipX, tipY, ux, uy, color) {
    const px = -uy, py = ux, h = 10, w = 5;
    const poly = PathBuilder.fill().add_polygon([
      [tipX, tipY],
      [tipX - ux * h + px * w, tipY - uy * h + py * w],
      [tipX - ux * h - px * w, tipY - uy * h - py * w],
    ], true).build();
    return paint(poly, color);
  }

  // Animated comet packet + glowing trail + arrival arrow along a route polyline.
  renderMessageAnim(route, color, elapsed, flyingNow, now) {
    const els = [];
    const { pts } = route;
    if (!pts || pts.length < 2) return els;
    const { cum, total } = measurePolyline(pts);

    if (flyingNow && elapsed < FLIGHT_MS) {
      const raw = Math.max(0, Math.min(1, elapsed / FLIGHT_MS));
      const head = easeInOutCubic(raw);

      // Subtle guide track for the full route
      const fullPath = polylinePath(pts, 2, route.isPeer ? [5, 4] : null);
      if (fullPath) els.push(paint(fullPath, color, 0.25));

      // Glowing progressive beam from start to comet head
      const beamPts = slicePolyline(pts, cum, total, 0, head);
      const glow = polylinePath(beamPts, 7, null);
      const beam = polylinePath(beamPts, 2.6, null);
      if (glow) els.push(paint(glow, color, 0.22));
      if (beam) els.push(paint(beam, color, 0.95));

      // Comet trailing sparks
      const tails = [
        { back: 0.045, size: 7, alpha: 0.72 },
        { back: 0.09, size: 5.5, alpha: 0.48 },
        { back: 0.135, size: 4, alpha: 0.28 },
        { back: 0.18, size: 3, alpha: 0.14 },
      ];
      for (const tr of tails) {
        const pos = head - tr.back;
        if (pos <= 0.01) continue;
        const p = pointAt(pts, cum, total, pos);
        const s = Math.round(tr.size);
        els.push(div().absolute().left(Math.round(p.x - s / 2)).top(Math.round(p.y - s / 2))
          .w(s).h(s).rounded(s / 2).bg(color).opacity(tr.alpha));
      }

      // Comet head with outer halo + bright white core
      const hp = pointAt(pts, cum, total, head);
      els.push(div().absolute().left(Math.round(hp.x - 10)).top(Math.round(hp.y - 10))
        .w(20).h(20).rounded(10).bg(color).opacity(0.28));
      els.push(div().absolute().left(Math.round(hp.x - 5.5)).top(Math.round(hp.y - 5.5))
        .w(11).h(11).rounded(6).bg(color).border_1().border_color("#FFFFFF").shadow_sm());
      els.push(div().absolute().left(Math.round(hp.x - 2)).top(Math.round(hp.y - 2))
        .w(4).h(4).rounded(2).bg("#FFFFFF"));
      return els;
    }

    // Arrived & staying highlighted (with directional arrow + subtle continuous flow pulse)
    const glow = polylinePath(pts, 6, null);
    const line = polylinePath(pts, 2.4, null);
    if (glow) els.push(paint(glow, color, 0.16));
    if (line) els.push(paint(line, color, 0.92));

    // Directional arrowhead positioned right before the destination port
    const tipT = Math.max(0.05, 1 - 5 / total);
    const tip = pointAt(pts, cum, total, tipT);
    els.push(this.arrowHead(tip.x, tip.y, tip.ux, tip.uy, color));

    // Subtle traveling spark along the active route to indicate live direction
    const flowT = (now % 1800) / 1800;
    const fp = pointAt(pts, cum, total, flowT);
    const fade = Math.sin(flowT * Math.PI);
    els.push(div().absolute().left(Math.round(fp.x - 4)).top(Math.round(fp.y - 4))
      .w(8).h(8).rounded(4).bg(color).opacity(0.85 * fade));
    els.push(div().absolute().left(Math.round(fp.x - 1.5)).top(Math.round(fp.y - 1.5))
      .w(3).h(3).rounded(2).bg("#FFFFFF").opacity(0.9 * fade));
    return els;
  }

  graph(t, slot, posts, live, dark) {
    const b = slot?.board;
    const members = b?.members ?? {};
    const names = ordered(members);
    const ghosts = Math.max(0, 3 - names.length);
    const layout = treeLayout(this.width, names.length + ghosts);
    const nodeMap = { [LEAD]: layout.root };
    names.slice(0, layout.slots.length).forEach((n, i) => { nodeMap[n] = layout.slots[i]; });

    const prog = progress(members, posts);
    const replay = slot?.cursor != null;
    const graphMode = this.mode === "graph";
    const last = posts[posts.length - 1];
    const now = Date.now();
    const isTrackedFlight = !!(slot?.flight && last && slot.flight.seq === last.seq);
    const elapsed = isTrackedFlight ? Math.max(0, now - slot.flight.start) : FLIGHT_MS + ARRIVAL_MS + 1;
    const flyingNow = isTrackedFlight && elapsed < FLIGHT_MS;
    const arrivalP = isTrackedFlight && elapsed >= FLIGHT_MS && elapsed <= FLIGHT_MS + ARRIVAL_MS
      ? (elapsed - FLIGHT_MS) / ARRIVAL_MS
      : null;
    const sendBurstP = isTrackedFlight && elapsed < FLIGHT_MS * 0.55
      ? elapsed / (FLIGHT_MS * 0.55)
      : null;

    const fresh = !!last && (replay || now - ms(last.at) < FRESH_MS || flyingNow || arrivalP != null);
    const to = last ? named(last, members).filter((n) => nodeMap[n] && n !== last.from) : [];
    const activeMsgColor = last
      ? (last.done ? GREEN : (VENDOR[members[last.from]?.agent] ?? BLUE))
      : BLUE;
    const litColorOf = (n) => {
      if (!graphMode || !fresh || !last) return null;
      if (n === last.from) return activeMsgColor;
      if (!flyingNow && to.includes(n)) return activeMsgColor;
      return null;
    };
    const stateOf = (n) => (replay ? (prog[n]?.open > 0 ? "working" : "idle") : this.liveState(members[n], live, slot?.machine));

    const canvasBg = t.surface ?? t.background ?? (dark ? "#14171C" : "#F5F7FA");
    const treeLineColor = dark ? "#3A4252" : "#CBD3DF";
    const ghostLineColor = dark ? "#2E3442" : "#D9E0EA";

    // Layer 1: base tree lines (or mentions edges)
    const baseEdges = [];
    const topOverlays = [];
    const peerPorts = new Set(); // members needing their secondary port shown for peer messages

    if (graphMode) {
      for (let i = 0; i < layout.slots.length; i++) {
        const isGhost = i >= names.length || !members[LEAD];
        const route = treeRoute(layout, layout.slots[i]);
        const path = polylinePath(route.pts, isGhost ? 1.5 : 2, isGhost ? [5, 4] : null);
        if (path) baseEdges.push(paint(path, isGhost ? ghostLineColor : treeLineColor, isGhost ? 0.85 : 1));
      }
      if (fresh && nodeMap[last.from]) {
        for (const target of to) {
          const route = messageRoute(layout, last.from, target, nodeMap);
          if (!route) continue;
          if (route.isPeer) {
            peerPorts.add(last.from);
            peerPorts.add(target);
          }
          topOverlays.push(...this.renderMessageAnim(route, activeMsgColor, elapsed, flyingNow, now));
        }
      }
    } else {
      // Mentions mode: aggregate counts along clean tree/curved routes
      const pairs = new Map();
      for (const p of posts) for (const n of named(p, members)) {
        if (!nodeMap[p.from] || !nodeMap[n] || n === p.from) continue;
        const k = [p.from, n].sort().join("|");
        pairs.set(k, (pairs.get(k) ?? 0) + 1);
      }
      for (const [k, c] of pairs) {
        const [a, z] = k.split("|");
        const route = messageRoute(layout, a, z, nodeMap);
        if (!route) continue;
        if (route.isPeer) {
          peerPorts.add(a);
          peerPorts.add(z);
        }
        const width = 1.5 + Math.min(4.5, Math.log2(c + 1));
        const path = polylinePath(route.pts, width, null);
        if (path) baseEdges.push(paint(path, dark ? "#6E7A8E" : "#9AA4B2", 0.85));
        const { cum, total } = measurePolyline(route.pts);
        const mid = pointAt(route.pts, cum, total, route.isPeer ? 0.5 : 0.72);
        topOverlays.push(
          div().absolute().left(Math.round(mid.x - 14)).top(Math.round(mid.y - 10)).w(28).h(20).rounded(10)
            .bg(dark ? (t.raised ?? "#222730") : "#FFFFFF")
            .border_1().border_color(dark ? "#5A6578" : "#9AA4B2")
            .flex().items_center().justify_center()
            .text_size(11).font_semibold().text_color(t.foreground).child(String(c)),
        );
      }
    }

    // Layer 2: rounded-rectangle node cards
    const total = names.reduce((s, n) => s + (prog[n]?.given ?? 0), 0);
    const settled = names.reduce((s, n) => s + (prog[n]?.settled ?? 0), 0);
    const closed = closedRun(posts);
    const cards = [];
    const cap = members[LEAD];
    if (cap) {
      const leadState = closed ? "idle" : stateOf(LEAD);
      const look = !graphMode
        ? this.cardPalette(t, dark, "idle", false, null)
        : this.cardPalette(t, dark, leadState, closed, litColorOf(LEAD));
      cards.push(this.nodeCard(
        "nd-lead",
        layout.root,
        look,
        graphMode && total ? settled / total : 0,
        this.pmBody(t, cap, leadState, settled, total, closed, dark),
        cap.terminal ? () => this.goTo(cap.terminal, slot?.machine) : null,
        dark,
        t,
      ));
    } else {
      cards.push(this.ghostCard("nd-wait-lead", layout.root, "等待 PM 启动", dark, t));
    }

    for (const n of names) {
      const node = nodeMap[n];
      if (!node) continue;
      const st = stateOf(n), pg = prog[n];
      const complete = pg.given > 0 && pg.open === 0 && st !== "working";
      const look = !graphMode
        ? this.cardPalette(t, dark, "idle", false, null)
        : this.cardPalette(t, dark, st, complete, litColorOf(n));
      cards.push(this.nodeCard(
        `nd-${n}`,
        node,
        look,
        graphMode && pg.given ? pg.settled / pg.given : 0,
        this.memberBody(t, members, n, pg, st, dark),
        members[n]?.terminal ? () => this.goTo(members[n].terminal, slot?.machine) : null,
        dark,
        t,
      ));
    }
    for (let i = names.length; i < names.length + ghosts && i < layout.slots.length; i++) {
      cards.push(this.ghostCard(`nd-seat-${i}`, layout.slots[i], "等成员加入", dark, t));
    }

    // Layer 3: animated connection ports
    const ports = [];
    const leadPortPos = layout.root.trunkOut;
    const leadSt = cap ? (closed ? "idle" : stateOf(LEAD)) : "ghost";
    const leadPortColor = cap
      ? (leadSt === "blocked" ? AMBER : closed ? GREEN : (VENDOR[cap.agent] ?? LIVE))
      : (dark ? "#545E70" : "#B0BAC8");
    const leadPortMode = !cap ? "idle" : leadSt === "blocked" ? "urgent" : closed ? "idle" : "active";
    const leadBurst = graphMode && last
      ? (last.from === LEAD ? sendBurstP : to.includes(LEAD) ? arrivalP : null)
      : null;
    ports.push(...this.portDot(leadPortPos[0], leadPortPos[1], leadPortColor, canvasBg, now, 0, leadPortMode, leadBurst, activeMsgColor));

    const idleRightColor = dark ? "#4B5568" : "#B8C2D0";
    for (let i = 0; i < layout.slots.length; i++) {
      const node = layout.slots[i];
      const inPort = node.leftPort;
      if (i < names.length) {
        const n = names[i];
        const st = stateOf(n), pg = prog[n];
        const complete = pg.given > 0 && pg.open === 0 && st !== "working";
        const pColor = st === "blocked" ? AMBER
          : st === "working" ? (VENDOR[members[n]?.agent] ?? BLUE)
          : complete ? GREEN
          : st === "killed" || st === "gone" ? GREY
          : (VENDOR[members[n]?.agent] ?? LIVE);
        const pMode = st === "blocked" ? "urgent" : (st === "working" || st === "live") ? "active" : "idle";
        const isTreeSender = graphMode && last && last.from === n && to.includes(LEAD);
        const isTreeReceiver = graphMode && last && last.from === LEAD && to.includes(n);
        const burst = isTreeSender ? sendBurstP : isTreeReceiver ? arrivalP : null;
        ports.push(...this.portDot(inPort[0], inPort[1], pColor, canvasBg, now, (i + 1) * 0.27, pMode, burst, activeMsgColor));

        // Right-side peer message port: subtle idle terminal normally, lights up + bursts when active
        const rightPort = node.rightPort;
        if (peerPorts.has(n)) {
          const isPeerSender = graphMode && last && last.from === n && to.some((x) => x !== LEAD);
          const isPeerReceiver = graphMode && last && last.from !== LEAD && to.includes(n);
          const peerBurst = isPeerSender ? sendBurstP : isPeerReceiver ? arrivalP : null;
          ports.push(...this.portDot(rightPort[0], rightPort[1], activeMsgColor, canvasBg, now, (i + 1) * 0.41, "active", peerBurst, activeMsgColor));
        } else {
          ports.push(...this.portDot(rightPort[0], rightPort[1], idleRightColor, canvasBg, now, (i + 1) * 0.41, "idle", null, null));
        }
      } else {
        const gColor = dark ? "#4A5263" : "#BCC5D2";
        ports.push(...this.portDot(inPort[0], inPort[1], gColor, canvasBg, now, (i + 1) * 0.31, "idle", null, null));
      }
    }

    const canvas = div().relative().w(layout.w).h(layout.h).flex_none()
      .children(baseEdges)
      .children(cards)
      .children(ports)
      .children(topOverlays);

    const swatch = (color, dash) => div().relative().w(20).h(4)
      .child(paint((dash ? PathBuilder.stroke(2.5).dash_array(dash) : PathBuilder.stroke(2.5)).move_to(0, 2).line_to(20, 2).build(), color));
    const legend = h_flex().gap(16).items_center().px(18).pt(10).pb(16)
      .child(h_flex().gap(6).items_center().child(swatch(GREEN)).child(div().text_size(12).text_color(t.muted).child("任务进度")))
      .child(h_flex().gap(6).items_center().child(swatch(BLUE)).child(div().text_size(12).text_color(t.muted).child("刚发出的消息")))
      .child(h_flex().gap(6).items_center().child(swatch(AMBER, [5, 4])).child(div().text_size(12).text_color(t.muted).child("待审批")));

    return v_flex().id("graph").flex_1().min_h(0).overflow_y_scrollbar()
      .child(this.replayBar(t, slot, members))
      .child(h_flex().justify_center().pt(8).pb(2).child(canvas))
      .child(this.feed(t, slot, members, posts, this.banner ? 2 : 3, dark))
      .when(graphMode, (el) => el.child(legend));
  }

  // The last few posts, newest first, with a bar in the sender's colour. Click one to replay its flight animation.
  feed(t, slot, members, posts, rows = 3, dark = false) {
    const recent = posts.slice(-rows).reverse();
    if (!recent.length) return div().px(18).pt(10).text_size(12.5).text_color(t.dim).child("PM 启动后，对话会出现在这里。");
    const doneBg = dark ? GREEN_DARK_FILL : GREEN_FILL;
    return v_flex().px(16).pt(8).gap(6)
      .child(div().px(2).text_size(12).text_color(t.muted).child("最新对话"))
      .children(recent.map((p, i) => {
        const color = VENDOR[members[p.from]?.agent] ?? GREY;
        const to = (p.to ?? []).map((n) => roleOf(members, n)).join("、") || "大家";
        return h_flex().id(`feed-${p.seq}`).gap(10).items_center().px(10).py(8).rounded(9).bg(t.background)
          .border_1().border_color(p.done ? GREEN : t.border).opacity(i === 0 ? 1 : 0.72)
          .cursor_pointer().hover((s) => s.bg(t.hover))
          .on_click((_, cx) => this.replayPost(slot, p.seq, cx))
          .child(div().w(3).h(32).rounded(2).bg(color).flex_none())
          .child(v_flex().flex_1().min_w(0).gap(2)
            .child(h_flex().gap(6).items_center()
              .child(this.icon(members[p.from]?.agent, 14))
              .child(div().text_size(12.5).font_semibold().text_color(t.foreground).child(roleOf(members, p.from)))
              .child(div().text_size(12).text_color(t.dim).child("→"))
              .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(to))
              .when(!!p.done, (el) => el.child(div().px(6).rounded(5).bg(doneBg).text_color(GREEN).text_size(11).font_semibold().child("完成")))
              .child(div().text_size(11.5).text_color(t.dim).child(clock(p.at))))
            .child(div().truncate().text_size(12.5).text_color(t.foreground).child(strip(p.text))));
      }));
  }

  replayBar(t, slot, members) {
    const all = slot?.board?.posts ?? [];
    const n = all.length;
    const at = slot?.cursor ?? n;
    const first = all[0], upto = all[Math.max(0, at - 1)];
    const end = slot?.cursor == null && !closedRun(all) ? Date.now() : ms(upto?.at);
    const canPrev = n > 0 && at > 0;
    const canPlay = n > 0;
    const canNext = n > 0 && at < n;
    const btn = (id, iconName, tip, onClick, { on = false, enabled = true } = {}) => div().id(id).w(30).h(30).rounded(8)
      .flex().items_center().justify_center()
      .bg(on ? t.hover : t.surface ?? t.background)
      .text_color(t.foreground)
      .tooltip(tip).accessibility_label(tip)
      .when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click(onClick))
      .when(!enabled, (el) => el.opacity(0.35))
      .child(svg(`mods/team-panel/${iconName}.svg`).size(15).flex_none());
    const s = slot?.slider;
    const slider = s ? Slider.new(s).w_full().child(
      SliderTrack.new(s).flex().items_center().h(20).w_full().px(6).cursor_pointer().child(
        SliderIndicator.new(s).relative().w_full().h(4).rounded(2).bg(t.border)
          .range_style((fill) => fill.rounded(2).bg(t.foreground))
          .child(SliderThumb.new(s).size(12).rounded(6).bg(t.foreground).ml(-6).mt(-4)))) : div().h(20);
    // The whole run as one strip: a tick per post in the sender's colour (taller for the
    // PM, green and tallest for [done]); click one to jump there.
    const ticks = n ? h_flex().h(18).w_full().items_end().gap(n > 120 ? 0 : 1).children(all.map((p, i) => {
      const color = p.done ? GREEN : VENDOR[members[p.from]?.agent] ?? GREY;
      // each post owns an equal slot (so ticks line up with the slider); the bar in it stays narrow
      return div().id(`tick-${i}`).flex_1().min_w(1).h_full().flex().items_end().justify_center()
        .cursor_pointer().on_click((_, cx) => this.seek(slot, i + 1, cx, true))
        .child(div().w_full().max_w(12).h(p.done ? 18 : p.from === LEAD ? 12 : 8).rounded(1).bg(color).opacity(i < at ? 1 : 0.25));
    })) : div().h(18);
    const chip = (id, label, on, onClick, tip) => div().id(id).px(9).h(26).rounded(7).flex().items_center().cursor_pointer()
      .bg(on ? t.background : t.hover).when(on, (el) => el.border_1().border_color(t.border))
      .when(!!tip, (el) => el.tooltip(tip).accessibility_label(tip))
      .text_size(12.5).text_color(on ? t.foreground : t.muted).on_click(onClick).child(label);
    return v_flex().px(18).pt(12).gap(6)
      .child(h_flex().gap(3).items_center()
        .child(btn("first", "replay-first", "回到开头", (_, cx) => this.seek(slot, 0, cx), { enabled: canPrev }))
        .child(btn("prev", "replay-prev", "上一条", (_, cx) => this.seek(slot, at - 1, cx, true), { enabled: canPrev }))
        .child(btn("play", slot?.playing ? "replay-pause" : "replay-play", slot?.playing ? "暂停回放" : "自动回放", (_, cx) => {
          if (!slot) return;
          if (slot.playing) slot.playing = false;
          else { if (slot.cursor == null) slot.cursor = 0; slot.playing = true; slot.playWait = 0; }
          slot.slider?.set_value(slot.cursor ?? n);
          cx.notify();
        }, { on: true, enabled: canPlay }))
        .child(btn("next", "replay-next", "下一条", (_, cx) => this.seek(slot, at + 1, cx, true), { enabled: canNext }))
        .child(div().w(8))
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child(slot?.cursor == null ? `${n} 条消息` : `第 ${at} / ${n} 条`))
        .child(div().flex_1())
        .child(div().text_size(12.5).text_color(t.muted).child(first ? `耗时 ${span(ms(first.at), end)}` : "")))
      .child(ticks)
      .child(slider)
      .child(h_flex().gap(6).items_center()
        .child(h_flex().p(3).gap(2).rounded(9).bg(t.hover)
          .child(chip("m-graph", "关系图", this.mode === "graph", (_, cx) => { this.mode = "graph"; cx.notify(); }, "显示成员协作树与消息动画"))
          .child(chip("m-mentions", "点名", this.mode === "mentions", (_, cx) => { this.mode = "mentions"; cx.notify(); }, "按 @点名 关系高亮连线")))
        .child(div().flex_1())
        .child(chip("pacing", this.pacing === "even" ? "平均间隔" : "按实际时间", false, (_, cx) => { this.pacing = this.pacing === "even" ? "real" : "even"; cx.notify(); }, "切换回放节奏（平均间隔 / 按实际时间）"))
        .child(chip("speed", `${this.speed}×`, false, (_, cx) => { this.speed = this.speed >= 4 ? 1 : this.speed * 2; cx.notify(); }, "切换回放倍速（1× / 2× / 4×）")));
  }

  // ---- other tabs ----

  postCard(t, p, members, dark) {
    const from = members[p.from];
    const to = (p.to ?? []).map((n) => roleOf(members, n)).join("、") || "大家";
    const text = strip(p.text);
    const doneBg = dark ? GREEN_DARK_FILL : GREEN_FILL;
    return v_flex().id(`p-${p.seq}`).w_full().p(12).gap(6).rounded(10).bg(t.background)
      .border_1().border_color(p.done ? GREEN : t.border)
      .child(h_flex().gap(8).items_center()
        .child(this.icon(from?.agent, 16))
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child(roleOf(members, p.from)))
        .child(div().text_size(12).text_color(t.dim).child("→"))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.muted).child(to))
        .when(!!p.done, (el) => el.child(div().px(7).py(1).rounded(5).bg(doneBg).text_color(GREEN).text_size(11.5).font_semibold().child("完成")))
        .child(div().text_size(12).text_color(t.dim).child(`#${p.seq} ${clock(p.at)}`)))
      .child(div().text_size(13).line_height("20px").text_color(t.foreground).child(text.slice(0, 420) + (text.length > 420 ? "…" : "")));
  }

  messagesTab(t, b, posts, dark) {
    const members = b?.members ?? {};
    if (!posts.length) return div().p(20).text_size(13).text_color(t.dim).child("PM 启动后，消息会出现在这里。");
    return v_flex().id("posts").flex_1().min_h(0).p(16).gap(10).overflow_y_scrollbar()
      .children([...posts].reverse().map((p) => this.postCard(t, p, members, dark)));
  }

  membersTab(t, slot, posts, live, dark) {
    const b = slot?.board;
    const members = b?.members ?? {};
    const prog = progress(members, posts);
    const card = (n) => {
      const m = members[n];
      const st = this.liveState(m, live, slot?.machine);
      const pg = prog[n];
      const pct = pg?.given ? pg.settled / pg.given : 0;
      const pillBg = st === "blocked"
        ? (dark ? AMBER_DARK_FILL : AMBER_FILL)
        : st === "working"
          ? (dark ? "#1B2A42" : "#EFF4FC")
          : (dark ? "#262B35" : "#F2F3F5");
      return v_flex().id(`mem-${n}`).p(14).gap(8).rounded(10).bg(t.background).border_1().border_color(st === "blocked" ? AMBER : t.border)
        .when(!!m.terminal, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)))
        .on_click(() => this.goTo(m.terminal, slot?.machine))
        .child(h_flex().gap(10).items_center()
          .child(this.icon(m.agent, 24))
          .child(v_flex().flex_1().min_w(0)
            .child(div().text_size(14).font_semibold().text_color(t.foreground).child(`${roleOf(members, n)}　${n}`))
            .child(div().text_size(12).text_color(t.muted).child([VENDOR_NAME[m.agent] ?? m.agent, m.model, qualifyTerminal(m.terminal, slot?.machine)].filter(Boolean).join(" · "))))
          .child(div().px(8).py(2).rounded(6).text_size(12)
            .bg(pillBg)
            .text_color(st === "blocked" ? AMBER : st === "working" ? BLUE : t.muted)
            .child(STATE[st] ?? st)))
        .when(n !== LEAD, (el) => el
          .child(h_flex().w_full().h(4).rounded(2).bg(t.border)
            .child(div().h_full().rounded(2).bg(GREEN).flex_grow(pct)).child(div().h_full().flex_grow(1 - pct)))
          .child(div().text_size(12).text_color(t.dim).child(`任务 ${pg?.settled ?? 0}/${pg?.given ?? 0} 完成 · 消息 ${pg?.posts ?? 0} 条`)));
    };
    const order = [...(members[LEAD] ? [LEAD] : []), ...ordered(members)];
    return v_flex().id("members").flex_1().min_h(0).p(16).gap(10).overflow_y_scrollbar().children(order.map(card));
  }

  overviewTab(t, slot, posts, dark) {
    const b = slot?.board;
    const members = b?.members ?? {};
    const prog = progress(members, posts);
    const names = ordered(members);
    const total = names.reduce((s, n) => s + prog[n].given, 0);
    const settled = names.reduce((s, n) => s + prog[n].settled, 0);
    const first = posts[0], last = posts[posts.length - 1];
    const stat = (label, value) => v_flex().flex_1().p(12).gap(4).rounded(10).bg(t.background).border_1().border_color(t.border)
      .child(div().text_size(12).text_color(t.muted).child(label))
      .child(div().text_size(18).font_semibold().text_color(t.foreground).child(value));
    return v_flex().id("overview").flex_1().min_h(0).p(16).gap(12).overflow_y_scrollbar()
      .child(h_flex().gap(8)
        .child(stat("消息", String(posts.length)))
        .child(stat("任务", `${settled}/${total}`))
        .child(stat("耗时", first ? span(ms(first.at), slot?.cursor == null && !closedRun(posts) ? Date.now() : ms(last.at)) : "—")))
      .child(v_flex().p(14).gap(10).rounded(10).bg(t.background).border_1().border_color(t.border).children(names.map((n) => {
        const pg = prog[n], pct = pg.given ? pg.settled / pg.given : 0;
        return h_flex().gap(10).items_center()
          .child(this.icon(members[n].agent, 18))
          .child(div().w(68).truncate().text_size(13).font_semibold().text_color(t.foreground).child(roleOf(members, n)))
          .child(h_flex().flex_1().h(5).rounded(3).bg(t.border)
            .child(div().h_full().rounded(3).bg(GREEN).flex_grow(pct)).child(div().h_full().flex_grow(1 - pct)))
          .child(div().w(36).text_size(12.5).text_color(t.muted).child(`${pg.settled}/${pg.given}`));
      })))
      .when(!!last, (el) => el.child(div().text_size(12.5).text_color(t.muted).child("最新")).child(this.postCard(t, last, members, dark)));
  }

  render(cx) {
    const slot = this.syncActiveSpace(cx);
    const t = theme();
    const dark = isDarkHex(t.surface ?? t.background) || window.appearance() === "dark";
    const b = slot?.board ?? null;
    const members = b?.members ?? {};
    const live = new Map(terminals().map((x) => [x.address, x]));
    for (const m of Object.values(members)) this.liveState(m, live, slot?.machine);
    const all = b?.posts ?? [];
    const posts = slot?.cursor == null ? all : all.slice(0, slot.cursor);
    const banner = this.waiting(t, slot, members, live, dark);
    this.banner = !!banner;
    let body;
    if (slot?.error) body = div().p(20).text_size(13).text_color(AMBER).child(`读取团队消息失败：${slot.error}`);
    else if (this.tab === "messages") body = this.messagesTab(t, b, posts, dark);
    else if (this.tab === "members") body = this.membersTab(t, slot, posts, live, dark);
    else if (this.tab === "overview") body = this.overviewTab(t, slot, posts, dark);
    else body = this.graph(t, slot, posts, live, dark);
    return v_flex().id("team-root").size_full().bg(t.surface ?? t.background)
      .on_size_change((size, cx) => { if (Math.abs(size.width - this.width) > 1) { this.width = size.width; cx.notify(); } })
      .child(this.header(t, slot))
      .child(this.tabs(t, all.length, Object.keys(members).length))
      .when(!!banner, (el) => el.child(banner))
      .child(body);
  }
}
