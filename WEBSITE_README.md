# EPS project page

Static project page for *Exact Posterior Score Estimation for Solving Linear Inverse Problems* (NeurIPS 2026),
served by GitHub Pages from this `website` branch at https://abbasmammadov.github.io/EPS/.

## Run locally

```bash
python3 -m http.server 8000      # from the repository root
# open http://localhost:8000
```

Plain HTML, CSS and JavaScript with no build step; opening `index.html` directly from disk also works. KaTeX and
the fonts come from public CDNs.

## Structure

| path | what |
|---|---|
| `index.html` | all page content: hero, overview, method, results, exactness, 1024 px results, editing, BibTeX |
| `assets/css/site.css` | design (colours and type shared with the paper figures, poster and teaser video) |
| `assets/js/site.js` | results tables, before/after slider, posterior-sample and prompt viewers, lightbox, navigation |
| `assets/data/results.js` | camera-ready numbers, parsed from the LaTeX tables, plus the sample lists for the viewers |
| `assets/img/paper/` | paper figures (Figures 1 and 3, the step curves, the 1024 px comparison, the faces gallery) |
| `assets/img/sr/`, `seeds/`, `edit/` | 1024 px samples of the general-purpose models (measurement, EPS sample, ground truth) |
| `assets/video/` | teaser video, method animation and sampling progression, with poster frames |
| `assets/img/og.jpg` | link-preview image |
| `assets/EPS_NeurIPS2026_poster.pdf` | the poster |

## Updating

Every asset is generated from the original sources by `build_site_assets.py`, which is kept outside this repository
(in `~/EPS_final/website/`). It parses the numbers from the paper's LaTeX tables, so no number on the page is typed
by hand. To change which samples appear, edit the `SR`, `SEEDS` and `EDITS` lists in that script and rerun it.
