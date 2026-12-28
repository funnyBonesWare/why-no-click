import { chain, contains, CONTROLS, describe, hitTest, selector, style, topModal, up } from "./dom.js";
import { compareStacking, zIndexOf } from "./stacking.js";

export type Cause =
  | "covered"
  | "z-index-trap"
  | "pseudo-element"
  | "pointer-events"
  | "disabled"
  | "inert"
  | "no-size"
  | "hidden"
  | "clipped"
  | "off-screen"
  | "aria-disabled"
  | "none";

export interface Finding {
  cause: Cause;
  culprit: Element | null;
  title: string;
  detail: string;
  fix: string;
  certain: boolean;
}

export interface Diagnosis {
  target: Element;
  clickable: "yes" | "partly" | "no";
  /** Share of the target that takes a click, from 0 to 1. */
  reachable: number;
  findings: Finding[];
}

/** Left, top, right, bottom. */
type Box = [number, number, number, number];
type Point = [number, number];

const finding = (cause: Cause, culprit: Element | null, title: string, detail: string, fix: string, certain = true): Finding => ({
  cause,
  culprit,
  title,
  detail,
  fix,
  certain,
});

const rule = (el: Element, body: string, pseudo = "") => {
  const host = (el.getRootNode() as Partial<ShadowRoot>).host;
  return (host ? `/* in the shadow styles of ${selector(host)} */\n` : "") + `${selector(el)}${pseudo} { ${body} }`;
};

const unset = (el: Element, attribute: string) => `<!-- remove the ${attribute} attribute from ${selector(el)} -->`;
const rectOf = (el: Element) => el.getBoundingClientRect();

/** The highest element in the unbroken run, starting at el, for which the test holds. */
function origin(el: Element, test: (e: Element) => boolean): Element {
  let node = el;
  for (let parent = up(node); parent && test(parent); parent = up(node)) node = parent;
  return node;
}

/** Adds position only where z-index would otherwise do nothing, so nothing moves. */
const raise = (el: Element, z: number) => rule(el, `${style(el).position === "static" ? "position: relative; " : ""}z-index: ${z};`);

function hiddenFinding(el: Element): Finding | null {
  const name = describe(el);
  if (!el.isConnected) {
    return finding("hidden", el, "It is not in the page", `${name} was removed.`, "<!-- add it back -->");
  }
  for (const node of chain(el)) {
    const s = style(node);
    const parent = up(node);
    if (parent?.localName === "details" && !parent.hasAttribute("open") && node !== parent.querySelector(":scope > summary")) {
      return finding("hidden", parent, "Inside a closed <details>", `${name} is only shown when ${describe(parent)} is open.`, `<details open>`);
    }
    if (s.display === "none" || (node !== el && s.getPropertyValue("content-visibility") === "hidden")) {
      const what = s.display === "none" ? "display: none" : "content-visibility: hidden";
      const fix = node.hasAttribute("hidden")
        ? unset(node, "hidden")
        : rule(node, s.display === "none" ? "display: revert;" : "content-visibility: visible;");
      return finding("hidden", node, "It is not rendered", `${describe(node)} has ${what}, so ${name} is not shown.`, fix);
    }
  }
  if (style(el).visibility !== "visible") {
    const from = origin(el, (p) => style(p).visibility !== "visible");
    return finding("hidden", from, "It is hidden", `visibility: ${style(el).visibility} starts at ${describe(from)}.`, rule(from, "visibility: visible;"));
  }
  return null;
}

function inertFinding(el: Element): Finding | null {
  const modal = topModal(el.ownerDocument);
  if (modal && !contains(modal, el)) {
    return finding("inert", modal, "A modal is open", `While ${describe(modal)} is open, everything outside it is inert.`, "<!-- close the dialog -->");
  }
  for (const node of chain(el)) {
    if (node.hasAttribute("inert")) {
      return finding("inert", node, "It is inert", `${describe(node)} has the inert attribute, which disables it.`, unset(node, "inert"));
    }
    // A modal dialog is not affected by inert on its ancestors.
    if (node === modal) break;
  }
  return null;
}

