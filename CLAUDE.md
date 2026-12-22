# Working on this site

A static site with no build step and no libraries. Open `site/index.html` through any web server, for example `python3 -m http.server -d site`.

| Path | What it holds |
|---|---|
| `site/js/catalog.js` | The map: lines, cases, twists. Also `CASE`, `N` and `ABOUT`, which the case files use |
| `site/cases/<id>.js` | One case. Loaded only when someone opens it |
| `site/js/diagram.js` | Draws a case's architecture at any step and moves messages through it |
| `site/js/app.js` | Pages, stages and buttons |
| `site/js/store.js` | Progress, in the browser and in the page's private database |
| `site/js/claude.js` | Feedback, mock interviewer, speech. Each is optional, and its button is hidden where it can't work |
| `tests/check.mjs` | Checks the case files without a browser |
| `tests/walk.py` | Walks through every case in a real browser |
| `backup/first-trainer/` | The first version. Leave it as it is |

## Checks

Run both after any change to `site/`:

```
node tests/check.mjs
python3 tests/walk.py          # or: python3 tests/walk.py rag chat
```

They catch missing lines, overlaps, cut-off text and dead buttons. They can't tell whether a claim is true or a picture is clear, so look at it too.

## Adding a case

1. Copy the shape of `site/cases/rag.js`, the fullest example.
2. Set `ready: true` in `catalog.js`, and move `next` on.
3. Follow the five steps in `PLAN.md`. The reviewer must not be the writer.

### What reviewers kept finding in the first eight cases

Check these before you hand a case over:

- A crash between two writes that nothing recovers from.
- One name for two different things, such as a message's number and a reader's bookmark.
- A requirement from Clarify that the design never meets.
- A weak option rejected for a reason that isn't true. If a good engineer could defend it, find the real reason.
- An answer that a later step or failure contradicts.
- A total nobody explains, such as "1.8 seconds" with no budget behind it.
- A source that says less than the case claims, or disagrees with it.
- A loss that another part would already have prevented, such as a double refund that the payment provider refuses.
- An average where only the peak counts. Cron has no seconds, so a minute's jobs are all due at once.
- Asking a limit first and using it up later. Two requests at the same moment both hear yes.
- A fallback that needs more people or machines than there are, such as "send everything to a person".
- "It might be chance" without working out how big chance is.
- A number that only holds for half the work, such as a one-hour test that leaves out the old version.

### The format

- `questions`: 8 clarifying questions. `key` marks the ones whose answer changes the design, and `pick` is how many there are.
- `size`: sliders (`inputs`), results (`out`), the spoken version (`say`) and extra lines (`more`). Use `ABOUT(n)` for anything said out loud.
- `nodes`: parts on a grid, `c` column and `r` row. Fractions are fine. `from` is the number of decisions made when the part appears, `to` the last step it's shown.
  - Kinds: `caller` a person or an outside caller, `service` your own service, `store` storage, `queue`, `worker` a pool of workers, `vendor` outside your control.
- `edges`: `[a, b, options]`. `l` label (`la` puts it left or right, `lf` shows it from a step), `r` route (`h`, `v`, `hv`, `vh`, `hvh`, `vhv`, `over`, `under`), `mx` and `my` where it bends, `from` and `to` steps. `over` and `under` go around the outside and need `my`.
- `frames`: a box around several parts. Edges can point at a frame.
- `parts`: `job` says why the part is there. `gone` says what happens without it, and `hurts` lists the parts that suffer.
- `watch`: 8 to 10 steps that follow one concrete request. `on` are the parts that appear, `off` the ones that leave, `go` the messages, `m` one number that changes. `step` picks the lines to draw, as if that many decisions were made. Without it you see the finished design's lines.
- `decisions`: two or three options each, one `best`. A weak option needs `red`, the parts where it breaks. `fx` says what happens. `beats` is the spoken answer: because, I'd choose, it costs, I'd switch if.
- `breaks`: a failure, a question, three answers and one line to remember.
- `pushes`: follow-up questions, each with a weak and a strong answer, and a `real` line where there's a good source.
- `real`: something a company published, with its link.

### Messages

`"a>b:text"` moves a label along the line between two parts, in either direction. `"a!:text"` shows a label over a part, and `"a!x:text"` shows it as a failure. A nested list plays together. Keep labels under 28 characters.

## Writing

- Short sentences and everyday words. Explain a term the first time it appears.
- Follow one named person and one concrete request. Use numbers that agree with each other everywhere in the case.
- Weak options must be ones a good engineer might really say, and must fail for a reason you can see in the diagram.
- Every decision has a cost and a situation where the answer flips. "It depends" isn't an answer. Say what it depends on.
- A `real` line needs a source you have opened and read. Say no more than it says.
- Invented numbers are fine for the exercise. Never present one as real.
- No long dashes.

Write everything from scratch: words, diagrams and code. Don't copy other courses or sites. This repo is public, so keep personal details out of it.

## Look

Low glare on purpose: no pure black or white, muted colours, weight 600 at most. Nothing moves unless you press something. Shape shows what kind of part it is, so colour is never the only clue.

## Putting it live

The live site is a private Claude artifact called "System design: 40 cases". It has to be one, because the interviewer, speech and saved progress only work there. Publish the files in `site/` at the same paths, with the capabilities `db`, `user`, `sample`, `dictation` and `tts`. When you update it, send only the files that changed.
