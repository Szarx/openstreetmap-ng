// Render a local GeoJSON line on a real MapLibre canvas. No external tiles.
const { LngLatBounds } = maplibregl;
let language;
const t = (key) => {
  if (key !== "javascripts.map.openstreetmap_contributors") throw Error(key);
  return translations[language];
};
let labels = [];
const nativeFillText = CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText = function (txt, x, y, maxWidth) {
  const m = this.measureText(txt);
  const tr = this.getTransform();
  const p = tr.transformPoint({ x, y });
  labels.push({
    txt,
    x: p.x,
    y: p.y,
    w: m.width * tr.a,
    right: p.x + m.width * tr.a,
    bottom: p.y + m.actualBoundingBoxDescent * tr.d,
    top: p.y - m.actualBoundingBoxAscent * tr.d,
    scale: tr.a,
  });
  return nativeFillText.apply(this, arguments);
};
const makeCanvas = ([w, h]) =>
  Object.assign(document.createElement("canvas"), { width: w, height: h });
let liveMap;
async function initFixture() {
  const container = document.createElement("div");
  container.style.cssText = "width:640px;height:320px";
  document.body.append(container);
  liveMap = new maplibregl.Map({
    container,
    center: [0, 0],
    zoom: 7,
    interactive: false,
    attributionControl: false,
    canvasContextAttributes: { preserveDrawingBuffer: true },
    style: {
      version: 8,
      sources: {
        stream: {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: {
              type: "LineString",
              coordinates: [
                [-1, -0.25],
                [-0.5, 0.03],
                [0, 0.08],
                [0.5, 0.17],
                [1, 0.03],
              ],
            },
          },
        },
      },
      layers: [
        { id: "land", type: "background", paint: { "background-color": "#cde4ce" } },
        {
          id: "stream",
          source: "stream",
          type: "line",
          paint: { "line-color": "#609fc6", "line-width": 12 },
        },
      ],
    },
  });
  await liveMap.once("idle");
  return maplibregl.getVersion();
}
async function check({ w, h, lang, attrib, mime, full = false }) {
  const d = window.devicePixelRatio;
  language = lang;
  const map = liveMap;
  // Offset outward by a fraction of a pixel so round-trip projection
  // cannot move an integer edge across the exporter's Math.ceil boundary.
  const box = full
    ? null
    : new LngLatBounds(
        map.unproject([320 - w / 2 - 0.1, 160 + h / 2 + 0.1]),
        map.unproject([320 + w / 2 + 0.1, 160 - h / 2 - 0.1]),
      );
  const result = [];
  for (const exporter of [original, candidate]) {
    labels = [];
    const blob = await exporter(mime, map, box, null, attrib);
    const bmp = await createImageBitmap(blob);
    if (bmp.width !== w * d || bmp.height !== h * d || blob.type !== mime)
      throw Error(
        "Unexpected format or dimensions: " +
          JSON.stringify([bmp.width, bmp.height, w * d, h * d, blob.type]),
      );
    const src = makeCanvas([bmp.width, bmp.height]);
    src.getContext("2d").drawImage(bmp, 0, 0);
    const data = src.toDataURL();
    bmp.close();
    const ok = labels.every(
      (m) => m.x >= -0.01 && m.top >= -0.01 && m.right <= w * d + 0.01 && m.bottom <= h * d + 0.01,
    );
    if (
      labels.map((l) => l.txt).join(" ") !==
      (attrib ? "© " + t("javascripts.map.openstreetmap_contributors") : "")
    )
      throw Error("Missing label");
    result.push({ ok, labels, data });
  }
  const [before, after] = result;
  const same = before.data === after.data;
  if (!attrib && !same) throw Error("Output changed when attribution disabled");
  if (attrib && w >= 400 && h >= 96 && !same) throw Error("Unnecessary change to wide output");
  const sample =
    w === 160 && h === 96 && d === 1 && lang === "en" && mime === "image/png" && attrib && !full;
  if (!sample) {
    delete before.data;
    delete after.data;
  }
  return { before, after, same };
}
