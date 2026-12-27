This repository is the app itself: plain HTML, CSS and scripts, opened as a file, with no build step and no server.
When changing it, read README.md and docs/FORMAT.md, keep it light (no new dependencies without asking), and run the three tests in `tests/`.
Never commit a book (`pages/`, `margin/`, `history/`, `ai/`, `book.json`) or a key.
Inside a book's `ai/` folder, follow the CLAUDE.md there instead: only the page in it is shared. It is written by the app from `js/aikit.js`; change it there.
