# Compressing the offline M31 viewer

For exploring Andromeda, the 11.78 MB viewer keeps all 17 detailed survey images, including the opening overview, eight adjacent fields and Hubble close-ups. Its 92 wide-sky background images use AVIF and lose faint detail. For exact imagery everywhere, the 18.63 MB viewer restores the complete original HTML byte for byte. [Open the Andromeda-preserving viewer](../../downloads/m31/M31-compact.html) · [Open the lossless viewer](../../downloads/m31/M31-lossless.html)

## Where the original 26.02 MB goes

| Component | Bytes |
|---|---|
| 109 JPEG and WebP images | 14,477,899 |
| Base64 overhead on images | 4,826,101 |
| 13 compressed Gaia and Hipparcos tables | 4,507,515 |
| Base64 overhead on those tables | 1,502,517 |
| Remaining JavaScript, including other inline data | 667,018 |
| Markup, styles, credits and data wrappers | 36,412 |
| Complete file | 26,017,462 |

## Complete offline viewers

Every file includes the decoder and all catalogues. MB denotes 1,000,000 bytes. The exact residual prototype also reproduced the three reference rasters byte for byte in Chromium.

| Viewer | File bytes | Reduction | Open (s) | Two drags (s) | Zoom to PHAT (s) | Pan frame p95 (ms) |
|---|---|---|---|---|---|---|
| [Original](../../M31-standalone.html) | 26,017,462 | 0.0% | 3.20 | 2.79 | 1.31 | 133 |
| [Lossless packing](../../downloads/m31/M31-lossless.html) | 18,625,292 | 28.4% | 3.77 | 2.81 | 1.32 | 139 |
| [Preserve Andromeda](../../downloads/m31/M31-compact.html) | 11,775,968 | 54.7% | 3.47 | 2.67 | 1.30 | 133 |
| Preserve three test plates | 8,858,740 | 66.0% | 3.41 | 2.72 | 1.28 | 150 |
| AVIF 65 | 11,426,271 | 56.1% | 3.54 | 2.84 | 1.21 | 142 |
| WebP 82 | 12,297,138 | 52.7% | 3.58 | 2.76 | 1.27 | 133 |
| [AVIF 45](../../downloads/m31/M31-small.html) | 7,482,425 | 71.2% | 3.38 | 2.72 | 1.22 | 133 |
| Exact cross-scale residuals | 25,784,154 | 0.9% | 4.37 | 2.65 | 1.98 | 133 |
| Quantized cross-scale residuals | 10,629,403 | 59.1% | 4.01 | 2.79 | 1.80 | 133 |

The smallest tested file is 7.48 MB. On the western field it retained 144 of 1,200 weak reference peaks and 149 of 500 close pairs under the detection rules below. The Andromeda-preserving version retained all 1,200 peaks and 500 pairs there. On the wide-sky background sample it retained 153 of 1,200 peaks and 156 of 500 pairs. The lossless file preserves both regions.

## Encoding methods

**Lossless packing.** Gzip the complete original HTML, store it as single-byte HTML data, escape four byte values that interfere with parsing, then inflate it with the browser’s gzip decoder on opening. The gzip stream is 18,338,297 bytes. The wrapper and escaping add 286,995 bytes. Independently unpacking the file reproduced all 26,017,462 original bytes.

