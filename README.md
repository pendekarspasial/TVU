# SBES Crossing QC v0.8 — Planned-Line Corridor Screening & Actual Crossing QC

A static browser application for exploratory vertical consistency checks between
single-beam main and cross survey lines. All processing runs locally in the
browser; survey files are not uploaded to a server.

## Run locally or publish

1. Extract the ZIP.
2. Open `index.html` in Chrome or Edge. If browser restrictions interfere,
   run `python -m http.server 8000` in this folder and open `http://localhost:8000`.
3. For GitHub Pages, upload the contents of this folder to the repository root.
4. Do not commit confidential survey data to GitHub.

The package includes `index.html`, `app.js`, `core.js`, bundled Plotly and JSZip,
a synthetic demo dataset, and `test_core.cjs`.

## Main workflow

- Load the final EDT files for the complete survey, either as a folder, one or
  more ZIP files, or individual EDT files.
- Inspect and, if needed, correct each file's Main/Cross orientation in the
  file catalog. The default Main family is NS; change it to EW if appropriate.
- Review the automatic track/file anomaly screening. Export the candidate TXT
  list and CSV if needed; manually verify flagged EDT files before deciding
  whether to remove or edit them in HYPACK/File Explorer.
- Select survey order, radius, number of soundings per side, statistic used
  for numeric comparison, and Depth 1 or Depth 2.
- Calculate the crossings, select a TVU ID, and inspect the original soundings
  and their source file, physical EDT row, time, XY, D1, D2 and selected depth.
- Export crossing-level statistics and the exact native soundings used.

## v0.8 changes

- Replaced the shape-based anomaly rules (straightness, dominant direction,
  short-line length and duplicate overlap) with a planned-line corridor test.
  This avoids flagging ordinary Main/Cross occupations merely because their
  geometry differs from the dominant orientation.
- The planned-line network is assembled automatically from `PTS` waypoints in
  the headers of all loaded EDT files. No separate planned-line file is
  required when those PTS records are present.
- Default corridor radius is **10 m** and can be changed in the interface
  (1–50 m). The radius is independent of the crossing-statistics radius.
- An actual track sample is considered on-route when it is within the selected
  radius of a planned segment and its local direction is broadly aligned with
  that segment (absolute direction cosine >= 0.75). This prevents a track that
  only crosses a planned line perpendicularly from being treated as following it.
- A file is classed as **Masuk planned line** when at least 15% of sampled
  positions match the corridor, or when it contains a continuous aligned
  in-corridor run of at least `max(50 m, 4 × radius)`. Otherwise it is
  classed as **Di luar planned line** and becomes a review candidate.
- A short excursion outside the corridor does not by itself flag an EDT when
  the track returns to and meaningfully follows a planned route. The app reports
  corridor coverage, median and 95th-percentile distance, and the longest
  continuous in-corridor run to support manual review.
- If no PTS planned-line geometry exists anywhere in the loaded EDT set, the
  screening reports **Planned line tidak tersedia** rather than guessing.
- Only **Di luar planned line** files are candidates for the exclusion checkbox
  and candidate exports. Candidate status is advisory; the app never deletes,
  edits, or moves source EDT files.
- The full map overlays planned lines as dashed traces. Selecting a candidate
  shows nearby actual tracklines and nearby planned-line segments.
- TXT, CSV, KML, candidate sounding, confirmed exclusion, clean CSV and clean
  XYZ exports remain available. KML candidate lines are styled yellow for
  Google Earth inspection.

## v0.5 changes

- Simplified the user-facing parameters. Removed user controls for minimum
  crossing angle, local direction tolerance, maximum position gap, and
  maximum time gap.
- Default radius is calculated automatically from the median spacing between
  consecutive valid sounding records across the loaded EDT files. The value
  remains editable. The median is calculated from every valid adjacent record
  pair, not a sparse subset of rows.
- Replaced the separate sample mode and numeric K field with one concise
  `Sounding per sisi` control. Default is **all valid native soundings inside
  the radius**. Optional caps retain the closest 1–5 soundings on each side.
- A geometric crossing is no longer labelled untested merely because one of
  the four directional quadrants has fewer than K soundings. It is calculated
  when at least one valid native sounding from Main and at least one from Cross
  are inside the radius. If either line contributes no valid sounding, the
  status is **Sampel tidak cukup**; the crossing itself remains detected.
- Removed channel substitution from the interface. The selected channel is
  evaluated as observed; no cross-channel filling is applied.
- Removed all 3D mesh functionality.
- Crossing detection is based only on actual consecutive EDT observations.
  Planned-line geometry is not used to locate the crossing or select depth.
