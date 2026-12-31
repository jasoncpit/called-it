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
