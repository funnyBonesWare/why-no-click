import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

const root = join(import.meta.dir, "..");

export const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; require-trusted-types-for 'script'";

export async function setup() {
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const path = url.pathname.slice(1);
      const file = Bun.file(join(root, path.startsWith("dist/") ? path : `test/fixtures/${path}`));
      if (!(await file.exists())) return new Response("", { status: 404 });
      const headers = new Headers({ "content-type": file.type });
      if (url.searchParams.has("csp")) headers.set("content-security-policy", CSP);
      return new Response(file, { headers });
    },
  });
  const browser: Browser = await chromium.launch({ channel: "chrome", headless: true });
  const open = async (name: string, query = "", viewport = { width: 1000, height: 700 }): Promise<Page> => {
    const page = await browser.newPage({ viewport });
    await page.goto(`${server.url}${name}.html${query}`);
    return page;
  };
  const close = async () => {
    await browser.close();
    server.stop(true);
  };
  return { open, close, url: String(server.url) };
}
