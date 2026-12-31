import { build } from "esbuild";
import fs from "node:fs";
await build({
  stdin: {
    contents:
      "import React from 'react';import {createRoot} from 'react-dom/client';import Game from './app/Game';import './app/style.css';createRoot(document.querySelector('#app')).render(<Game/>)",
    loader: "jsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  loader: { ".woff2": "dataurl" },
  outfile: "tmp/app.js",
});
fs.writeFileSync(
  "Called-It.html",
  '<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>Called It! 2027</title><style>' +
    fs.readFileSync("tmp/app.css") +
    '</style><div id="app"></div><script>' +
    fs.readFileSync("tmp/app.js", "utf8").replaceAll("</script", "<\\/script") +
    "</script>",
);
const ssr = await build({
  stdin: {
    contents:
      "import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import Game from './app/Game';module.exports=renderToStaticMarkup(<Game/>)",
    loader: "jsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  write: false,
});
const mod = { exports: {} };
const { createRequire } = await import("node:module");
new Function("module", "require", ssr.outputFiles[0].text)(
  mod,
  createRequire(import.meta.url),
);
const html = fs.readFileSync("Called-It.html", "utf8");
fs.writeFileSync(
  "Called-It.html",
  html.replace(
    '<div id="app"></div>',
    () =>
      '<div id="app">' +
      mod.exports +
      '<p style="text-align:center;padding:15px">Open this file in a browser with JavaScript enabled to play.</p></div>',
  ),
);
