This repository is the app itself: plain HTML, CSS and scripts, opened as a file, with no build step and no server.
When changing it, read README.md and docs/FORMAT.md, keep it light (no new dependencies without asking), and run the eight tests in `tests/` (`unit.js`, `app.js`, `browser.js`, `update.js`, `word.js`, `share.js`, `thoughts.js`, `books.js`).
To publish a change to the app itself, raise `number` in `js/version.js` and say in `news` what is new; everyone's copy then offers it.
The repository is public.
Never commit a book (`pages/`, `margin/`, `thoughts/`, `history/`, `ai/`, `bibliography/`, `sources/`, `book.json`, `later.json`) or a key.
Inside a book's `ai/` folder, follow the CLAUDE.md there instead: only the page in it is shared. It is written by the app from `js/aikit.js`; change it there.
