# SBES Crossing QC v0.7 — Actual Crossing, Radius-Based Statistics & Track Screening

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

## v0.7 changes

- Added an advisory **track/file anomaly screening** stage before crossing QC.
  It does not clean, rewrite, move, or delete any EDT file.
- The screening uses actual EDT XY records and native row/time continuity.
  Depth-valid sounding counts are reported separately; missing depth values do
  not automatically split an otherwise continuous navigation track.
- Per-file indicators include path length, number of continuous segments,
  largest-segment share, straightness (chord/path-length ratio), dominant
  direction fraction, and the 95th-percentile cross-track spread from a PCA
  principal axis.
- Short tracks are compared with the median length and valid-sounding count of
  files in the same automatically detected orientation family.
- Potential duplicate occupations are screened by bidirectional spatial
  overlap of sampled actual XY positions. The distance tolerance is derived
  from the median sounding spacing, with a 0.5–1.5 m safeguard range.
- The initial screening rules are intentionally advisory: tracks below 25%
  of the same-family median length/valid sounding count are flagged; low
  straightness (<0.90), low dominant-direction fraction (<0.80), excessive
  fragmentation, and robust outlying cross-track spread are also flagged.
- Duplicate candidates require at least 85% bidirectional sampled spatial
  overlap within the data-derived distance tolerance. Partial overlaps are
  labelled separately and with lower confidence.
- Candidate files are shown on a map and in a table. Selecting a point or row
  zooms to the source file and displays its metrics and reasons.
- Exports include a TXT list of candidate paths for manual inspection and a
  CSV with the full screening metrics for all files.
- A flagged file is **not automatically an invalid file**. A short line may be
  a valid tie line; a curved line may represent a vessel manoeuvre; and
  overlapping occupations may be intentional re-surveys. Review the source
  file and survey context before removing anything.
- The screening is file-level. If an anomalous hair-like segment is embedded
  inside an otherwise valid EDT, the whole file is flagged only when its
  aggregate geometry is sufficiently unusual. Do not delete an entire EDT
  when only a small part of its track is questionable.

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

The tests check actual segment intersections, no planned-line dependency,
native-coordinate preservation, radius selection, partial quadrants,
insufficient samples, repeated occupations, automatic geometry continuity,
the five-sounding statistical example, and advisory file screening for
near-duplicate, short, and mixed-orientation tracks.

The included `demo/` files are synthetic. They are not survey observations.


## V0.7 — inspeksi konteks jalur dan keputusan pengecualian

V0.7 menambahkan workflow pemeriksaan kandidat anomali tanpa mengubah file EDT sumber.

### Konteks jalur sekitar
- Saat satu file kandidat dipilih, aplikasi otomatis mencari file EDT lain yang memiliki sounding aktual dalam jangkauan spasial yang ditentukan (default 50 m).
- Peta detail menampilkan file kandidat dengan warna kuning, Main sekitar dengan abu-abu, Cross sekitar dengan toska, dan Review sekitar dengan oranye.
- Jangkauan konteks dapat diubah pada bagian screening. Maksimum 40 jalur terdekat ditampilkan agar inspeksi tetap responsif.
- File pasangan yang sebelumnya terdeteksi overlap/duplikat tetap dapat ditampilkan meskipun berada di luar jangkauan konteks.

### Keputusan manual
- Kolom centang pada tabel kandidat digunakan untuk mengonfirmasi file yang akan dikeluarkan dari dataset ekspor bersih.
- Centang tidak menghapus file sumber dan tidak mengubah EDT.
- Keputusan dapat dibatalkan dengan menghilangkan centang.

### Ekspor
- Daftar kandidat anomali (TXT).
- Statistik seluruh hasil screening (CSV).
- Sounding asli dari kandidat anomali (CSV).
- Kandidat anomali sebagai KML berwarna kuning untuk overlay di Google Earth.
- Daftar file yang dikonfirmasi untuk dikeluarkan (TXT).
- Sounding dari file yang dikonfirmasi (CSV).
- Dataset bersih (CSV) yang mengecualikan hanya file yang dicentang.
- Dataset bersih (XYZ) dengan pilihan Depth 1 atau Depth 2.

Semua ekspor sounding mempertahankan koordinat dan kedalaman observasi asli. Tidak ada interpolasi, pembuatan sounding, atau pengubahan file EDT sumber. CSV memuat nama file dan nomor baris fisik EDT untuk penelusuran kembali. XYZ memuat Easting, Northing, dan kanal kedalaman yang dipilih.

### KML / Google Earth
KML kandidat hanya berisi file yang terindikasi anomali, dengan style garis kuning. Koordinat UTM WGS 84 / UTM zone 49S ditransformasikan ke longitude/latitude WGS 84. KML ditujukan untuk visualisasi dan overlay, bukan pengganti data sounding atau file proyek HYPACK.

### Batasan interpretasi
Deteksi anomali tetap bersifat indikatif. Jalur manuver, tie line, pemeruman ulang, dan jalur valid yang pendek dapat terindikasi sebagai kandidat. Keputusan pengecualian tetap dilakukan oleh operator setelah memeriksa konteks jalur dan data sumber.
