# Quire design sheet

Quire is a quiet place to write long things. Everything here serves one idea: the page is the only thing that matters, and every other part of the interface steps aside while you write.

This sheet records what the code already does (see `renderer/style.css`, `renderer/touch.css`, `shared/prefs.js`). Change the code and this file together.

## Principles

1. **The page comes first.** Chrome fades out while you type and returns when you reach for it.
2. **Quiet by default.** Features are off, hidden or understated until asked for. Shortcut hints, marks and scene dots all step aside while typing.
3. **Paper, ink and one warm accent.** No second accent colour. Status colours appear only where they carry meaning (paragraph marks, delete).
4. **Plain words.** The interface talks like a helpful person, not like software.
5. **Nothing is lost.** Destructive actions say what happens, and History keeps the earlier text.

## Colour

All colours are stored as space separated RGB triplets, so they can take an alpha: `rgb(var(--ink) / .1)`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | 244 241 234 (cream paper) | 24 23 21 (warm near black) | The page |
| `--ink` | 43 42 39 | 227 220 203 (cream) | Text |
| `--muted` | 107 101 93 | 154 147 133 | Secondary text, labels |
| `--line` | 221 215 203 | 46 44 40 | Borders and dividers |
| `--panel` | 255 255 255 | 34 32 29 | Panels, menus, dialogs |
| `--accent` | 181 101 29 (amber) | 232 165 90 | Focus, selected, primary action |
| `--accent-ink` | 143 78 18 | 232 165 90 | Accent used as small text, for contrast |
| `--glow` | 255 224 150 | 255 190 100 | Soft light at the writing line |
| `--danger` | 176 48 38 | 240 128 112 | Delete, on hover only |

Paragraph marks: needs work `196 112 28` (amber), needs review `64 118 196` (blue), done `62 148 98` (green). Dark: `232 150 70`, `110 160 235`, `100 190 135`.

Themes: Light, Dark, Evening (light by day, dark between sunset and sunrise), and Auto (follows the system). The accent can be changed by the writer; everything that uses `--accent` follows.

The app icon is a cream ring with an amber tail (a Q) on near black `#181715`, with rounded corners. Ring `#E3DCCB`, tail `#E8A55A`.

## Type

| Role | Family | Notes |
|---|---|---|
| Writing (default) | Literata | Variable, serif. Size 22px by default, measure 680px. |
| Writing (alternatives) | Nunito (smooth sans), Courier Prime (typewriter) | Chosen in Settings. |
| Interface | Inter | Variable. Buttons 13px, small print 12px to 12.5px. |

Fonts are bundled in `renderer/fonts`, so the app works offline.

## Shape and space

- Radius: 6 to 8px for controls, 9px for large buttons and panels, 10px for the top bar, pills and dots are fully round.
- Controls are 30 to 38px tall on desktop and at least 44px on touch.
- Borders are 1px `--line`. Shadows are soft and rare, used only on floating menus.
- Icons are 16px line icons, stroke 1.5 to 1.6, round caps, drawn in `currentColor`. Delete is a bin.
- Motion answers an action and lasts 150 to 350ms. Chrome fades with opacity. Nothing moves on its own.

## Components

- **Top bar:** floating, centred, hides while typing. On windows narrower than 760px the less used buttons fold into More.
- **Formatting bar:** floats above the bottom edge. Shortcut hints are off by default and live in tooltips.
- **Primary button** (`button.primary`): ink filled, inverted text. Reserved for the one action that matters most.
- **Add button** (`button.wide.add`): accent tinted, with a plus. Used for Add chapter and Add a scene.
- **Danger:** turns red on hover only. Never red at rest.
- **Marks:** a thin bar in the margin, hidden while typing, full strength in Review mode.

## Voice

Quire talks like a calm editor. Short, specific, kind.

- **Sentence case** everywhere. Proper names and file types keep their capitals (Word, PDF, Google Docs, .docx).
- **Plain verbs.** Open, Save, Export, Add chapter, Delete. A button says what it does, and the result uses the same word ("Version saved").
- **Full sentences end with a period.** Labels, buttons and "Label: value" lines do not.
- **No em dashes**, in the app, the docs or the site. Use a comma, a colon or a new sentence.
- **Say what happened and what to do.** Errors do not apologise and are never vague: "Could not read the Word copy: <reason>."
- **Name the consequence before a destructive action.** "Delete “Chapter 3”? Its text and notes will be removed. Earlier versions stay in History." Buttons repeat the verb: Delete, Cancel.
- **Never scold, never cheer too much.** The friendly messages are rare, short and can be switched off.
- **Prefer the writer's words** over software words: "book", "chapter", "scene", "version", not "document tree" or "snapshot".
- **Curly quotes** around names in messages (“like this”).
- **Canadian English** is fine (colour, centre). Be consistent inside a screen: noun "practice".

## Checklist for a new feature

1. Is it off or invisible until needed?
2. Does it step aside while typing?
3. Does it use existing tokens, and no new colour?
4. Does it have a name a writer would use, in sentence case?
5. Does it work with the keyboard, with visible focus, and at 44px on touch?
6. Does the e2e test cover it, and does axe stay clean?
