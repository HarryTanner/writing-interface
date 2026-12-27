# Writing Interface

A typewriter for a book. One page at a time, and a map on which the book comes together.

## Run it

No install, no build, no server.

1. Download this repository and open `index.html` in **Chrome or Edge** on a computer.
2. Press **Build a book**, name it, and choose a folder to keep your books in, such as `Books` in Documents (the browser does not allow Documents itself). The book gets its own folder there, and everything you write is kept in it, as plain files.
3. Give the first page a name and type.

It works offline. The one thing it does online is look on GitHub for a newer version of itself; nothing of yours is sent.

## Writing

- The line you type on stays where it is and the paper moves. The keys can be heard, with a bell near the margin: **Sound** turns that off.
- `# `, `## `, `### ` or `> ` at the start of a line makes a heading or a quotation. Headings are listed under the page in the outline.
- `[[` (or `Ctrl+K`) links to a page, a heading, one paragraph, or a web address. The link holds when the text changes.
- `Ctrl+B` makes selected words bold, `Ctrl+I` italic and `Ctrl+U` underlined; the same keys undo it. With nothing selected, they apply to what you type next. In a footnote they put the marks in for you: `**bold**`, `*italic*`, `[underlined]{.underline}`.
- `Ctrl+Alt+F` adds a footnote. Type it at the foot of the page; `Enter` takes you back.
- `Ctrl+Shift+Enter` adds something to the page's to-do list.
- `[@` (or `Ctrl+Alt+C`) cites a source: type `goody, 81` to find the work and give the page.
- `$x^2$` becomes an equation as you type the second dollar. `$$`, or `Ctrl+Alt+M`, opens a window that shows it as you write, with buttons for the usual signs. Click an equation to change it.
- **Type** sets the typeface and size of the whole book or, with words selected, of those words. It lists the typefaces found on your computer; *Another typeface…* takes any other by name.
- Text is justified, with words hyphenated where the browser can.
- **Export → Print this page** prints it, or saves it as a PDF, with the notes and references at the end.

On a Mac, use `⌘` for `Ctrl` and `⌥` for `Alt`.

## Your books

**Books** in the top bar lists the books you have opened. Press **Open** to move to another; you return to the page you were on.

- **+ Build a book** starts a new one. **Open a book from a folder…** adds one that is on this computer already; choose a folder that holds several, and all of them are listed.
- **Delete** moves a book to *Deleted* at the foot of the list. Its files are not touched, and **Put back** returns it.
- **Delete for good…**, under *Deleted*, removes its files from this computer once you type its name. This cannot be undone. Other files that you put in its folder stay.
- **Take off the list** only forgets the book here; its files stay.

The list is kept in this browser. In another browser, open the folder once.

## My thought process

Select a passage, one word or several paragraphs, and press **Thoughts** (`⌘⌥T` on a Mac, `Ctrl+Alt+T` elsewhere). A margin opens on the left, level with the passage, for what you were thinking. With nothing selected, the shortcut takes the whole paragraph, and the button shows or hides the margin.

Write in words, with signs for the moves you make. Press a sign, or type it; `Backspace` straight after gives back what you typed.

| Sign | Says | Type | Sign | Says | Type |
|---|---|---|---|---|---|
| ∴ | therefore | `:.` | ≠ | differs from | `!=` |
| ∵ | because | `:'` | ≈ | is like | `~~` |
| → | leads to | `->` | ∀ | every | `AA` and a space |
| ⇒ | implies | `=>` | ∃ | some, for example | `EE` and a space |
| ⇔ | exactly when | `<=>` | ◇ | may be | `<>` |
| ∧ | and | `&&` | □ | must be | `[]` |
| ∨ | or | `\|\|` | ⊥ | contradiction | `_\|_` |
| ¬ | not | `!!` | ? | open question | `?` |

- A thought stays with its passage when you change it or move it. If the passage goes, the thought waits at the foot and can be attached elsewhere.
- **Patterns** counts your moves over the page or the whole book: which you make most, what tends to follow what, what is growing or fading of late, and which you never make. Press one to see where.
- It is never in the text: not in print, Word or a reading copy. With the AI on, it reads the thoughts on that page and can comment on the reasoning, in the margin on the right.

## The timer, and later

**Timer** in the bar counts down 15, 25, 45 or 60 minutes, or any length. Press it to pause, add five minutes or stop. A bell rings at the end, unless the sound is off, and it says how many words you wrote.

When something comes to mind that is not the book, press **Later** (`⌘J` on a Mac, `Ctrl+Alt+N` elsewhere), or click the timer. Type it and press `Enter`: you are back where you were. The list stays out of sight until you ask for it, or the time is up. From there, tick a thing off, remove it, or move it to the page's to-do list. It is kept with the book, in `later.json`, and never shared.

## Sources and notes

**Margin → Sources** holds your bibliography. To connect Zotero:

