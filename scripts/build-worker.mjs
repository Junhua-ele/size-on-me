import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { extname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const output = "dist";
const server = join(output, "server");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

function list(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || (folder === output && entry.name === "server")) return [];
    const path = join(folder, entry.name);
    return entry.isDirectory() ? list(path) : [path];
  });
}

const assets = {};
for (const path of list(output)) {
  const route = "/" + relative(output, path).replaceAll("\\", "/").replace(/(^|\/)index\.html$/, "$1");
  const bytes = readFileSync(path);
  const compressed = gzipSync(bytes);
  const zipped = compressed.length < bytes.length;
  const etag = '"' + createHash("sha256").update(bytes).digest("hex").slice(0, 24) + '"';
  assets[route] = [(zipped ? compressed : bytes).toString("base64"), mime[extname(path)] ?? "text/plain; charset=utf-8", zipped, etag];
}

mkdirSync(server, { recursive: true });
await build({
  entryPoints: ['worker/index.js'], outfile: join(server, 'index.js'),
  bundle: true, format: 'esm', platform: 'browser',
  external: ['node:crypto'],
  plugins: [{
    name: 'site-assets',
    setup(builder) {
      builder.onResolve({ filter: /^crypto$/ }, () => ({ path: 'node:crypto', external: true }));
      builder.onResolve({ filter: /^\.\/assets\.js$/ }, () => ({ path: 'assets', namespace: 'site-assets' }));
      builder.onLoad({ filter: /.*/, namespace: 'site-assets' }, () => ({ contents: 'export const assets = ' + JSON.stringify(assets) }));
    },
  }],
});
mkdirSync(join(output, ".openai"), { recursive: true });
copyFileSync(".openai/hosting.json", join(output, ".openai/hosting.json"));