function disabledFinding(el: Element): Finding | null {
  // A disabled fieldset still leaves the controls in its first legend working.
  const off = chain(el).find((n) => n.matches(":disabled") && (n === el || n.localName !== "fieldset"));
  if (!off) return null;
  if (!off.hasAttribute("disabled")) {
    let box = off.parentElement;
    while (box && !box.matches("[disabled]")) box = box.parentElement;
    if (box) {
      return finding("disabled", box, `Disabled by its <${box.localName}>`, `${describe(box)} is disabled, so ${describe(off)} is too.`, unset(box, "disabled"));
    }
  }
  return finding("disabled", off, "It is disabled", `${describe(off)} has the disabled attribute, so the browser sends it no click.`, unset(off, "disabled"));
}

function pointerEventsFinding(el: Element): Finding | null {
  const none = (e: Element) => style(e).pointerEvents === "none";
  if (!none(el)) return null;
  const from = origin(el, none);
  const where = from === el ? "It has" : `${describe(from)} has`;
  return finding("pointer-events", from, "pointer-events: none", `${where} pointer-events: none, so clicks pass through.`, rule(from, "pointer-events: auto;"));
}

function ariaFinding(el: Element): Finding | null {
  const node = chain(el).find((n) => n.getAttribute("aria-disabled") === "true");
  if (!node) return null;
  return finding("aria-disabled", node, "Marked aria-disabled", `${describe(node)} says it is disabled, but the browser still sends the click. Only the page's script can ignore it.`, unset(node, "aria-disabled"), false);
}

const holdsFixed = (s: CSSStyleDeclaration) =>
  [s.transform, s.translate, s.rotate, s.scale, s.perspective, s.filter].some((v) => v && v !== "none") ||
  /paint|layout|strict|content/.test(s.contain) ||
  /transform|perspective|filter/.test(s.willChange);

const edges = (r: DOMRect): Box => [r.left, r.top, r.right, r.bottom];

function paddingBox(el: Element): Box {
  const [left, top, right, bottom] = edges(rectOf(el));
  const s = style(el);
  return [
    left + parseFloat(s.borderLeftWidth),
    top + parseFloat(s.borderTopWidth),
    right - parseFloat(s.borderRightWidth),
    bottom - parseFloat(s.borderBottomWidth),
  ];
}

const cut = (a: Box, b: Box): Box => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const area = (b: Box) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);

/** The part of the element left after ancestors with overflow have cut it. */
function clipBox(el: Element, rect: Box) {
  const doc = el.ownerDocument;
  let box: Box = rect;
  let by: Element | null = null;
  let scrolls = false;
  let position = style(el).position;
  for (let node = up(el); node && node !== doc.body && node !== doc.documentElement; node = up(node)) {
    const s = style(node);
    // Positioned elements escape the overflow of ancestors that do not contain them.
    if (position === "fixed" && !holdsFixed(s)) continue;
    if (position === "absolute" && s.position === "static" && !holdsFixed(s)) continue;
    position = s.position;
    const x = s.overflowX !== "visible";
    const y = s.overflowY !== "visible";
    if ((!x && !y) || s.display === "inline" || s.display === "contents") continue;
    const pad = paddingBox(node);
    const next = cut(box, [x ? pad[0] : -Infinity, y ? pad[1] : -Infinity, x ? pad[2] : Infinity, y ? pad[3] : Infinity]);
    if (area(next) < area(box) - 1) {
      by = node;
      scrolls = /auto|scroll/.test(s.overflowX + s.overflowY);
    }
    box = next;
  }
  return { box, by, scrolls, position };
}

/** The 2D part of every transform on the element and its ancestors. */
function linear(el: Element): DOMMatrix {
  let total = new DOMMatrix();
  for (const node of chain(el)) {
    const s = style(node);
    let own = new DOMMatrix(s.transform);
    if (s.scale && s.scale !== "none") own = new DOMMatrix(`scale(${s.scale.replace(" ", ",")})`).multiply(own);
    if (s.rotate && s.rotate !== "none") own = new DOMMatrix(`rotate(${s.rotate})`).multiply(own);
    total = own.multiply(total);
  }
  return total;
}

