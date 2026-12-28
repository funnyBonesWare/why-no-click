import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Page } from "playwright-core";
import { setup } from "./browser";

let env: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  env = await setup();
});
afterAll(() => env.close());

function run(page: Page, selector = "#target") {
  return page.evaluate(async (selector) => {
    const path = "/dist/index.js";
    const { explain } = (await import(path)) as typeof import("../src/index");
    const host = document.querySelector("x-card");
    const d = explain((host?.shadowRoot ?? document).querySelector(selector)!);
    const name = (el: Element | null) => el && (el.id ? `#${el.id}` : el.className ? `.${el.className}` : el.localName);
    return {
      clickable: d.clickable,
      reachable: d.reachable,
      findings: d.findings.map((f) => ({ cause: f.cause, culprit: name(f.culprit), certain: f.certain, fix: f.fix, detail: f.detail })),
    };
  }, selector);
}

type Case = [fixture: string, cause: string, culprit: string | null, clickable: string, fix: RegExp];

const broken: Case[] = [
  ["covered", "covered", ".banner", "no", /z-index: 1/],
  ["invisible-overlay", "covered", ".overlay", "no", /div\.overlay \{ pointer-events: none; \}/],
  ["z-index-trap", "z-index-trap", ".promo", "no", /z-index: 11/],
  ["pseudo-element", "pseudo-element", ".card", "no", /div\.card::after \{ pointer-events: none; \}/],
  ["pointer-events", "pointer-events", ".panel", "no", /div\.panel \{ pointer-events: auto; \}/],
  ["disabled", "disabled", "fieldset", "no", /disabled attribute from fieldset/],
  ["disabled-attribute", "disabled", "#target", "no", /disabled attribute/],
  ["inert", "inert", ".drawer", "no", /inert attribute/],
  ["modal", "inert", "#dialog", "no", /close/],
  ["no-size", "no-size", "#target", "no", /min-width/],
  ["hidden", "hidden", ".menu", "no", /visibility: visible/],
  ["display-none", "hidden", ".menu", "no", /display: revert/],
  ["clipped", "clipped", ".box", "partly", /overflow: visible/],
  ["off-screen", "off-screen", "#target", "no", /scroll to it/],
  ["aria-disabled", "aria-disabled", "#target", "yes", /aria-disabled/],
  ["sticky-header", "covered", "header", "partly", /main \{ margin-top: 0; \}/],
  ["sticky-scrolled", "covered", "header", "partly", /div\.list \{ scroll-padding-top: 62px; \}/],
  ["fixed-bar", "covered", "footer", "no", /html \{ scroll-padding-bottom: 80px; \}/],
  ["absolute-trap", "z-index-trap", ".promo", "no", /^div\.note \{ z-index: 3; \}/],
];

describe("names the cause", () => {
  test.each(broken)("%s", async (fixture, cause, culprit, clickable, fix) => {
    const page = await env.open(fixture);
    const d = await run(page);
    expect(d.findings.map((f) => f.cause as string)).toEqual([cause]);
    expect(d.findings[0].culprit).toBe(culprit);
    expect(d.findings[0].fix).toMatch(fix);
    expect(d.clickable).toBe(clickable as "yes");
    expect(d.findings[0].certain).toBe(!["pseudo-element", "aria-disabled"].includes(cause));
    await page.close();
  });

  test("z-index trap explains what made the context", async () => {
    const page = await env.open("z-index-trap");
    const [f] = (await run(page)).findings;
    expect(f.detail).toContain("9999");
    expect(f.detail).toContain("div.card");
    expect(f.detail).toContain("transform");
    await page.close();
  });

  test("inside an open shadow root", async () => {
    const page = await env.open("shadow");
    const d = await run(page);
    expect(d.findings.map((f) => [f.cause, f.culprit])).toEqual([["covered", ".veil"]]);
    expect(d.findings[0].fix).toContain("shadow styles of x-card");
    await page.close();
  });
});

const clean = [
  ...broken.map(([name]) => name),
  "javascript",
  "round",
  "rotated",
  "label",
  "wrapped-link",
  "scroller",
  "escapes-overflow",
].map((name) => `${name}.clean`);

describe("no false alarm", () => {
  test.each([...clean, "javascript"])("%s", async (fixture) => {
    const page = await env.open(fixture);
    const d = await run(page);
    expect(d.findings.map((f) => f.cause)).toEqual(["none"]);
    expect(d.clickable).toBe("yes");
    expect(d.reachable).toBe(1);
    await page.close();
  });
});

test("explain() leaves DOM, styles, scroll and focus unchanged", async () => {
  for (const fixture of ["menu", "off-screen", "clipped", "modal", "shadow"]) {
    const page = await env.open(fixture);
    if (fixture === "menu") await page.focus("#field");
    await page.evaluate(() => scrollTo(0, 5));
    const snapshot = () =>
      page.evaluate(() => ({
        html: document.documentElement.outerHTML,
        shadow: document.querySelector("x-card")?.shadowRoot?.innerHTML,
        styles: [...document.querySelectorAll("*")].map((el) => getComputedStyle(el).cssText + getComputedStyle(el).zIndex + getComputedStyle(el).pointerEvents),
        scroll: [scrollX, scrollY, ...[...document.querySelectorAll("*")].map((el) => el.scrollTop)],
        focus: document.activeElement?.outerHTML,
      }));
    await page.evaluate(() => {
      const state = window as unknown as { changes: number };
      state.changes = 0;
      new MutationObserver((list) => (state.changes += list.length)).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    const before = await snapshot();
    await run(page);
    expect(await snapshot()).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { changes: number }).changes)).toBe(0);
    await page.close();
  }
});
