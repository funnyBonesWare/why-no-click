import { contains, CONTROLS, deepAll, describe, hitTest, HOST_TAG, topModal, style } from "./dom.js";
import { explain, type Diagnosis } from "./explain.js";
import { css } from "./styles.js";

const KEY = Symbol.for("why-no-click");
type Page = Window & { [KEY]?: () => void };

const PICKABLE =
  CONTROLS +
  ",[tabindex],[onclick],[contenteditable]," +
  ["button", "link", "menuitem", "tab", "checkbox", "switch", "radio", "option"].map((role) => `[role=${role}]`).join();

type Child = Node | string;
const keys = "Tab or arrow keys move, Enter picks, Escape closes.";

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
}

function button(label: string, action: () => void): HTMLButtonElement {
  const el = make("button", "", label);
  el.type = "button";
  el.addEventListener("click", action);
  return el;
}

const rectOf = (el: Element) => el.getBoundingClientRect();

function onScreen(el: Element): boolean {
  const r = rectOf(el);
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
}

const candidates = () => deepAll(document, PICKABLE).filter((el) => style(el).visibility === "visible" && el.getClientRects().length > 0);

/** Covered and pointer-events: none elements never win a hit test, so go by rectangles first. */
function pickAt(x: number, y: number): Element | null {
  const under = candidates().filter((el) => {
    const r = rectOf(el);
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  const size = (el: Element) => {
    const r = rectOf(el);
    return r.width * r.height;
  };
  const modal = topModal(document);
  const hit = hitTest(document, x, y);
  const inModal = modal && hit && contains(modal, hit) ? under.filter((el) => contains(modal, el)) : [];
  return (inModal.length ? inModal : under).sort((a, b) => size(a) - size(b))[0] ?? hit;
}

/** Opens the picker. Calling it while it is open does nothing. */
export function start(): void {
  const page = window as Page;
  if (page[KEY]) return;

  const before = document.activeElement as HTMLElement | null;
  const events = new AbortController();
  const host = document.createElement(HOST_TAG);
  host.setAttribute("popover", "manual");
  const root = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];

  const shield = make("div", "shield");
  const hover = make("div", "box target");
  const targetBox = make("div", "box target");
  const culpritBox = make("div", "box culprit", make("span", "tag", "in the way"));
  const line = make("div", "line");
  const panel = make("section", "panel");
  panel.setAttribute("aria-label", "why-no-click");
  const live = make("div", "live");
  live.setAttribute("role", "status");
  root.append(shield, hover, culpritBox, targetBox, line, panel, live);

  let picking = true;
  let target: Element | null = null;
  let culprit: Element | null = null;
  let hovered: Element | null = null;
  let index = -1;

  const place = (box: HTMLElement, el: Element | null) => {
    const r = el?.isConnected ? rectOf(el) : null;
    box.hidden = !r || (!r.width && !r.height);
    if (!r) return;
    box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  };

  const draw = () => {
    place(hover, picking ? hovered : null);
    place(targetBox, picking ? null : target);
    place(culpritBox, picking ? null : culprit);
    line.hidden = targetBox.hidden || culpritBox.hidden;
    if (line.hidden) return;
    const a = rectOf(target!);
    const b = rectOf(culprit!);
    const x = a.left + a.width / 2;
    const y = a.top + a.height / 2;
    const dx = b.left + b.width / 2 - x;
    const dy = b.top + b.height / 2 - y;
    line.style.cssText = `left:${x}px;top:${y}px;width:${Math.hypot(dx, dy)}px;rotate:${Math.atan2(dy, dx)}rad`;
  };

  const say = (text: string) => {
    live.textContent = text;
  };

  const pickingPanel = (note?: string) => {
    picking = true;
    target = culprit = hovered = null;
    index = -1;
    shield.hidden = false;
    panel.className = "panel hint";
    panel.replaceChildren(
      make("h2", "", "Click what will not respond"),
      make("p", "", note ?? keys),
      make("div", "actions", button("Close", stop)),
    );
    draw();
    say(note ?? keys);
  };

  const copy = (text: string, code: HTMLElement, control: HTMLButtonElement) => {
    const fallback = () => {
      const selection = (root as unknown as { getSelection?(): Selection | null }).getSelection?.() ?? getSelection();
      selection?.selectAllChildren(code);
      control.textContent = "Now copy it";
    };
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(text).then(() => {
      control.textContent = "Copied";
      say("Fix copied");
    }, fallback);
  };

  const verdict = (d: Diagnosis) => {
    if (d.clickable === "no") return "Cannot be clicked";
    if (d.clickable === "partly") return `Partly clickable: ${Math.round(d.reachable * 100)}%`;
    return "Click gets through";
  };

  const show = (el: Element) => {
    picking = false;
    target = el;
    culprit = null;
    shield.hidden = true;
    panel.className = "panel result";
    const body = make("div", "body");
    const again = button("Pick another", () => pickingPanel());
    let title: string;
    try {
      const d = explain(el);
      title = verdict(d);
      culprit = d.findings.find((f) => f.culprit && f.culprit !== el)?.culprit ?? null;
      body.append(make("p", "selector", describe(el)));
      if (el.localName === "iframe") body.append("Frames are skipped.");
      for (const f of d.findings) {
        const code = make("code", "", f.fix);
        const control: HTMLButtonElement = button("Copy fix", () => copy(f.fix, code, control));
        body.append(
          make(
            "article",
            f.culprit && f.culprit === culprit ? "blamed" : "",
            make("h3", "", f.title, ...(f.certain ? [] : [make("i", "", "not certain")])),
            make("p", "", f.detail),
            make("pre", "", code),
            control,
          ),
        );
      }
      say(`${title}. ${d.findings[0].title}. ${d.findings[0].detail}`);
    } catch (error) {
      title = "Could not read it";
      body.append(make("p", "", String(error)));
      say(title);
    }
    panel.replaceChildren(make("h2", "", title), body, make("div", "actions", again, button("Check again", () => show(el)), button("Close", stop)));
    const r = rectOf(el);
    // Keep the panel in the corner farthest from the element, so it does not cover what the reader needs next.
    panel.classList.toggle("top", r.top + r.height / 2 > innerHeight / 2);
    panel.classList.toggle("left", r.left + r.width / 2 > innerWidth / 2);
    draw();
    again.focus({ preventScroll: true });
  };

  const highlight = (el: Element | null) => {
    hovered = el;
    draw();
  };

  const move = (by: number) => {
    const all = candidates();
    const near = all.filter(onScreen);
    const list = near.length ? near : all;
    if (!list.length) return pickingPanel("No buttons or links here. Click the thing instead.");
    const at = list.indexOf((hovered ?? document.activeElement)!);
    index = at < 0 ? (by > 0 ? 0 : list.length - 1) : (at + (index < 0 ? 0 : by) + list.length) % list.length;
    highlight(list[index]);
    say(`${describe(list[index])} ${(list[index].textContent ?? "").trim().slice(0, 40)}`);
  };

  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const listen = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) =>
    addEventListener(type, fn, { capture: true, signal: events.signal });

  listen("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      swallow(e);
      if (picking) stop();
      else pickingPanel();
      return;
    }
    if (!picking) return;
    const forward = e.key === "ArrowDown" || e.key === "ArrowRight" || (e.key === "Tab" && !e.shiftKey);
    const back = e.key === "ArrowUp" || e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey);
    // Enter or Space on the Close button keeps its usual meaning.
    if ((e.key === "Enter" || e.key === " ") && root.activeElement?.localName === "button") return;
    if (!forward && !back && e.key !== "Enter" && e.key !== " ") return;
    swallow(e);
    if (forward || back) move(forward ? 1 : -1);
    else if (e.key === "Enter") {
      if (hovered) show(hovered);
      else move(1);
    }
  });

  const onShield = (e: Event) => picking && e.composedPath()[0] === shield;
  const presses = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "dblclick", "contextmenu"] as const;
  // Keeping the press away from the page stops open menus from closing and fields from losing focus.
  for (const type of presses) {
    listen(type, (e) => {
      if (!onShield(e)) return;
      e.stopImmediatePropagation();
      if (type === "mousedown" || type === "contextmenu") e.preventDefault();
    });
  }
  listen("click", (e) => {
    if (!onShield(e)) return;
    swallow(e);
    const el = pickAt(e.clientX, e.clientY);
    if (el) show(el);
  });
  listen("pointermove", (e) => {
    if (onShield(e)) highlight(pickAt(e.clientX, e.clientY));
    else if (picking && e.composedPath().includes(host)) highlight(null);
  });
  listen("scroll", draw);
  listen("resize", draw);

  // What happens in the tool stays in the tool.
  for (const type of [...presses, "keydown", "keyup", "click", "focusin", "focusout"]) {
    host.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type === "mousedown") e.preventDefault();
    });
  }

  // The host must sit inside an open modal dialog, or it is inert, and be the newest thing in the top layer.
  const mount = (raise = false) => {
    const parent = topModal(document) ?? document.documentElement;
    if (host.parentNode === parent && !raise) return;
    if (host.parentNode !== parent) parent.append(host);
    if (host.matches(":popover-open")) host.hidePopover();
    host.showPopover();
  };
  // Looking for a modal walks the whole page, so only do it when a dialog may have opened or closed.
  const observer = new MutationObserver((changes) => {
    const opened = changes.some((c) => c.attributeName === "open");
    if (opened || !host.isConnected) mount(opened);
  });
  addEventListener(
    "toggle",
    (e) => {
      if (e.target !== host && (e as ToggleEvent).newState === "open") mount(true);
    },
    { capture: true, signal: events.signal },
  );

  function stop() {
    events.abort();
    observer.disconnect();
    const hadFocus = document.activeElement === host;
    host.remove();
    delete page[KEY];
    if (hadFocus) before?.focus?.({ preventScroll: true });
  }

  page[KEY] = stop;
  mount();
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
  pickingPanel();
}

/** Closes the picker and removes everything it added. */
export function stop(): void {
  (window as Page)[KEY]?.();
}

export function toggle(): void {
  if ((window as Page)[KEY]) stop();
  else start();
}