- Continuity protection for geometry remains internal and automatic. The
  position and time continuity thresholds are derived from each file's
  observed median and 95th-percentile sounding spacing/time step. They are
  not user-facing parameters. Exact parallel segments do not define a unique
  point intersection; shallow-angle intersections are retained and their
  intersection angle is descriptive only.
- No depth interpolation, synthetic sounding, or XY relocation is performed.

## Radius and sample selection

The crossing centre is the XY intersection of two actual trackline segments;
it is not itself a sounding and has no depth. A circular radius is centred
there. Only original observations within that radius are eligible.

The default radius equals the robust median of the per-file median adjacent
sounding spacings. It is therefore data-dependent. For example, the uploaded
sample `0013_1313.EDT` has a median consecutive sounding spacing of about
**0.454 m**. A value around 6 m should not be assumed to be ping spacing for
this file; it may refer to the spacing between survey lines or another
acquisition interval.

`Semua titik dalam radius` uses all eligible observations from each of the
four local sides (M−, M+, C−, C+). Selecting a numeric cap uses up to that
number of nearest points on each side, but fewer points are accepted when a
side contains fewer observations. The application does not force equal
quadrant counts. A crossing is statistically evaluated if both occupations
(Main and Cross) contribute at least one valid observation and the pooled
sample contains at least two observations.

For fair comparison between crossings, keep the same radius and sample-selection rule. Using all points can give more weight to a denser side; spatial correlation between nearby soundings can also make SE appear too small. A radius that is too small may leave no native sounding from one occupation.
In that case, the app reports `Sampel tidak cukup`; it does not search outside
the radius or invent a substitute point. Increase the radius only when
supported by the actual sounding spacing and survey geometry.

## Statistics and interpretation

For the pooled set of native sounding depths from Main and Cross:

- `n`, pooled mean depth, and sum of squared deviations;
- sample standard deviation: `s = sqrt(Σ(xᵢ − x̄)² / (n − 1))`;
- standard error: `SE = s / sqrt(n)`;
- tutorial confidence-interval half-width: `CI95 = 1.96 × SE`;
- descriptive spread indicator: `1.96 × s`;
- inter-line mean discrepancy: `|mean(Cross) − mean(Main)|`.

Three indicators can be selected for comparison against the IHO numerical
maximum TVU:

1. **1.96 SE** — approximate 95% confidence-interval half-width for the pooled
   mean. This follows the Bu Gabriella tutorial approach. It decreases with
   larger n when SD is unchanged.
2. **1.96 SD** — describes the spread of individual depths around the pooled
   mean. It may include seabed slope/roughness as well as measurement scatter.
3. **|Mean Cross − Mean Main|** — describes the difference between the two
   occupation means and is useful for inter-line consistency.

Changing the selected indicator changes only the value used for the numerical
screening and the corresponding status. It does not change the pooled sample,
mean, SD, SE, CI, or ΔZ calculations. These quantities are not interchangeable.
In particular, `1.96 SE` is an interval estimate for the mean under a normal
approximation; it is not, by itself, the full IHO TVU of each sounding.
Adjacent soundings can be spatially correlated, and seabed slope can contribute
to local depth spread. Therefore, the status is **numerical screening only**,
not certification that the survey meets an IHO order.

IHO S-44 Edition 6.2.0 (2024), Table 1:
https://iho.int/uploads/user/pubs/standards/s-44/S-44_Edition_6.2.0_adopted.pdf

## Input constraints

- EDT format: HYPACK `FTP ALL 2`.
- Coordinate system: WGS 84 / UTM zone 49S (verified configuration only).
- Corrected D1 = C5 + C7 + C11 + C12.
- Corrected D2 = C8 + C10 + C11 + C12.
- Known flags 0/1 are accepted. Missing/flagged selected-channel depths are
  not silently replaced from the other channel.
- Nonzero heave is rejected by the parser; missing tide/SVP metadata is warned.
- Select only one final version of each EDT occupation. Repeated or duplicate
  occupations should be reviewed before interpreting aggregate results.

## Tests

Run:

```bash
node test_core.cjs
node test_core.cjs "path/to/0013_1313.EDT"
```

The tests check actual segment intersections, native-coordinate preservation,
radius selection, partial quadrants, insufficient samples, repeated
occupations, the five-sounding statistical example, and planned-line corridor
screening. They include a short temporary deviation that returns to the
planned route and a perpendicular crossing that must not count as following it.

The included `demo/` files are synthetic. They are not survey observations.
