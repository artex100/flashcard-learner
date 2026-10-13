# Mascot frames

Put the mascot's animation frames in this folder:

```
src/assets/mascot/
├── frame-01.png
├── frame-02.png
├── frame-03.png
└── …
```

- Any of `png`, `webp`, `gif`, `svg` work. Transparent PNG/WebP looks best on both themes.
- Frames play in **alphabetical order** — use zero-padded numbers.
- Keep all frames the same pixel size so the animation doesn't jump.
- Speed, size and a custom frame sequence are set in `mascot.config.ts`.
- Vite picks the files up automatically; if the dev server is running, just save the files and reload.

Until at least one frame exists, the profile page shows a placeholder where the mascot will live.
