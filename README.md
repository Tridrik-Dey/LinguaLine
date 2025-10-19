# LinguaLine Chrome Extension

## Why LinguaLine exists

I built LinguaLine because learning Italian from YouTube and Netflix felt harder than it should be. Each platform only lets you pick **one** subtitle track at a time, so you either watch in Italian *or* in English. When both languages appear together it’s much easier to spot new vocabulary, compare sentence structure, and keep enjoying the video without pausing every few seconds.

LinguaLine solves that gap by placing a clean overlay on top of the player with the Italian subtitle on the first line and the English translation directly beneath it.

## What you need to know

- LinguaLine relies on the **existing Italian subtitles** provided by the streaming site. If the video has no Italian captions, the overlay stays hidden.
- The extension does **not** record audio or perform speech recognition. It simply watches the subtitle track and translates it in real time.
- Works on any site that exposes standard HTML `<video>` or `<audio>` elements, including YouTube and Netflix.

## How to install (Chrome)

1. Download or clone this project.
2. Run `npm install` followed by `npm run build` (this prepares the `dist/` folder).
3. Open `chrome://extensions` and enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the generated `dist/` folder.
5. Pin LinguaLine from the Chrome toolbar if you want quick access to the toggle button.

Once installed, open any video that has Italian subtitles enabled. The LinguaLine overlay appears only when a caption is visible, pairing the Italian line with the English translation one beat later.

## Everyday use

- Use the platform’s built-in controls to turn on Italian captions.
- Click the LinguaLine toolbar icon to temporarily disable or re-enable the overlay.
- If you notice the English line missing, wait for the next subtitle or try reloading the page so the extension can reconnect.

## Developer notes

LinguaLine is built as a Manifest V3 Chrome extension.

```
src/
  background/         // Service worker entry point
  content/            // Overlay UI and media tracking
  workers/            // Translation / ASR stubs (no audio capture wired)
  types/              // Shared message contracts
static/               // Manifest and assets copied verbatim to dist/
scripts/build.mjs     // esbuild bundler with copy step
```

Key behaviours:

- Content script attaches a Shadow DOM overlay so styles never leak into the host page.
- Italian caption lines feed into a background translation worker that fetches English text and caches results for instant repeats.
- The overlay auto-hides when there is no visible subtitle, keeping the player unobstructed.

If you plan to extend the project (for example, swap in an offline translator) the worker stubs are ready, but by default no audio pipeline is bundled.
