import * as esbuild from "esbuild";
import { copyFileSync, mkdirSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes("--watch");
const production = process.argv.includes("--production");

const ctx = await esbuild.context({
  entryPoints: ["src/extension.ts"],
  bundle: true,
  format: "cjs",
  platform: "node",
  outfile: "dist/extension.js",
  external: ["vscode"],
  sourcemap: !production,
  minify: production,
  target: "node18",
  logLevel: "info",
});

function copyWasm() {
  const distDir = join(__dirname, "dist");
  if (!existsSync(distDir)) {
    mkdirSync(distDir, { recursive: true });
  }
  const wasmSrc = join(__dirname, "node_modules", "sql.js", "dist", "sql-wasm.wasm");
  const wasmDest = join(distDir, "sql-wasm.wasm");
  if (!existsSync(wasmSrc)) {
    throw new Error(
      `Missing ${wasmSrc}. Run "npm install" before compiling the extension.`
    );
  }
  copyFileSync(wasmSrc, wasmDest);
  console.log("Copied sql-wasm.wasm to dist/");
}

function copyExtensionIcon() {
  const mediaDir = join(__dirname, "media");
  if (!existsSync(mediaDir)) {
    mkdirSync(mediaDir, { recursive: true });
  }
  const iconSrc = join(__dirname, "src", "images", "kdcllc-icon.png");
  const iconDest = join(mediaDir, "icon.png");
  if (!existsSync(iconSrc)) {
    throw new Error(
      `Missing ${iconSrc}. Add the marketplace icon at src/images/kdcllc-icon.png (128x128 PNG).`
    );
  }
  copyFileSync(iconSrc, iconDest);
  console.log("Copied kdcllc-icon.png to media/icon.png");
}

if (watch) {
  await ctx.watch();
  copyWasm();
  copyExtensionIcon();
  console.log("Watching...");
} else {
  await ctx.rebuild();
  await ctx.dispose();
  copyWasm();
  copyExtensionIcon();
  console.log(production ? "Production build complete" : "Build complete");
}
