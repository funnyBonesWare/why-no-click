import { copyFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");

for (const file of ["why-no-click.js", "index.js"]) {
  copyFileSync(join(root, "packages/why-no-click/dist", file), join(root, "public", file));
}
