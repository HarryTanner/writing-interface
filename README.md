# Writing Interface

A typewriter for a book. One typeface, one page at a time, and a map on which the book comes together.

## Run it

No install, no build, no server.

1. Download this repository and open `index.html` in **Chrome or Edge** on a computer.
2. Choose **Open or create a book folder** and pick an empty folder. Everything you write is kept there, as plain files.
3. Give the first page a name and type.

It works offline. The one thing it does online is look on GitHub for a newer version of itself; nothing of yours is sent.

## Writing

- The line you type on stays where it is and the paper moves. The keys can be heard, with a bell near the margin: **Sound** turns that off.
- `# `, `## `, `### ` or `> ` at the start of a line makes a heading or a quotation. Headings are listed under the page in the outline.
- `[[` (or `Ctrl+K`) links to a page, a heading, one paragraph, or a web address. The link holds when the text changes.
- `Ctrl+Alt+F` adds a footnote. Type it at the foot of the page; `Enter` takes you back.
- `Ctrl+Shift+Enter` adds something to the page's to-do list.
- `[@` (or `Ctrl+Alt+C`) cites a source: type `goody, 81` to find the work and give the page.
- **Print** prints the page, or saves it as a PDF, with the notes and references at the end.

On a Mac, use `⌘` for `Ctrl` and `⌥` for `Alt`.

## Sources and notes

**Margin → Sources** holds your bibliography. To connect Zotero:

1. In Zotero, install the free plug-in [Better BibTeX](https://retorque.re/zotero-better-bibtex/).
2. Right-click your library, *Export Library…*, format **Better CSL JSON**, tick **Keep updated**, and save it anywhere.
3. In *Sources*, press **Choose the file…** and pick it.

From then on a change in Zotero appears here by itself. Without the plug-in, export as CSL JSON or BibTeX and choose the file again when something changes.
A citation reads as *(Goody 1977, p. 81)*; click it to change the page or add another work. In a footnote you see the key as you type, and how it will read below. One that is not in your bibliography is red.
The works cited are listed under each page, and **Sources** copies the references of the page or of the whole book. There is one style, author and year; others, and live Zotero citations in Word, belong to the export (see *Not yet*).

**Margin → Notes** shows your [Second Brain](https://github.com/HarryTanner/second-brain): press **Connect Second Brain…** and choose `backup.json` in its folder. Its bibliography comes with it.
What cites the same works as your page stands first. **Insert** puts a note in your page, **Cite** its source, **Connected** shows what it is joined to, and **To map** puts a question on the map of the book.

Both files are only read, never changed. The book keeps a copy, so it also works without them. After a restart the browser may ask again: press **Follow it again**.

## The map

**Map** shows every page as a card, after the map of [Second Brain](https://github.com/HarryTanner/second-brain).

- Drag the gold dot under a card onto another card: the first **depends on** the second. Drop it in an empty place to make the thing it depends on.
- Click a line to **put a question in between**. When you know the answer, **Write this** turns the question into a page, in the same place, with links to its neighbours.
- Double-click a card to open it, or an empty place to add something. Drag a card to move it.
- The outline is the order of the book, and yours to drag. It says when a page comes before something it depends on, and **Order by the arrows** puts that right.
- Dotted lines are links in your text.

## Versions

Every change is recorded, paragraph by paragraph, when you pause. **Margin → Versions** shows the paragraph you are in as it was, and puts it back without touching the rest; paragraphs you took out are there too.
Each entry carries the fingerprint of the one before, as in a blockchain, so a record altered later shows. It is a check against accidents and casual changes, not proof against someone who rewrites the whole file.

## An AI beside you

**AI: off** is how it starts. Press it, and *this page only* is shared:

1. Open Claude (desktop app, *Code* tab, or `claude` in a terminal) or Codex, signed in with your own account.
2. Open the folder **`ai`** inside your book folder. Only that one.
3. Say **Read along**.

Whenever you pause for a few seconds it reads what changed and pins questions, corrections, further reading and things to check in your margin. Accept, dismiss, or put them on the to-do list.
It also sees the references of the works cited on that page, so that it does not suggest them again; not your notes, nor the rest of your bibliography.
It writes nothing in your text. Leaving the page, or pressing the button again, turns it off and wipes the copy.

- The app shares one page by copying it to `ai/page.md`. Claude Code asks you before it reads outside the folder it was opened in; Codex may be able to read more, and is only told not to.
- If the window is closed while the AI is on, the copy stays until the book is next opened.
- It uses your own plan's allowance, so it is set low (Sonnet, low effort) in `ai/.claude/settings.json` and `ai/.codex/config.toml`.
- What it reads goes to Anthropic or OpenAI. Whether they may train on it is a privacy setting in your account there.
- It may search the web to check a work it suggests.

## Updates

When you open the page it looks on GitHub for a newer version, and again every hour. On the first screen it says so; while you write, only a red **Update** appears in the bar. *Look for an update*, under the outline, looks at once.
Press **Update now** and the page downloads the new version, checks every file, replaces the app's own files and reloads itself. The first time it asks for the folder that holds `index.html`.
Your book is not touched. If a file cannot be written, the old version is put back.

**To publish an update**, raise `number` in `js/version.js`, say what is new in `news`, and push to `main`. `node tests/update.js` fails if you forget.

## Not yet

Word, with live Zotero citations, and the whole book as one file; going back sentence by sentence; sharing; cloud.
All reading and writing goes through `js/store.js`, so a cloud back end replaces that one file.

## Development

No dependencies, except Playwright for three of the tests. None uses the network.

```bash
node tests/unit.js
```

```bash
node tests/app.js
```

```bash
node tests/browser.js
```

```bash
node tests/update.js
```

`vendor/prosemirror.js` is [ProseMirror](https://prosemirror.net) (MIT) in one file. To rebuild it, run `npm install && npm run build` in `tools/vendor`.
The typeface is [Courier Prime](https://quoteunquoteapps.com/courierprime/) (SIL Open Font License).
