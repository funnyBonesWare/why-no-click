import { rmSync } from "node:fs";
import { join } from "node:path";
import { minify as terser } from "terser";

const root = join(import.meta.dir, "..");
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });

// The minifier leaves template strings alone, so the stylesheet is squeezed here.
const squeezeCss: import("bun").BunPlugin = {
  name: "squeeze-css",
  setup(build) {
    build.onLoad({ filter: /styles\.ts$/ }, async ({ path }) => ({
      contents: (await Bun.file(path).text()).replace(/\s*\n\s*/g, " ").replace(/([{};:,]) /g, "$1").replace(/ \{/g, "{").replace(/;\}/g, "}").replaceAll(" !important", "!important"),
      loader: "ts",
    }));
  },
};

async function bundle(entry: string, name: string, format: "esm" | "iife", minify: boolean) {
  const result = await Bun.build({
    entrypoints: [join(root, "src", entry)],
    outdir: dist,
    naming: name,
    target: "browser",
    format,
    minify: minify ? { whitespace: true, syntax: true } : false,
    plugins: minify ? [squeezeCss] : [],
  });
  if (!result.success) throw new AggregateError(result.logs, `build of ${entry} failed`);
}

await bundle("index.ts", "index.js", "esm", false);
await bundle("bookmarklet.ts", "why-no-click.js", "iife", true);

const bundled = await Bun.file(join(dist, "why-no-click.js")).text();
const script = (await terser(bundled, { ecma: 2020, module: true, compress: { passes: 3, unsafe_arrows: true, unsafe_methods: true } })).code!;
await Bun.write(join(dist, "why-no-click.js"), script);
// A bookmark is a URL: "%" starts an escape and "#" would start a fragment.
await Bun.write(join(dist, "bookmarklet.txt"), "javascript:" + encodeURI(script).replaceAll("#", "%23"));

const tsc = Bun.spawnSync([process.execPath, join(Bun.resolveSync("typescript/package.json", root), "../bin/tsc"), "-p", join(root, "tsconfig.build.json")], {
  stdout: "inherit",
  stderr: "inherit",
});
if (tsc.exitCode !== 0) process.exit(1);

// A bundler can drop the code and keep the export list, which only fails when someone imports it.
const built = await import(join(dist, "index.js"));
for (const name of ["explain", "start", "stop"]) {
  if (typeof built[name] !== "function") throw new Error(`index.js does not export ${name}`);
}

const bytes = Bun.file(join(dist, "why-no-click.js")).size;
console.log(`why-no-click.js: ${bytes} bytes, ${Bun.gzipSync(script).length} gzipped`);
console.log(`bookmarklet.txt: ${Bun.file(join(dist, "bookmarklet.txt")).size} bytes`);
if (bytes >= 21_000) throw new Error("script is over the 21 kB limit");
