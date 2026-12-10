# SBES Vertical QC · v0.3 Browser Edition

Static HTML/CSS/JavaScript application for geometry-based SBES line classification and cross-line discrepancy QC. No Python backend, Streamlit, API server, npm installation or build step. Plotly.js is bundled locally under MIT; see vendor/LICENSE.txt. Input files are processed in a dedicated Web Worker on the user's device. No upload endpoint or external runtime CDN is used.

## Publish via GitHub Pages

1. Create a GitHub repository (public if using the free plan); extract the release ZIP and upload its **contents** to the root of the repository, including `vendor/`. Keep `index.html` at root. The `.nojekyll` file disables Jekyll (optional for this layout).
2. Go to Settings → Pages → Build and deployment → Source: Deploy from a branch. Choose `main` and `/ (root)`, then Save.
3. Use the published URL shown by GitHub Pages, typically `https://USERNAME.github.io/REPOSITORY/`. No separate hosting needed.

Do not commit survey inputs or exported outputs. The `.gitignore` helps when using Git CLI, but does not prevent manual uploads through the GitHub website. The site source is public if the repo is public. Survey data remain in browser memory during processing; downloaded results reside locally.

## Local testing

Use an HTTP server (module workers may not work via double-click `file://`). For example, if Python is installed: `python -m http.server 8000` and open `http://localhost:8000`. This server only serves static files; Python is not part of the processing engine. Recent Chrome/Edge recommended. Optional tests: `node --test test.mjs` (Node 22+). No dependencies.

## Method and limits

- HYPACK FTP ALL 2, supported WGS84 UTM header, single CRS, zero draft/heave. Reduced depth = raw channel + SV correction + tide + draft, inherited from prior parser; confirm the export convention and vertical datum. Flags 0/1 accepted; optional same-ping substitute for eligible missing channel values. Native-only QC is default.
- Dominant undirected track azimuth from length-weighted straight chords. Two orientation families; one median transverse offset per EDT, merged repeated lanes; median spacing and unique lane count identify Main. Ambiguity remains Review. Manual per-file override. Curved/multi-direction files, transits, split segments, uneven spacing and overlapping projects may need manual inspection. An EDT represents one dominant track. Geometry is not a proof of survey intent.
- Exact nearest sounding within selected radius using spatial hash; tie resolved by lowest file ID then record. Each Cross has at most one Main; repeated Main possible. No interpolation or exact line intersections. Optional larger radii use same nearest neighbor. Large radii in dense data may increase computation time substantially.
- IHO S-44 Edition 6.2.0, Table 1 (printed p.17): https://iho.int/uploads/user/pubs/standards/s-44/S-44_Edition_6.2.0_adopted.pdf#page=27 . Numerical summary, not official reproduction/endorsement. Compare absolute differences with TVU limit at absolute Main depth as an operational screening criterion, not an absolute TVU estimate or compliance certification. Slope and horizontal mismatch matter; errors may be correlated.
- Standard ZIP (stored/deflate, no ZIP64, encryption or multidisk); checks decompressed size, not ZIP CRC. Maximum 64 MiB per EDT, 2 GiB decompressed per ZIP, 8 million valid soundings and 20,000 EDT. These are software caps, not guaranteed processing capacity; RAM/browser limits can be lower. Avoid combining multiple processing versions. For large datasets use local Python version. Display sampling only; statistics use all matched pairs.
- Export individual CSVs, parameter JSON and Plotly PNG. The Python edition's combined result ZIP, XLSX and standalone interactive HTML export are not included in this static edition. Classification and family CSV represent current and suggested groups respectively.
- No live deployment or real-project validation performed. Compare output with the Python edition before operational use. Synthetic tests cover parser, rotated families, repeated lanes and exact-radius matching. Code is a new JS implementation; geometric chord window handling may differ slightly from the prior Python version.