/** False for points in the cut-away part of a rounded corner. */
function inShape(s: CSSStyleDeclaration, x: number, y: number, w: number, h: number): boolean {
  const corners = [
    [s.borderTopLeftRadius, x, y],
    [s.borderTopRightRadius, w - x, y],
    [s.borderBottomRightRadius, w - x, h - y],
    [s.borderBottomLeftRadius, x, h - y],
  ] as const;
  return corners.every(([radius, dx, dy]) => {
    const [a, b = a] = radius.split(" ");
    let rx = a.endsWith("%") ? (parseFloat(a) / 100) * w : parseFloat(a);
    let ry = b.endsWith("%") ? (parseFloat(b) / 100) * h : parseFloat(b);
    const shrink = Math.min(1, w / (2 * rx || 1), h / (2 * ry || 1));
    rx *= shrink;
    ry *= shrink;
    if (dx >= rx || dy >= ry) return true;
    return ((rx - dx) / rx) ** 2 + ((ry - dy) / ry) ** 2 <= 1;
  });
}

const fifths = [0.1, 0.3, 0.5, 0.7, 0.9];

function grid([left, top, right, bottom]: Box): Point[] {
  return fifths.flatMap((u) => fifths.map((v): Point => [left + u * (right - left), top + v * (bottom - top)]));
}

function samplePoints(el: Element, visible: Box): Point[] {
  const inside = ([x, y]: Point) => x >= visible[0] && y >= visible[1] && x < visible[2] && y < visible[3];
  const rects = [...el.getClientRects()];
  // Text that wraps has one box per line, with gaps between them.
  if (rects.length > 1) return rects.slice(0, 6).flatMap((r) => grid(cut(edges(r), visible)).filter(inside));
  const r = rectOf(el);
  const s = style(el);
  const { offsetWidth: w, offsetHeight: h } = el as HTMLElement;
  const m = linear(el);
  if (w && h && (Math.abs(m.b) > 1e-4 || Math.abs(m.c) > 1e-4)) {
    // Rotated or skewed: the bounding box has empty corners, so sample the element's own box.
    const cx = (r.left + r.right) / 2;
    const cy = (r.top + r.bottom) / 2;
    const points = fifths.flatMap((u) =>
      fifths.flatMap((v): Point[] => {
        if (!inShape(s, u * w, v * h, w, h)) return [];
        const x = (u - 0.5) * w;
        const y = (v - 0.5) * h;
        return [[cx + m.a * x + m.c * y, cy + m.b * x + m.d * y]];
      }),
    );
    const shown = points.filter(inside);
    if (shown.length) return shown;
  }
  return grid(visible).filter(([x, y]) => inShape(s, x - r.left, y - r.top, r.width, r.height));
}

function reaches(target: Element, hit: Element): boolean {
  if (contains(target, hit)) return true;
  const labels = (target as HTMLInputElement).labels;
  if (!labels) return false;
  return [...labels].some((label) => {
    if (!contains(label, hit)) return false;
    const other = hit.closest(CONTROLS);
    return !other || other === label || other === target;
  });
}

/** The layer to name for a hit: the nearest positioned box around it that does not also hold the target. */
function layerOf(hit: Element, target: Element): Element {
  const around = new Set(chain(target));
  for (let node: Element | null = hit; node && !around.has(node); node = up(node)) {
    if (style(node).position !== "static") return node;
  }
  return hit;
}

const clear = (colour: string) => colour === "transparent" || /(,\s*0|\/\s*0)\)$/.test(colour);

function paints(el: Element): boolean {
  const s = style(el);
  if (!clear(s.backgroundColor) || s.backgroundImage !== "none" || s.boxShadow !== "none") return true;
  if (s.getPropertyValue("backdrop-filter") !== "none") return true;
  return s.borderStyle !== "none";
}

function isInvisible(el: Element): boolean {
  if (chain(el).some((n) => Number(style(n).opacity) === 0)) return true;
  if ((el as HTMLElement).innerText?.trim()) return false;
  return ![el, ...el.querySelectorAll("*")].slice(0, 200).some((n) => n.matches("img, svg, canvas, video, iframe, input, select, textarea") || paints(n));
}

