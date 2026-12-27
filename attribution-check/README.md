# Map export attribution — rendering check

[Proposed change](https://github.com/Szarx/openstreetmap-ng/commit/ecc5c36e8dc31d2d7b3febfaa3458f4b2da02366) · [Upstream at test time](https://github.com/openstreetmap-ng/openstreetmap-ng/tree/918b3ccff8a20cba4bf68d96e00d1ffe0710dd93)

Both pictures come from a 160 × 96 crop at 1× with attribution enabled. The river is synthetic GeoJSON. The UI and live site are outside this check.

| Upstream | With the change |
| --- | --- |
| ![Clipped attribution](map-before.png) | ![Complete attribution](map-after.png) |

## Reproduction

Run from the directory containing these files, using a fresh `maptest` checkout. Requires Git, Chrome, Python with Playwright, and Node.js 22.13 or newer. The run used Windows, Chrome 159.0.8154.113, Node 22.23.2 and Playwright 1.62.0.

```sh
git clone --filter=blob:none --no-checkout https://github.com/openstreetmap-ng/openstreetmap-ng.git maptest
git -C maptest checkout --detach 918b3ccff8a20cba4bf68d96e00d1ffe0710dd93
git -C maptest apply --check ../map-attribution.patch.txt
git -C maptest apply ../map-attribution.patch.txt
npm install --prefix mapqa --ignore-scripts --no-audit --no-fund maplibre-gl@5.21.0
python -m pip install playwright==1.62.0
python -X utf8 map-check.py
```

The Python test compares the checked-out commit against the working copy. It extracts the TypeScript exporter, crop calculation and bounds helpers, strips type annotations, and renders them on an offline 640 × 320 MapLibre map. No sign-in, tiles or back end are needed. The label is taken from each translation file with a small replacement for the translation lookup. The test does not render a marker.

## Coverage

- Six output sizes in CSS pixels, including a full 640 × 320 image, a 480 × 192 control, 224 × 128, 160 × 96, 120 × 96 and a short 288 × 24 crop.
- Device pixel ratios 1, 1.25 and 2. English, French, simplified Chinese and Polish. PNG, JPEG and WebP. Attribution on and off.
- The test measures transformed text bounds, checks all label words and decodes each blob to verify dimensions and MIME type. It compares re-encoded decoded pixels for the control cases. It writes details to `map-check.json`.
- Of 216 pairs with attribution enabled, the original drew text out of bounds in 126 cases. The change kept all 216 in bounds. All 216 pairs without attribution and all 72 wide pairs with attribution had matching decoded pixels. Exact measurements depend on fonts. These are selected test cases, not an estimate of field frequency.
- Very small crops can still make the text too small to read. Scaling preserves the canvas size. A minimum crop size or warning would be a separate product decision.

AI-assisted reproduction and proposed patch. The patch follows the upstream project's license.