1. In Zotero, install the free plug-in [Better BibTeX](https://retorque.re/zotero-better-bibtex/).
2. Right-click your library, *Export Library…*, format **Better CSL JSON**, tick **Keep updated**, and save it anywhere.
3. In *Sources*, press **Choose the file…** and pick it.

From then on a change in Zotero appears here by itself. Without the plug-in, export as CSL JSON or BibTeX and choose the file again when something changes.
A citation reads as *(Goody 1977, p. 81)*; click it to change the page or add another work. In a footnote you see the key as you type, and how it will read below. One that is not in your bibliography is red.
The works cited are listed under each page, and **Sources** copies the references of the page or of the whole book. There is one style, author and year; others are for Zotero to apply in Word (see *Word*).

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

Every change is recorded when you pause. **Margin → Versions** shows what you are in as it was, and puts it back without touching the rest.

- **Sentence**: the one with the cursor in it, lightly marked in the text. The words that have changed since are marked in each version. It is followed when it moves, also to another paragraph of the page. Sentences you took out of the paragraph are listed below, and go back to where they stood.
- **Paragraph**: the same for the whole paragraph, and for paragraphs you took out.

The app works out which sentence was which by comparing words, so one that was rewritten entirely may count as new; its paragraph still has it.
Each entry carries the fingerprint of the one before, as in a blockchain, so a record altered later shows. It is a check against accidents and casual changes, not proof against someone who rewrites the whole file.

## Sharing

**Without a login.** **Share → A reading copy to send** makes one file of the pages you tick. Send it by e-mail or however you like; it opens in any browser, also on a telephone.

- It holds those pages and the references cited in them. Not your comments, thoughts, to-dos, notes, questions, earlier versions, or the titles of other pages.
- The reader selects words, or taps a paragraph, and comments. **Send…** gives them a message to send you. The page itself sends nothing.
- **Share → Bring in a reader's comments**: paste that message, or choose the file. They appear in the margin of their pages, with the reader's name. The same message twice does no harm. They are not shown to an AI.
- Whoever has the file can read it and pass it on. It cannot be taken back, and does not change when you go on writing.

**With a login.** Keep the book in a folder that Google Drive, OneDrive or Dropbox keeps on your computer, and share that folder there. The others open it with this app, each signed in to that service with their own account.

- Everyone in it sees and can change the whole book, with its margin and history.
- Work on different pages at the same time, never on the same one: if two people change a page at once, one version is set aside in `conflicts/`, or by the service as a copy of its own.

An equation needs a mathematical typeface for tall brackets. Windows (Cambria Math) and recent Macs (STIX Two Math) have one; some telephones do not, and show small ones.

## An AI beside you

**AI: off** is how it starts. Press it, and *this page only* is shared:

1. Open Claude (desktop app, *Code* tab, or `claude` in a terminal) or Codex, signed in with your own account.
2. Open the folder **`ai`** inside your book folder. Only that one.
3. Say **Read along**.

Whenever you pause for a few seconds it reads what changed and pins questions, corrections, further reading and things to check in your margin. Accept, dismiss, or put them on the to-do list.
It also sees your thoughts on that page (see *My thought process*), and the references of the works cited there, so that it does not suggest them again; not your notes, nor the rest of your bibliography.
It writes nothing in your text. Leaving the page, or pressing the button again, turns it off and wipes the copy.

- The app shares one page by copying it to `ai/page.md`. Claude Code asks you before it reads outside the folder it was opened in; Codex may be able to read more, and is only told not to.
- If the window is closed while the AI is on, the copy stays until the book is next opened.
- It uses your own plan's allowance, so it is set low (Sonnet, low effort) in `ai/.claude/settings.json` and `ai/.codex/config.toml`.
- What it reads goes to Anthropic or OpenAI. Whether they may train on it is a privacy setting in your account there.
- It may search the web to check a work it suggests.

## Word

**Export** makes a Word file of the page or of the whole book, in your browser. It arrives in your downloads; nothing is sent anywhere.

- The whole book has a title page, contents, each page as a chapter in the order of the outline, and the references. Questions stay out, and so does the line *Builds on… Leads to…* that **Write this** put at the head of a page, unless you changed it.
- Headings, footnotes and links are Word's own. It looks like a typescript: double spaced, justified, A4, in the typeface and size you set under **Type** (Courier Prime becomes Courier New, which every computer has). Equations are Word's own, and can be edited there. Change the style *Normal* in Word and the whole book follows.
- For page numbers in the contents, right-click them in Word and choose *Update Field*.
- **Citations stay alive.** With Zotero running, open Zotero's tab in Word and press *Refresh*. *Document Preferences* changes the style, and a click on a citation with *Add/Edit Citation* changes it. It begins as Chicago, author and year, so *p. 81* becomes *81*.
- A citation that is not in your bibliography is left as you typed it, and named when the file is made.

The file carries the details of each work, so that is all Zotero needs to restyle it. To also tie the citations to your library, so that corrections in Zotero reach the Word file and a work you cite there is known as the same one, do this once: in Zotero, *Settings → Better BibTeX → Export → postscript*, paste

```js
if (Translator.BetterCSL) { csl.custom = { uri: zotero.uri } }
```

and export your library again as above. A book cannot be read back from Word: finish here first, then go on there.

## Updates

When you open the page it looks on GitHub for a newer version, and again every hour. On the first screen it says so; while you write, only a red **Update** appears in the bar. *Look for an update*, under the outline, looks at once.
Press **Update now** and the page downloads the new version, checks every file, replaces the app's own files and reloads itself. The first time it asks for the folder that holds `index.html`.
Your book is not touched. If a file cannot be written, the old version is put back.

**To publish an update**, raise `number` in `js/version.js`, say what is new in `news`, and push to `main`. `node tests/update.js` fails if you forget.

## Not yet

A link that always shows the latest text; writing together on one page; cloud.
All reading and writing goes through `js/store.js`, so a cloud back end replaces that one file.

## Development

No dependencies, except Playwright for seven of the tests. None uses the network.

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

```bash
node tests/word.js
```

```bash
node tests/share.js
```

```bash
node tests/thoughts.js
```

```bash
node tests/books.js
```

`vendor/prosemirror.js` is [ProseMirror](https://prosemirror.net) (MIT) in one file. To rebuild it, run `npm install && npm run build` in `tools/vendor`.
The typeface is [Courier Prime](https://quoteunquoteapps.com/courierprime/) (SIL Open Font License).
