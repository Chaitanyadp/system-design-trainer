# Working on this site

A static site with no build step and no libraries. Open `site/index.html` through any web server, for example `python3 -m http.server -d site`.

| Path | What it holds |
|---|---|
| `site/js/catalog.js` | The map: lines, cases, twists. The list of basics. Also `CASE`, `N` and `ABOUT`, which the case files use |
| `site/cases/<id>.js` | One case. Loaded only when someone opens it |
| `site/basics/<file>.js` | A group of basics, each with its animation |
| `site/js/basics.js` | Runs the animations of the basics |
| `site/js/diagram.js` | Draws a case's architecture at any step and moves messages through it |
| `site/js/app.js` | Pages, stages and buttons |
| `site/js/store.js` | Progress, in the browser and in the page's private database |
| `site/js/claude.js` | Feedback, mock interviewer, speech. Each is optional, and its button is hidden where it can't work |
| `tests/check.mjs` | Checks the cases and basics without a browser |
| `tests/walk.py` | Walks through every case and every basic in a real browser |
| `backup/first-trainer/` | The first version. Leave it as it is |

## Checks

Run both after any change to `site/`:

```
node tests/check.mjs
python3 tests/walk.py          # or only some: python3 tests/walk.py rag chat basics
```

Then take a picture. An action is a selector to press or a number of milliseconds to wait:

```
python3 tests/shot.py queue-watch light 1440 '[data-act=scene][data-v="1"]' 9000   # writes /tmp/shot.png
```

The two checks catch missing lines, overlaps, cut-off text and dead buttons. They can't tell whether a claim is true or a picture is clear, so look at it too.

## Adding a case

1. Copy the shape of `site/cases/docs.js`, with `plain: true`. Cases without it still have the old, short texts: don't copy those.
2. Set `ready: true` in `catalog.js`, and move `next` on.
3. Follow the five steps in `PLAN.md`. The reviewer must not be the writer.

### What reviewers kept finding in the first 30 cases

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
- An average that hides the few extremes. Three prompts in a hundred with 30,000 tokens need more than all the others together.
- A limit that stops the normal case, such as five dollars for a task that costs $4.89.
- A number from before a later decision, such as 17 copies in a failure that happens after the design has gone down to 13.
- A check that asks a copy which can be behind, such as a cache that has missed the delete.
- News that overtakes: a delete in a lane of its own arrives before its post.
- A step that needs a right which no part has, such as a push from a box without passwords.
- What the others do after you've restored a backup.
- A rejection that one small fix beats, such as a queue of its own. Give the reason that's left after the fix.
- A source that does what the decision above it calls impossible.
- A percentage without its whole. "Wrong once in a hundred": of which hundred?
- A factor that's only in a code comment, such as "six times the average on a Monday". Then nobody can work out the number.
- A number for the wrong thing. If a change carries the number of the call, the second change in the same call counts as a repeat.
- An end that nobody hears about. When a hold runs out, nothing is written, so a copy never learns that the seat is free.
- A state that isn't saved. After a restart, "the web is closed" and the money already spent were forgotten.
- A way out that isn't there at that hour, such as a front desk at night.
- An output that can carry a secret out, such as a picture or a link in a report.
- A `gone` text that sends everybody to the few people who are there.
- A hold that runs out is not a decision. Check both sides once more when it counts: the ride has no driver yet, and the driver has no other ride.
- A peak that needs more cars or workers than there are. Work out how many are busy at that moment.
- Several copies of a part that each count for themselves. A limit needs one place where it's counted.
- A rule so strict that the normal work no longer gets done, and a way out that breaks the same rule.
- A part that runs later, but has to ask the person something. Say who asks, and when.
- Deleting one mention when there are many: other places, other copies, and the request to delete itself.
- A repair that stops the failure but leaves the system far too slow.
- "Read everything again" when the protection against repeats would refuse the corrected results.
- A state that the crashing program kept only in its own memory, such as the number of tries.
- Delays that nobody has added up. Noticing, counting, sending and five minutes in a nearby copy can break a promise of ten minutes.
- A size for one part of the users and a load for all of them, such as memory for one language and questions from all.
- A rule that needs something nobody stores, such as "50 different people" from a log without names.
- A new leader that starts to read before the old one is locked out. It has to announce itself first.
- A lifetime so short that refilling alone is more than the database can take.
- One bookmark for several receivers. If one of them is away, it holds up the others or misses something.
- A remedy that hides its own reason, and so switches itself off again.
- A counter without a rule for who may raise it.
- A tool for "nearly the same" used to find small changes.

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

