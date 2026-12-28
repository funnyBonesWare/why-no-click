import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

const root = join(import.meta.dir, "..");
let server: Bun.Subprocess<"ignore", "pipe", "inherit">;
let browser: Browser;
let url = "";

beforeAll(async () => {
  server = Bun.spawn([process.execPath, "scripts/serve.ts"], { cwd: root, env: { ...process.env, PORT: "0" }, stdout: "pipe" });
  const { value } = await server.stdout.getReader().read();
  url = new TextDecoder().decode(value).match(/http\S+/)![0];
  browser = await chromium.launch({ channel: "chrome", headless: true });
});

afterAll(async () => {
  await browser.close();
  server.kill();
});

const errors: string[] = [];

async function open(width = 1280, height = 800): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: "networkidle" });
  // The bookmarklet address is set once the page is running.
  await page.locator('a.tape[href^="javascript:"]').waitFor();
  await settle(page);
  return page;
}

const settle = (page: Page) =>
  page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((animation) => animation.finished));
  });

async function diagnose(page: Page, selector: string) {
  await page.locator(selector).evaluate((el) => el.closest("article")!.scrollIntoView({ block: "center", behavior: "instant" }));
  return page.evaluate(async (selector) => {
    const path = "/index.js";
    const { explain } = (await import(path)) as typeof import("../packages/why-no-click/src/index");
    const result = explain(document.querySelector(selector)!);
    return {
      clickable: result.clickable,
      findings: result.findings.map((f) => ({ cause: f.cause as string, culprit: f.culprit?.className ?? null, fix: f.fix })),
    };
  }, selector);
}

/** Clicks with the real mouse at a height within the button, and reads what the exhibit says. */
async function click(page: Page, selector: string, height: number) {
  const box = (await page.locator(selector).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * height);
  return page.locator(selector).evaluate((el) => el.closest("article")!.querySelector('[role="status"]')!.textContent);
}

type Exhibit = [name: string, target: string, cause: string, culprit: RegExp, clickable: string, fix: RegExp, success: string, aim?: number];

const exhibits: Exhibit[] = [
  ["ticket", ".ticket__buy", "covered", /^ticket__veil$/, "no", /ticket__veil \{ pointer-events: none; \}/, "Ticket booked"],
  ["cookie", ".cookie__accept", "z-index-trap", /^cookie__promo$/, "no", /^div\.cookie__notice\.\S+ \{ z-index: 3; \}/, "Cookies accepted"],
  ["upload", ".upload__send", "pointer-events", /upload__send--loading/, "no", /pointer-events: auto/, "File sent"],
  ["address", ".address__save", "disabled", /^address__fields$/, "no", /disabled attribute from fieldset/, "Address saved"],
  ["recipe", ".recipe__link", "pseudo-element", /^recipe$/, "no", /div\.recipe::after \{ pointer-events: none; \}/, "Recipe opened"],
  ["messages", ".messages__reply", "covered", /^messages__header$/, "partly", /ul\.messages__items\S* \{ margin-top: 0; \}/, "Reply started", 0.12],
];

describe.each([
  ["desktop", 1280, 800],
  ["phone", 375, 700],
])("the broken desk, %s", (_size, width, height) => {
  test.each(exhibits)(
    "%s is diagnosed, fails a real click, and works once fixed",
    async (_name, target, cause, culprit, clickable, fix, success, aim = 0.5) => {
      const page = await open(width, height);
      const broken = await diagnose(page, target);
      expect(broken.findings.map((f) => f.cause)).toEqual([cause]);
      expect(broken.findings[0].culprit).toMatch(culprit);
      expect(broken.findings[0].fix).toMatch(fix);
      if (clickable === "partly") expect(broken.clickable).toBe("partly");
      else expect(broken.clickable).not.toBe("yes");
      expect(await click(page, target, aim)).toBe("No response yet.");

      const article = page.locator("article", { has: page.locator(target) });
      await article.getByRole("button", { name: "Apply the fix" }).click();
      await article.and(page.locator('[data-phase="fixed"]')).waitFor();
      await settle(page);
      const fixed = await diagnose(page, target);
      expect(fixed.findings.map((f) => f.cause)).toEqual(["none"]);
      expect(fixed.clickable).toBe("yes");
      expect(await click(page, target, aim)).toContain(success);
      await page.close();
    },
  );
});

test("the server sends the description and tags, without the bookmarklet", async () => {
  const html = await (await fetch(url)).text();
  expect(html).toContain("Point at a button that will not click and see what is blocking it");
  expect(html).toContain('rel="canonical" href="https://why-no-click.sahilsiddiqui.xyz/"');
  expect(html).toContain('"@type":"WebApplication"');
  expect(html).toContain("may block bookmarklets");
  expect(html.length).toBeLessThan(60_000);
  const title = html.match(/<title>(.*?)<\/title>/)![1];
  expect(title.length).toBeLessThanOrEqual(65);
  const description = html.match(/name="description" content="(.*?)"/)![1];
  expect(description.length).toBeGreaterThanOrEqual(70);
  expect(description.length).toBeLessThanOrEqual(160);
});

test("serves the script and module to other origins", async () => {
  for (const file of ["index.js", "why-no-click.js"]) {
    const response = await fetch(url + file);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("content-type")).toContain("javascript");
  }
  // The documented console line, run from a page on another origin.
  const other = Bun.serve({ port: 0, fetch: () => new Response("<button>Buy</button>", { headers: { "content-type": "text/html" } }) });
  const page = await browser.newPage();
  await page.goto(String(other.url));
  const cause = await page.evaluate(async (path) => {
    const { explain } = (await import(path)) as typeof import("../packages/why-no-click/src/index");
    return explain(document.querySelector("button")!).findings[0].cause;
  }, url + "index.js");
  expect(cause).toBe("none");
  await page.close();
  other.stop(true);
});

