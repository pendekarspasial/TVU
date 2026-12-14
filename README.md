# SBES Crossing QC v0.2

Static HTML/JS replacement for the previous radius-per-cross-sounding workflow.
All computation is local to the browser; no server, CDN or network requests needed to process data.

## Run
Extract all files together. Open index.html in Chrome or Edge. If the browser
blocks local files, run `python -m http.server 8000` in this folder and open
http://localhost:8000/ . To deploy to GitHub Pages, put index.html, app.js,
core.js, mesh.js, plotly.min.js, jszip.min.js and the license files at the
configured Pages root; do not commit any confidential EDT or CSV files.

Demo: select the two synthetic EDT files in demo/ using the EDT input.
Press Baca EDT, verify the NS main / EW cross assignment, then Hitung per crossing.
Expected: one crossing, four points at default k=1, delta +0.10 m, within Order 1a.
Select the ID or click the crossing marker, and press Buat mesh 3D.
Demo is illustrative only and does not contain actual Tegal data.

## Method
- Parser: verified HYPACK FTP ALL 2 sample configuration, WGS 84 / UTM 49S;
  corrected depths D1=C5+C7+C11+C12; D2=C8+C10+C11+C12. Known flags 0/1
  accepted; optional substitution for flagged/deleted or missing native
  depth with valid donor. Both missing remain unavailable. Nonzero heave
  rejected. Tide/SVP metadata missing is warned, not proof of valid reductions.
- NS/EW auto classification based on planned and actual orientation, with
  per-file override. Main NS (default from mentor's example), cross EW, or swap.
  Mixed/ambiguous files need review. Planned groups match waypoint sequences
  rounded to 0.01 m, including reversal; equivalent lines with different
  waypoint segmentation are not merged automatically.
- Crossing ID identifies a planned main-cross pair and its geometrical
  intersection. Center is not a sounding. Radius is measured from that center.
  For each lajur, select k closest original valid observations on each side
  of its local planned tangent, within the circle and optionally local
  heading tolerance. One EDT occupation per lajur per crossing; the complete
  occupation with smallest sum of radial distances wins. Partial results
  remain visible but are not scored. No interpolation or XY relocation.
- Default radius 10 m, k=1; vary radius and repeat. Mean cross minus mean
  main is compared with sqrt(a^2+(b*d)^2), d = absolute mean of group means.
  This is an internal vertical discrepancy check, not a total uncertainty
  estimate or survey order certification. SD and 1.96 SE are descriptive
  pooled local statistics, not TVU or an exact small-sample confidence interval.
- Results include global bias, sample SD, RMSE, MAE, P95, counts, per-ID
  inspection, original sounding row/file/time/coordinates/depth, CSV export.
  Planned intersection symbols only are generated for map reference.
- Mesh: same-ping native D1 & D2 pairs, spatial-bin sampling selects a real
  vertex (no averaged coordinates), shared Delaunay topology with maximum
  edge filter. Depths plotted as negative elevation relative to datum;
  delta plot uses D2-D1. Mesh is only a visual surface, not QC input.
  Global mesh is downsampled to at most 5000 vertices. Max edge and sample
  interval are adjustable; no triangles implies scatter-only display.
  Stats use all paired observations in the selected area, including review.
  Mesh can include data from multiple survey occupations; inspect anomalies.
- Source observations may be spatially correlated; a small sample and local
  seabed slope affect discrepancies. Check the actual position, orientation
  and datum before concluding survey quality.
- ZIP size limited by browser memory/JSZip; prefer folder input for large data.
  No automatic trackline cleaning, no project-wide real-data validation.
  A crossing that spans separate EDT occupations with one side in each
  will be marked untested unless one occupation covers both sides.

## Test
`node test_core.cjs` for synthetic assertions (original observation XY/Z,
crossing geometry, k selection, missing side, swap, and mesh edge filtering).
Optional: `node test_core.cjs "path/to/0013_1313(1).EDT"` checks the original
7215-record Tegal sample counts. The actual sample is not included.
Core and JS syntax were tested. Browser rendering could not be tested in the
execution environment due to blocked navigation; verify in Chrome/Edge.
Full Tegal dataset not tested.

IHO reference: S-44 Edition 6.2.0 (October 2024), Table 1, Annex C.2:
https://iho.int/uploads/user/pubs/standards/s-44/S-44_Edition_6.2.0_adopted.pdf
Bundled libraries: Plotly.js 3.3.1 (see header for exact version), JSZip
(see bundled header and licenses).
