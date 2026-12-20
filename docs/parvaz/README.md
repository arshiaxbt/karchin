# Parvaz · کارچین

The first screen gives a Persian-speaking job seeker a choice of file or text. The LinkedIn field stays available with either input. “امتحان با نمونه” opens a ranked list without an account or a personal résumé.

![Karchin desktop search with a golden paper plane over Tehran](desktop.jpg)

<img src="mobile.jpg" width="320" alt="Mobile résumé entry with a drop zone, a LinkedIn field and a sample search">

## Motion and accessibility

The plane follows a cubic Bézier path in SVG. The animation samples the path by length, derives the heading from the tangent and adjusts banking through the loop. The page is usable throughout the flight. Replay is optional. Reduced motion renders the final state immediately. Results use a short stagger and separate transitions for selected vacancies.

The example dialog shows the difference between skills supported by a résumé and requirements missing from it. The mobile shortlist keeps application links visible and places job-market statistics in a disclosure. Company monograms are derived locally. The application opens the original listing when the job seeker chooses to act.

## Reproducing the preview

Use Node.js 24 and run `npm start` from the repository root. Open [the local preview](http://127.0.0.1:8787/) with the synthetic fixture data. The screenshots above show a public feed snapshot, so counts will differ. See the [CI workflow](../../.github/workflows/checks.yml) for the offline PDF fixtures and Chromium acceptance checks.

Run `npm run package:sites` after changing the web app. Run `npm test` to verify the generated reader and the unit tests. The standalone reader allows the exact public compact feed query and keeps other query strings blocked. The production integration remains responsible for any authorized LinkedIn or optional cloud matching service.

## Artwork and credits

The original generated Tehran illustration is a static WebP. The folded plane, folder, and flight geometry are custom SVG. Motion uses the native Web Animations API and takes inspiration from [Motion](https://github.com/motiondivision/motion). No remote animation dependency is needed.

- [Vazirmatn](https://github.com/rastikerdar/vazirmatn) for body copy, [SIL OFL](../licenses/vazirmatn-ofl.txt).
- [Lalezar](https://github.com/google/fonts/tree/main/ofl/lalezar) for headlines, locally subset as WOFF2, [SIL OFL](../licenses/lalezar-ofl.txt).
- Selected [Lucide](https://github.com/lucide-icons/lucide) SVG icons, [license](../licenses/lucide.txt).