test("the button and the tape start the tool, and the tape carries the whole bookmarklet", async () => {
  const page = await open();
  const bookmarklet = (await Bun.file(join(root, "packages/why-no-click/dist/bookmarklet.txt")).text()).trim();
  expect(await page.locator("a.tape").getAttribute("href")).toBe(bookmarklet);
  for (const start of [page.getByRole("button", { name: "Start the tool" }).first(), page.locator("a.tape")]) {
    await start.click();
    await page.locator("why-no-click .panel").waitFor();
    await page.locator(".ticket__buy").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = (await page.locator(".ticket__buy").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect(await page.locator("why-no-click .panel").textContent()).toContain("ticket__veil");
    await page.locator("why-no-click .panel").getByRole("button", { name: "Close" }).click();
    expect(await page.locator("why-no-click").count()).toBe(0);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  }
  await page.close();
});

test.each([
  [1280, 800],
  [1024, 768],
  [375, 700],
])("every label overlaps the top of its card at %ix%i", async (width, height) => {
  const page = await open(width, height);
  const gaps = await page.locator("article.exhibit").evaluateAll((articles) =>
    articles.map((article) => {
      const label = article.querySelector(".exhibit__label")!.getBoundingClientRect();
      const card = article.querySelector(".exhibit__card")!.getBoundingClientRect();
      return { above: card.top - label.top, overlap: label.bottom - card.top };
    }),
  );
  expect(gaps.length).toBe(6);
  for (const { above, overlap } of gaps) {
    expect(above).toBeGreaterThan(0);
    expect(overlap).toBeGreaterThan(0);
  }
  await page.close();
});

test.each([
  [1280, 800],
  [375, 700],
])("starting, picking and closing never scroll the page at %ix%i", async (width, height) => {
  const page = await open(width, height);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("smooth");
  const panel = page.locator("why-no-click .panel");
  // Longer than a smooth scroll takes to get going.
  const rest = () => page.waitForTimeout(400);
  const watch = () =>
    page.evaluate(() => {
      const state = window as unknown as { moved: number[] };
      state.moved = [];
      addEventListener("scroll", () => state.moved.push(scrollY), { passive: true });
      return scrollY;
    });
  const unmoved = async (y: number) => {
    await rest();
    expect(await page.evaluate(() => [scrollY, (window as unknown as { moved: number[] }).moved])).toEqual([y, []]);
  };

  for (const button of await page.getByRole("button", { name: "Start the tool" }).all()) {
    await button.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await rest();
    // By pointer.
    let y = await watch();
    await button.click();
    await panel.waitFor();
    await unmoved(y);
    await page.mouse.click(width / 2, 60);
    await panel.getByRole("button", { name: "Pick another" }).waitFor();
    await unmoved(y);
    await panel.getByRole("button", { name: "Pick another" }).click();
    await panel.getByRole("button", { name: "Close" }).click();
    await unmoved(y);
    // By keyboard.
    await button.focus();
    y = await watch();
    await page.keyboard.press("Enter");
    await panel.waitFor();
    await unmoved(y);
    for (const key of ["Tab", "ArrowDown", "ArrowDown", "ArrowUp", "Enter"]) await page.keyboard.press(key);
    await panel.getByRole("button", { name: "Pick another" }).waitFor();
    await unmoved(y);
    for (const key of ["Escape", "Escape"]) await page.keyboard.press(key);
    expect(await page.locator("why-no-click").count()).toBe(0);
    await unmoved(y);
  }
  await page.close();
});

test("no sideways scroll on a 375px phone", async () => {
  const page = await open(375, 700);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  // body hides overflow, so also look for anything sticking out past the edge.
  const wide = await page.evaluate(() =>
    [...document.querySelectorAll("h1, h2, h3, p, pre, button, a, li, .exhibit__card")]
      .filter((el) => el.getBoundingClientRect().right > 376)
      .map((el) => el.className || el.localName),
  );
  expect(wide).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "site-phone.png"), fullPage: true });
  await page.close();
  if (process.env.SHOTS) {
    const desk = await open();
    await desk.screenshot({ path: join(process.env.SHOTS, "site-desk.png"), fullPage: true });
    await desk.close();
  }
});

test("the result panel never covers the fix button on a desktop", async () => {
  await Promise.all(
    [1024, 1280, 1440].map(async (width) => {
      const page = await open(width, 800);
      for (const [name, target] of exhibits) {
        await page.locator(target).evaluate((el) => el.closest("article")!.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent!.includes("Start the tool"))!.click());
        await page.locator("why-no-click").waitFor({ state: "attached" });
        const box = (await page.locator(target).boundingBox())!;
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.getByRole("button", { name: "Pick another" }).waitFor();
        const free = await page.locator(target).evaluate((el) => {
          const fix = el.closest("article")!.querySelector(".exhibit__fix")!.getBoundingClientRect();
          return !!document.elementFromPoint(fix.x + fix.width / 2, fix.y + fix.height / 2)?.closest(".exhibit__fix");
        });
        expect({ width, name, free }).toEqual({ width, name, free: true });
        await page.getByRole("button", { name: "Close", exact: true }).click();
      }
      await page.close();
    }),
  );
});

test("no console errors", () => {
  expect(errors).toEqual([]);
});
