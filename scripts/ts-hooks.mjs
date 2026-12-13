// Lets `node --test` run the TypeScript unit tests without a bundler or a test framework:
// resolves the "@/" alias and extension-less imports, and loads JSON data files.
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    let target = null;
    if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), src);
    else if (specifier.startsWith(".") && context.parentURL) target = new URL(specifier, context.parentURL);
    if (target && !/\.[a-z]+$/.test(target.pathname)) {
      for (const ext of [".ts", ".tsx", "/index.ts"]) {
        const file = fileURLToPath(target) + ext;
        if (existsSync(file)) return { url: pathToFileURL(file).href, shortCircuit: true };
      }
    }
    return next(target ? target.href : specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
    return next(url, context);
  },
});
