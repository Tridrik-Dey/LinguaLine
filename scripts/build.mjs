import { mkdir, cp, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, context } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const distDir = resolve(projectRoot, "dist");

const args = new Set(process.argv.slice(2));
const watchMode = args.has("--watch");

async function ensureDist() {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });
}

async function copyStatic() {
  const staticDir = resolve(projectRoot, "static");
  await cp(staticDir, distDir, { recursive: true });
}

const mainEntryPoints = {
  "content": resolve(projectRoot, "src/content/index.ts"),
  "service_worker": resolve(projectRoot, "src/background/serviceWorker.ts"),
  "overlay": resolve(projectRoot, "src/content/overlay.css")
};

const workerEntryPoints = {
  "asr_worker": resolve(projectRoot, "src/workers/asr.worker.ts"),
  "mt_worker": resolve(projectRoot, "src/workers/mt.worker.ts")
};

const commonLoader = {
  ".css": "text",
  ".ts": "ts"
};

async function runBuild(options = {}) {
  await ensureDist();
  await copyStatic();

  await build({
    entryPoints: mainEntryPoints,
    bundle: true,
    format: "esm",
    target: ["chrome116"],
    outdir: distDir,
    sourcemap: options.sourcemap ?? true,
    logLevel: "info",
    splitting: false,
    loader: commonLoader
  });

  await build({
    entryPoints: workerEntryPoints,
    bundle: true,
    format: "esm",
    target: ["chrome116"],
    outdir: distDir,
    sourcemap: options.sourcemap ?? true,
    logLevel: "info",
    splitting: false,
    loader: commonLoader
  });
}

if (watchMode) {
  (async () => {
    await ensureDist();
    await copyStatic();

    const mainCtx = await context({
      entryPoints: mainEntryPoints,
      bundle: true,
      format: "esm",
      target: ["chrome116"],
      outdir: distDir,
      sourcemap: true,
      logLevel: "info",
      splitting: false,
      loader: commonLoader
    });

    const workerCtx = await context({
      entryPoints: workerEntryPoints,
      bundle: true,
      format: "esm",
      target: ["chrome116"],
      outdir: distDir,
      sourcemap: true,
      logLevel: "info",
      splitting: false,
      loader: commonLoader
    });

    await mainCtx.watch();
    await workerCtx.watch();

    process.stdout.write("Watching for changes...\n");
  })().catch((error) => {
    console.error(error);
    process.exit(1);
  });
} else {
  runBuild({ sourcemap: false }).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
