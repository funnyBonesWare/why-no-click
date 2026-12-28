export const HOST_TAG = "why-no-click";
export const CONTROLS = "a[href],button,input:not([type=hidden]),select,textarea,summary,label";

/** Parent in the rendered tree: through slots and out of shadow roots. */
export function up(el: Element): Element | null {
  return el.assignedSlot ?? el.parentElement ?? (el.getRootNode() as Partial<ShadowRoot>).host ?? null;
}

export function chain(el: Element): Element[] {
  const list: Element[] = [];
  for (let node: Element | null = el; node; node = up(node)) list.push(node);
  return list;
}

export function contains(outer: Element, inner: Element): boolean {
  return chain(inner).includes(outer);
}

export function style(el: Element, pseudo?: string): CSSStyleDeclaration {
  return getComputedStyle(el, pseudo);
}

function first(root: Document | ShadowRoot, x: number, y: number): Element | undefined {
  return root.elementsFromPoint(x, y).find((e) => e.localName !== HOST_TAG);
}

/** The element a click at this point would reach, inside open shadow roots, ignoring this tool. */
export function hitTest(doc: Document, x: number, y: number): Element | null {
  let hit = first(doc, x, y) ?? null;
  while (hit?.shadowRoot) {
    const inner = first(hit.shadowRoot, x, y);
    if (!inner || inner === hit || !contains(hit, inner)) break;
    hit = inner;
  }
  return hit;
}

export function deepAll(root: Document | ShadowRoot, selector: string, out: Element[] = []): Element[] {
  for (const el of root.querySelectorAll("*")) {
    if (el.localName === HOST_TAG) continue;
    if (el.matches(selector)) out.push(el);
    if (el.shadowRoot) deepAll(el.shadowRoot, selector, out);
  }
  return out;
}

export function topModal(doc: Document): Element | undefined {
  const modals = deepAll(doc, "dialog:modal");
  if (modals.length < 2) return modals[0];
  // Document order says nothing about top layer order; the backdrop at a corner does.
  const hit = hitTest(doc, 1, 1);
  return modals.findLast((m) => hit && contains(m, hit)) ?? modals.at(-1);
}

const plain = /^[a-zA-Z_][\w-]{0,30}$/;

function step(el: Element): string {
  const classes = [...el.classList].filter((c) => plain.test(c)).slice(0, 2);
  return el.localName + classes.map((c) => "." + c).join("");
}

/** A short selector that finds this element within its own document or shadow root. */
export function selector(el: Element): string {
  const root = el.getRootNode() as Document | ShadowRoot;
  const unique = (s: string) => root.querySelectorAll(s).length === 1;
  if (el === el.ownerDocument.documentElement || el === el.ownerDocument.body) return el.localName;
  if (el.id && unique("#" + CSS.escape(el.id))) return el.localName + "#" + CSS.escape(el.id);
  let path = step(el);
  let node = el;
  for (let depth = 0; !unique(path) && node.parentElement && depth < 4; depth++) {
    const parent: Element = node.parentElement;
    const same = [...parent.children].filter((c) => c.localName === node.localName);
    if (same.length > 1 && parent.querySelectorAll(":scope > " + step(node)).length > 1) {
      path = path.replace(step(node), `${step(node)}:nth-of-type(${same.indexOf(node) + 1})`);
    }
    node = parent;
    path = (node.id ? "#" + CSS.escape(node.id) : step(node)) + " > " + path;
  }
  return path;
}

export function describe(el: Element): string {
  const host = (el.getRootNode() as Partial<ShadowRoot>).host;
  return host ? `${selector(el)} (inside ${describe(host)})` : selector(el);
}
