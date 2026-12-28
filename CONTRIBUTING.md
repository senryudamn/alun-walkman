# Contributing to ALUN Walkman 3D

Thanks for helping improve ALUN.

## Local Setup

1. Install Node.js 20+ (tested on Node 22/26).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the web frontend and local audio backend in separate terminals, or launch Electron directly:
   ```bash
   npm run sync-server
   npm run dev
   ```
   Or build and start the desktop shell:
   ```bash
   npm run desktop
   ```

## Checks Before Submitting a Pull Request

All pull requests should pass typechecking, production bundling, and unit tests:

```bash
npm run build
npm test
```

## UI & Desktop Packaging Notes

- Keep both **Studio Slate (Dark)** and **Paper Press (Light)** themes readable with WCAG AA contrast.
- Add translations for both Indonesian (`id`) and English (`en`) in `src/i18n/translations.ts` when changing visible UI text.
- Avoid committing generated files in `dist/`, `release/`, or user audio backups (`*.alun.json`, `*.zip`).