function positionedPseudo(el: Element): "::before" | "::after" | null {
  for (const pseudo of ["::after", "::before"] as const) {
    const s = style(el, pseudo);
    if (s.content !== "none" && s.content !== "normal" && s.position !== "static" && s.pointerEvents !== "none" && s.display !== "none") return pseudo;
  }
  return null;
}

function blockedBy(target: Element, culprit: Element, point: Point, percent: number): Finding {
  const name = describe(target);
  const over = describe(culprit);
  const share = percent >= 100 ? "all" : `${percent}%`;

  if (contains(culprit, target)) {
    const pseudo = positionedPseudo(culprit);
    if (pseudo) {
      return finding("pseudo-element", culprit, `${pseudo} is in the way`, `Clicks on ${share} of ${name} land on ${over}, which has a positioned ${pseudo}. That is probably the cover.`, rule(culprit, "pointer-events: none;", pseudo), false);
    }
    const sunk = chain(target).find((n) => n !== culprit && contains(culprit, n) && (zIndexOf(n) ?? 0) < 0);
    if (sunk) {
      return finding("covered", culprit, "It is behind its container", `${describe(sunk)} has a negative z-index, so it is drawn behind ${over} on ${share} of ${name}.`, rule(sunk, "z-index: auto;"));
    }
    return finding("covered", culprit, "Its container takes the click", `Clicks on ${share} of ${name} land on ${over} around it. It may be clipped, or ${over} draws over it.`, `/* check its clip-path */`, false);
  }

  const [x, y] = point;
  const outside = ![...culprit.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  const pseudo = outside ? positionedPseudo(culprit) : null;
  const invisible = !pseudo && isInvisible(culprit);
  const passThrough = rule(culprit, "pointer-events: none;", pseudo ?? "");

  const { a, b } = compareStacking(target, culprit);
  const theirs = b?.zIndex ?? zIndexOf(culprit) ?? 0;
  const path = chain(target);
  const trapped = a && a.zIndex <= theirs ? path.slice(0, path.indexOf(a.element)).find((n) => (zIndexOf(n) ?? -Infinity) > theirs) : undefined;

  if (a && trapped) {
    const ours = zIndexOf(trapped)!;
    const trap = a.element;
    return finding(
      "z-index-trap",
      culprit,
      `z-index: ${ours} is trapped`,
      `${describe(trapped)} has z-index ${ours}, but only inside ${describe(trap)}, a stacking context made by ${a.reason}. ` +
        `${describe(trap)} itself is below ${over} (z-index ${theirs}).`,
      invisible ? passThrough : `${raise(trap, theirs + 1)}\n/* or remove "${a.reason}" from ${selector(trap)} */`,
    );
  }
  if (invisible) {
    return finding("covered", culprit, "An invisible element is on top", `${over} cannot be seen, but takes the clicks on ${share} of ${name}.`, passThrough);
  }
  if (pseudo) {
    return finding("covered", culprit, `Something ${over} draws is on top`, `${over} takes clicks outside its own box. Its ${pseudo} is probably stretched over ${name}.`, passThrough, false);
  }
  const position = style(culprit).position;
  if (position === "sticky" || position === "fixed") {
    const title = `A ${position} element is on top`;
    const covers = `${over} stays put and covers ${share} of ${name}.`;
    // A negative margin that slides the target under the bar is the thing to undo; scrolling would not help.
    const pulled = path.find((n) => !contains(n, culprit) && parseFloat(style(n).marginTop) < 0);
    if (pulled) {
      return finding("covered", culprit, title, `${covers} ${describe(pulled)} is pulled up under it by margin-top: ${style(pulled).marginTop}.`, rule(pulled, "margin-top: 0;"));
    }
    const bar = rectOf(culprit);
    let scroller = up(culprit);
    while (scroller && !/auto|scroll/.test(style(scroller).overflowY)) scroller = up(scroller);
    const frame = scroller ? rectOf(scroller) : { top: 0, bottom: innerHeight };
    const side = bar.top + bar.bottom > frame.top + frame.bottom ? "bottom" : "top";
    return finding("covered", culprit, title, covers, `${scroller ? selector(scroller) : "html"} { scroll-padding-${side}: ${Math.ceil(bar.height)}px; }`);
  }
  return finding("covered", culprit, "Another element is on top", `${over} covers ${share} of ${name} and takes the clicks.`, `${raise(target, theirs + 1)}\n/* or */\n${passThrough}`);
}

/** Says why a click may not reach this element. Reads the page and changes nothing. */
export function explain(target: Element): Diagnosis {
  const findings: Finding[] = [];
  const add = (f: Finding | null) => f && findings.push(f);
  const result = (reachable: number): Diagnosis => {
    add(ariaFinding(target));
    const clickable = reachable > 0.999 ? "yes" : reachable > 0 ? "partly" : "no";
    if (!findings.length) {
      add(finding("none", null, "Nothing is in the way", `The browser delivers the click to ${describe(target)}. If nothing happens, the cause is in JavaScript.`, "getEventListeners($0)"));
    }
    return { target, clickable, reachable, findings };
  };

  const hidden = hiddenFinding(target);
  if (hidden) {
    add(hidden);
    add(disabledFinding(target));
    return result(0);
  }
  add(inertFinding(target));
  add(disabledFinding(target));
  add(pointerEventsFinding(target));
  // Hit tests skip inert and pointer-events: none elements, so they say nothing about those.
  const testable = !findings.some((f) => f.cause === "inert" || f.cause === "pointer-events");
  const off = findings.length > 0;

  const doc = target.ownerDocument;
  const view = doc.defaultView!;
  const rect = rectOf(target);
  const name = describe(target);

  if (rect.width < 1 || rect.height < 1) {
    add(finding("no-size", target, "It has no size", `${name} is ${Math.round(rect.width)} by ${Math.round(rect.height)} pixels, too small to click.`, rule(target, "min-width: 44px; min-height: 44px; transform: none;")));
    return result(0);
  }

  const full = edges(rect);
  const { box, by, scrolls, position } = clipBox(target, full);
  const shown = area(box) / area(full);
  if (by && shown < 0.999) {
    if (scrolls) {
      if (!area(box)) {
        add(finding("off-screen", by, "Scrolled out of view", `${name} is inside ${describe(by)}, so scroll to it.`, `/* scroll inside ${selector(by)} */`));
        return result(0);
      }
    } else {
      const gone = area(box) ? `${Math.round((1 - shown) * 100)}% of` : "all of";
      add(finding("clipped", by, "Cut off by overflow", `${describe(by)} hides ${gone} ${name} because of its overflow.`, rule(by, "overflow: visible;")));
      if (!area(box)) return result(0);
    }
  }

  const screen: Box = [0, 0, doc.documentElement.clientWidth, doc.documentElement.clientHeight];
  const visible = cut(box, screen);
  if (!area(visible)) {
    const stuck = position === "fixed" || rect.right + view.scrollX <= 0 || rect.bottom + view.scrollY <= 0;
    add(
      stuck
        ? finding("off-screen", target, "Placed off screen", `${name} is where scrolling cannot reach.`, rule(target, "left: 0; top: 0; transform: none;"))
        : finding("off-screen", target, "Off screen", `${name} is outside the window. Scroll to it, then check again.`, "/* scroll to it */"),
    );
    return result(0);
  }
  if (!testable) return result(0);

  let total = 0;
  let reached = 0;
  const blockers = new Map<Element, { count: number; point: Point }>();
  for (const point of samplePoints(target, visible)) {
    const hit = hitTest(doc, ...point);
    if (!hit) continue;
    total++;
    if (reaches(target, hit)) {
      reached++;
      continue;
    }
    const layer = layerOf(hit, target);
    const entry = blockers.get(layer) ?? { count: 0, point };
    entry.count++;
    blockers.set(layer, entry);
  }
  [...blockers]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 3)
    .forEach(([culprit, { count, point }]) => add(blockedBy(target, culprit, point, Math.round((count / total) * 100))));

  return result(off || !total ? 0 : shown * (reached / total));
}
