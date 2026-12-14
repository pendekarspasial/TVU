# SBES Crossing QC v0.9 — Planned-Line Screening & Spatial Eraser

A static browser application for exploratory SBES crossing QC and non-destructive cleaning of HYPACK FTP ALL 2 EDT soundings. Processing runs locally in the browser; source survey files are not uploaded to a server.

## Run locally or publish

1. Extract the ZIP.
2. Open `index.html` in Chrome or Edge. If browser restrictions interfere, run `python -m http.server 8000` in this folder and open `http://localhost:8000`.
3. For GitHub Pages, upload the contents of this folder to the repository root.
4. Do not commit confidential survey data to GitHub.

The package includes `index.html`, `app.js`, `core.js`, bundled Plotly and JSZip, a synthetic demo dataset, and `test_core.cjs`.

## Main workflow

1. Load final EDT files for the complete survey, using a folder, ZIP files, or individual EDT files.
2. Review and, if needed, correct Main/Cross orientation in the file catalog.
3. Use the planned-line screening as an initial diagnostic only. Its file-level classification is not a definitive decision to remove a track.
4. Use the **Spatial Eraser** on the project overview map to select local anomalies:
   - Click **Aktifkan eraser**.
   - Draw a freehand lasso around the anomalous part of the trackline.
   - The application searches all original sounding records inside the polygon, not only the sparse points shown in the overview preview.
   - Review the affected EDT files and sounding counts.
   - Tick the files to approve, then click **Konfirmasi erase**.
5. Choose the eraser mode:
   - **Hapus sounding di dalam area lasso**: excludes only original sounding rows inside the drawn polygon. Other rows from the same EDT remain in the output.
   - **Keluarkan seluruh file EDT yang tersentuh**: excludes every sounding from each selected EDT file.
6. Use **Undo erase terakhir** to reverse the last confirmed batch, or **Reset seluruh erase** to clear eraser decisions. This reset does not clear file exclusions made in the planned-line candidate table.
7. Export the clean CSV or XYZ. The exports omit both confirmed whole-file exclusions and confirmed point-level exclusions. The source EDT files are never modified.
8. Export **SBES_log_erase.csv** to retain an audit trail of removed native soundings.

## Spatial eraser behaviour

- Lasso selection is performed in the current map coordinate system (projected UTM coordinates).
- Polygon selection is applied to the complete original XY arrays for every loaded EDT file, including records not drawn in the overview preview.
- Only records with valid XY and at least one valid depth channel are eligible.
- The preview uses amber markers; confirmed point-level erasures use red markers. Whole-file erasures are shown in dark red.
- A file-level checkbox is required before a selection is committed. Nothing is removed merely by drawing a polygon.
- The app does not edit, overwrite, or delete source EDT files. It only filters rows during CSV/XYZ export.
- If a lasso polygon encloses overlapping valid tracks, all eligible soundings inside that polygon are listed. Review the counts and affected files before confirming. Use a tighter polygon when necessary.
- The point-level eraser removes only records inside the polygon. It does not automatically interpolate, bridge gaps, or smooth the remaining trackline.

## Planned-line screening

- Planned-line geometry is assembled from `PTS` waypoints in the loaded EDT headers.
- The corridor radius is editable (1–50 m); the default is 10 m.
- Track/file screening is advisory. A local anomaly may occur inside an EDT that otherwise follows the planned route; such cases are better handled with the spatial eraser.
- Planned-line screening remains useful for locating files that do not meaningfully follow any planned route, but it should not be treated as a substitute for local visual review.

## Crossing QC

- Crossing detection is based on intersections of actual consecutive Main/Cross sounding segments.
- Planned lines are not used to locate crossings or select depths.
- Only native soundings inside the selected radius are used. No interpolation or synthetic soundings are generated.
- The tutorial-style statistic `1.96 × SE` is shown separately from `1.96 × SD` and the absolute difference between Main and Cross means. These indicators have different statistical interpretations.

## Important limitations

- The parser currently supports the verified HYPACK FTP ALL 2 / WGS 84 UTM 49S EDT structure used in the Tegal dataset.
- The planned-line screening and spatial eraser are exploratory QC aids, not automatic hydrographic certification.
- Verify the project coordinate reference system before exporting XYZ/CSV or using the KML output.
- Keep an untouched copy of all original EDT files.
