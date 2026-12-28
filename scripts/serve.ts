/** Serves the production build: static files from dist/, everything else from the Netlify function. */
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const entry = join(root, ".netlify/functions-internal/server/main.mjs");
const { default: render } = (await import(entry)) as { default: (request: Request, context: object) => Promise<Response> };

const server = Bun.serve({
  port: Number(process.env.PORT ?? 4173),
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const file = Bun.file(join(root, "dist", pathname));
    if (pathname !== "/" && (await file.exists())) {
      // Mirrors the headers in netlify.toml.
      const headers: Record<string, string> = /^\/(index|why-no-click)\.js$/.test(pathname)
        ? { "Access-Control-Allow-Origin": "*" }
        : {};
      return new Response(file, { headers });
    }
    return render(request, {});
  },
});

console.log(`Serving the production build at ${server.url}`);