**Standard codecs.** Keep every tile, its dimensions, orientation and catalogue. Compare AVIF at qualities 45 and 65 with full-range 4:4:4 colour and speed 6, and WebP at quality 82 with method 6. Keep the original image whenever transcoding would increase size. All prototypes use the same outer packing. The Andromeda-preserving version uses AVIF 45 only for the 86 wide atlas tiles and six cube faces. [WebP compression techniques](https://developers.google.com/speed/webp/docs/compression)

**Cross-scale prediction.** Project each target pixel into the parent plate’s tangent plane and interpolate the four nearest pixels. Predict the core from the M31 overview and the PHAT stars from their coarser PHAT context. For the western tile, use the overlapping portion of the central plate and use the local wide atlas elsewhere. Encode per-channel differences with lossless WebP and preserve alpha separately. The exact variant uses reversible 8-bit modular differences. The quantized variant rounds differences to multiples of eight intensity levels. The encoder uses the same decoded parents as the offline viewer.

The exact predictor took 25.78 MB versus 18.63 MB for lossless packing. To isolate the three target encodings in the lossy experiment, a separate control keeps exactly those three original images and uses the same AVIF 45 imagery everywhere else. It took 8.86 MB versus 10.63 MB for quantized residuals. Median zoom time was 1.28 s for the control and 1.80 s for residuals. Here storing the detailed originals was smaller, faster and more faithful than transmitting differences.

## Detail and Gaia alignment

Each field uses the unmodified viewer’s decoded raster as the reference. The measurements describe screen imagery. They do not establish the photometric or astrometric accuracy of the underlying survey.

![Matched crops enlarged equally, with absolute RGB differences](../../benchmarks/m31-compression/results/comparison.png)

Each faint-peak sample contains 1,200 strict local maxima, 7–24 luminance levels above the local background on an 8-bit scale. A peak is retained if a local maximum remains within one pixel in each axis with at least half the initial contrast. Each field also has 500 reference pairs 3–7 pixels apart, with a dip of at least six levels between peaks. Both peaks must remain distinguishable and the dip must remain at least three levels. The deterministic samples can include noise peaks and apparent pairs of unrelated stars.

Fine-structure error is the RMS error in high-frequency luminance divided by its original RMS. A 1.5-pixel Gaussian blur defines the low-frequency component. Zero means exact agreement. RGB PSNR uses pixels with alpha of at least 250.

### M31 core

| Viewer | Faint peaks | Close pairs | Fine-structure error | PSNR (dB) | Gaia peaks retained | Median shift (px) | p95 shift (px) |
|---|---|---|---|---|---|---|---|
| Lossless packing | 1200/1200 | 500/500 | 0.000 | Exact | 242/242 | 0.0 | 0.0 |
| Preserve Andromeda | 1200/1200 | 500/500 | 0.000 | Exact | 242/242 | 0.0 | 0.0 |
| Preserve three test plates | 1200/1200 | 500/500 | 0.000 | Exact | 242/242 | 0.0 | 0.0 |
| AVIF 65 | 1081/1200 | 479/500 | 0.166 | 42.26 | 240/242 | 0.0218 | 0.2255 |
| WebP 82 | 904/1200 | 450/500 | 0.242 | 39.34 | 241/242 | 0.0279 | 0.3726 |
| AVIF 45 | 477/1200 | 289/500 | 0.351 | 35.79 | 236/242 | 0.0539 | 0.4576 |
| Quantized cross-scale residuals | 1123/1200 | 488/500 | 0.188 | 40.72 | 241/242 | 0.012 | 0.1555 |

### Western overlap

| Viewer | Faint peaks | Close pairs | Fine-structure error | PSNR (dB) | Gaia peaks retained | Median shift (px) | p95 shift (px) |
|---|---|---|---|---|---|---|---|
| Lossless packing | 1200/1200 | 500/500 | 0.000 | Exact | 1633/1633 | 0.0 | 0.0 |
| Preserve Andromeda | 1200/1200 | 500/500 | 0.000 | Exact | 1633/1633 | 0.0 | 0.0 |
| Preserve three test plates | 1200/1200 | 500/500 | 0.000 | Exact | 1633/1633 | 0.0 | 0.0 |
| AVIF 65 | 926/1200 | 464/500 | 0.275 | 45.15 | 1631/1633 | 0.0434 | 0.1334 |
| WebP 82 | 707/1200 | 374/500 | 0.346 | 43.51 | 1633/1633 | 0.0589 | 0.1822 |
| AVIF 45 | 144/1200 | 149/500 | 0.481 | 40.46 | 1625/1633 | 0.1176 | 0.3575 |
| Quantized cross-scale residuals | 1156/1200 | 487/500 | 0.283 | 43.8 | 1633/1633 | 0.0309 | 0.1013 |

### Hubble PHAT disk

| Viewer | Faint peaks | Close pairs | Fine-structure error | PSNR (dB) | Gaia peaks retained | Median shift (px) | p95 shift (px) |
|---|---|---|---|---|---|---|---|
| Lossless packing | 1200/1200 | 500/500 | 0.000 | Exact | 3/3 | 0.0 | 0.0 |
| Preserve Andromeda | 1200/1200 | 500/500 | 0.000 | Exact | 3/3 | 0.0 | 0.0 |
| Preserve three test plates | 1200/1200 | 500/500 | 0.000 | Exact | 3/3 | 0.0 | 0.0 |
| AVIF 65 | 966/1200 | 442/500 | 0.231 | 37.57 | 3/3 | 0.0518 | 0.2727 |
| WebP 82 | 966/1200 | 423/500 | 0.245 | 35.35 | 3/3 | 0.4147 | 0.6492 |
| AVIF 45 | 653/1200 | 344/500 | 0.377 | 33.14 | 3/3 | 0.2051 | 0.5614 |
| Quantized cross-scale residuals | 1132/1200 | 480/500 | 0.150 | 40.76 | 3/3 | 0.1306 | 0.1701 |

### Opening overview

| Viewer | Faint peaks | Close pairs | Fine-structure error | PSNR (dB) | Gaia peaks retained | Median shift (px) | p95 shift (px) |
|---|---|---|---|---|---|---|---|
| Lossless packing | 1200/1200 | 500/500 | 0.000 | Exact | 1741/1741 | 0.0 | 0.0 |
| Preserve Andromeda | 1200/1200 | 500/500 | 0.000 | Exact | 1741/1741 | 0.0 | 0.0 |
| Preserve three test plates | 197/1200 | 162/500 | 0.488 | 40.45 | 1685/1741 | 0.1233 | 0.4307 |
| AVIF 65 | 901/1200 | 451/500 | 0.277 | 45.21 | 1739/1741 | 0.0453 | 0.1612 |
| WebP 82 | 644/1200 | 335/500 | 0.379 | 42.93 | 1734/1741 | 0.0633 | 0.2238 |
| AVIF 45 | 197/1200 | 162/500 | 0.488 | 40.45 | 1685/1741 | 0.1233 | 0.4307 |
| Quantized cross-scale residuals | 197/1200 | 162/500 | 0.488 | 40.45 | 1685/1741 | 0.1233 | 0.4307 |

### Wide-sky background

| Viewer | Faint peaks | Close pairs | Fine-structure error | PSNR (dB) | Gaia peaks retained | Median shift (px) | p95 shift (px) |
|---|---|---|---|---|---|---|---|
| Lossless packing | 1200/1200 | 500/500 | 0.000 | Exact | 953/953 | 0.0 | 0.0 |
| Preserve Andromeda | 153/1200 | 156/500 | 0.612 | 42.44 | 466/953 | 0.2305 | 0.9838 |
| Preserve three test plates | 153/1200 | 156/500 | 0.612 | 42.44 | 466/953 | 0.2305 | 0.9838 |
| AVIF 65 | 815/1200 | 448/500 | 0.405 | 46.12 | 855/953 | 0.1257 | 0.4936 |
| WebP 82 | 640/1200 | 300/500 | 0.497 | 44.5 | 895/953 | 0.1778 | 0.6113 |
| AVIF 45 | 153/1200 | 156/500 | 0.612 | 42.44 | 466/953 | 0.2305 | 0.9838 |
| Quantized cross-scale residuals | 153/1200 | 156/500 | 0.612 | 42.44 | 466/953 | 0.2305 | 0.9838 |

For catalogue alignment, project the saved Gaia coordinates into each plate and match a strict reference peak within two pixels with at least ten levels of local contrast. Compare the background-subtracted 5×5 intensity centroid after compression. The JSON also includes retention for the fainter half of the catalogue matches. Only three Gaia matches qualified in the narrow PHAT field, so its centroid statistics have limited precision. [Per-field measurements](../../benchmarks/m31-compression/results/quality.json)

## Browser measurements

Three runs per variant in fresh offline contexts. The first eight variants ran in interleaved orders, followed by the three-original control. Chromium 158.0.8127.18 ran headless at 1872 × 1038 on Windows, Intel Core i7-9700, ANGLE SwiftShader software WebGL. Timings are medians with warm operating-system file caching. Opening runs from file navigation through the fitted 12.883 arcsecond/pixel overview and two animation frames. Pan time includes two nine-step Playwright drags and two further frames. The p95 column pools frame intervals during these interactions. Zoom runs from the Resolved stars click through the 0.05 arcsecond/pixel Hubble status and two frames. Hardware, browser and cache state affect these results.

All nine viewers matched the original western survey photograph on the rendered canvas above the 0.75 correlation threshold in their first run. All 27 runs selected the newly exposed Gaia DR3 source 380406288496169728, restored the fitted view and reached the PHAT field, with zero external requests or page errors. [Timing samples](../../benchmarks/m31-compression/results/browser.json) · [Three-original control](../../benchmarks/m31-compression/results/browser-extra.json) · [Byte inventory](../../benchmarks/m31-compression/results/inventory.json)

## Repeat the experiment

From a checkout, install the project dependencies with `npm ci` and Chromium with `npx playwright install chromium`. The recorded run used Python 3.9. The experiment writes its generated viewers, encoded tiles, and measurements under `artifacts/m31-compression/`. [Pinned image dependencies](../../benchmarks/m31-compression/requirements.txt)

Run the following from the repository root. The first four commands produce the compact (`hybrid.html`), lossless (`lossless.html`), and smallest (`avif45.html`) downloads. The remaining commands reproduce the comparison variants and measurements.

```sh
npm run build:m31
python -m pip install -r benchmarks/m31-compression/requirements.txt
python benchmarks/m31-compression/encode.py
python benchmarks/m31-compression/pack.py hybrid lossless avif45
node benchmarks/m31-compression/encode-predict.mjs
python benchmarks/m31-compression/residual_webp.py
python benchmarks/m31-compression/pack.py control3 avif65 webp82 residual1 residual8
node benchmarks/m31-compression/browser.mjs
node benchmarks/m31-compression/browser.mjs control3
python benchmarks/m31-compression/quality.py
python benchmarks/m31-compression/inventory.py
python benchmarks/m31-compression/comparison.py
```

The recorded sizes and SHA-256 hashes identify the tested files. Codec, browser and gzip library versions can affect regenerated bytes and timings. [File sizes and SHA-256 hashes](../../benchmarks/m31-compression/results/sizes.json) · [Test machine](../../benchmarks/m31-compression/results/machine.json)
