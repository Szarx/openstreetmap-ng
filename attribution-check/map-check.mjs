// Run with Node 22.13+. Build an offline harness from the checked-out map renderer.
import { stripTypeScriptTypes } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const file = "app/views/map/export-image.ts";
const read = (p) => readFileSync(p, "utf8").replaceAll("\r", "");
const head = execFileSync("git", ["show", "HEAD:" + file], { encoding: "utf8" }).replaceAll(
  "\r",
  "",
);
const source = read(file);
const bounds = read("app/views/map/bounds.ts");
const f = bounds.slice(
  bounds.indexOf("export const boundsIntersection"),
  bounds.indexOf("export const boundsContain"),
);
const texts = Object.fromEntries(
  ["en", "fr", "zh-CN", "pl"].map((l) => [
    l,
    read("config/locale/download/" + l + ".yaml").match(
      /^\s*openstreetmap_contributors: (.+)$/m,
    )[1],
  ]),
);
function render(s) {
  const body = stripTypeScriptTypes(f + s.slice(s.indexOf("const IMAGE_QUALITY")));
  if (!body.includes("export const exportMapImage") || !body.includes("const getImageTrim"))
    throw Error("Unexpected upstream source");
  return "(()=>{\n" + body.replaceAll("export const ", "const ") + "\nreturn exportMapImage})()";
}
const output =
  "const translations = " +
  JSON.stringify(texts) +
  ";\nconst original=" +
  render(head) +
  ";\nconst candidate=" +
  render(source) +
  ";";
writeFileSync("../map-runtime.js", output);
