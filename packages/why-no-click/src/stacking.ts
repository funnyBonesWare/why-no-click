import { chain, style, up } from "./dom.js";

export interface StackingContext {
  element: Element;
  /** The declaration that made this context, such as "transform: translateY(0px)". */
  reason: string;
  zIndex: number;
}

/** The z-index that actually takes effect on this element, or null. */
export function zIndexOf(el: Element): number | null {
  const s = style(el);
  if (s.zIndex === "auto") return null;
  const parent = up(el);
  const applies = s.position !== "static" || (parent !== null && /flex|grid/.test(style(parent).display));
  return applies ? Number(s.zIndex) : null;
}

export function contextReason(el: Element): string | null {
  if (el === el.ownerDocument.documentElement) return "root";
  if (el.matches(":modal, :popover-open, :fullscreen")) return "top layer";
  const s = style(el);
  const z = zIndexOf(el);
  if (z !== null) return `z-index: ${z}`;
  if (s.position === "fixed" || s.position === "sticky") return `position: ${s.position}`;
  if (Number(s.opacity) < 1) return `opacity: ${s.opacity}`;
  for (const name of ["transform", "translate", "rotate", "scale", "filter", "backdrop-filter", "perspective", "clip-path", "mask-image"]) {
    const value = s.getPropertyValue(name);
    // Computed transforms come back as matrices, which tell the reader nothing.
    if (value && value !== "none") return value.startsWith("matrix") ? name : `${name}: ${value}`;
  }
  if (s.mixBlendMode !== "normal") return `mix-blend-mode: ${s.mixBlendMode}`;
  if (s.isolation === "isolate") return "isolation: isolate";
  if (/transform|translate|rotate|scale|opacity|filter|perspective|z-index|isolation|clip-path|mask|position/.test(s.willChange)) {
    return `will-change: ${s.willChange}`;
  }
  if (/layout|paint|strict|content/.test(s.contain)) return `contain: ${s.contain}`;
  return null;
}

/** Every stacking context around an element, outermost first, including its own. */
export function stackingChain(el: Element): StackingContext[] {
  const list: StackingContext[] = [];
  for (const node of chain(el).reverse()) {
    const reason = contextReason(node);
    if (reason) list.push({ element: node, reason, zIndex: zIndexOf(node) ?? 0 });
  }
  return list;
}

/** The two contexts that compete inside the innermost context both elements share. */
export function compareStacking(a: Element, b: Element): { a?: StackingContext; b?: StackingContext } {
  const left = stackingChain(a);
  const right = stackingChain(b);
  let i = 0;
  while (i < left.length && i < right.length && left[i].element === right[i].element) i++;
  return { a: left[i], b: right[i] };
}