### Basics

A basic shows the same work twice: side `a` without the idea, side `b` with it. The left side has to be something a sensible person would try.

1. Add it to `BASICS` in `catalog.js`, with the finished `cases` that use it, or `later` with the name of a case to come.
2. Add `BASIC({...})` to a file in `site/basics/`:
   - `a` and `b`: a title and a caption of at most 34 words. `m`: what the number under both pictures counts.
   - `at`: the moment, in milliseconds, of the still picture you see before pressing Play. `box`: `[top, height]` of the picture. It's always 400 wide.
   - `play(s, on)`: draws and moves things. `on` is true on side `b`. Give both sides the same input at the same times.
   - The number at the end of both sides goes into `ENDS` in `tests/walk.py`, because the captions count on it.
   - `use`, `cost`, `skip`: when to use it, what it costs, when not to. `say`: the spoken answer, 75 words at most. `ask` and `ans`: a question that joins the daily review, and an answer in two parts.

In `play`, x and y are always the centre. `s.node`, `s.line`, `s.dot`, `s.cell`, `s.spot`, `s.text` and `s.pill` each return a thing with `to(x, y, ms)`, `look(name)`, `say(text)`, `fade()` and `drop()`. `s.send(text, from, to)` is a label that travels and disappears. `s.all(list, gap, f)` starts one after the other. `s.wait(ms)` waits, and `s.meter(value, "ok" or "no")` sets the number. Looks: `ok` done, `no` lost or wrong, `off` waiting. Use `s.wait`, never `setTimeout`, so that Pause and the still pictures work.

### The long form (`plain: true`)

`docs.js` is the example. All other cases should be moved to it. It exists because the short texts and labels could not be understood without asking.

- A step in `watch` has `say` (what was wrong before, what happens now), `go` with captions, `why` (the result, or why it works) and `tell` (the sentence for the interview, with the proper terms).
- A message is `{ m: "a>b:label", c: "caption", see: { server: "the text it has now" } }`. The captions are also the numbered list beside the diagram. `m` can be a list that plays together.
- `has` names the three places whose content is shown under the diagram, and `at` is what they have when the step starts.
- A label is a full phrase: "Saved as version 41", not "number 41". Say what a number is. At most 46 characters.
- `s` on a node is a short description under the box. `pitch` is the height of a row.
- `faq` has a list of `[question, answer]` for each stage. It's closed when the page opens.
- Use the proper term (optimistic update, append-only log, epoch), in bold, and explain it in the same sentence or the next one.
- Test each sentence: would somebody who only read the steps before it understand it?

### Messages

`"a>b:text"` moves a label along the line between two parts, in either direction. `"a!:text"` shows a label over a part, and `"a!x:text"` shows it as a failure. A nested list plays together. With `plain: true`, a label can have 46 characters, otherwise 27.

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

Low glare on purpose: no pure black or white, muted colours, neutral greys with one accent, no gradients, weight 650 at most. Nothing moves unless you press something. Shape shows what kind of part it is, so colour is never the only clue.

## Putting it live

The live site is a private Claude artifact called "System design: 43 cases". It has to be one, because the interviewer, speech and saved progress only work there. Publish the files in `site/` at the same paths, with the capabilities `db`, `user`, `sample`, `dictation` and `tts`. When you update it, send only the files that changed.

## Commits

The author and the committer are the owner of this repo, with the name and the noreply address of the earlier commits. In a fresh clone, set them first, for example:

```
git config user.name "$(git log -1 --format=%an)" && git config user.email "$(git log -1 --format=%ae)"
git config commit.gpgsign false
```

No co-author lines, no "generated with" lines and no session links, in commits or pull requests.
