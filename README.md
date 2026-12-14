# SBES Crossing QC v0.4 — Pooled Crossing Statistics

Static local browser application; deploy the files at the root of GitHub Pages.
No dataset is uploaded to a server. Libraries are bundled. Open index.html
in Chrome or Edge, or run `python -m http.server 8000` from this directory.
Do not commit confidential survey data to GitHub.

## Changes in v0.4 (retains v0.3 actual geometry)
- Planned geometry no longer determines classification, crossing location,
  or selection. PTS/plan family remain informational metadata only.
- Actual NS/EW orientation (length-weighted adjacent steps, dominance 70%)
  determines file classification. Main defaults to NS; switch to EW if
  desired. Mixed files go to Review; manual per-file override remains.
- Every EDT is one occupation with its own main/cross ID. IDs are assigned
  in sorted path order; crossing IDs are ordered along the main occupation.
  IDs may change when files or classification/detection parameters change.
- Consecutive native XY records are connected only when both records have
  at least one valid depth, physical rows are consecutive, positive spacing
  is no greater than MaxGap (default 3 m), and timestamp gap is 0–MaxTime
  (default 3 s, midnight rollover handled). No connection across files.
- A spatial hash locates actual main/cross segment intersections. Local
  direction is estimated over up to five adjacent edges on either side
  without crossing a gap. Default minimum acute crossing angle 60 degrees,
  local family tolerance 45 degrees. Touches at a shared vertex are
  deduplicated by segment position; genuinely distinct intersections are
  retained (including repeat occupations). Collinear overlaps or close
  tracks without geometric intersection are not promoted to crossings.
- The geometric center has XY only, no estimated depth. Select k native
  soundings on each side of the intersecting segment, within the actual
  center radius and contiguous record run. Sort by radial distance;
  no jumping past a gap or out of the circle and back in. A coincident
  observation can be selected once, not twice. Default radius 5 m, k=2 (8 points). Mode all selects all contiguous eligible observations in radius, at least one per side.
  No depth interpolation or XY relocation. The center itself is not a sample.
- If one side has fewer than k valid observations (or one in all mode), keep the partial
  inspector and mark the crossing untested. Use the radius and gap controls
  if appropriate; no automatic near-miss fallback.
- Inspector shows exact intersecting actual segments, original observations,
  selected points, source row/file/time/depth, and actual center radius.
  CSV includes segment endpoint row numbers, gap thresholds, crossing IDs.
- Each TVU-Mxxxx-Cxxxx-xx is one crossing, not one sounding. Pool all
  selected main and cross depths. Compute n, mean, sum of squared deviations,
  sample SD (n−1), SE = SD/sqrt(n), tutorial CI half-width = 1.96 SE,
  CI lower/upper, and 1.96 SD. Default screening metric is 1.96 SE.
  Optional alternatives: 1.96 SD and |mean Cross − mean Main|. All metrics
  are reported regardless of selection. The limit uses absolute pooled mean
  depth: sqrt(a² + (b*d)²).
- The CI is for the mean under a normal/independent approximation, not total
  TVU. Nearby soundings can be correlated; slope also contributes to SD.
  1.96 SD and mean discrepancy are separate descriptive indicators, not
  independently established TVU. Pass/fail labels denote numerical screening
  ONLY, not IHO order certification. Small sample CI may require Student-t.
- Inspector shows individual residual from pooled mean and squared residual,
  alongside native row/file/time/depth and selected sample. Both depth channels
  are still displayed; choose one channel for the calculation. No 3D mesh.
- CSV: crossing_results.csv contains one row per crossing; 
  crossing_native_soundings.csv contains one row per selected observation
  per crossing (including partial samples at untested crossings).
  Untested crossing statistics are descriptive only, selected screening value
  and limit are blank. Global bias/RMSE/MAE/P95 of signed mean discrepancy
  remain distinct from aggregate selected indicator.

## Input
Only the previously verified HYPACK FTP ALL 2 / WGS84 UTM49S configuration.
Corrected D1 = C5+C7+C11+C12; D2 = C8+C10+C11+C12. Known flags 0/1 accepted;
optional substitution for missing/flagged values is explicitly marked and
disabled by default. Both depths missing remain unavailable. Nonzero heave
rejected; missing tide/SVP metadata warned. Do not use substituted depths
for independent same-channel analysis unless deliberately justified.
Prefer local folder input for large projects. No automatic depth cleaning.
Review transit/mixed files and repeated occupations before conclusions.

## Test
`node test_core.cjs` checks actual geometry shifted from planned, absent PTS,
false gaps (position and time), near misses, exact-vertex deduplication,
repeated occupations, k selection, original XY/Z/row, insufficient radius,
main/cross swap, pooled statistics against the five-sounding example,\nmetric selection and all-mode selection.
`node test_core.cjs "path/to/0013_1313(1).EDT"` also checks actual EDT sample
counts; confidential actual sample is not included.
Demo: load demo/M.EDT and demo/S1.EDT. Expected crossing at
(300001, 9240001), not planned (300000, 9240000); 4 native points,
delta +0.10 m, within Order 1a, radius 5 m. Synthetic only.
Full Tegal dataset not tested. Browser end-to-end execution blocked by environment (file:// navigation). Node core tests and JS syntax checks passed.

IHO S-44 Ed. 6.2.0 (October 2024), Table 1 and Annex C.2:
https://iho.int/uploads/user/pubs/standards/s-44/S-44_Edition_6.2.0_adopted.pdf
Bundled Plotly and JSZip licenses included.
