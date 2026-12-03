# Flashcard Learner

A local flashcard study app that runs on your own computer. Projects, cards, images and your study history are saved as plain files in the `data/` folder next to the app — nothing leaves your machine.

**Features**

- Projects with a title, description and (practically) unlimited cards
- Four card types: **flip card**, **type the answer**, **single choice** (2–8 options, one correct), **multiple choice** (several correct) — all with optional images and extra context
- Study mode with keyboard shortcuts, skip, previous, and a scoring bar that fills up as you get cards right
- Answer feedback right away or only at the end of the session (your choice)
- Profile with day streak, activity heatmap, per-project and overall progress
- Light / dark mode (sun & moon in the top-right), English / Finnish UI
- Rebindable keyboard shortcuts
- Import / export projects as a single self-contained `.json` file (images included), or import a simple `front,back` CSV/TSV

---

## 1. Install Node.js (once)

The app needs **Node.js 20 or newer** (which includes `npm`). Check whether you already have it — open a terminal (in VS Code: *Terminal → New Terminal*) and run:

```bash
node -v
npm -v
```

If both print a version (e.g. `v22.11.0` and `10.9.0`) skip to step 2. Otherwise install it:

| System | How |
| --- | --- |
| **Windows** | Download the **LTS** installer from <https://nodejs.org> and run it (keep the defaults). Restart VS Code afterwards. |
| **macOS** | Download the **LTS** `.pkg` from <https://nodejs.org>, or with Homebrew: `brew install node` |
| **Linux** | Use nvm: `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh \| bash`, then open a new terminal and run `nvm install --lts` |

Run `node -v` again to confirm.

## 2. Install the app's dependencies (once)

In the terminal, inside this folder:

```bash
npm install
```

This downloads the libraries the app uses into `node_modules/` (a couple of minutes the first time).

## 3. Run it

```bash
npm run dev
```

Then open **<http://localhost:5173>** in your browser. Leave the terminal running while you use the app; press `Ctrl+C` to stop it.

> **Why not VS Code Live Server?** Live Server only serves static files. Saving projects to disk, uploading images and keeping your streak all need the small Node server that `npm run dev` starts alongside the web page. The VS Code terminal is the easiest place to run it.

### Single-port "production" mode (optional)

```bash
npm run build
npm start
```

This bundles the web app once and serves everything from **<http://localhost:3001>**. Slightly faster to load; use `npm run dev` while you are changing the code.

---

## Where your data lives

```
data/
├── index.json          summaries of every project (dashboard reads only this)
├── projects/<id>.json  one file per project: cards + your latest result per card
├── sessions/<id>.jsonl one line per finished study session, per project
├── images/<id>/…       images uploaded for that project
└── profile.json        settings + which days you studied (streak)
```

- **Back up:** copy the whole `data/` folder.
- **Move to another computer:** copy `data/`, or use *Export* on a project page and *Import* on the other side.
- **Keep data elsewhere:** set `FLASHCARD_DATA_DIR=/path/to/folder` before running.

The storage is designed so that many projects never slow things down: the dashboard reads only `index.json`, a project file is opened only when you open that project, session logs are append-only, and every write is atomic (temp file + rename) and serialised per file. If `index.json` is ever missing it is rebuilt from `projects/` on startup.

## Import formats and AI prompt

- **Flashcard Learner export** (`*.flashcards.json`) — full round-trip including images.
- **CSV / TSV** — one card per line, `front,back` (also `front;back` or tab-separated). A header row like `front,back` is skipped. Every row becomes a flip card. Example:

  ```
  hello,hola
  thank you,gracias
  ```

### Instructions for making cards using AI

The format that you need to use  for importing **only** flashcards with front and back is `CSV`, using
`title, content` format.

If you create whole project cards including multiple choise (multi), single choise (single), flip cards (flip), or open answer (typed) it uses `json`. If there are any image in the cards it's implemented to the certain question. The format needs to be just like this.
The format is as follows:
```json
{
  "format": "flashcard-learner",
  "version": 1,
  "exportedAt": "2026-09-28T07:54:19.685Z",
  "project": {
    "title": "Testing",
    "description": "description",
    "createdAt": "2026-09-16T17:09:42.076Z",
    "updatedAt": "2026-09-28T07:54:13.743Z",
    "cards": [
      {
        "id": "a",
        "type": "flip",
        "title": "Who?",
        "answer": "me"
      },
      {
        "id": "b",
        "type": "flip",
        "title": "What?",
        "answer": "that"
      },
      {
        "id": "c",
        "type": "multi",
        "title": "whaat?",
        "options": [
          {
            "id": "1",
            "text": "x",
            "correct": true
          },
          {
            "id": "2",
            "text": "y",
            "correct": false
          }
        ]
      },
      {
        "id": "cmu4d00fn1",
        "type": "single",
        "title": "Capital of Finland?",
        "options": [
          {
            "id": "omu4czzkq1",
            "text": "Stockholm",
            "correct": false
          },
          {
            "id": "omu4czzkq2",
            "text": "Helsinki",
            "correct": true
          },
          {
            "id": "omu4czzkq3",
            "text": "Oslo",
            "correct": false
          },
          {
            "id": "omu4czzzt7",
            "text": "Tallinn",
            "correct": false
          }
        ]
      },
      {
        "id": "cmukybmj71",
        "type": "typed",
        "title": "Nothing really",
        "description": "extra content",
        "image": "/images/QJ37ToCTPH2N/Ncv2FfdhOz.jpg",
        "acceptedAnswers": [
          "accepted answer",
          "second answer"
        ]
      }
    ]
  },
  "images": {
    "/images/QJ37ToCTPH2N/Ncv2FfdhOz.jpg": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4QBoRXhpZgAASUkqAAgAAAADABIBAwABAAAAAQAAADEBAgAQAAAAMgAAAGmHBAABAAAAQgAAAAAAAABTaG90d2VsbCAwLjMyLjYAAgACoAkAAQAAAMABAAADoAkAAQAAADEDAAAAAAAA/..."
  }
}
```

## Default keyboard shortcuts

All of these can be changed in *Settings → Keyboard shortcuts*.

| Action | Key |
| --- | --- |
| Next card / finish | `Space` or `Enter` |
| Previous card | `Backspace` |
| Skip card | `S` |
| Check answer / flip card | `C` |
| Select option 1–4 | `1` `2` `3` `4` |
| Flip card: "I got it" / "I missed it" | `Y` / `N` |
| Editor: new card | `N` |
| Editor: save now | `Ctrl+S` |
| Go back / exit | `Esc` |

`Enter` inside the answer box checks the typed answer; `Ctrl+Enter` in the card editor adds the card.

## Project structure (for developers)

```
server/    Express API (TypeScript, run with tsx) — storage, validation, routes
shared/    Types and stat helpers used by both server and client
src/       React + Vite + Tailwind v4 + Motion front-end
scripts/   seed.ts — generate demo projects: npm run seed -- 200 100
```

Useful commands: `npm run typecheck`, `npm run build`, `npm run seed`.
