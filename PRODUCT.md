# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People on Windows PCs who talk to AI models regularly and are tired of every new model, provider or chat starting from nothing. They use AI for ongoing personal work: picking a project back up, reading and studying, talking through a game while they play. Many are not developers; the site is written in plain English for them. A smaller group wants AI that runs on their own PC (compatible NVIDIA GPU) for privacy or offline use.

Their job on the website: understand what PCS is in seconds, trust what it does with their data, check it fits their PC and model choice, then download and get it running.

## Product Purpose

PCS (Personal Continuity System) is a free, open-source Windows app that keeps saved AI conversations, memories and notes together in an encrypted vault on the user's PC. Users talk or type with a supported model, then use those saved records again when they change models. Success is a visitor who downloads PCS, completes the setup guide, and returns to a saved stopping point later, with whichever model they choose.

## Positioning

Continuity belongs to the person, not the model. PCS keeps the saved records (conversations, source-linked AI-written memories, corrections, notebooks) on the user's PC, so switching between Google, OpenAI API, Meta, Claude, signed-in ChatGPT, OpenRouter or a local model keeps the history. Memories can be inspected, corrected or forgotten, with revision history kept. Formation and recall can still omit or misinterpret details.

## Operating Context

- Download is a Windows x64 ZIP from GitHub Releases. Extract it to a writable folder, open `Start PCS.exe`, and set up on one page: a vault passphrase, who to talk with (Claude is chosen first), and what PCS may keep and use (Recommended continuity or Conversation only), with optional Voice and vision.
- Cloud API connections need the user's provider API key with separate billing. ChatGPT sign-in is an alternative for eligible accounts, subject to account access and usage limits. Local models, runtimes and optional speech packs download separately and need compatible hardware.
- App areas: Conversation (with "Pick up where you left off", saved stopping points and Get acquainted), Continuity (the sky of saved themes with a reader), Materials (one shelf for documents, saved web pages, notebooks and PCS's notes), Calendar (manual plans and optional conversation assistance), Settings, Help, and optional PCS Perspective (PCS's own interests and open questions, kept apart from the user's memories). Optional voice and OBS screen sharing.
- Controls people must learn: Stop, Lock and Quit PCS do different jobs; "Don't save this conversation" is a per-conversation setting.
- Community: Discord for questions, GitHub Issues for bugs, Ko-fi for optional support.

## Capabilities and Constraints

- Current published Windows application version is 0.9.221 (the guides describe 0.9.222). Website changes never change the app version.
- OpenRouter is a native route in guided setup and across PCS features within the selected model's tool/image support and permissions. It uses its own key, not a second required provider. Free-model inference limits vary and optional web research can charge separately. Do not promise a fixed monthly free quota.
- Direct Alibaba Qwen access and automatic activity following are retired. Qwen-family models offered by OpenRouter are a separate choice. Manual Activity details, explicit memory approvals, Practice, Conversation pace and PCS Perspective remain. Do not restore the retired Proactive help panel in website instructions.
- The default Companion direction gives PCS opinions, tastes and dry humor without inventing a human life story. Custom instructions are preserved. Initiative and Conversation pace remain separate controls.
- Only Google and OpenAI offer cloud embeddings in PCS. Other routes use word/navigation recall and an optional local Nomic index. Local memory and Preparation remain Local.
- OpenRouter conversation data requires PCS 0.9.151 or later; OpenRouter helper data and larger Practice assessment records require 0.9.152 or later. Check backup reports the actual saved minimum reader. Keep pre-upgrade backups.
- Saved conversations, memories and notebooks are encrypted locally. Original Materials files and readable exports sit outside vault encryption.
- Cloud features send permitted content to the selected provider. Local chat and memory can work offline after setup.
- OpenRouter forwards permitted inputs to an upstream provider. Don’t save changes retention, not a cloud request's destination. Original Materials need a separate backup.
- PCS Perspective background thinking keeps enabled microphone input on, including when invited to think it over. Explore now offers a focused pause with input off; Return to conversation interrupts it. Each step thinks then files its conclusion, using two cloud Preparation requests. Independent steps are limited to 12/hour cloud or 30/hour Local; finished thoughts can join ordinary replies at most 4/hour.
- Custom Local GGUF models can offload weights to RAM and expose a thinking switch. This does not change the recommended model or establish that larger models work reliably; the pinned 26B runtime has a known long-prompt crash.
- Switching models keeps saved records; it does not transfer a provider's internal state or guarantee complete recall. Recall can miss details and AI-written memories can be wrong.
- Main package is Windows x64. Earlier experimental Linux x64 0.9.115 and macOS Apple silicon 0.9.114 builds are available on the previous v0.9.114 release page.
- Website is a buildless static site served by GitHub Pages from the repository root. No external fonts, analytics or AI dependencies at browse time; everything is served from the repository.
- Terminology: vault, stopping point, saved memory, saved passage, Continuity sky (stars, lines, reader), Materials shelf, notebook, setup page, PCS Perspective, observation (one saved statement in a Local memory), Local, Jev (optional cloud service).

## Brand Commitments

- Name: PCS, Personal Continuity System. Headline in use: "A new AI shouldn't mean starting over."
- Current identity matches the application: dark slate (`#101920`, `#17262f`), sage (`#bfd29f`), darker green (`#405f4c`) for readable text on light grounds, cream star (`#f5e8d2`). The wordmark is chamfered sage letters threaded by a constellation line with cream four-point stars (`assets/pcs-wordmark-36dae8b37826.webp`, `assets/pcs-star.svg`).
- Retired: the cyan and purple orbital banner in `brand/pcs-banner-dark.png` is an old design and does not represent PCS. Do not use it or its colours.
- Voice: plain, careful, honest. Every capability claim carries its real limit (costs, hardware, recall can be wrong). No hype.

## Evidence on Hand

- Genuine 0.9.114 app screenshots with authored fictional data in `screenshots/pcs-*-0114.png` (conversation, library, map, materials, notebook, calendar, memory lessons, memory links). Provenance in `SCREENSHOT-MANIFEST.json`.
- Fresh 0.9.139 Map screenshots: `screenshots/pcs-map-0139.jpg` (homepage, full screen) and `screenshots/pcs-map-focus-0139.png` (guides), made with a hand-written fictional demonstration vault and no live AI result. Provenance in `SCREENSHOT-MANIFEST.json`.
- An interactive Continuity sky demo (`continuity-map.html`): the unmodified PCS 0.9.224 sky, reader and sound (the Watch it grow opening) in `assets/sky-0223/app/`, answered from responses recorded with PCS 0.9.223's own code (unchanged in 0.9.224) on an invented vault (Dan’s year, with 140 memories, seven notebooks and 45 scripted PCS thoughts). The only thing it keeps on the visitor's browser is the Sound on/off choice. The 0.9.221 demo files in `assets/sky-0221/` and `assets/sky-demo-0221.css`, and the earlier 0.9.180 Map demo files in `assets/map-0180/`, are unlinked.
- Five guides: getting started, memory, local AI, data and privacy, sky demo (the demo page keeps the file name continuity-map.html). Plus a short page, `ai-journal.html`, on PCS as an AI journal or diary that fills in as you talk (it makes no claim beyond what the guides say: no automatic entries, no mood tracking, no reminders, no phone app).
- No testimonials, user counts, press, benchmarks or customer logos exist. Do not invent any.

## Product Principles

1. Show the real app, labelled honestly; illustrations are marked as illustrations.
2. Every claim states its limit in the same breath.
3. The person stays in control: what is saved, what is shared, what is remembered.
4. Plain words over product jargon; detailed controls belong in the guides.

## Accessibility & Inclusion

Plain-language copy for non-technical readers. Visible focus, keyboard-operable tabs and dialogs, a no-JavaScript reading path for the Map demo, and text and focus contrast that pass WCAG AA.

## 0.9.164 website update

- New-user setup uses Get acquainted. Each newly opened page using ChatGPT sign-in needs Get ChatGPT ready.
- The Continuity sky shows up to 1,000 themes and 10,000 links, and reads up to 50,000 memories once the whole archive is indexed. The website demo runs the 0.9.224 sky.
- Local speech on Meta, Claude, ChatGPT and OpenRouter allows 60-second turns, warning at 50.
- Study research starts in Materials → Add ▾ → Study research…; Practice starts in Materials → Practice ▾.
- Cloud memory placement and shrinkage checks remain fallible; Google lite can merge drifting subjects. Local separation is unchanged. Small OpenRouter open models need a capable separate Memory model.
- Windows contains the app, offline runtime and user guides. Source contains tests and build tools. This website package does not qualify the app, devices or a fresh installation.

## 0.9.180 website update

- Three experimental memory settings (Let memories come to mind on their own; Start with a fuller picture of what PCS knows; Show what PCS has in mind) are off unless turned on; Quick setup does not turn them on. Arriving memory matches words, not meaning; memories over 900 characters do not arrive; in a scripted spoken OpenAI Realtime test 2 of 4 cases were answered correctly. On OpenAI Realtime it can add paid replies; on Google Live (paid personal-content only) a match can be sent before PCS knows the new topic.
- Memory jobs: a separate review checks drafts before saving; accepted memories survive a rejected summary; empty jobs leave the Start summary; oversized batches are halved; failing batches are set aside and offered again at the next Start or by Process recent conversation; saves wait briefly for a reply; Perspective and formation take turns. About half of Claude memory jobs were turned down by the review in trials; long Claude drafts on a real vault can force one passage at a time.
- Claude memory can use its own model (Settings → Connections → Memory); new Recommended Claude setups use Haiku 5.5 for memory, on one test. Existing setups are unchanged.
- Local speech: about 6 s instead of 32 s to ready GPU listening and Kokoro on the test PC (first Start after install still slow); 1.5 s end-of-turn pause on Meta, Claude, ChatGPT and OpenRouter too; non-speech noise dropped. Measured with synthetic audio, not a microphone.
- Vision retries OBS twice before pausing; web search on Claude and ChatGPT works again (checked with simulated connections); bug report counts memory-request tokens in counts and fixed words only.
- Screenshots are unchanged. The memory, Perspective and Local context diagrams have new 0180 versions; older diagram files are kept.

## 0.9.181 website update

- Links, structured metadata and the bug-report version point to 0.9.181. The Map demo, diagrams and screenshots keep their actual versions.
- Local AI background work (memory writing and checking, Study, background PCS Perspective) stops as soon as you speak or type. Measured with Gemma 12B on an NVIDIA card (first reply waited about 26 s in one 0.9.180 session; under 0.1 s in the test); not with a custom model or Vulkan, not yet in a full conversation. A Local reply you stop is still written to its end.
- On Claude, ChatGPT and OpenRouter, a memory update can send only what changed; PCS fills it in before the review, and the shrink, correction and newer-version protections still apply. One test per version on Claude Sonnet 5.5 with a made-up conversation; not tried on a real vault, ChatGPT, OpenRouter or Claude Haiku. Local, Meta, OpenAI and Google memory writing is unchanged.
- The In mind right now list shows Still in mind for a memory carried over from an earlier turn; up to six are kept at a time. Display only.
- 0.9.181 adds no vault reader requirement.

## 0.9.221 website update

- Links, structured metadata and the bug-report version point to 0.9.221 (release tag `v.0.9.221`). Vault requirements: 0.9.153 through 0.9.221 add none.
- Every app picture is a PCS 0.9.221 capture with a fictional, key-free vault (see SCREENSHOTS.md), one subject per place: the home page shows the full welcome, a person's memories, the whole sky, a line between two themes and three square tiles (a book, a notebook, the Calendar agenda); the guides show the one-page setup, Get acquainted, the Materials shelf, every connection, Local AI's settings, a book, Backup & restore, Calendar privacy, a correction preview, links and settled marks, a lesson and a notebook. The home page tabs read Conversation, Memories and Sky, and the Map band describes the sky.
- The four guides (getting-started, memory-control, local-ai, data-and-privacy) were rewritten in December 2026 for the current pages: one-page setup, the Continuity sky, the Materials shelf, the new Calendar, six Settings rooms, and one memory setting (Let memories come to mind on their own) that is on by default.
- The Map demo runs the PCS 0.9.221 sky (updated December 3, 2026); the home page's Map band says so. Diagrams keep their 0.9.180 versions.
- New share preview `assets/social-preview-0221.png` with the real PCS logo and the full name; the header and footer logo was already the real one and is unchanged.

## 1.0.0 website update

- The guides were checked against PCS 1.0.0 and corrected (see GUIDES-CHECK in the work folder); no page names a version as current, apart from the sky demo page, the minimum-version list and the archived Linux and macOS builds.
- Nineteen app pictures were retaken on PCS 1.0.0 with the same fictional, key-free vault and the same file names (see SCREENSHOTS.md); the Read tile is unchanged.
