// Job scheduler. The format is described in CLAUDE.md.
CASE({
  id: "jobs",
  name: "Job scheduler",
  prompt: "Design a job scheduler: teams register jobs to run once or on a schedule, and every run has to start on time and never get lost.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What's worse: skipping a run, or doing it twice?", key: true,
      a: "Skipping. Teams can write a job so that a repeat does no harm. They can't fix a run they never hear about.",
      why: "This picks your guarantee: every run happens at least once, and repeats have to be harmless." },
    { q: "How late may a job start?", key: true,
      a: "Within 5 seconds, for 95 out of 100 runs, at any time of day. Nobody needs milliseconds.",
      why: "5 seconds means you can look for due jobs every second. Milliseconds would mean keeping timers in memory." },
    { q: "Should I use Celery or Airflow?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision to make. Ask what the jobs need, then choose." },
    { q: "How many jobs are there, and when do they run?", key: true,
      a: "10 million registered jobs and 100 million runs a day. 2 million of them are set for midnight.",
      why: "The average is easy. Midnight is the design." },
    { q: "How long does a job run?", key: true,
      a: "Most take a few seconds, and the average is 10. Some take an hour.",
      why: "You'll have to tell a slow worker from a dead one, and one fixed timeout can't do that for both." },
    { q: "Whose code do we run?", key: true,
      a: "Our own teams' code. A job is a call to their service, or a task on our workers.",
      why: "Code from strangers would need sandboxes, and that's a different problem." },
    { q: "Which date format do people type?", key: false,
      a: "The usual cron format, such as '0 9 * * *'.",
      why: "It's a detail of the form. You store the rule either way." },
    { q: "Is there a page that lists past runs?", key: false,
      a: "Yes, a simple one.",
      why: "It reads what you store anyway, so it doesn't change the design." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The day is easy. Midnight isn't.",
    intro: "Spread over a day, the runs are no trouble. People type midnight, though. Move the controls and see what that does.",
    inputs: [
      { k: "day", label: "Runs a day", min: 10, max: 500, step: 10, val: 100, f: v => v + " million" },
      { k: "mid", label: "Runs set for midnight", min: 0.5, max: 10, step: 0.5, val: 2, f: v => v + " million" },
      { k: "win", label: "Time to start them all", min: 5, max: 900, step: 5, val: 5, f: v => v < 120 ? v + " seconds" : +(v / 60).toFixed(1) + " minutes" },
      { k: "dur", label: "Average run time", min: 1, max: 60, step: 1, val: 10, f: v => v + (v === 1 ? " second" : " seconds") }
    ],
    out: [
      { f: v => ABOUT(v.day * 1e6 / 86400), t: "starts a second, averaged over the day" },
      { f: v => ABOUT(v.mid * 1e6 / v.win), t: "starts a second just after midnight" },
      { f: v => ABOUT(v.day * 1e6 / 86400 * v.dur), t: "runs in progress on an average moment" }
    ],
    say: v => `${v.day} million runs a day is about ${ABOUT(v.day * 1e6 / 86400)} starts a second on average. But ${v.mid} million are set for midnight. Starting those within ${v.win < 120 ? v.win + " seconds" : +(v.win / 60).toFixed(1) + " minutes"} means ${ABOUT(v.mid * 1e6 / v.win)} a second.${v.win < 600 ? ` Spread over ten minutes, it's only ${ABOUT(v.mid * 1e6 / 600)}. So I'd ask which of them really need midnight sharp.` : " That's a load I can plan for, and the few that need midnight sharp get their own queue."}`,
    more: v => [
      `Runs in progress is starts × run time (Little's law). At ${v.dur} ${v.dur === 1 ? "second" : "seconds"} each, that's about ${ABOUT(v.day * 1e6 / 86400 * v.dur)} at once. Midnight adds ${ABOUT(v.mid * 1e6 / 600 * v.dur)} more, even spread over ten minutes.`,
      `Cron has no seconds, so a minute's runs are all due at its first second: about ${ABOUT(v.day * 1e6 / 1440)} on average. Starting those within 5 seconds would take ${ABOUT(v.day * 1e6 / 1440 / 5)} a second. So every minute is a small midnight, and needs the same cure.`,
      `Each run is about ${N(4 + v.dur / 10)} small writes: save it, move the job on, claim it, finish it, and a heartbeat every 10 seconds. That's ${ABOUT(v.day * 1e6 / 86400 * (4 + v.dur / 10))} a second on average, and midnight adds ${ABOUT(v.mid * 1e6 / 600 * (4 + v.dur / 10))}. That's a lot for one database, so I'd save runs in batches, and it's the first thing I'd split.`,
      `One row for each run, at about 300 bytes, is ${ABOUT(v.day * 1e6 * 300 / 1e9)} GB a day. I'd keep 30 days and split the table by the day each run was meant for, so that old days can be dropped in one step. That day is part of the run's name, so the name can still be unique.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "team", k: "caller", c: 0, r: 1, t: ["Asha's", "team"], from: 0 },
    { id: "cron", k: "service", c: 2, r: 1, t: ["One server", "with cron"], from: 0, to: 0 },
    { id: "bill", k: "vendor", c: 5, r: 1, t: ["Billing", "service"], from: 0 },
    { id: "api", k: "service", c: 1, r: 1, t: ["Scheduler", "API"], from: 1 },
    { id: "db", k: "store", c: 2, r: 2.55, t: ["Jobs", "and runs"], from: 1 },
    { id: "disp", k: "worker", c: 2, r: 1, t: ["Dispatchers"], from: 1 },
    { id: "q", k: "queue", c: 3, r: 1, t: ["Queue"], from: 1, to: 6 },
    { id: "w", k: "worker", c: 4, r: 1, t: ["Workers"], from: 1 },
    { id: "dead", k: "queue", c: 5, r: 2.2, t: ["Set", "aside"], from: 6 },
    { id: "qe", k: "queue", c: 3, r: 0.35, t: ["Exact", "queue"], from: 7 },
    { id: "qf", k: "queue", c: 3, r: 1.65, t: ["Flexible", "queue"], from: 7 }
  ],
  edges: [
    ["team", "cron", { to: 0 }], ["cron", "bill", { to: 0 }],
    ["team", "api"], ["api", "db", { r: "vh" }],
    ["disp", "db", { l: "what's due?", la: "l" }],
    ["disp", "q"], ["q", "w"], ["disp", "qe"], ["disp", "qf"], ["qe", "w"], ["qf", "w"],
    ["w", "bill"], ["w", "db", { r: "vh", l: "still working", lf: 5 }], ["w", "dead"]
  ],
  notes: [
    { n: "db", from: 4, t: "one row per run" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    team: { job: "Registers a job: what to call, when, and what to do if a run is missed or fails." },
    api: { job: "Checks the schedule, works out the first run and saves the job.",
      gone: "Nobody can add or change a job. Everything already registered keeps running.", hurts: ["team"] },
    db: { job: "Holds each job with its next run time, and one row for every run.",
      gone: "Nothing new starts. Short runs finish and report later. Longer ones stop themselves after three failed heartbeats, and start again once it's back.", hurts: ["disp", "api", "w"] },
    disp: { job: "Ask every second which jobs are due and which runs nobody is working on, and put those runs in a queue.",
      gone: "Jobs become due and nobody notices. It looks peaceful, because a run that never starts writes no errors.", hurts: ["qe", "qf"] },
    qe: { job: "Runs that must start on time, such as a payment run. Nearly empty on purpose, with workers of its own.",
      gone: "The payment run stands in line behind two million reports.", hurts: ["w"] },
    qf: { job: "Runs that may start a little later, each at its own place in its window. When it gets long, dispatchers stop filling it, and the rest waits in the database.",
      gone: "Everything set for midnight wants to start in the same second.", hurts: ["qe", "w"] },
    w: { job: "Take a run, claim its row so that nobody else starts it, do the work, and report in every 10 seconds. Some are kept free for the exact queue.",
      gone: "Runs wait in the queues and start late.", hurts: ["qe", "qf"] },
    dead: { job: "Runs that failed five times, with their last log lines, for a person to look at.",
      gone: "A broken job tries forever, or disappears without a trace.", hurts: ["w"] },
    bill: { job: "Another team's service. It sends one invoice for each call, and has to cope with being asked twice." }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One server, one file", step: 0, on: ["team", "cron", "bill"],
      go: ["team>cron:every day at 9:00", "cron>bill:send invoices", "cron!x:server died on Tuesday"],
      say: "Asha's team sends invoices every day at 9:00. The schedule is a line in a file on one server. On Tuesday that server dies, and nothing runs. Nobody notices until customers ask.",
      m: ["Invoices sent on Tuesday", "0"] },
    { t: "Write the job down", on: ["api", "db"], off: ["cron"],
      go: ["team>api:every day at 9:00", "api>db:job 118, next: 9:00"],
      say: "Now the job is a row in a database. It says what to run and when it's due next. Any machine can read it, so no single machine matters.",
      m: ["Jobs in the table", "10 million"] },
    { t: "Ask what's due", on: ["disp"],
      go: ["disp>db:what's due by now?", "db>disp:118 and 1,200 others"],
      say: "Every second, a dispatcher asks for the jobs that are due. The table is sorted by next run time, so it reads about 1,200 rows and never touches the rest.",
      m: ["Rows read", "1,200 of 10 million"] },
    { t: "Give the run a name", on: [], hot: ["db"],
      go: ["disp>db:run: 118, Tuesday 9:00", "disp>db:job 118, next: Wed 9:00"],
      say: "In one step it saves a run called 'job 118, Tuesday 9:00' and moves the job on to Wednesday. That name can exist only once, whatever goes wrong later.",
      m: ["Runs with that name", "1"] },
    { t: "Hand it to a worker", on: ["qe", "w"],
      go: ["disp>qe:118, Tuesday 9:00", "qe>w:118, Tuesday 9:00", "w>db:118 is mine, try 1", "w>bill:118, Tuesday 9:00"],
      say: "A free worker takes the run and claims its row, so no other worker can start it. Then it calls the billing service with the run's name. That's 1.4 seconds after 9:00: up to one second until the next look, the rest for saving and queueing.",
      m: ["Started late by", "1.4 seconds"] },
    { t: "Keep saying 'still working'", on: [],
      go: ["w>db:118: still working", "w>db:118: still working"],
      say: "The worker asks for 1,000 invoices, one customer at a time, and that takes a few minutes. Every 10 seconds it also reports that it's still working, so a slow run never looks like a dead one.",
      m: ["Longest silence we accept", "40 seconds"] },
    { t: "The worker dies", on: [],
      go: ["w!x:dies after 600 invoices", "db!:118 quiet for 40 seconds", "disp>db:what's due by now?", "db>disp:118, Tuesday 9:00", "disp>qe:118, Tuesday 9:00", "qe>w:118, Tuesday 9:00"],
      say: "After 600 invoices the worker's machine crashes. 40 seconds later the run counts as due again, so a dispatcher finds it the usual way, and another worker starts it.",
      m: ["People woken up at night", "0"] },
    { t: "No invoice twice", on: [],
      go: ["w>bill:118, Tuesday 9:00", "bill!:600 already sent", "bill!:sending the other 400", "w>db:118: done"],
      say: "The new worker starts from the first customer again. The billing service finds this run's name on 600 invoices and skips them, so only the other 400 go out.",
      m: ["Customers billed twice", "0"] },
    { t: "Midnight", on: ["qf"],
      go: [["disp>qe:payment run", "disp>qf:2 million reports"], ["qe>w:payment run", "qf>w:reports, bit by bit"]],
      say: "2 million jobs are set for midnight, but most only mean 'some time tonight'. Those spread out over ten minutes. The payment run has its own queue and its own workers, so it starts on time.",
      m: ["Starts a second", "3,300, not 400,000"] },
    { t: "A job that always fails", on: ["dead"],
      go: ["qf>w:job 555, try 5", "w!x:out of memory", "qf>w:job 555 again", "w!:5 tries used up", "w>dead:job 555"],
      say: "Job 555 crashes its worker every time. Each try is counted before it starts. After five, the next worker doesn't start it, but sets it aside with its last log lines, and its team gets a message. Everyone else's jobs carry on.",
      m: ["Tries before a person looks", "5"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "store", short: "Keep the schedule",
      ask: "Asha's job runs every day at 9:00. Where does that schedule live?",
      opts: [
        { t: "In the crontab of a server, with a second server ready to take over", red: ["cron"],
          go: ["team>cron:every day at 9:00", "cron!x:server died on Tuesday", "bill!x:nobody called"],
          fx: "It has worked for decades, and for ten jobs I'd still do it. But someone has to notice the crash and keep the files on both servers the same. With 10 million jobs, that isn't a file anymore." },
        { t: "As timers in the memory of a scheduler service", red: ["cron"],
          go: ["team>cron:every day at 9:00", "cron!:10 million timers", "cron!x:restart, all gone"],
          fx: "Precise and fast. But memory is empty after a restart, so the schedule still has to be stored somewhere else. That other place is the real answer." },
        { t: "As a row in a database, with the time it's due next", best: true,
          go: ["team>api:every day at 9:00", "api>db:job 118, next: 9:00", "disp>db:what's due by now?", "db>disp:job 118", "disp>q:job 118", "q>w:job 118", "w>bill:send invoices"],
          fx: "The schedule survives any crash. The machines that look for due jobs hold nothing themselves, so you can add more or lose one." }
      ],
      beats: [
        "A schedule has to outlive every machine that reads it, and teams change their jobs all day long.",
        "I'd keep each job as a row with its rule and its next run time. Dispatchers look for due rows, and workers do the running.",
        "Everything now depends on that database, so it needs a copy that can take over.",
        "For a handful of jobs on one machine, I'd use plain cron with an alarm that rings when a job hasn't run."
      ],
      real: { t: "Slack started with one server and one crontab as well. As the scripts grew, a problem on that machine could stop important features, so they rebuilt it.", u: "https://slack.engineering/executing-cron-scripts-reliably-at-scale/" } },

    { id: "find", short: "Find what's due", touch: ["db", "disp"],
      ask: "There are 10 million jobs, and on average about 1,200 are due each second. How do you find them?",
      opts: [
        { t: "Read the whole table every minute and check each job", red: ["db", "disp"],
          go: ["disp>db:give me everything", "db!x:10 million rows, again", "disp!x:still reading"],
          fx: "Fine for a few thousand jobs. With 10 million rows, one pass takes longer than the 5 seconds a job may be late, and most of the work is reading jobs that aren't due." },
        { t: "Set a database timer for each job", red: ["db"],
          go: ["db!:10 million timers", "db!x:busy with timers"],
          fx: "Some databases can do this, and it feels neat. But the machine that stores everything now also runs everything. It's the hardest part to grow, and you'd be giving it more work." },
        { t: "Sort the table by next run time, and ask every second for what's due", best: true,
          go: ["disp>db:what's due by now?", "db>disp:118 and 1,200 others", "disp>q:job 118"],
          fx: "With an index on the time, the database jumps straight to the due rows. It reads 1,200 of them and ignores the other 10 million." }
      ],
      beats: [
        "On average only one job in eight thousand is due in any second, so I can't afford to look at the others.",
        "I'd put an index on the next run time and have dispatchers ask every second for rows that are due.",
        "A job starts a second or two late. And every run moves its row in the index, so the table needs regular cleaning.",
        "If jobs had to start within milliseconds, I'd load the next minute's jobs into memory ahead of time."
      ],
      real: { t: "Dropbox's task system looks for due tasks every 2 seconds. It starts 95% of them within 5 seconds of their time.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } },

    { id: "claim", short: "Share the work", touch: ["disp", "db"],
      ask: "You run three dispatchers, in case one dies. All three see that job 118 is due. How do you keep it from starting three times?",
      opts: [
        { t: "Let only one of them work, and keep the others as spares", red: ["disp"],
          go: ["disp!:one works, two wait", "disp!x:frozen for 30 seconds", "disp!:a spare takes over", "disp!x:the first wakes up"],
          fx: "This is a sound design, and for most schedulers I'd choose it. Even 3,300 starts a second is only seven batches of 500. But when the first one freezes and wakes up again, two are working without knowing it. So the rows need locks anyway, and with locks all three can work." },
        { t: "Let all three send it, and have the workers sort it out", red: ["q", "w"],
          go: [["disp>q:job 118", "disp>q:job 118"], "q>w:job 118, three times", "w!x:who has it?"],
          fx: "Now every job is in the queue three times. Workers can turn away a rare repeat, and they'll have to. But here two of every three messages are repeats, and each one costs a look in the database." },
        { t: "Let each one lock the rows it takes, and skip rows that are locked", best: true,
          go: ["disp>db:lock 500 due rows", "db>disp:rows 1 to 500", "disp>db:lock 500 due rows", "db>disp:rows 501 to 1,000"],
          fx: "The first dispatcher locks 500 due rows. The second skips those and takes the next 500, without waiting. If one crashes, its locks vanish, and the others take its rows." }
      ],
      beats: [
        "One dispatcher is a single point of failure, and several will all see the same due rows.",
        "I'd let each take a batch with SELECT ... FOR UPDATE SKIP LOCKED in Postgres. Locked rows are skipped instead of waited for, so three can work side by side.",
        "They all lean on one database, so that's the next thing to split. And a dispatcher that freezes in the middle of a batch keeps its rows locked, and the others skip them. So I'd have Postgres end any transaction that's idle for 5 seconds.",
        "For a few thousand jobs I'd run one dispatcher and a spare, because that's simpler to understand."
      ],
      real: { t: "Slack chose the simpler way. One pod does all the scheduling and others stand by, because keeping several in step seemed more trouble than it was worth.", u: "https://slack.engineering/executing-cron-scripts-reliably-at-scale/" } },

    { id: "name", short: "Start it safely", touch: ["db"],
      ask: "A dispatcher has to put job 118 in the queue and move it on to tomorrow. It can die between the two. In which order?",
      opts: [
        { t: "Move it to tomorrow first, then queue it", red: ["disp", "db"],
          go: ["disp>db:job 118, next: Wed 9:00", "disp!x:crash", "q!x:never told"],
          fx: "Tuesday's run is gone. The table says 'next run: Wednesday', so nothing even looks wrong. We were told that skipping is the worse mistake." },
        { t: "Queue it first, then move it to tomorrow", red: ["q", "db"],
          go: ["disp>q:118, Tuesday 9:00", "disp>db:job 118, next: Wed 9:00", "q!x:restarts empty", "db!x:nothing about Tuesday"],
          fx: "Better, because a crash in between only queues it twice, and both copies can carry the same date. But once the job has moved on, that message is the only trace of Tuesday's run. If the queue loses it, nothing knows that a run is missing." },
        { t: "Save a run called '118, Tuesday 9:00' and the next date together, then queue the run", best: true,
          go: ["disp>db:run: 118, Tuesday 9:00", "disp>db:job 118, next: Wed 9:00", "disp>q:118, Tuesday 9:00"],
          fx: "Both changes are saved or neither is. The row also says when to look at this run again: in a minute. If no worker has claimed it by then, because the dispatcher died or the queue lost it, it's queued again. If it's in there twice, only one worker can claim the row." }
      ],
      beats: [
        "The database and the queue can't change in one step, so a crash between them has to leave a trace.",
        "I'd save a row for the run and move the job to its next date in one transaction, then queue the run from that row. Its name, the job and the time it was meant for, is unique. A worker claims the row before it starts, and a run that nobody has claimed after a minute is queued again.",
        "That's one more row for each run, 100 million a day. So I'd split that table by day, and drop the oldest day in one step.",
        "If a job only refreshes a cache, I'd queue it directly, because a miss or a repeat costs nothing."
      ],
      real: { t: "Google's cron service works in a similar way. It writes down the start of each launch before doing it, and names every launch by its scheduled time.", u: "https://cacm.acm.org/?p=70273" } },

    { id: "alive", short: "Slow or dead?", touch: ["w", "db"],
      ask: "A worker began an hour-long job 20 minutes ago, and you've heard nothing since. Is it dead?",
      opts: [
        { t: "Give every job 10 minutes, then start it again", red: ["w"],
          go: ["q>w:one-hour job", "w!:10 minutes are over", "q>w:one-hour job, again", "w!x:six copies at once"],
          fx: "Most jobs take seconds, so it looks fine. Then the one-hour job is started again every 10 minutes, and six copies run side by side." },
        { t: "Hold a database lock for as long as the job runs", red: ["db", "w"],
          go: ["w>db:lock 118 while I work", "db!x:restart, all locks gone", "disp>db:what's due by now?", "db>disp:12,000 runs look dead"],
          fx: "Clever, and good for a few long jobs: when the worker dies, its lock disappears. But the locks live in the database's memory. After a restart of five seconds they're all gone, and 12,000 runs that are still working look dead. A deadline saved in a row survives that." },
        { t: "The worker reports in every 10 seconds. After 40 quiet seconds, the run is due again", best: true,
          go: ["w>db:118: still working", "w>db:118: still working", "w!x:crash", "db!:118 quiet for 40 seconds", "disp>db:what's due by now?", "db>disp:118, Tuesday 9:00"],
          fx: "A crash is noticed within 40 seconds, whether the job takes a minute or an hour. A quiet run simply looks like a due job, so the dispatchers find it the usual way." }
      ],
      beats: [
        "From outside, a slow worker and a dead one look the same, so the worker has to tell me.",
        "I'd have it send a heartbeat every 10 seconds, a small 'still working' write that moves the run's deadline forward. After 40 quiet seconds, another worker gets it.",
        "12,000 running jobs make 1,200 of those writes a second. A worker that was only cut off stops itself after three failed ones, before the 40 seconds are over. One that froze can't, so each write carries the try number, and the database refuses an old one.",
        "If every job took a few seconds, one fixed timeout of a minute would do."
      ],
      real: { t: "At Dropbox a worker also stops itself after three failed heartbeats. The timeout is longer than that, so the old copy is gone before a new one starts.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } },

    { id: "twice", short: "Done, but not told",
      ask: "The worker sends all the invoices, then dies before it can report 'done'. The run goes to another worker. What happens to the customers?",
      opts: [
        { t: "Promise the teams that every run happens exactly once", red: ["w", "bill"],
          go: ["w>bill:send 1,000 invoices", "w!x:dies before saying 'done'", "q>w:118 again", "bill!x:1,000 more invoices"],
          fx: "Nobody can promise that. The work was done, but from here it looks the same as not done. Teams would believe you, and send everything twice." },
        { t: "Don't run it again, and alert a person", red: ["w", "db"],
          go: ["w!x:dies before saying 'done'", "db!:118 quiet for 40 seconds", "db!x:waiting for a person"],
          fx: "No doubles, and for a mass text message that's what I'd do. But most runs that go quiet really did stop halfway. A person would have to look at each one, and we were told that skipping is worse." },
        { t: "Run it again under the same name, so the job can see it's a repeat", best: true,
          go: ["q>w:118, Tuesday 9:00", "w>bill:118, Tuesday 9:00", "bill!:already sent, skip", "w>db:118: done"],
          fx: "The billing service stores the run's name next to each invoice. It finds the name, sends nothing, and answers 'done'. After five failed tries, a run is set aside for a person." }
      ],
      beats: [
        "A crash at the wrong moment makes a repeat unavoidable, so a repeat has to be harmless.",
        "I'd pass the run's name with every call. The job saves it with its result under a unique key, so a repeat is refused, even if both copies run at once. I'd try five times, waiting longer each time, then set the run aside.",
        "Every team has to write its jobs that way. So I'd give them a small library, and a test that runs each job twice at the same time.",
        "If a job can't be undone or checked, I'd let its team choose 'skip it when you're not sure'."
      ],
      real: { t: "Google's cron service leans the other way. It would rather skip a launch than risk doing it twice, because a double can be hard or impossible to undo.", u: "https://cacm.acm.org/?p=70273" } },

    { id: "midnight", short: "Survive midnight",
      ask: "2 million jobs are set for 00:00, because that's what people type. What do you do at midnight?",
      opts: [
        { t: "Add workers until they can all start at once", red: ["w", "bill"],
          go: ["disp>q:2 million runs", "q>w:400,000 a second", "w>bill:400,000 a second", "bill!x:falls over"],
          fx: "That's room for 2 million runs at once, against 12,000 on an average moment. And if your machines can cope, the services that those jobs call can't, because they all get hit in the same 5 seconds." },
        { t: "Put them in one queue and work through it", red: ["q"],
          go: ["disp>q:2 million runs", "disp>q:payment run", "q!x:10 minutes of reports first"],
          fx: "At 3,300 a second that takes ten minutes, which is fine for a report. But the payment run that does have to start at midnight is somewhere in the middle of it." },
        { t: "Ask how exact each job must be, and spread out the rest", best: true,
          go: [["disp>qe:payment run", "disp>qf:reports, over 10 minutes"], "qe>w:payment run", "qf>w:reports, bit by bit"],
          fx: "Most people type midnight and mean 'some time tonight'. Those runs get a fixed place somewhere in a ten-minute window. The few exact ones have their own queue and their own workers, so they start on time." }
      ],
      beats: [
        "Most jobs at midnight don't need midnight. It's just the first time that comes to mind.",
        "I'd give every job a window unless it says 'exact': ten minutes for a daily job, less than a minute for one that runs every minute. Its place in there comes from its ID, so it's the same every night. Exact jobs get their own queue and workers.",
        "'On time' now means within 5 seconds of a job's place in its window, so I'd agree on that with you first. And teams will mark everything as exact, so exact runs need a limit per team.",
        "With a few thousand jobs, I'd skip the window and just add some workers."
      ],
      real: { t: "Google added a question mark to its crontab format. It means 'any value is fine', and the system picks one from the job's own settings, which spreads the load.", u: "https://cacm.acm.org/?p=70273" } },

    { id: "fair", short: "One greedy team", touch: ["disp", "db", "qe", "qf"],
      ask: "A team's script registers 500,000 jobs by mistake, and each one runs every minute. What happens to everyone else?",
      opts: [
        { t: "First come, first served", red: ["qf", "w"],
          go: ["disp>qf:500,000 runs", "disp>qf:another team's report", "qf!x:it never gets shorter"],
          fx: "Fair in a shop, but not here. That's 8,300 starts a second, and we planned for 3,300 at midnight. The line never stops growing, and everyone else stands in it." },
        { t: "Let teams mark their urgent jobs", red: ["qe", "qf"],
          go: ["disp>qe:500,000 urgent runs", "qe!x:now this one is full"],
          fx: "It helps until the greedy script marks its jobs as urgent too. And it does nothing for all the normal jobs that are stuck behind it." },
        { t: "Give every team its own line, and a limit on what may run at once", best: true,
          go: ["disp!:one from each team in turn", "disp>qf:500 of the 500,000", "disp>qf:another team's report", "qf>w:another team's report"],
          fx: "Dispatchers go around the teams and take a few runs from each. The script's own line gets long, and nobody else notices. The limit also protects the service it calls." }
      ],
      beats: [
        "The workers are shared, so without a rule the loudest team gets all of them.",
        "I'd have dispatchers take turns between teams, and give each team a limit on runs in progress. That needs an index on team and time, or the first 500 due rows are all from the loudest team. The rest stays in the database as 'due' and doesn't fill the queues.",
        "Workers may sit idle while one team waits at its limit, so I'd let limits stretch when there's room.",
        "With a single team and one kind of job, I'd keep one line."
      ],
      real: { t: "Dropbox keeps its task types apart. Each has its own queue and its own workers, and a limit on how much it may schedule.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "gap", t: "The scheduler was down from 2:00 to 4:00", red: ["disp", "db"],
      go: ["disp!x:down since 2:00", "db!:8 million runs missed", "disp>db:what's due by now?", "db>disp:each job, once", "disp>qf:catch up, slowly"],
      ask: "It's 4:00, and everything from the last two hours is due. Do you run it all?",
      a: ["Not blindly. The table holds one next time for each job, so a job that runs every minute comes up once, with 120 runs to make up. Nobody wants 120 cache refreshes. So each job says what it wants: run once to catch up, which is the normal setting, run every missed one, or skip.",
          "8 million runs at once would flood the workers and the services they call. The catch-up goes through the flexible queue at a steady speed, and new jobs keep their normal place.",
          "Each late run keeps the name of the time it was meant for. So the 3:00 report still covers the hours up to 3:00, not up to 4:00."],
      line: "Catching up is a choice that each job makes. It isn't something that just happens to it." },
    { id: "clocks", t: "The clocks go forward tonight, and 2:30 doesn't exist", red: ["db", "disp"],
      go: ["db!:job 77: every night at 2:30", "db!x:1:59 is followed by 3:00", "disp>db:job 77, next: 3:00"],
      ask: "Job 77 runs every night at 2:30. When does it run tonight? And in autumn, when 2:30 happens twice?",
      a: ["Store what the person asked for: 'every day at 2:30, Berlin time'. If you only store a fixed world time, the job is an hour off for half the year.",
          "Work out one next run at a time, in that time zone. In spring 2:30 is missing, so I'd run it at 3:00. In autumn I'd run it the first time only.",
          "The run's name uses the exact moment in world time, not the local clock. 'Every night' means once, so after the first 2:30 the next date is tomorrow. But a job that runs every 15 minutes needs its runs in the repeated hour too. With local names, four of them would be refused as repeats."],
      line: "I store the rule and the time zone, and work out the next moment fresh each time." },
    { id: "poison", t: "One job crashes every worker that picks it up", red: ["w"],
      go: ["qf>w:job 555", "w!x:out of memory", "db!:555 quiet for 40 seconds", "disp>qf:job 555, try 2", "qf>w:job 555, try 2", "w!x:out of memory"],
      ask: "Job 555 eats all the memory and takes the whole worker down with it. What stops it from killing them one by one?",
      a: ["Count the try before the job starts, not after it fails. A worker that has died can't count anything.",
          "After five tries, the next worker that gets it doesn't start it. It sets the run aside with its last log lines, and the team gets a message. Tomorrow's run still happens, but a job that fails every day gets paused.",
          "Give each job its own process with a memory limit. Then it kills itself, and not the 20 jobs next to it."],
      line: "A job may kill itself, but never its neighbours." },
    { id: "failover", t: "The database fails over, and the new copy is 2 seconds behind", red: ["db", "disp"],
      go: ["db!x:the main copy is gone", "db!:new copy, 2 seconds old", "disp>db:what's due by now?", "db>disp:runs we already started", "disp>qe:the same names again"],
      ask: "Some runs were started in those 2 seconds, but the new copy doesn't know about them. What now?",
      a: ["Those jobs look as if they're still due, so they're started again. The run has the same name as before, so a job that checks the name does no harm.",
          "Workers that were busy report 'done' for a run the database has never heard of. That report should create the row again, not fail. If the switch took longer than 30 seconds, long runs have stopped themselves by then, and they start again.",
          "A job that a team saved in those 2 seconds is worse. The API said 'saved', and now nothing will ever start it. So saving, changing or cancelling a job waits until a second copy has it. Postgres lets me choose that for each transaction, so heartbeats don't have to wait."],
      line: "A start that the database forgets can be repeated. A job that it forgets can't, so saving one waits for the second copy." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "celery", q: "Why not just use Celery beat?",
      weak: "Celery doesn't scale.",
      strong: "For a few hundred jobs I would. Celery beat is one process that holds the schedule. Run two and every job starts twice. Run none and nothing starts. Here teams add jobs through an API, there are 10 million of them, and every run needs a record. So I'd keep the schedule in Postgres and write the dispatcher myself. Celery workers can still do the running, with Celery's own retries left off, because two systems that both retry can start a run twice." },
    { id: "watch", q: "Everything looks green. How do you know that no job is being missed?",
      weak: "We'd see errors in the logs.",
      strong: "A run that never starts writes no errors. So I'd watch the oldest due job that hasn't started, and how late runs start, against our 5 seconds. I'd also run a small test job every minute that reports to a separate system. If that system hears nothing for three minutes, it wakes someone up. And teams can say 'tell me if this isn't done by 7:00', because only they know when late is too late." },
    { id: "broker", q: "Redis restarts, and both queues are empty. Which runs did you lose?",
      weak: "None. Redis saves to disk.",
      strong: "None, because the queue only holds copies. Every unfinished run has a row with a time when someone has to look at it again. Saving the run sets that to one minute ahead. A worker that claims it makes it 40 seconds, each heartbeat moves it on, and 'done' clears it. So lost runs are queued again about a minute later. They start late, but none is skipped. If the queue was only slow, a run is in it twice, and the second worker sees that the row is taken and drops its copy. Dispatchers also stop filling a queue that's already long, or those copies would pile up.",
      real: { t: "Dropbox's task system has a similar safety net. A task that shows no change by its next trigger time gets picked up again.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } },
    { id: "overlap", q: "A job runs every five minutes, and today one run takes twelve. What happens to the next one?",
      weak: "It starts. It's a separate run with its own name.",
      strong: "Nothing so far would stop it, because the names differ. Then two runs of the same job work on the same data at once. So each job says whether its runs may overlap, and I'd make 'no' the normal setting. When the next time comes, the run is saved as usual, but it's only queued once the one before has finished. If several are waiting, the job's catch-up choice decides, as after an outage: one run, all of them, or none. Its team also gets a message that the job no longer fits in its five minutes.",
      real: { t: "Slack keeps a row for every run, and looks for one that's still active before it starts the next.", u: "https://slack.engineering/executing-cron-scripts-reliably-at-scale/" } },
    { id: "stuck", q: "A worker keeps saying 'still working', but the job has been stuck for six hours. Who notices?",
      weak: "The heartbeat would stop.",
      strong: "It wouldn't. The heartbeat proves that the worker is alive, not that the job is getting anywhere. So every job also has a longest run time, which its team sets when it registers the job. When that's over, the worker kills the job's process, and that counts as a failed try. I turned down a fixed timeout earlier, but that was for spotting dead workers. This one answers a different question. A dead worker is still noticed after 40 seconds, and a stuck job can't hold a worker forever or block the runs behind it." },
    { id: "cancel", q: "Someone cancels a job one second before it's due. Does it run?",
      weak: "No. We delete the row.",
      strong: "It might. The run may already be in the queue. So the worker checks the job once more before it starts, and drops a cancelled one. If it's already running, the worker hears 'stop' the next time it reports in, and the job has to cooperate. What I can't do is take back an invoice that was sent. So the API should say which of the three happened: cancelled, stopping, or too late." },
    { id: "exact", q: "A team needs its job to start within 10 milliseconds. Can you do that?",
      weak: "Yes. We ask the database every 10 milliseconds.",
      strong: "Asking more often is load for nothing. I'd load the jobs that are due in the next minute into a worker's memory, and let a timer there start them. The claim still happens in the database, just earlier. If that worker dies, its jobs are due again after 40 quiet seconds, so they start that late. So I can promise 10 milliseconds nearly always, but not always, and I'd say that before I agree." },
    { id: "split", q: "The table outgrows one database. How do you split it?",
      weak: "By time, so each database has one hour of the day.",
      strong: "Then every job that's due now sits on the same machine, and the others do nothing. I'd split by a hash of the job's ID, so due jobs are spread evenly. Each dispatcher looks after a few of the parts. A job's runs live next to the job, so saving a run and moving the date is still one transaction. Each part gets its share of a team's limit. Listing all of a team's jobs then means asking every part, which is fine for a page that few people open." },
    { id: "chain", q: "Job B may only start when job A is done. How do you add that?",
      weak: "Schedule B an hour after A.",
      strong: "That breaks the first time A takes longer than an hour. When A's run is marked as done, the same transaction creates B's run, so B can't be forgotten. If A is set aside, B is marked as blocked and its team is told. Once people want branches, joins and restarts from the middle, that's a workflow engine such as Airflow or Temporal. I'd use one of those instead of growing my own." },
    { id: "release", q: "You release new worker code every day, and some jobs run for an hour. What happens to them?",
      weak: "They start again on the new version.",
      strong: "That throws away up to an hour of work every day. On a release, a worker stops taking new runs and finishes the ones it has. Most are done within a minute. Long ones get a signal, save how far they've got, and the next worker carries on from there. If a job can't do that, I'd keep the old workers for up to two hours before they're switched off." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer servers.",
      strong: "Two Postgres tables, jobs and runs, with an index on the next run time, and two copies of a small dispatcher that skip each other's locked rows. Celery workers do the running. From day one I'd keep the names of runs, the 'still working' reports, and the test job that proves the scheduler is alive. Time zones too, because it's painful to change how times are stored later. Fair shares, the flexible window and splitting the table can wait." }
  ]
});
