// Builds public/index.html (standalone page for Vercel or any static host) from src/app.html,
// the same page that is published as a claude.ai artifact.
import { readFileSync, writeFileSync } from "node:fs";

const app = readFileSync(new URL("../src/app.html", import.meta.url), "utf8");
const head = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.5 system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
</head>
<body>
`;
writeFileSync(new URL("../public/index.html", import.meta.url), head + app + "\n</body>\n</html>\n");
console.log("index.html built");
