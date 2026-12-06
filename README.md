# PCS website

The source of the **[PCS website](https://pcs-personalcontinuitysystem.github.io/PCS-site/)**. PCS is a free Windows app that keeps your AI conversations, memories and notes on your PC, so you can switch models and pick up where you left off.

[Visit the website](https://pcs-personalcontinuitysystem.github.io/PCS-site/) · [Download PCS 0.9.221](https://github.com/PCS-PersonalContinuitySystem/PCS/releases/download/v.0.9.221/PCS-0.9.221-Windows-x64.zip) · [Application repository](https://github.com/PCS-PersonalContinuitySystem/PCS) · [Discord](https://discord.com/invite/2ssCQhNgAN)

## Pages

| Page | What it's for |
| --- | --- |
| [Home](index.html) | What PCS is, the story behind it, the interface and the download. |
| [Sky demo](continuity-map.html) | Try the PCS 0.9.224 Continuity sky in the browser on invented records. |
| [Memory](memory-control.html) | Sources, corrections, history, recall and PCS Perspective. |
| [Local AI](local-ai.html) | Models, hardware, voice and what goes online. |
| [AI journal](ai-journal.html) | PCS as an AI journal or diary that fills in as you talk, how an entry gets made and what it is not. |
| [Get started](getting-started.html) | Install, connect an AI, choose permissions and upgrade safely. |
| [Data and privacy](data-and-privacy.html) | Storage, sharing, backup and deletion. |

## How it's built

- A buildless static site. GitHub Pages serves the repository root, and browsing makes no external font, analytics or AI request.
- The look is the Star Atlas design in [DESIGN.md](DESIGN.md). Shared styles and behaviour are in `assets/atlas.css` and `assets/atlas.js`; the guides add `assets/atlas-guides.css`, and the home page story band uses `assets/story.css`. Albert Sans and its licence are in `assets/fonts/`.
- Screenshots are real PCS 0.9.221 screens (`screenshots/0221/`) with fictional, key-free vaults, never live AI results; the home page tiles and the Sky picture are regions of the window. How each was made is in [SCREENSHOTS.md](SCREENSHOTS.md). The share preview, `assets/social-preview-0221.png`, uses the real PCS logo.
- The guides' text describes the current PCS pages (it was rewritten after the 0.9.221 pictures were taken); their pictures show 0.9.221.
- The sky demo runs the unmodified PCS 0.9.224 sky, reader and sound (`assets/sky-0223/app/`, GPL-3.0-only, notice and licence beside it) in a frame. A small script, `assets/sky-0223/demo-shim.js`, answers its requests from `assets/sky-0223/data/sky-demo.json`, recorded with PCS 0.9.223 (the code behind those answers is unchanged in 0.9.224) from an invented vault. It makes no AI request and reads no vault; the only thing it keeps on the visitor's browser is the Sound on/off choice. The 0.9.221 demo files in `assets/sky-0221/` and `assets/sky-demo-0221.css`, and the earlier 0.9.180 demo files in `assets/map-0180/` and `assets/map-demo-0180.css`, are no longer linked.

## Keep the wording honest

Every claim about PCS must match [PRODUCT.md](PRODUCT.md) and the current release notes. Above all:

- PCS is free and open source. Provider API charges, and any subscription used for ChatGPT sign-in, are separate.
- Saved records are encrypted on the PC. Original Materials files and exports are not, and cloud features send what their controls allow.
- AI memories and recall can be wrong. Label every app picture as real PCS UI with fictional data.
- Windows x64 is the current package. The Linux 0.9.115 and macOS 0.9.114 builds are archived experiments.

## Preview and update

- **Preview:** from the repository root, run `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/`.
- **New PCS version:** update the download, release and checksum links on all six pages (including the structured data and bug-report version), [PRODUCT.md](PRODUCT.md), this README and the dates in `sitemap.xml`. Use the release's real tag (0.9.221's is `v.0.9.221`). Keep the sky demo, diagrams and screenshots at their real versions (the demo runs 0.9.224).
- **Records:** `WEBSITE-CHECKS.json` notes what was checked for each update. `PUBLICATION-MANIFEST.json` and `SHA256SUMS.txt` list every file with its checksum. They record checks made, not proof that the live site or the app works.
