# GhostProof

GhostProof is an offline Chrome side panel for exploring what a hiring transparency grade means. This standalone edition is derived from the GhostProof rating panel. It uses ten fictional scenarios. It does not evaluate real employers or monitor job boards.

## Try it

Start with Employer 07. Two sample offers came in $5,000 below the advertised minimum. Select **Base pay** and expand the offer timeline to trace the gap. Compare the records before and after a correction to see why one corrected ad changes a B to an A. Try **Open dispute** to see when a grade should be withheld.

Explore the five evidence checks for openings, pay, hiring steps, first updates and final decisions. The separate interview worksheet lets you compare the time promised with the work requested.

## Build

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run build
```

- Open `preview/index.html` in a browser to try the same interface without installing anything.
- For the extension, use Chrome 116 or newer. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, select `dist/` and click GhostProof in the extensions menu.

## Data boundaries

The panel renders fixed examples from [fictional.json](src/fictional.json). Grades are part of these examples. There is no production scoring service, live listing feed, account system, tracking or personal record import. The extension requests only the side panel permission. It has no host permissions or content scripts. All fonts and images are local. Choices stay in memory while the panel is open.

## Tests

Install the Chromium test browser once if needed, then run the suite.

```sh
npx playwright install chromium
npm test
```

The test uses a temporary browser profile and checks the extension and preview at four widths. It verifies scenario transitions, evidence, keyboard navigation, permissions, browser storage and attempted network requests.

## License

The original code and documentation in this offline edition are available under the [MIT License](LICENSE). This repository contains only the standalone edition. Inter and IBM Plex Mono retain their [SIL Open Font License and copyright notices](src/fonts/OFL.txt). Build and test dependencies retain their respective licenses.
