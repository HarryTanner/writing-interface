# The files of a book

```
my-book/
  pages/<id>.md        a page or a question; the file name is its id
  book.json            title, order of the pages, places on the map, typeface and size
  later.json           distractions put aside while writing: [{ id, text, t, done }]
  margin/<id>.json     comments and to-do items of a page
  thoughts/<id>.json   what you were thinking beside a page; never part of its text
  history/<id>.jsonl   every change to it
  bibliography/        references; every .json (CSL) and .bib file in it is read
  sources/             second-brain.json: what was read from Second Brain
  bin/                 pages thrown away
  conflicts/           another program's version, when both changed a page at once
  ai/                  what is shared with an AI, and nothing else
```

## A page

```markdown
---
title: "Who was allowed to read them?"
type: page
status: draft
needs: ["lists-before-writing"]
created: "2026-12-27T16:00:00.000Z"
---

## A heading ^k3x9p

Few people were.^[See [@goody1977, p. 81].] Compare [Lists](lists-before-writing.md#^b3k2x). ^m2n8q
```

- `type`: `page` or `question`. `status`: `idea`, `draft`, `done`. `needs`: ids of what it depends on. `question`: the question it began as. Other keys are kept.
- Every paragraph, heading and quotation ends with ` ^id`, which never changes. A file without them can be dropped in; they are added when it is first edited.
- Footnotes stand in the text, `^[like this]`. `[^1]` with a definition is also read. `*italic*`, `**bold**`, `> quotation`; `\` at the end of a line breaks it.
- `[@key, p. 42]`, `[see @key; -@other]`: citations, as pandoc and Zotero write them. The key is Better BibTeX's, or else author, year and first word, as in Second Brain.
- `$x^2$` is an equation in TeX, `$$x^2$$` one on a line of its own. As in pandoc, a dollar before a space, or a closing one before a digit, is money; `\$` always is.
- `[words]{font="Georgia" size=14}`: another typeface or size, in points, as pandoc's spans. `[words]{.underline}`: underlined; the two go together as `{.underline size=14}`.
- Lists, tables and code are kept as text, not laid out.

## The history

One JSON object a line: `{ "t": time, "set": { id: text }, "del": [ids], "order": [ids], "prev": hash, "hash": hash }`. `hash` is the SHA-256 of the line as JSON without `hash`; `prev` is that of the line before. Versions of a sentence are worked out from this (`js/sentences.js`), not recorded.

## The margin

`[{ id, kind, text, at, about, suggest, by, t, state }]`: `kind` is `question`, `missing`, `reading`, `check`, `grammar`, `thinking` (then with `thought`, the id of one), `todo`, or `comment` from a reader, whose `by` is then `reader:Name`; `at` a paragraph; `about` words in it; `state` `open`, `todo`, `done` or `gone`.

## Thoughts

`[{ id, at, about, n, end, endAbout, text, t, changed }]`: `at` a paragraph; `about` words in it, or empty for all of it; `n` which time those words occur, from 0; `end` and `endAbout` the last paragraph, when the passage is longer than one. `text` holds the signs as they are: ∴ ∵ → ⇒ ⇔ ∧ ∨ ¬ ≠ ≈ ∀ ∃ ◇ □ ⊥ ?

## A reading copy

One HTML file, with the chosen pages and the references cited in them. Its security policy lets it load and send nothing. A reader's comments stay in their browser until they copy or save them: a readable list, then `[writing-interface:…]`, which is base64 of `{ book, by, items: [{ id, page, at, about, text, t }] }`. The app files each `id` once.

## Shared with an AI

`ai/page.md` holds the shared page, one paragraph a line, `[id @turn] text`, where `turn` says when it last changed; the works cited there follow as `source [key @turn] reference`, and the thoughts as `thought [id @turn] on [paragraph] “words”: text`; or `live: off` and nothing else. The AI adds files to `ai/comments/`; the app files them in the margin and removes them. `ai/CLAUDE.md` describes them.
