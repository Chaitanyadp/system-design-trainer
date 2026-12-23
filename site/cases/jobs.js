// Job scheduler. The format is described in CLAUDE.md.
{
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption, see: what each one has afterwards.
const STORE = [
  { m: "team>api:Send invoices every day at 9:00", c: "Asha's team registers the job: send the invoices every day at 9:00." },
  { m: "api>db:Job 118, next run today at 9:00", c: "The API saves it as job 118, together with the time it's due next." }
];
const FIND = [
  { m: "disp>db:Which jobs are due by now?", c: "A dispatcher asks only for jobs whose next run time has passed." },
  { m: "db>disp:Job 118 and about 1,200 others", c: "The database finds them right away, because the jobs are sorted by that time. All other rows stay untouched." }
];
const NAME = [
  { m: "disp>db:Save the run \"118, Tuesday 9:00\"", c: "The dispatcher saves a new row for this one run. Its name is the job and the time it was meant for.", see: { run: "saved, nobody has it" } },
  { m: "disp>db:Job 118, next run Wednesday 9:00", c: "In the same step, it moves the job on to Wednesday.", see: { job: "next: Wednesday 9:00" } }
];
const HAND = [
  { m: "disp>qe:Run 118, Tuesday 9:00", c: "Only then does it put the run into a queue." },
  { m: "qe>w:Run 118, Tuesday 9:00", c: "A free worker takes it from the queue." },
  { m: "w>db:Run 118 is mine, try number 1", c: "Before it starts, the worker claims the run's row. Now no other worker can take it.", see: { run: "claimed, try 1" } },
  { m: "w>bill:Send invoices for run 118, Tuesday 9:00", c: "Then it calls the billing service, and passes on the run's name." }
];
const ALIVE = [
  { m: "w>db:Run 118: still working", c: "Every 10 seconds, the worker writes that it's still working." },
  { m: "w>db:Run 118: still working", c: "Each of these messages gives it more time." },
  { m: "w!x:Crashes after 600 invoices", c: "Then the worker's machine crashes. The messages stop.", see: { sent: "600 of 1,000" } },
  { m: "db!:Nothing heard for 40 seconds", c: "After 40 quiet seconds, the run's own row is due again.", see: { run: "due again" } },
  { m: "disp>db:Which jobs are due by now?", c: "A dispatcher asks its usual question." },
  { m: "db>disp:Run 118, Tuesday 9:00", c: "The unfinished run is in the answer." },
  { m: "disp>qe:Run 118, Tuesday 9:00", c: "It goes into the queue again, under the same name." },
  { m: "qe>w:Run 118, Tuesday 9:00", c: "Another worker takes it.", see: { run: "claimed, try 2" } }
];
const TWICE = [
  { m: "w>bill:Send invoices for run 118, Tuesday 9:00", c: "The new worker calls billing with the same name, and starts from the first customer." },
  { m: "bill!:600 of these are already sent", c: "Billing finds this name on 600 invoices, and skips those customers." },
  { m: "bill!:Sends only the other 400", c: "Only the missing 400 go out.", see: { sent: "1,000 of 1,000" } },
  { m: "w>db:Run 118 is done", c: "The worker marks the run as done.", see: { run: "done" } }
];
const MIDNIGHT = [
  { m: ["disp>qe:The payment run", "disp>qf:2 million reports, over 10 minutes"], c: "At midnight, the payment run goes into the exact queue. The reports go into the flexible queue, spread over ten minutes." },
  { m: ["qe>w:The payment run starts on time", "qf>w:Reports, a few at a time"], c: "The payment run has workers of its own, so it starts at once. The reports follow bit by bit." }
];

CASE({
  id: "jobs",
  name: "Job scheduler",
  prompt: "Design a job scheduler: teams register jobs to run once or on a schedule, and every run has to start on time and never get lost.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,
  has: { job: "Job 118", run: "Tuesday's run", sent: "Invoices sent" },

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What's worse: skipping a run, or doing it twice?", key: true,
      a: "Skipping. Teams can write a job so that a repeat does no harm. They can't fix a run they never hear about.",
      why: "This answer picks your promise: every run happens at least once. It may sometimes happen twice, so repeats have to be harmless." },
    { q: "How late may a job start?", key: true,
      a: "Within 5 seconds, for 95 out of 100 runs, at any time of day. Nobody needs milliseconds.",
      why: "With 5 seconds to spare, it's enough to look for due jobs once a second. If it had to be milliseconds, you'd have to keep timers in memory." },
    { q: "Should I use Celery or Airflow?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision to make. First find out what the jobs need, then choose the tool." },
    { q: "How many jobs are there, and when do they run?", key: true,
      a: "10 million registered jobs and 100 million runs a day. 2 million of them are set for midnight.",
      why: "The average load over a day is easy to handle. The crowd at midnight is what shapes the design." },
    { q: "How long does a job run?", key: true,
      a: "Most take a few seconds, and the average is 10. Some take an hour.",
      why: "You'll have to tell a slow worker from a dead one. With such different run times, one fixed time limit can't do that." },
    { q: "Whose code do we run?", key: true,
      a: "Our own teams' code. A job is a call to their service, or a task on our workers.",
      why: "Code from strangers would have to run in sandboxes (sealed-off boxes that keep it away from everything else). That's a different problem." },
    { q: "Which date format do people type?", key: false,
      a: "The usual cron format, such as '0 9 * * *'.",
      why: "Cron is the common short way to write a schedule. It's a detail of the form, because you store the rule either way." },
    { q: "Is there a page that lists past runs?", key: false,
      a: "Yes, a simple one.",
      why: "It only reads what you store anyway, so it doesn't change the design." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The day is easy. Midnight isn't.",
    intro: "A <b>job</b> is the thing a team registers, such as \"send the invoices every day\". A <b>run</b> is one time that it happens. Spread over a day, the runs are no trouble. But people like to type midnight. Move the sliders and see what that does.",
    inputs: [
      { k: "day", label: "Runs per day", min: 10, max: 500, step: 10, val: 100, f: v => v + " million" },
      { k: "mid", label: "Runs set for midnight", min: 0.5, max: 10, step: 0.5, val: 2, f: v => v + " million" },
      { k: "win", label: "Time allowed to start them all", min: 5, max: 900, step: 5, val: 5, f: v => v < 120 ? v + " seconds" : +(v / 60).toFixed(1) + " minutes" },
      { k: "dur", label: "How long a run takes, on average", min: 1, max: 60, step: 1, val: 10, f: v => v + (v === 1 ? " second" : " seconds") }
    ],
    out: [
      { f: v => ABOUT(v.day * 1e6 / 86400), t: "runs start per second, averaged over the day" },
      { f: v => ABOUT(v.mid * 1e6 / v.win), t: "runs start per second just after midnight" },
      { f: v => ABOUT(v.day * 1e6 / 86400 * v.dur), t: "runs are in progress at an average moment" }
    ],
    say: v => `${v.day} million runs a day is about ${ABOUT(v.day * 1e6 / 86400)} starts per second on average. But ${v.mid} million are set for midnight. To start those within ${v.win < 120 ? v.win + " seconds" : +(v.win / 60).toFixed(1) + " minutes"}, I'd need ${ABOUT(v.mid * 1e6 / v.win)} starts per second.${v.win < 600 ? ` If they're spread over ten minutes, it's only ${ABOUT(v.mid * 1e6 / 600)}. So I'd ask which of them really need to start at midnight sharp.` : " That's a load I can plan for, and the few that need midnight sharp get a queue of their own."}`,
    more: v => [
      `The number of runs in progress is starts per second times run time. This is called <b>Little's law</b>. At ${v.dur} ${v.dur === 1 ? "second" : "seconds"} per run, that's about ${ABOUT(v.day * 1e6 / 86400 * v.dur)} at once. Midnight adds ${ABOUT(v.mid * 1e6 / 600 * v.dur)} more, even when spread over ten minutes.`,
      `Cron has no seconds, so all runs of one minute are due at its first second: about ${ABOUT(v.day * 1e6 / 1440)} of them on average. Starting those within 5 seconds would take ${ABOUT(v.day * 1e6 / 1440 / 5)} starts per second. So every minute is a small midnight, and needs the same cure.`,
      `Each run causes about ${N(4 + v.dur / 10)} small writes to the database: save the run, move the job on, claim the run, mark it done, and a "still working" message every 10 seconds. That's ${ABOUT(v.day * 1e6 / 86400 * (4 + v.dur / 10))} writes per second on average, and midnight adds ${ABOUT(v.mid * 1e6 / 600 * (4 + v.dur / 10))}. That's a lot for one database, so I'd save runs in batches, and it's the first thing I'd split.`,
      `One row for each run, at about 300 bytes, is ${ABOUT(v.day * 1e6 * 300 / 1e9)} GB a day. I'd keep 30 days, and split the table by the day each run was meant for, so an old day can be dropped in one step. That day is part of the run's name, so the database can still make sure that no name exists twice.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "team", k: "caller", c: 0, r: 1, t: ["Asha's", "team"], s: "registers jobs", from: 0 },
    { id: "cron", k: "service", c: 2, r: 1, t: ["One server", "with cron"], s: "runs the schedule", from: 0, to: 0 },
    { id: "bill", k: "vendor", c: 5, r: 1, t: ["Billing", "service"], s: "sends invoices", from: 0 },
    { id: "api", k: "service", c: 1, r: 1, t: ["Scheduler", "API"], from: 1 },
    { id: "db", k: "store", c: 2, r: 2.55, t: ["Jobs", "and runs"], from: 1 },
    { id: "disp", k: "worker", c: 2, r: 1, t: ["Dispatchers"], from: 1 },
    { id: "q", k: "queue", c: 3, r: 1, t: ["Queue"], s: "runs waiting", from: 1, to: 6 },
    { id: "w", k: "worker", c: 4, r: 1, t: ["Workers"], from: 1 },
    { id: "dead", k: "queue", c: 5, r: 2.2, t: ["Set", "aside"], s: "failed 5 times", from: 6 },
    { id: "qe", k: "queue", c: 3, r: 0.35, t: ["Exact", "queue"], s: "must be on time", from: 7 },
    { id: "qf", k: "queue", c: 3, r: 1.65, t: ["Flexible", "queue"], s: "may wait a bit", from: 7 }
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
    team: { job: "Registers a job: what to call, when to call it, and what to do if a run is missed or fails." },
    api: { job: "The door that teams use. It checks the schedule, works out when the first run is, and saves the job.",
      gone: "Nobody can add or change a job. Everything that's already registered keeps running.", hurts: ["team"] },
    db: { job: "Stores each job with the time of its next run, and one row for every single run.",
      gone: "Nothing new starts. Short runs finish and report later. Longer ones stop themselves after three \"still working\" messages fail, and start again once the database is back.", hurts: ["disp", "api", "w"] },
    disp: { job: "Every second they ask which jobs are due, and which runs nobody is working on, and put those runs into a queue.",
      gone: "Jobs become due and nobody notices. Everything looks peaceful, because a run that never starts writes no error.", hurts: ["qe", "qf"] },
    qe: { job: "Holds the runs that must start on time, such as a payment run. It's kept nearly empty on purpose, and has workers of its own.",
      gone: "The payment run has to stand in line behind two million reports.", hurts: ["w"] },
    qf: { job: "Holds the runs that may start a little later, each at its own moment within its time window. When it gets long, the dispatchers stop filling it, and the rest waits in the database.",
      gone: "Everything set for midnight wants to start in the same second.", hurts: ["qe", "w"] },
    w: { job: "A worker takes a run, claims its row so nobody else starts it, does the work, and reports every 10 seconds. Some workers are kept free for the exact queue.",
      gone: "Runs wait in the queues and start late.", hurts: ["qe", "qf"] },
    dead: { job: "Keeps the runs that failed five times, with their last log lines, until a person looks at them.",
      gone: "A broken job either tries forever, or disappears without a trace.", hurts: ["w"] },
    bill: { job: "Another team's service. It sends one invoice for each customer, and has to cope with being asked twice." }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One server, one schedule file", step: 0, on: ["team", "cron", "bill"],
      say: "Asha's team sends invoices every day at 9:00. The schedule is one line in a file on one server. A program called <b>cron</b> reads that file and starts things at the right time.",
      go: [{ m: "team>cron:Send invoices every day at 9:00", c: "Asha's team writes the line into the file." },
        { m: "cron>bill:Send the invoices now", c: "Each day at 9:00, cron calls the billing service." },
        { m: "cron!x:The server dies on Tuesday", c: "On Tuesday the server dies. Nothing runs, and no error appears anywhere." }],
      why: "The schedule and the program that runs it are both on one machine. When it's gone, both are gone. Nobody notices until customers ask where their invoices are.",
      tell: "Plain cron on one server is a single point of failure, and a missed run is silent.",
      m: ["Invoices sent on Tuesday", "0"] },
    { t: "Write the job down", on: ["api", "db"], off: ["cron"],
      say: "Now the job is a row in a database, not a line in a file on one server. The row says what to run and when it's due next. Teams add jobs through an <b>API</b>, a door for programs.",
      go: STORE,
      why: "Any machine can read the database, so no single machine that runs jobs matters any more.",
      tell: "Job definitions are durable rows with a next run time. The machines that run them hold no state.",
      m: ["Jobs in the table", "10 million"] },
    { t: "Ask what's due", on: ["disp"],
      say: "Somebody has to notice that 9:00 has arrived. That's the <b>dispatcher</b>: a program that asks the database every second which jobs are due. The table has an <b>index</b> on the next run time, which means the database keeps the jobs sorted by it.",
      go: FIND,
      why: "Because the jobs are sorted by time, the database reads about 1,200 rows and never touches the rest of the 10 million.",
      tell: "Dispatchers poll every second for due rows, using an index on the next run time.",
      m: ["Rows read", "1,200 of 10 million"] },
    { t: "Give the run a name", on: [], hot: ["db"],
      at: { job: "next: Tuesday 9:00", run: "not saved yet", sent: "0 of 1,000" },
      say: "It's Tuesday, 9:00. The dispatcher could die at any moment, so it first writes down what it's about to start. It saves a row for this run and moves the job on to Wednesday, in one <b>transaction</b>: both changes happen, or neither does.",
      go: NAME,
      why: "The name \"job 118, Tuesday 9:00\" can exist only once in the database, whatever goes wrong later.",
      tell: "I create a run row with a unique key of job ID plus scheduled time, in the same transaction that advances the job.",
      m: ["Runs with that name", "1"] },
    { t: "Hand it to a worker", on: ["qe", "w"],
      at: { job: "next: Wednesday 9:00", run: "saved, nobody has it", sent: "0 of 1,000" },
      say: "Now the run goes into a <b>queue</b>, a waiting line. A <b>worker</b>, a program that does the actual work, takes it from there. If the dispatcher dies before the run is queued, the run's row is due again a minute later, and it gets queued then.",
      go: HAND,
      why: "The job starts 1.4 seconds after 9:00: up to one second until the dispatcher's next look, and the rest for saving and queueing. We're allowed 5 seconds.",
      tell: "Workers claim the run row before they start, so a run that's queued twice is still done by one worker.",
      m: ["Started late by", "1.4 seconds"] },
    { t: "The worker dies halfway", on: [],
      at: { job: "next: Wednesday 9:00", run: "claimed, try 1", sent: "0 of 1,000" },
      say: "The worker sends 1,000 invoices, one customer at a time, which takes a few minutes. From outside, a slow worker and a dead one look the same. So every 10 seconds, the worker reports that it's still working. This is called a <b>heartbeat</b>.",
      go: ALIVE,
      why: "A slow run keeps reporting, so it's left alone. A dead one goes quiet, and after 40 seconds it's found the same way as any due job.",
      tell: "Workers send heartbeats that extend a lease. If the lease expires, the run is picked up again.",
      m: ["Longest silence we accept", "40 seconds"] },
    { t: "No invoice twice", on: [],
      at: { job: "next: Wednesday 9:00", run: "claimed, try 2", sent: "600 of 1,000" },
      say: "600 customers already have their invoice. The new worker doesn't know which ones, so it starts from the first customer again. That's safe, because billing stored the run's name next to each invoice it sent.",
      go: TWICE,
      why: "The same name means the same work. Doing something again without any extra effect is called being <b>idempotent</b>.",
      tell: "Delivery is at least once, and the job is made idempotent by passing the run's name as the key.",
      m: ["Customers billed twice", "0"] },
    { t: "Two million jobs at midnight", on: ["qf"],
      say: "2 million jobs are set for midnight, but most of them only mean \"some time tonight\". Those get spread over ten minutes. The few that must be on time, such as the payment run, get their own queue and their own workers.",
      go: MIDNIGHT,
      why: "Spread over ten minutes, it's about 3,300 starts per second. Starting all of them within 5 seconds would take 400,000.",
      tell: "Each job gets a time window unless it's marked exact. I spread flexible runs across the window and isolate the exact ones.",
      m: ["Starts per second", "3,300, not 400,000"] },
    { t: "A job that always fails", on: ["dead"],
      say: "Job 555 uses up all the memory and crashes its worker every time. Without a limit, it would be started again forever. So each try is <b>counted before it starts</b>. After five tries, the run is set aside for a person.",
      go: [{ m: "qf>w:Job 555, try number 5", c: "A worker takes job 555. The try is counted first." },
        { m: "w!x:Out of memory, the worker dies", c: "The job crashes the worker again." },
        { m: "qf>w:Job 555 comes up once more", c: "After the quiet time, another worker gets it." },
        { m: "w!:All 5 tries are used up", c: "The count in the row says five, so this worker doesn't start it." },
        { m: "w>dead:Set job 555 aside, with its logs", c: "It puts the run aside with its last log lines, and the team gets a message." }],
      why: "Everyone else's jobs carry on, and the team has what it needs to find the fault.",
      tell: "After a fixed number of attempts, a run goes to a dead-letter queue.",
      m: ["Tries before a person looks", "5"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "store", short: "Where the schedule lives",
      ask: "Asha's job runs every day at 9:00. Where do you keep that schedule?",
      opts: [
        { t: "In the crontab of a server, with a second server ready to take over", red: ["cron"],
          go: ["team>cron:Send invoices every day at 9:00", "cron!x:The server dies on Tuesday", "bill!x:Nobody calls billing"],
          fx: "A crontab is the file that cron reads. This has worked for decades, and for ten jobs I'd still do it. But someone has to notice the crash, and keep the files on both servers the same. And 10 million jobs don't fit into a file." },
        { t: "As timers in the memory of a scheduler service", red: ["cron"],
          go: ["team>cron:Send invoices every day at 9:00", "cron!:Holds 10 million timers in memory", "cron!x:Restarts, and all timers are gone"],
          fx: "It's precise and fast. But memory is empty after a restart, so the schedule also has to be stored somewhere else. That other place is the real answer to the question." },
        { t: "As a row in a database, with the time it's due next", best: true,
          go: STORE.concat(FIND, [{ m: "disp>q:Job 118 is due", c: "The dispatcher puts it into the queue." }, { m: "q>w:Job 118", c: "A worker takes it." }, { m: "w>bill:Send the invoices now", c: "The worker calls the billing service." }]),
          fx: "The schedule survives any crash. The machines that look for due jobs keep nothing themselves, so you can add more of them, or lose one." }
      ],
      beats: [
        "A schedule has to outlive every machine that reads it, and teams change their jobs all day long.",
        "I'd keep each job as a row with its rule and its next run time. Dispatchers look for due rows, and workers do the running.",
        "The price is that everything now depends on that database, so it needs a copy that can take over.",
        "For a handful of jobs on one machine, I'd use plain cron, with an alarm that rings when a job hasn't run."
      ],
      real: { t: "Slack started with one server and one crontab as well. As the scripts grew, a problem on that machine could stop important features, so they rebuilt it.", u: "https://slack.engineering/executing-cron-scripts-reliably-at-scale/" } },

    { id: "find", short: "Find what's due", touch: ["db", "disp"],
      ask: "There are 10 million jobs, and on average about 1,200 are due each second. How do you find those?",
      opts: [
        { t: "Read the whole table every minute, and check each job", red: ["db", "disp"],
          go: ["disp>db:Give me every job", "db!x:Reads all 10 million rows, again", "disp!x:Still reading when the job is late"],
          fx: "This is fine for a few thousand jobs. With 10 million rows, reading them all once takes longer than the 5 seconds a job may be late, and most of the work goes into jobs that aren't due." },
        { t: "Set a timer in the database for each job", red: ["db"],
          go: ["db!:Keeps 10 million timers", "db!x:Too busy running timers"],
          fx: "Some databases can do this, and it feels neat. But then the machine that stores everything also runs all the timers. The database is the hardest part to grow, and this gives it more work." },
        { t: "Sort the jobs by next run time, and ask every second what's due", best: true,
          go: FIND.concat([{ m: "disp>q:Job 118 is due", c: "The dispatcher puts each due job into the queue." }]),
          fx: "With an index on the time, the database jumps straight to the due rows. It reads about 1,200 of them and ignores the rest of the 10 million." }
      ],
      beats: [
        "On average, only one job in eight thousand is due in any given second, so I can't afford to look at all the others.",
        "I'd put an index on the next run time, and have dispatchers ask every second for the rows that are due.",
        "A job then starts a second or two late. And every run moves its row in the index, so the table needs regular cleaning.",
        "If jobs had to start within milliseconds, I'd load the next minute's jobs into memory ahead of time."
      ],
      real: { t: "Dropbox's task system looks for due tasks every 2 seconds. It starts 95% of them within 5 seconds of their time.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } },

    { id: "claim", short: "Several dispatchers", touch: ["disp", "db"],
      ask: "You run three dispatchers, in case one dies. All three see that job 118 is due. How do you keep it from starting three times?",
      opts: [
        { t: "Let only one of them work, and keep the other two as spares", red: ["disp"],
          go: ["disp!:One works, two wait", "disp!x:The working one freezes for 30 seconds", "disp!:A spare takes over", "disp!x:The first one wakes up and carries on"],
          fx: "This is a sound design, and for most schedulers I'd choose it: even 3,300 starts per second is only seven batches of 500. But when the first one freezes and later wakes up, two are working without knowing it. So the rows need locks anyway, and with locks all three can work." },
        { t: "Let all three send it, and have the workers sort it out", red: ["q", "w"],
          go: [["disp>q:Job 118", "disp>q:Job 118"], "q>w:Job 118, three times", "w!x:Which of us has it?"],
          fx: "Now every job is in the queue three times. Workers can turn away a rare repeat, and they have to anyway. But here two out of every three messages are repeats, and each one costs a look in the database." },
        { t: "Let each one lock the rows it takes, and skip rows that are locked", best: true,
          go: ["disp>db:Lock 500 due rows for me", "db!:Gives dispatcher 1 rows 1 to 500", "disp>db:Lock 500 due rows for me, too", "db!:Skips those, gives rows 501 to 1,000"],
          fx: "A <b>lock</b> marks a row as taken. The first dispatcher locks 500 due rows. The second skips those and takes the next 500, without waiting. If one crashes, its locks vanish, and the others take its rows." }
      ],
      beats: [
        "One dispatcher is a single point of failure, and several will all see the same due rows.",
        "I'd let each one take a batch with SELECT ... FOR UPDATE SKIP LOCKED in Postgres. Locked rows are skipped instead of waited for, so three can work side by side.",
        "They all lean on one database, so that's the next thing to split. And a dispatcher that freezes in the middle of a batch keeps its rows locked, so the others skip them. So I'd have Postgres end any transaction that's idle for 5 seconds.",
        "For a few thousand jobs I'd run one dispatcher and a spare, because that's simpler to understand."
      ],
      real: { t: "Slack chose the simpler way. One pod does all the scheduling and others stand by, because keeping several in step seemed more trouble than it was worth.", u: "https://slack.engineering/executing-cron-scripts-reliably-at-scale/" } },

    { id: "name", short: "Start a run safely", touch: ["db"],
      ask: "A dispatcher has to put job 118 into the queue and move it on to tomorrow. It can die between the two. In which order do you do it?",
      opts: [
        { t: "Move the job to tomorrow first, then queue it", red: ["disp", "db"],
          go: ["disp>db:Job 118, next run Wednesday 9:00", "disp!x:Crashes before queueing", "q!x:Never hears about Tuesday"],
          fx: "Tuesday's run is gone. The table says \"next run: Wednesday\", so nothing even looks wrong. And we were told that skipping is the worse mistake." },
        { t: "Queue it first, then move the job to tomorrow", red: ["q", "db"],
          go: ["disp>q:Run 118, Tuesday 9:00", "disp>db:Job 118, next run Wednesday 9:00", "q!x:Restarts and is empty", "db!x:Knows nothing about Tuesday"],
          fx: "This is better: a crash in between only queues it twice, and both copies carry the same date. But once the job has moved on, that message is the only trace of Tuesday's run. If the queue loses it, nothing knows that a run is missing." },
        { t: "Save the run and the next date together, then queue the run", best: true,
          go: NAME.concat([{ m: "disp>q:Run 118, Tuesday 9:00", c: "Only then does it put the run into the queue." }]),
          fx: "Both changes are saved, or neither is. The run's row also says when to look at it again: in a minute. If no worker has claimed it by then, because the dispatcher died or the queue lost it, it's queued again. If it ends up in there twice, only one worker can claim the row." }
      ],
      beats: [
        "The database and the queue can't be changed in one step, so a crash between them has to leave a trace.",
        "I'd save a row for the run and move the job to its next date in one transaction, then queue the run from that row. Its name, the job plus the time it was meant for, is unique. A worker claims the row before it starts, and a run that nobody has claimed after a minute is queued again.",
        "The price is one more row for each run, 100 million a day. So I'd split that table by day, and drop the oldest day in one step.",
        "If a job only refreshes a cache, I'd queue it directly, because a miss or a repeat costs nothing."
      ],
      real: { t: "Google's cron service works in a similar way. It writes down the start of each launch before doing it, and names every launch by its scheduled time.", u: "https://cacm.acm.org/?p=70273" } },

    { id: "alive", short: "Slow or dead?", touch: ["w", "db"],
      ask: "A worker began a job that takes an hour, 20 minutes ago, and you've heard nothing since. Is it dead?",
      opts: [
        { t: "Give every job 10 minutes, then start it again", red: ["w"],
          go: ["q>w:Start the one-hour job", "w!:10 minutes are over", "q>w:Start the one-hour job again", "w!x:Soon six copies run at once"],
          fx: "Most jobs take seconds, so it looks fine at first. But the one-hour job is started again every 10 minutes, until six copies run side by side." },
        { t: "Hold a database lock for as long as the job runs", red: ["db", "w"],
          go: ["w>db:Lock run 118 while I work on it", "db!x:Restarts, and all locks are gone", "disp>db:Which runs have nobody?", "db>disp:12,000 running jobs look dead"],
          fx: "It's clever, and good for a few long jobs: when a worker dies, its lock disappears. But the locks live in the database's memory. After a restart of five seconds they're all gone, and 12,000 runs that are still working look dead. A deadline saved in a row survives a restart." },
        { t: "The worker reports every 10 seconds. After 40 quiet seconds, the run is due again", best: true,
          go: ALIVE.slice(0, 6),
          fx: "A crash is noticed within 40 seconds, whether the job takes a minute or an hour. A run that has gone quiet simply looks like a due job, so the dispatchers find it the usual way." }
      ],
      beats: [
        "From outside, a slow worker and a dead one look the same, so the worker has to tell me.",
        "I'd have it send a heartbeat every 10 seconds, a small \"still working\" write that moves the run's deadline forward. After 40 quiet seconds, another worker gets the run.",
        "12,000 running jobs make 1,200 of those writes a second. A worker that's only cut off stops itself after three failed heartbeats, before the 40 seconds are over. One that froze can't, so each write carries the try number, and the database refuses an old one.",
        "If every job took only a few seconds, one fixed timeout of a minute would do."
      ],
      real: { t: "At Dropbox a worker also stops itself after three failed heartbeats. The timeout is longer than that, so the old copy is gone before a new one starts.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } },

    { id: "twice", short: "Done, but not reported",
      ask: "The worker sends all the invoices, then dies before it can report \"done\". The run goes to another worker. What happens to the customers?",
      opts: [
        { t: "Promise the teams that every run happens exactly once", red: ["w", "bill"],
          go: ["w>bill:Send 1,000 invoices", "w!x:Dies before it can report done", "q>w:Run 118 once more", "bill!x:Sends another 1,000 invoices"],
          fx: "Nobody can keep that promise. The work was done, but from the scheduler's side it looks the same as not done. Teams would believe you, and everything would be sent twice." },
        { t: "Don't run it again, and alert a person", red: ["w", "db"],
          go: ["w!x:Dies before it can report done", "db!:Nothing heard for 40 seconds", "db!x:The run waits for a person"],
          fx: "Then there are no doubles, and for a mass text message that's what I'd do. But most runs that go quiet really did stop halfway. A person would have to check each one, and we were told that skipping is worse." },
        { t: "Run it again under the same name, so the job can see it's a repeat", best: true,
          go: [{ m: "q>w:Run 118, Tuesday 9:00", c: "Another worker takes the run." }, { m: "w>bill:Send invoices for run 118, Tuesday 9:00", c: "It calls billing with the same name." }, { m: "bill!:All of these are already sent", c: "Billing finds the name, and sends nothing." }, { m: "w>db:Run 118 is done", c: "The worker marks the run as done." }],
          fx: "The billing service stores the run's name next to each invoice. It finds the name, sends nothing, and answers \"done\". After five failed tries, a run is set aside for a person." }
      ],
      beats: [
        "A crash at the wrong moment makes a repeat unavoidable, so a repeat has to be harmless.",
        "I'd pass the run's name with every call, as an idempotency key. The job saves it with its result under a unique key, so a repeat is refused, even if both copies run at once. I'd try five times, waiting longer each time, then set the run aside.",
        "The price is that every team has to write its jobs that way. So I'd give them a small library, and a test that runs each job twice at the same time.",
        "If a job can't be undone or checked, I'd let its team choose \"skip it when you're not sure\"."
      ],
      real: { t: "Google's cron service leans the other way. It would rather skip a launch than risk doing it twice, because a double can be hard or impossible to undo.", u: "https://cacm.acm.org/?p=70273" } },

    { id: "midnight", short: "Survive midnight",
      ask: "2 million jobs are set for 00:00, because that's what people type. What do you do at midnight?",
      opts: [
        { t: "Add workers until they can all start at once", red: ["w", "bill"],
          go: ["disp>q:All 2 million runs", "q>w:400,000 runs a second", "w>bill:400,000 calls a second", "bill!x:Billing falls over"],
          fx: "That needs room for 2 million runs at once, when an average moment has 12,000. And even if your machines can cope, the services that those jobs call can't, because they all get hit in the same 5 seconds." },
        { t: "Put them all in one queue and work through it", red: ["q"],
          go: ["disp>q:2 million runs", "disp>q:The payment run", "q!x:10 minutes of reports come first"],
          fx: "At 3,300 a second this takes ten minutes, which is fine for a report. But the payment run, which does have to start at midnight, is somewhere in the middle of the line." },
        { t: "Ask how exact each job must be, and spread out the rest", best: true,
          go: MIDNIGHT,
          fx: "Most people type midnight and mean \"some time tonight\". Each of those runs gets a fixed moment somewhere within a ten-minute window. The few exact ones have their own queue and their own workers, so they start on time." }
      ],
      beats: [
        "Most jobs at midnight don't need midnight. It's just the first time that comes to mind.",
        "I'd give every job a time window unless it says \"exact\": ten minutes for a daily job, less than a minute for one that runs every minute. Its place in the window is calculated from its ID, so it's the same every night. Exact jobs get their own queue and workers.",
        "\"On time\" now means within 5 seconds of a job's place in its window, so I'd agree on that with you first. And teams will mark everything as exact, so exact runs need a limit per team.",
        "With a few thousand jobs, I'd skip the window and just add some workers."
      ],
      real: { t: "Google added a question mark to its crontab format. It means 'any value is fine', and the system picks one from the job's own settings, which spreads the load.", u: "https://cacm.acm.org/?p=70273" } },

    { id: "fair", short: "One greedy team", touch: ["disp", "db", "qe", "qf"],
      ask: "A team's script registers 500,000 jobs by mistake, and each one runs every minute. What happens to everyone else?",
      opts: [
        { t: "First come, first served", red: ["qf", "w"],
          go: ["disp>qf:500,000 runs from one script", "disp>qf:Another team's report", "qf!x:The line never gets shorter"],
          fx: "That's fair in a shop, but not here. The script alone causes 8,300 starts per second, and we planned for 3,300 at midnight. The line never stops growing, and everyone else stands in it." },
        { t: "Let teams mark their urgent jobs", red: ["qe", "qf"],
          go: ["disp>qe:500,000 runs marked urgent", "qe!x:Now this queue is full, too"],
          fx: "It helps until the greedy script marks its jobs as urgent too. And it does nothing for all the normal jobs that are stuck behind it." },
        { t: "Give every team its own line, and a limit on what may run at once", best: true,
          go: ["disp!:Takes a few from each team in turn", "disp>qf:500 of the 500,000 runs", "disp>qf:Another team's report", "qf>w:Another team's report"],
          fx: "The dispatchers go around the teams and take a few runs from each. The script's own line gets long, and nobody else notices. The limit also protects the service that the script calls." }
      ],
      beats: [
        "The workers are shared, so without a rule the loudest team gets all of them.",
        "I'd have the dispatchers take turns between teams, and give each team a limit on runs in progress. That needs an index on team and time, or the first 500 due rows are all from the loudest team. The rest stays in the database as \"due\", and doesn't fill the queues.",
        "Workers may sit idle while one team waits at its limit, so I'd let the limits stretch when there's room.",
        "With a single team and one kind of job, I'd keep one line."
      ],
      real: { t: "Dropbox keeps its task types apart. Each has its own queue and its own workers, and a limit on how much it may schedule.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "gap", t: "The scheduler was down from 2:00 to 4:00", red: ["disp", "db"],
      go: [{ m: "disp!x:Down since 2:00", c: "All dispatchers stop at 2:00." },
        { m: "db!:8 million runs have been missed", c: "For two hours, runs become due and nobody starts them." },
        { m: "disp>db:Which jobs are due by now?", c: "At 4:00 the dispatchers are back, and ask." },
        { m: "db>disp:Each overdue job, listed once", c: "Each job appears once, however many runs it has missed." },
        { m: "disp>qf:Catch up at a steady speed", c: "The catch-up goes through the flexible queue." }],
      ask: "It's 4:00, and everything from the last two hours is due. Do you run it all?",
      a: ["<b>Not blindly.</b> The table holds one next run time for each job, so a job that runs every minute comes up once, with 120 runs to make up. Nobody wants 120 cache refreshes. So each job says what it wants: run once to catch up (the normal setting), run every missed one, or skip.",
        "<b>Go slowly.</b> 8 million runs at once would flood the workers and the services they call. So the catch-up goes through the flexible queue at a steady speed, and new runs keep their normal place.",
        "<b>Keep the old names.</b> Each late run carries the name of the time it was meant for. So the 3:00 report still covers the hours up to 3:00, not up to 4:00."],
      line: "Each job chooses how it catches up. It doesn't just happen to it." },
    { id: "clocks", t: "The clocks go forward tonight, and 2:30 doesn't exist", red: ["db", "disp"],
      go: [{ m: "db!:Job 77 runs every night at 2:30", c: "Job 77 is set for 2:30." },
        { m: "db!x:After 1:59 comes 3:00", c: "Tonight the clock jumps over the whole hour." },
        { m: "disp>db:Job 77, next run at 3:00", c: "The dispatcher moves tonight's run to 3:00." }],
      ask: "Job 77 runs every night at 2:30. When does it run tonight? And in autumn, when 2:30 happens twice?",
      a: ["<b>Store what the person asked for:</b> \"every day at 2:30, Berlin time\". If you only store a fixed world time (UTC), the job is an hour off for half the year.",
        "<b>Work out one next run at a time,</b> in that time zone. In spring 2:30 is missing, so I'd run it at 3:00. In autumn I'd run it only the first time.",
        "<b>Name runs by world time,</b> not by the local clock. \"Every night\" means once, so after the first 2:30 the next date is tomorrow. But a job that runs every 15 minutes needs its runs in the repeated hour too. With local times as names, four of them would be refused as repeats."],
      line: "Store the rule and the time zone, and work out the next moment fresh each time." },
    { id: "poison", t: "One job crashes every worker that picks it up", red: ["w"],
      go: [{ m: "qf>w:Job 555, try number 1", c: "A worker takes job 555." },
        { m: "w!x:Out of memory, the worker dies", c: "The job takes the whole worker down." },
        { m: "db!:555 has been quiet for 40 seconds", c: "The database notices the silence." },
        { m: "disp>qf:Job 555 again, as try 2", c: "A dispatcher queues it again." },
        { m: "qf>w:Job 555, try number 2", c: "The next worker takes it." },
        { m: "w!x:Out of memory again", c: "And dies in the same way." }],
      ask: "Job 555 eats all the memory and takes the whole worker down with it. What stops it from killing the workers one by one?",
      a: ["<b>Count the try before the job starts,</b> not after it fails. A worker that has died can't count anything.",
        "<b>Stop after five.</b> The next worker that gets the run doesn't start it. It sets the run aside with its last log lines, and the team gets a message. Tomorrow's run still happens, but a job that fails every day gets paused.",
        "<b>Wall it in.</b> Give each job its own process with a memory limit. Then it kills only itself, and not the 20 jobs running next to it."],
      line: "A job may kill itself, but never its neighbours." },
    { id: "failover", t: "The database switches to a copy that's 2 seconds behind", red: ["db", "disp"],
      go: [{ m: "db!x:The main copy is gone", c: "The main database fails." },
        { m: "db!:The new copy is 2 seconds behind", c: "A second copy takes over. This is called a <b>failover</b>. It lacks the last 2 seconds." },
        { m: "disp>db:Which jobs are due by now?", c: "The dispatchers ask as usual." },
        { m: "db>disp:Some that already started", c: "The new copy doesn't know that these have started." },
        { m: "disp>qe:The same runs, same names", c: "So they're queued again, under the same names." }],
      ask: "Some runs were started in those 2 seconds, but the new copy doesn't know about them. What now?",
      a: ["<b>They start again.</b> Those jobs look as if they're still due. The run has the same name as before, so a job that checks the name does no harm.",
        "<b>Late reports must work.</b> Busy workers report \"done\" for a run that the database has never heard of. That report should create the row again, not fail. If the switch took longer than 30 seconds, long runs have stopped themselves by then, and they start again.",
        "<b>A saved job that vanishes is worse.</b> The API said \"saved\", and now nothing will ever start it. So saving, changing or cancelling a job waits until a second copy has it. Postgres lets me choose that for each transaction, so heartbeats don't have to wait."],
      line: "A forgotten start gets repeated. A forgotten job doesn't, so saving one waits for the second copy." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "celery", q: "Why not just use Celery beat?",
      weak: "Celery doesn't scale.",
      strong: "For a few hundred jobs I would. Celery beat is one process that holds the schedule. Run two of them and every job starts twice. Run none and nothing starts. Here teams add jobs through an API, there are 10 million of them, and every run needs a record. So I'd keep the schedule in Postgres and write the dispatcher myself. Celery workers can still do the running, with Celery's own retries switched off, because two systems that both retry can start a run twice." },
    { id: "watch", q: "Everything looks green. How do you know that no job is being missed?",
      weak: "We'd see errors in the logs.",
      strong: "A run that never starts writes no error. So I'd watch the oldest due job that hasn't started, and how late runs start, compared with our 5 seconds. I'd also run a small test job every minute that reports to a separate system. If that system hears nothing for three minutes, it wakes somebody up. This is often called a <b>dead man's switch</b>. And teams can say \"tell me if this isn't done by 7:00\", because only they know when late is too late." },
    { id: "broker", q: "Redis restarts, and both queues are empty. Which runs did you lose?",
      weak: "None. Redis saves to disk.",
      strong: "None, because the queue only holds copies. Every unfinished run has a row with a time when someone has to look at it again. Saving the run sets that time to one minute ahead. A worker that claims it makes it 40 seconds, each heartbeat moves it on, and \"done\" clears it. So lost runs are queued again about a minute later. They start late, but none is skipped. If the queue was only slow, a run is in it twice, and the second worker sees that the row is taken and drops its copy. Dispatchers also stop filling a queue that's already long, or those copies would pile up.",
      real: { t: "Dropbox's task system has a similar safety net. A task that shows no change by its next trigger time gets picked up again.", u: "https://dropbox.tech/infrastructure/asynchronous-task-scheduling-at-dropbox" } },
    { id: "overlap", q: "A job runs every five minutes, and today one run takes twelve. What happens to the next one?",
      weak: "It starts. It's a separate run with its own name.",
      strong: "Nothing so far would stop it, because the names differ. Then two runs of the same job work on the same data at once. So each job says whether its runs may overlap, and I'd make \"no\" the normal setting. When the next time comes, the run is saved as usual, but it's only queued once the one before has finished. If several are waiting, the job's catch-up choice decides, as after an outage: one run, all of them, or none. Its team also gets a message that the job no longer fits into its five minutes.",
      real: { t: "Slack keeps a row for every run, and looks for one that's still active before it starts the next.", u: "https://slack.engineering/executing-cron-scripts-reliably-at-scale/" } },
    { id: "stuck", q: "A worker keeps saying \"still working\", but the job has been stuck for six hours. Who notices?",
      weak: "The heartbeat would stop.",
      strong: "It wouldn't. The heartbeat proves that the worker is alive, not that the job is getting anywhere. So every job also has a longest run time, which its team sets when it registers the job. When that's over, the worker kills the job's process, and that counts as a failed try. I turned down a fixed timeout earlier, but that was for spotting dead workers. This one answers a different question. A dead worker is still noticed after 40 seconds, and a stuck job can't hold a worker forever or block the runs behind it." },
    { id: "cancel", q: "Someone cancels a job one second before it's due. Does it run?",
      weak: "No. We delete the row.",
      strong: "It might. The run may already be in the queue. So the worker checks the job once more before it starts, and drops a cancelled one. If it's already running, the worker hears \"stop\" the next time it reports, and the job has to cooperate. What I can't do is take back an invoice that was sent. So the API should say which of the three happened: cancelled, stopping, or too late." },
    { id: "exact", q: "A team needs its job to start within 10 milliseconds. Can you do that?",
      weak: "Yes. We ask the database every 10 milliseconds.",
      strong: "Asking more often is load for nothing. I'd load the jobs that are due in the next minute into a worker's memory, and let a timer there start them. The claim still happens in the database, just earlier. If that worker dies, its jobs are due again after 40 quiet seconds, so they start that late. So I can promise 10 milliseconds nearly always, but not always, and I'd say that before I agree." },
    { id: "split", q: "The table outgrows one database. How do you split it?",
      weak: "By time, so each database has one hour of the day.",
      strong: "Then every job that's due now sits on the same machine, and the others do nothing. I'd split by a <b>hash</b> of the job's ID (a number calculated from it), so due jobs are spread evenly. Each dispatcher looks after a few of the parts. A job's runs live next to the job, so saving a run and moving the date is still one transaction. Each part gets its share of a team's limit. Listing all of a team's jobs then means asking every part, which is fine for a page that few people open." },
    { id: "chain", q: "Job B may only start when job A is done. How do you add that?",
      weak: "Schedule B an hour after A.",
      strong: "That breaks the first time A takes longer than an hour. When A's run is marked as done, the same transaction creates B's run, so B can't be forgotten. If A is set aside, B is marked as blocked and its team is told. Once people want branches, joins and restarts from the middle, that's a <b>workflow engine</b> such as Airflow or Temporal. I'd use one of those instead of growing my own." },
    { id: "release", q: "You release new worker code every day, and some jobs run for an hour. What happens to them?",
      weak: "They start again on the new version.",
      strong: "That throws away up to an hour of work every day. On a release, a worker stops taking new runs and finishes the ones it has. Most are done within a minute. Long ones get a signal, save how far they've got, and the next worker carries on from there. If a job can't do that, I'd keep the old workers for up to two hours before they're switched off." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer servers.",
      strong: "Two Postgres tables, jobs and runs, with an index on the next run time, and two copies of a small dispatcher that skip each other's locked rows. Celery workers do the running. From day one I'd keep the names of runs, the \"still working\" reports, and the test job that proves the scheduler is alive. Time zones too, because changing how times are stored later is painful. Fair shares, the time window and splitting the table can wait." }
  ],

  /* ---------- Questions people ask ---------- */
  faq: {
    watch: [
      ["What's the difference between a job and a run?", "A job is the rule: \"send invoices every day at 9:00\". A run is one time it happens: \"job 118, Tuesday 9:00\". One job has many runs."],
      ["Why is there a dispatcher and a worker? Couldn't one program do both?", "They have different jobs. A dispatcher only finds due runs and hands them on, which takes milliseconds. A worker does the work, which can take an hour. Kept apart, a slow job never delays finding the next one."],
      ["What is a lease?", "A claim that runs out. The worker owns the run for 40 seconds, and each heartbeat renews it. If the worker dies, nobody has to take the claim away: it simply ends."]
    ],
    clarify: [
      ["How many questions should I ask in a real interview?", "Usually four to six, in about five minutes. Ask those whose answer would change your drawing, and say why you're asking."],
      ["What if the interviewer says \"you decide\"?", "State an assumption and go on, for example: \"I'll assume that a skipped run is worse than a repeated one. Tell me if not.\""],
      ["Which question matters most here?", "Whether skipping or repeating is worse. It decides your promise, and with it how every failure is handled."]
    ],
    size: [
      ["Do I have to calculate this exactly?", "No. Round generously and say so. What counts is that you see which number is the problem: here the midnight peak, not the daily average."],
      ["What do I conclude from these numbers?", "Two things. The peak decides the design, so ask which jobs really need it. And the database takes several writes per run, so it's the part to watch."]
    ],
    decide: [
      ["What does SKIP LOCKED do?", "Normally, a query waits when another one has locked a row. With SKIP LOCKED it passes over that row and takes the next free one. So several dispatchers get different rows without waiting for each other."],
      ["Do I need a queue at all, if the runs are in the database?", "Not for safety: the database alone would do, and in a small system I'd leave the queue out. Here it hands runs to many workers without each of them asking the database."],
      ["Why can't the queue promise exactly once?", "Because the worker acts outside the queue and the database, for example by sending an e-mail. It can die after doing that and before saying so. Only the job itself can notice a repeat."]
    ],
    break: [
      ["Which failure should I mention first?", "A worker dying in the middle of a run. Say how it's noticed, who takes over, and why nothing is done twice."],
      ["What should I monitor?", "How late runs start, the oldest due run that hasn't started, and how many runs have been set aside."]
    ],
    mock: [
      ["How should I divide 45 minutes?", "Roughly 5 minutes for questions, 5 for numbers, 10 for the simple design, 20 for the hard parts, and 5 for failures and a summary. Here the hard parts are not losing a run, telling slow from dead, and midnight."],
      ["What's a good first sentence?", "For example: \"The two hard parts are that no run may be lost when something crashes, and that everybody picks midnight.\""]
    ],
    recall: [
      ["Which three ideas should I remember?", "Save each run under a unique name before you start it. Use heartbeats to tell slow from dead. Spread out whatever doesn't need to be exact."],
      ["Why do the cards come back?", "Recalling something after a break makes it stick longer than reading it again. Cards you know wait longer each time."]
    ]
  }
});
}
