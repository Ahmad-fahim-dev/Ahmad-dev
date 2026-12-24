# Image sources and licences

## Article cover photos (17) — Pexels, free licence

All covers are free-licence photos from Pexels (Pexels License: free for personal and
commercial use, no attribution required). Each was downloaded from the Pexels photo CDN,
cropped to a uniform 16:9 (1200 x 675), converted to WebP (quality ~78) and compressed.
Stored in `images/articles/<article-slug>.webp`.

| Article | Photo | Pexels photo page |
| --- | --- | --- |
| The Open Source AI Landscape | Server racks in a data center | https://www.pexels.com/photo/server-racks-on-data-center-4508751/ |
| The 2026 AI Supercycle | Blue digital network lights over a city | https://www.pexels.com/photo/blue-bright-lights-373543/ |
| AI Agents Become the New Race | Industrial robot arm in a factory | https://www.pexels.com/photo/industrial-robot-arm-in-a-manufacturing-facility-34207359/ |
| DeepSeek V4: A Giant Leap | Rocket launch with flames and smoke | https://www.pexels.com/photo/launching-rocket-photo-586043/ |
| Claude Opus 4.7 | Digital brain render | https://www.pexels.com/photo/an-artist-s-illustration-of-artificial-intelligence-ai-this-image-represents-how-machine-learning-is-inspired-by-neuroscience-and-the-human-brain-it-was-created-by-novoto-studio-as-par-17483868/ |
| Gemma 4 vs GLM 5.1 | Chess pieces on a board | https://www.pexels.com/photo/close-up-shot-of-chess-pieces-6114957/ |
| Your AI Stack Is Obsolete | Developer at a dual-monitor setup | https://www.pexels.com/photo/focused-developer-at-dual-monitor-setup-36706459/ |
| Qwen3: Think Deeper, Act Faster | Highway light trails at night | https://www.pexels.com/photo/dynamic-long-exposure-highway-light-trails-at-night-36955591/ |
| Global AI Race Is Accelerating | Earth at night from space | https://www.pexels.com/photo/nighttime-satellite-view-of-north-america-30596210/ |
| Figma + Cursor | Designer sketching beside a laptop | https://www.pexels.com/photo/photo-of-person-using-laptop-for-graphic-designs-4348404/ |
| Meta's New AI Chips | Processor chip on a circuit board | https://www.pexels.com/photo/microchip-processor-in-close-up-photography-14887614/ |
| ChatGPT 5.4 | Man using a phone voice assistant | https://www.pexels.com/photo/photo-of-man-holding-black-smartphone-7188816/ |
| AI Stocks & Market Impact | Trading charts on a monitor | https://www.pexels.com/photo/close-up-photo-of-monitor-159888/ |
| Cybersecurity Gets the Spotlight | Monitor with security code and logs | https://www.pexels.com/photo/close-up-view-of-system-hacking-in-a-monitor-5380664/ |
| Gemini 3.1 | Man using a voice assistant outdoors | https://www.pexels.com/photo/a-happy-man-holding-a-cellphone-4828927/ |
| Pandas Library in Python | Analytics dashboard on a laptop | https://www.pexels.com/photo/gray-and-black-laptop-computer-265087/ |
| The Python Advantage | Colorful code on a dark screen | https://www.pexels.com/photo/close-up-photo-of-programming-of-codes-546819/ |

## Project screenshots (5)

Real screenshots of the running apps, captured at 1280 x 800 (16:10) WebP in
`images/projects/`:

| Project | How the screenshot was produced |
| --- | --- |
| PDFsage (`pdfsage.webp`) | The frontend from the PDFsage repo was run locally (Vite dev server) against a local mock of its FastAPI backend; the screenshot shows the app's document workspace with a real question answered from an uploaded report, with source citations. |
| ClipForge (`clipforge.webp`) | The Flask app from the ClipForge repo was run locally with seeded demo data (3 channels, 3 videos, 4 clips, 4 posts); the screenshot shows its dashboard. |
| KeyChain (`keychain.webp`) | The Flask password manager from the -Password-Manage repo was run locally with two demo credentials; the screenshot shows the vault view. |
| YouTube Playlist Downloader (`youtube-downloader.webp`) | The project's own committed screenshot (`docs/screenshot.png` in the repo), cropped to the hero section. |
| ArticleLab (`placeholder-articlelab.svg`) | PLACEHOLDER — the committed repo is missing its `src/` directory, so the app cannot be built or run from the repository as published. The clearly labelled placeholder is shown instead. **Screenshot still to provide:** the multi-agent article writing dashboard (a run showing the agent pipeline and a generated article), roughly 1280 x 800. |

## Technology logos (11) — Devicon

Official SVG logos from the Devicon project (MIT-licensed icon set), stored in
`images/icons/`:

python.svg, numpy.svg, pandas.svg, flask.svg, django.svg, mysql.svg, sqlite.svg,
jupyter.svg, git.svg, postman.svg, matlab.svg — each downloaded from
https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/<name>/<name>-original.svg
(Django uses `django-plain.svg`, its official logo mark).

`images/qr-linkedin.svg` — QR code generated for the LinkedIn profile (pre-existing file).
`images/projects/placeholder-*.svg` and `images/articles/placeholder.svg` — the site's
own branded placeholders (pre-existing, updated for ArticleLab).
