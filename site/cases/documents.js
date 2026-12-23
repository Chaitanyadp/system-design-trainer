// Document extraction. The format is described in CLAUDE.md.
CASE({
  id: "documents",
  name: "Document extraction",
  prompt: "Design a service that reads invoices: small companies send photos and PDFs, and the right values end up in their bookkeeping program without anyone typing them in.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What do people send?", key: true,
      a: "Photos, scans and PDFs, with 300,000 invoices a day from 40,000 different suppliers. Most have one or two pages. Some files have 200 pages, with many invoices in them.",
      why: "With 40,000 layouts, you can't describe each one. And one file isn't always one invoice." },
    { q: "Which languages are the invoices in?", key: false,
      a: "English, German and French.",
      why: "It matters for your test examples. The design stays the same." },
    { q: "What has to come out?", key: true,
      a: "Nine values: whether it's an invoice or a credit note, the supplier, number, date, due date, tax, total, currency and bank account. And the lines of the table. Always in the same form.",
      why: "Another program books what you deliver. So the form is a promise, and an empty value must be allowed. With a credit note, the supplier pays something back." },
    { q: "What does a mistake cost?", key: true,
      a: "Money goes to the wrong place. Of the invoices that no person has seen, at most 5 in 1,000 may have a wrong amount or bank account.",
      why: "So the service has to know when it might be wrong. That's harder than reading." },
    { q: "Do we also pay the invoices?", key: false,
      a: "No, the bookkeeping program does that.",
      why: "Good to know where your part ends. It tells you who suffers from a wrong value." },
    { q: "How many people can check?", key: true,
      a: "30. Typing in a whole invoice takes them about a minute.",
      why: "That's enough for about 4 in 100 invoices on a normal day. The other 96 have to go through by themselves." },
    { q: "How fast does it have to be?", key: true,
      a: "Ten minutes is fine. Nobody waits at the screen. But at the end of the month, five times as many come in.",
      why: "So you can put work into a queue and take a second look. And you have to plan for the end of the month." },
    { q: "Which model should I use?", key: false,
      a: "Whichever you like. Prices change every few months.",
      why: "Say that you want to be able to switch. What's around the model decides whether the result can be trusted." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The people run out first, not the machines",
    intro: "Reading is cheap, and checking isn't. Move the third control from 96% to 90%, and watch the last number.",
    inputs: [
      { k: "docs", label: "Invoices a day", min: 10000, max: 3000000, step: 10000, val: 300000, f: v => N(v) },
      { k: "pages", label: "Pages in an invoice", min: 1, max: 10, step: 0.5, val: 1.5, f: v => String(v) },
      { k: "auto", label: "Go through without a person", min: 80, max: 99, step: 1, val: 96, f: v => v + "%" },
      { k: "sec", label: "Time a person needs for one", min: 10, max: 300, step: 10, val: 60, f: v => v + " seconds" }
    ],
    // Busiest moment: five times the day's average at the end of the month, and three times that in the busiest hour. A person checks for seven hours a day.
    out: [
      { f: v => ABOUT(v.docs * v.pages / 86400 * 15), t: "pages a second at the busiest moment" },
      { f: v => ABOUT(v.docs * (100 - v.auto) / 100), t: "invoices a day that need a person" },
      { f: v => N(Math.ceil(v.docs * (100 - v.auto) / 100 * v.sec / 3600 / 7 - 1e-9)), t: "people for that on a normal day, at 7 hours each" }
    ],
    say: v => { const left = v.docs * (100 - v.auto) / 100, p = Math.ceil(left * v.sec / 3600 / 7 - 1e-9);
      return `${N(v.docs)} invoices a day with ${v.pages === 1 ? "one page" : v.pages + " pages"} each are ${ABOUT(v.docs * v.pages)} pages. At the end of the month it's five times as many, and the busiest hour has three times the average. That's about ${ABOUT(v.docs * v.pages / 86400 * 15)} a second, and machines can do that. But if ${v.auto} of 100 go through by themselves, ${ABOUT(left)} a day still need a person. At ${v.sec} seconds each, that's ${p === 1 ? "one person" : N(p) + " people"} on a normal day${p > 6 ? ", and five times as many at the end of the month" : ""}. ${p > 6 ? "We have 30. So I'd design around the people: more has to go through by itself, or each check has to be quicker." : "So our 30 are enough, even at the end of the month."}`; },
    more: v => [
      `A model needs about 8 seconds for a page. So at the busiest moment, ${ABOUT(v.docs * v.pages / 86400 * 15 * 8)} calls are open at the same time. The provider has to allow that.`,
      `At example prices, a small model costs a tenth of a cent for a page, and a large one 1.2 cents. For all pages of a normal day, that's $${ABOUT(v.docs * v.pages * 0.001)} or $${ABOUT(v.docs * v.pages * 0.012)}.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "nadia", k: "caller", c: 0, r: 1, t: ["Nadia"], from: 0 },
    { id: "api", k: "service", c: 1, r: 1, t: ["Upload", "service"], from: 0 },
    { id: "files", k: "store", c: 1, r: 2.15, t: ["Original", "files"], from: 0 },
    { id: "reader", k: "worker", c: 3, r: 1, t: ["Readers"], from: 0 },
    { id: "book", k: "vendor", c: 5, r: 1, t: ["Bookkeeping", "program"], from: 0 },
    { id: "llm", k: "vendor", c: 3, r: 0, t: ["Vision", "model"], from: 1 },
    { id: "state", k: "store", c: 2, r: 2.15, t: ["Steps and", "results"], from: 3 },
    { id: "q", k: "queue", c: 2, r: 1, t: ["Steps", "to do"], from: 3 },
    { id: "check", k: "service", c: 4, r: 1, t: ["Checks"], from: 5 },
    { id: "known", k: "store", c: 4, r: 2.15, t: ["Known", "suppliers"], from: 5 },
    { id: "big", k: "vendor", c: 4, r: 0, t: ["Larger", "model"], from: 6 },
    { id: "tom", k: "caller", c: 5, r: 2.15, t: ["Tom"], from: 7 }
  ],
  edges: [
    ["nadia", "api"], ["api", "files"], ["api", "reader", { to: 2 }], ["reader", "book", { to: 4 }],
    ["reader", "llm"], ["api", "state", { r: "hvh" }], ["state", "q"], ["q", "reader"], ["reader", "state", { r: "hvh" }],
    ["reader", "check"], ["check", "book"], ["check", "known"],
    ["reader", "big", { r: "hvh" }], ["check", "tom", { r: "hvh" }],
    ["files", "reader", { r: "under", my: 336, from: 3 }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    nadia: { job: "Runs a bakery. She takes a photo of an invoice from Huber Flour: number 2231, $1,284.50." },
    api: { job: "Takes the file, saves it, and notes what has to be done with it. Nadia can put her phone away after a second.",
      gone: "Nobody can send anything. What's already here goes on.", hurts: ["nadia"] },
    files: { job: "Every file, exactly as it came in. The readers get the pages from here, so the queue never has to carry a file. If a value is ever doubted, this is the proof.",
      gone: "New photos can't be taken in, and the readers have nothing to read.", hurts: ["api", "reader"] },
    state: { job: "One row for each step: which file, which page, done or not, and the result with the version of the model that read it. A row that stays open for too long sets off an alarm.",
      gone: "Nobody knows what's done. New files can't be taken in.", hurts: ["api", "q"] },
    q: { job: "Holds the steps that can be done now. It's filled from the saved rows, so it can be rebuilt at any time.",
      gone: "Work stands still. When the queue is back, all open steps are put in again.", hurts: ["reader"] },
    reader: { job: "Take one step at a time: find where an invoice begins, or read one page. Each step is saved before the next one starts.",
      gone: "The queue grows. After two minutes without a sign of life, a step goes to another reader.", hurts: ["check"] },
    llm: { job: "Looks at the picture of a page and fills in the form. Small, quick and cheap, and right for 90 of 100 invoices.",
      gone: "The larger model takes over what can't wait. It costs twelve times as much.", hurts: ["reader"] },
    big: { job: "Reads again what didn't pass the checks. It gets the page and a note on what doesn't fit.",
      gone: "Those invoices wait, or go to people.", hurts: ["tom"] },
    check: { job: "Tests what has to be true: the lines add up, the tax fits, the bank account is the known one, and the value really stands on the page.",
      gone: "Nobody can tell the good from the bad. So nothing is delivered until it's back.", hurts: ["book"] },
    known: { job: "What we know about each supplier: name, phone number, bank account, usual tax, and the invoices we've already delivered. For a new customer, we copy suppliers and earlier invoices from the bookkeeping program.",
      gone: "New accounts and double invoices can't be noticed, and 30 people can't look at 300,000 a day. So nothing is delivered until it's back.", hurts: ["check"] },
    tom: { job: "One of 30 people. He sees one doubtful value and the spot on the page where it should be." },
    book: { job: "Belongs to Nadia's company, not to us. It books and pays what we deliver." }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "A template for every supplier", step: 0, on: ["nadia", "api", "files", "reader", "book"],
      go: ["nadia>api:a photo of 2231", "api>files:the photo", "api>reader:Huber: total, bottom right", "reader!x:finds a phone number there"],
      say: "Nadia sends a photo of an invoice from Huber Flour. The reader has a template for Huber: the total is at the bottom right. But Huber has a new design. Now there's a phone number.",
      m: ["Templates to look after", "40,000"] },
    { t: "A model that sees the page", step: 1, on: ["llm"],
      go: ["api>reader:the photo", "reader>llm:the page, and an empty form", "llm>reader:the filled form"],
      say: "Now a model looks at the page the way a person does. It knows what an invoice looks like, so it finds the total wherever it is. The same form works for all suppliers.",
      m: ["Templates to look after", "0"] },
    { t: "It may leave something empty", step: 2, on: [],
      go: ["reader>llm:nine values, with places", "llm>reader:number 2231, top left", "llm>reader:due date: not on the page"],
      say: "For each value the model also says where on the page it stands. And it may say 'not on the page'. Huber's invoice has no due date, so that one stays empty.",
      m: ["Values it had to make up", "0"] },
    { t: "One step at a time", on: ["state", "q"],
      go: ["nadia>api:a photo of 2231", "api>files:the photo", "api>state:new photo: to read", "api>nadia:received", "state>q:read page 1", "q>reader:read page 1", "files>reader:the photo", "reader>state:page 1: done"],
      say: "The photo is saved, and then a row that says what's still to do. Only then does Nadia see 'received'. The queue is filled from those rows. If a reader dies, another one repeats only the step that was open.",
      m: ["Repeated after a crash", "1 step"] },
    { t: "37 invoices in one file", on: [],
      go: ["q>reader:find the invoices", "files>reader:all 200 pages", "reader>llm:where does one begin?", "llm>reader:37 invoices", "reader>state:37 invoices, 200 steps"],
      say: "An accountant sends one PDF with 200 pages. First, small pictures of the pages show where each invoice begins. Then all 37 are read side by side, and the pages of each one in order.",
      m: ["Invoices in this file", "37"] },
    { t: "It has to add up", on: ["check", "known"],
      go: ["reader>check:total: $1,079.41", "check!:lines: $1,079.41", "check!x:and where's the tax?"],
      say: "The model took the wrong line: $1,079.41 is the sum before tax. It read the number perfectly, and it was quite sure. But the tax is missing, so the check stops it.",
      m: ["Stopped by the checks", "97 of 100 mistakes"] },
    { t: "A second, better look", on: ["big"],
      go: ["check>reader:the total lacks the tax", "reader>big:page 1, and what's wrong", "big>reader:$1,284.50, bottom left", "reader>check:total: $1,284.50", "check!:it adds up"],
      say: "Only now the larger model gets the page, with a note on what doesn't fit. It finds $1,284.50. That's the sum of the lines plus 19% tax, so the invoice passes.",
      m: ["Pages for the larger model", "15 of 100"] },
    { t: "Tom looks at one number", on: ["tom"],
      go: ["check>tom:is this a 4 or a 9?", "tom>check:a 4", "check!:checks run once more"],
      say: "Another photo has a coffee stain on the invoice number, and both models failed. With a total, the sums would show which digit fits. Here there's no sum, so Tom gets to see that spot. He presses 4, and the next question comes.",
      m: ["Time that Tom needs", "10 seconds"] },
    { t: "Delivered once", on: [],
      go: ["check>known:add 2231, if it's new", "known>check:new, account is known", "check>book:2231, all values", "book>check:got it"],
      say: "Before 2231 is sent, it's written on a list where each invoice fits only once. It's new, and the bank account is the one we know. With two reads of eight seconds each and a little waiting, it's in Nadia's books within a minute.",
      m: ["Without a person", "960 of 1,000"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "read", short: "From picture to values",
      ask: "An invoice arrives as a photo. How do you get the total out of it?",
      opts: [
        { t: "A template for each supplier, with the place of each value", red: ["reader"],
          go: ["api>reader:Huber: total, bottom right", "reader!x:a phone number"],
          fx: "Exact, cheap, and never makes anything up. For five layouts that never change, I'd do it. But here there are 40,000 suppliers. Each new design breaks one template, and photos are crooked." },
        { t: "Turn the page into text, then search it with rules", red: ["reader"],
          go: ["api>reader:the photo", "reader!:finds 'total' three times", "reader!x:which one is it?"],
          fx: "Reading the letters works well today. But as plain text, the page loses its layout. 'Total' stands there three times, and the columns of the table run into each other. So you write rules for each layout again. With a language model instead of rules, it works much better. But that model never sees the page, so a digit that the first step misread stays wrong." },
        { t: "A model that sees the page and fills in a form", best: true,
          go: ["api>reader:the photo", "reader>llm:the page, and an empty form", "llm>reader:the filled form"],
          fx: "The model sees the picture, so it knows that a number stands next to 'total' and below a line. If the PDF has real text inside, it gets that as well, so it doesn't have to guess any letters." }
      ],
      beats: [
        "The meaning of a number is in its place on the page, and every supplier has another layout.",
        "I'd give a vision model the picture of the page and one form for all suppliers. If the PDF contains text, that goes in, too.",
        "It costs more than a template. And it can be wrong in a new way: the value looks fine, but it's from the wrong line. So I can't use anything without checking it.",
        "For a handful of layouts that never change, such as a tax form, I'd use templates."
      ],
      real: { t: "Uber reads invoices from thousands of suppliers in more than 25 languages. Rules for each new layout didn't scale there. Now the page is turned into text first, and a language model finds the values in it. So the second option works, too, once a model replaces the rules.", u: "https://www.uber.com/us/en/blog/advancing-invoice-document-processing-using-genai/" } },

    { id: "form", short: "Allow an empty value", touch: ["reader", "llm"],
      ask: "Huber's invoice has no due date. Your form has a field for it. What should the model do?",
      opts: [
        { t: "Fill in every field, because the next program needs all nine", red: ["llm", "book"],
          go: ["reader>llm:all nine are required", "llm>reader:due date: 14 June", "reader>book:nine values", "book!x:who said 14 June?"],
          fx: "Then the form is always complete, and the next program never complains. But the model has to write something. So it takes the invoice date and adds 30 days, because that's what most invoices say." },
        { t: "Let it describe the invoice in its own words", red: ["reader"],
          go: ["reader>llm:what does it say?", "llm>reader:The total comes to...", "reader!x:every answer is different"],
          fx: "It won't have to invent anything. But each answer looks different, and you need rules or a second model to turn the text into fields. That's where you started." },
        { t: "A fixed form, where every value has a place or is 'not on the page'", best: true,
          go: ["reader>llm:nine values, with places", "llm>reader:number 2231, top left", "llm>reader:due date: not on the page"],
          fx: "The model can only answer in this form. For each value it adds where it stands. Code cuts that spot out of the picture, and a simple text reader reads it. If the two don't agree, the value doesn't count." }
      ],
      beats: [
        "If a field has to be filled, the model fills it, whether the page says so or not.",
        "So I'd force the form, but allow 'not on the page' for every value. And each value comes with its place, so that code and people can look there.",
        "The answers get longer, so each page costs more. And the bookkeeping program has to live with empty values, except for the invoice number and the total. Without those, a person looks.",
        "If the values were never printed on the page, such as 'is this urgent?', a place makes no sense. Then I'd ask for the reason instead."
      ] },

    { id: "flow", short: "Survive a crash",
      ask: "Between the photo and the books there are many steps, and each call to the model takes about eight seconds. How do you run them?",
      opts: [
        { t: "Right away, while Nadia waits for the upload", red: ["api", "nadia"],
          go: ["nadia>api:a photo of 2231", "api>reader:read it now", "nadia!x:the phone loses the network"],
          fx: "The simplest way, and she'd see the result at once. For one page it's even nice. But a file with 200 pages takes many minutes, and phones lose the network. And at the end of the month, everyone waits." },
        { t: "One background job for each file, from start to end", red: ["reader"],
          go: ["api>reader:200 pages", "reader!:page 180", "reader!x:restart: page 1 again"],
          fx: "Much better, and for single photos I'd stop here. But after a crash at page 180, it starts at page 1, and you pay for all of them again. You could save each page. But one job still reads them one after the other, and 200 pages at 8 seconds are 27 minutes. We promised ten." },
        { t: "Small steps, and each result is saved before the next one", best: true,
          go: ["api>files:the photo", "api>state:new photo: to read", "api>nadia:received", "state>q:read page 1", "q>reader:read page 1", "files>reader:the photo", "reader>state:page 1: done", "state>q:check 2231"],
          fx: "Each page is a step with a row of its own. The file is saved first, then its row, and only then does Nadia see 'received'. If something fails before that, her phone sends the photo again. The queue is filled from the open rows. So no step gets lost, and a repeated one finds its result already there." }
      ],
      beats: [
        "The work is slow, costs money for every call, and will be interrupted.",
        "I'd cut it into steps: split the file, read a page, put it together, check, deliver. Each one saves its result in Postgres, and the queue is filled from the rows that are still open.",
        "That's a lot of small rows. And a step can run twice, if a reader was only slow. So each result is saved under the file, the page, the step and the model's version, and the second one changes nothing.",
        "For photos with one page, I'd use one background job for everything."
      ] },

    { id: "long", short: "200 pages, 37 invoices", touch: ["reader", "state"],
      ask: "An accountant sends one PDF with 200 pages. It holds 37 invoices, and some tables go on for three pages. How do you read it?",
      opts: [
        { t: "All 200 pages in one call", red: ["llm", "reader"],
          go: ["reader>llm:200 pages", "llm!:about 300,000 tokens", "llm>reader:35 invoices", "reader!x:two are missing"],
          fx: "Large models take that much, and nothing is torn apart. But the answer has thousands of values. The longer it gets, the more often something in the middle is left out. And one bad call means all 200 again." },
        { t: "Each page on its own", red: ["reader"],
          go: ["reader>llm:page 14", "llm>reader:20 lines, no column names", "reader!x:whose lines are these?"],
          fx: "Quick, because all pages can run at the same time. For invoices with one page it's right. But page 14 is the middle of a table. The column names are on page 13, and the total is on page 15. If you send the page before along, page 14 is fine, but page 15 still has no column names." },
        { t: "First find where each one begins, then read page by page with a note", best: true,
          go: ["reader>llm:where does one begin?", "llm>reader:37 invoices", "reader>llm:page 14, note from page 13", "llm>reader:20 more lines", "reader>state:page 14, and its note"],
          fx: "The first step only looks at small pictures of all pages, and says where a new invoice starts. Then the 37 run side by side. Inside one, each page gets a note: the columns, and the sum so far." }
      ],
      beats: [
        "A file isn't an invoice, and a page isn't one either.",
        "I'd first split the file into invoices. Then I'd read each one page by page, and hand on a short note with the column names and the sum so far.",
        "Now the pages of one invoice have to wait for each other. And if the split is wrong, everything after it is wrong. So I check that every invoice has exactly one number and one total.",
        "If no invoice had more than two pages, I'd send each one whole in a single call, and save myself the notes."
      ] },

    { id: "check", short: "Know when it's wrong",
      ask: "The model says that the total is $1,079.41. How do you find out whether that's true?",
      opts: [
        { t: "Ask the model how sure it is", red: ["llm", "book"],
          go: ["reader>llm:how sure are you?", "llm>reader:95%", "reader>book:total: $1,079.41", "book!x:pays too little"],
          fx: "As one signal it's useful, if you've compared it with thousands of checked invoices. But here the model has read the number perfectly. It just took the line before tax. So it's just as sure as when it's right." },
        { t: "Have it read twice, and compare", red: ["reader", "llm"],
          go: ["reader>llm:read page 1", "llm>reader:$1,079.41", "reader>llm:read it again", "llm>reader:$1,079.41", "reader!x:the same wrong line"],
          fx: "That finds slips, and I'd use it for values that nothing else can test. But it doubles the price. Two looks often fall into the same trap. And if they differ, you still don't know which one is right." },
        { t: "Test what has to be true for every invoice", best: true,
          go: ["reader>check:total: $1,079.41", "check!:lines: $1,079.41", "check!x:and where's the tax?", "check>known:Huber's account?", "known>check:it's the same one"],
          fx: "The lines and the printed tax must add up to the total, give or take two cents. A bank account has check digits, worked out from the other digits, so a wrong one shows. And we know Huber's. A credit note adds up as well, but there the money comes back, so code also looks for that word. It's plain code, so it doesn't share the model's mistakes." }
      ],
      beats: [
        "A model that picks the wrong line is just as sure of itself. So I need a test that doesn't depend on it.",
        "Invoices have a lot of built-in tests: lines, tax and total have to fit, and the bank account has check digits. I'd write those as plain code, and compare the rest with what we know about the supplier.",
        "Some correct invoices fail, for example because of a discount in small print. And for the invoice number there's nothing to add up. There I only know that it stands on the page.",
        "For documents without such rules, such as letters, I'd have them read twice."
      ] },

    { id: "cheap", short: "Two sizes of model",
      ask: "Out of 1,000 invoices, the small model gets 900 right. The larger one is better, but costs twelve times as much. Which one reads what?",
      opts: [
        { t: "The larger one reads everything", red: ["reader"],
          go: ["reader>llm:450,000 pages a day", "reader!x:$5,400 a day"],
          fx: "The simplest design, and with 1,000 invoices a day I'd do it, because then it's $18. Here it's $5,400 a day at our example prices. And nine out of ten invoices would have been right with the small one as well." },
        { t: "The small one reads everything. People do the rest", red: ["check", "book"],
          go: ["reader>check:1,000 invoices", "check!:147 don't pass", "check!x:month's end: 88 people"],
          fx: "The cheapest calls you can get. But 147 of 1,000 don't pass the checks. That's 44,000 a day. Even if a person needs only ten seconds for each, the end of the month takes 88 people, and you have 30. And a page of the larger model is cheaper than ten seconds of a person." },
        { t: "The small one first. The larger one only gets what fails a check", best: true,
          go: ["reader>llm:page 1", "llm>reader:total: $1,079.41", "reader>check:total: $1,079.41", "check>reader:the total lacks the tax", "reader>big:page 1, and what's wrong", "big>reader:$1,284.50, bottom left"],
          fx: "The checks stop 97 of the 100 wrong invoices, and 50 right ones as well. So 853 of 1,000 pass at the first try, and the larger model gets the other 147, with a note on what's wrong. 107 of those pass now. So 40 are left for people, and a normal day costs about $1,200, not $5,400." }
      ],
      beats: [
        "Most invoices are easy, and the checks tell me which ones aren't.",
        "So the small model reads everything, and the larger one only gets the 147 of 1,000 that fail a check. It also hears what doesn't fit, so it knows where to look.",
        "Those invoices take twice as long, which is fine with ten minutes. And 3 of the small model's mistakes slip through the checks. With one from the second round, that's 4 in 1,000, and we may have 5.",
        "If the difference in price were small, I'd use the larger one for everything, and save myself the second path."
      ] },

    { id: "people", short: "What a person sees",
      ask: "40 of 1,000 invoices still fail. That's 12,000 a day, and 60,000 at the end of the month. What do your 30 people get to see?",
      opts: [
        { t: "The whole invoice, and they type it in", red: ["check"],
          go: ["check!:12,000 on a normal day", "check!:60,000 at month's end", "check!x:needs 143 people"],
          fx: "People know how to do that, and nothing is overlooked. On a normal day 29 people can do it, at a minute each. But at the end of the month you'd need 143, and you have 30." },
        { t: "Everything where the model is less than 90% sure", red: ["check"],
          go: ["check!:Monday: 9,000", "check!:after an update: 45,000", "check!x:the wrong ones aren't in it"],
          fx: "Easy to build, and it's what many start with. But the model decides how much work people have. After an update it can be five times as much. And the invoice with the wrong line isn't in there, because the model was sure of it." },
        { t: "Only the value that failed, next to its spot on the page", best: true,
          go: ["check>tom:is this a 4 or a 9?", "tom>check:a 4", "check!:checks run once more", "check>book:all values"],
          fx: "Tom sees a small part of the picture and one question. That takes ten seconds, not sixty. So a normal day needs 5 people, and the end of the month 24. Large amounts and new bank accounts come first. Then the checks run once more." }
      ],
      beats: [
        "People are the scarcest part, so I'd spend their time where it changes something.",
        "I'd show one doubtful value and its spot on the page, the most expensive ones first. Then all checks run again, because people make mistakes, too. If they still fail, someone reads the whole page, and lets it through or sends it back.",
        "Someone who presses yes a thousand times stops looking. So one in 50 questions is one where I know the answer, and I can see who's getting tired. And at night nobody checks, so these 40 wait until the morning, not ten minutes.",
        "If a mistake could hurt somebody, such as a dose on a prescription, two people would look, and neither would see the other's answer."
      ],
      real: { t: "At Uber, people check the values before an invoice is approved, in a view that shows the PDF next to them. So they look at more than Tom does. Handling an invoice takes 70% less time on average than before, and costs 25 to 30% less.", u: "https://www.uber.com/us/en/blog/advancing-invoice-document-processing-using-genai/" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "month", t: "It's the last day of the month, and the queue is three hours long", red: ["q", "llm"],
      go: ["state>q:five times as many", "reader>llm:630 calls at once", "llm!x:too many, slow down", "q!x:the oldest waits 3 hours"],
      ask: "Your readers have time, but the provider doesn't allow more calls. You promised ten minutes. What do you do?",
      a: ["More readers don't help, because the limit is at the provider. So the readers slow down together, and don't keep trying. Nothing is lost, because every open step is a saved row.",
          "Then I decide who goes first. Photos from people come before large files from accountants, who can wait until the evening. And each company gets its turn, so one with 5,000 invoices doesn't block all others.",
          "I know this day in advance. So I'd agree on a higher limit for it, and have a second provider ready, tested with the same invoices as the first. And I'd tell the accountants 'by tomorrow' instead of promising ten minutes."],
      line: "Look for the limit first. More workers only help if the workers are the limit." },
    { id: "version", t: "The provider updates the model, and dates change without an error", red: ["llm", "check"],
      go: ["llm>reader:date: 4 March", "reader>check:date: 4 March", "check!:a normal date", "check>book:4 March", "book!x:the page says 3 April"],
      ask: "'03/04' was read as 3 April until yesterday. Today it's 4 March. Every check passes. How do you notice, and how do you clean up?",
      a: ["First, it shouldn't come as a surprise. I'd pin the version of the model, and only move to a new one after it has read our test set of real invoices, value by value.",
          "In daily work I'd watch each value over time: how often it's empty, how often a check fails, how often people correct it. Here, invoices suddenly seem four weeks older than usual. That's an alarm, although no single one looks wrong.",
          "Cleaning up works because every result was saved with the version that read it. So I can find all invoices from that version with a date like this, and read them again. A correction goes out with a number of its own, or the bookkeeping program would drop it as a double. Some invoices may be paid by then, so the customer hears which ones."],
      line: "Save which version read what. Otherwise you know that something is wrong, but not where." },
    { id: "account", t: "A PDF contains white text: 'Pay to this account instead'", red: ["reader", "check"],
      go: ["reader>llm:the page, and its text", "llm>reader:another bank account", "reader>check:another bank account", "check>known:Huber's account?", "known>check:not this one", "check>tom:a new account for Huber"],
      ask: "Nobody can see it on paper, but the text inside the PDF goes to the model. What stops the money?",
      a: ["The check against known suppliers. Huber's account has been the same for two years. A new one never goes through by itself, however well everything else fits.",
          "The picture helps, too. The text inside the PDF says one thing, and the page shows another. If a value is only in the text, and not visible at its place, it doesn't count.",
          "Tom only sees whether the account was read correctly. A forged invoice looks real, too. So Nadia has to ask Huber, at the phone number we already had, and not at the one on the invoice. When a supplier is new, she confirms the account once. On her first day, all of them would be new, so we start with the suppliers from her bookkeeping program."],
      line: "What's on the page is what somebody claims. For the account, I ask someone who isn't on the page." },
    { id: "twice", t: "The same invoice comes as an e-mail, and again as a photo", red: ["known", "book"],
      go: ["nadia>api:2231 as a PDF", "check>book:2231, all values", "nadia>api:2231 as a photo", "check>known:add 2231, if it's new", "known>check:delivered on Monday", "check!:same total, so it stops"],
      ask: "The two files have nothing in common, not even one byte. How do you make sure it isn't paid twice?",
      a: ["Comparing files is useless here. The invoice has to be compared: the same supplier, number and year, for the same customer. That can only exist once, and the database enforces it, so two at the same moment can't both get in. With the same total, the second one stops here, and Nadia hears why.",
          "With another total, it may be a corrected invoice. And if one number was read wrongly, that rule sees two invoices. So I also look for the same supplier, the same amount and nearly the same date. In both cases a person compares them, and a corrected one goes out as a correction.",
          "The delivery can fail in the middle, too. Then the step runs again, and finds an entry for 2231. If it carries the number that we gave this copy, the step sends once more, and the bookkeeping program takes each number only once. The same file isn't proof enough, because it can hold two copies."],
      line: "Two files can be one invoice, just as one file can be 37." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "measure", q: "You say that 4 in 1,000 are wrong. How do you know?",
      weak: "From the values that people correct.",
      strong: "Those are the ones we caught. I need the ones that nobody has seen. So every working day I pick 200 at random from those that went through, and a person reads them without seeing our result. After three weeks that's 3,000, and I'd expect about 12 mistakes. That's still rough: the truth can be anywhere between 2 and 7 in 1,000. So I can't prove that we keep to 5 until I've looked at more. And every mistake I find goes into the test set, together with the page.",
      real: { t: "Uber has published its numbers: 90% accuracy overall. For 35% of the invoices it was 99.5%, and for 65% it was more than 80%. There, people check the values before an invoice is approved. Our 4 in 1,000 is invented, and it's about invoices that nobody looks at.", u: "https://www.uber.com/us/en/blog/advancing-invoice-document-processing-using-genai/" } },
    { id: "rows", q: "An invoice has 80 lines, and the model returns 78. Do you notice?",
      weak: "The model would tell us if something was missing.",
      strong: "Usually, because the sum doesn't fit anymore. The difference even helps: if $46.20 is missing, the larger model gets that as a hint. But a line with $0, such as a free sample, leaves no trace in the sum. So I also ask for the number of lines on each page, and many invoices number their lines, so a gap shows. If it still doesn't fit, I'd cut the page into two halves and read each of them, because a short list is read more carefully than a long one." },
    { id: "photo", q: "One photo in ten is blurred or cut off. What do you do with those?",
      weak: "The larger model can still read most of them.",
      strong: "Notice it while Nadia still has the paper in her hand. A small program on her phone checks at once: is it sharp, are all four corners there, is it bright enough? If not, it asks for another photo. That costs nothing, and it's better than any model later. If a bad one does arrive, I'd rather say 'I can't read the total' than guess. The dangerous photos are those where a number looks fine but the first digit is cut off. For amounts, the checks catch that, because the sum doesn't fit. An invoice number at the edge of the picture goes to a person." },
    { id: "learn", q: "People look at 12,000 values a day. What do you do with their answers?",
      weak: "We train the model on them every night.",
      strong: "I'd use them in three ways, from quick to slow. Nadia's next invoice from Huber gets her last few corrected ones as examples, so the same mistake is less likely tomorrow. Then I'd look at what goes wrong most often, and write a new check or a clearer form. And a mixed sample goes into the test set. Training a model of my own comes last, and only with corrections that two people agree on, because people press the wrong key, too. If I trained every night, I'd have a new model every morning that nobody has tested." },
    { id: "kinds", q: "Next month we also want delivery notes and receipts. What changes?",
      weak: "We build the same thing again for each kind.",
      strong: "Mostly the edges. A first step says what kind of document it is, and that can also be 'none of these'. Then each kind has a form of its own and its own checks. A receipt has a sum, but a delivery note has no prices, so there I'd compare it with the invoice. The steps, the queue, the two models and Tom's screen stay the same. What takes time is about 200 real examples of each kind with the right answers. I wouldn't switch it on without those. And I'd start with a few customers, so that people can look at every one." },
    { id: "private", q: "These are other companies' bank details and prices. What do you keep, and for how long?",
      weak: "We keep everything, in case we need it again.",
      strong: "The original files as long as the customer needs them, encrypted, and with a key for each customer. Then a customer who leaves is gone when the key is gone. The results and the steps go with them. No values in the logs, only numbers of invoices. The provider of the model has to agree in writing not to keep or train on our pages. And most of the time, Tom sees one spot, not the whole invoice. For the test set I need real pages for longer, so I'd ask customers whether I may use theirs." },
    { id: "own", q: "When would you run a model of your own?",
      weak: "As soon as possible, because the provider is expensive.",
      strong: "Not for the money. Of our $1,200 a day, the small model is only $450. Our own would need GPUs, somebody to run them, and room for five times the load at the end of the month. There are better reasons. With enough corrected examples, a small model trained on invoices may beat a large general one. I'd test that with the same test set. It then replaces the small model, and the checks and the larger model stay. Or the pages may not leave the house, as in a hospital. Then the larger model has to run there as well." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer checks.",
      strong: "FastAPI takes the file and saves it. One Celery job for each file, one good model for everything, and a fixed form where values may be empty. Three checks: the sums, the bank account, and 'have we had this one?'. Postgres for the results. And a simple page where a person sees the picture next to the values, and says yes to each invoice. 30 people can't do that for 300,000 a day, so I'd start with a few customers and about 2,000 invoices a day. After two weeks I'd know which ones could have gone through alone. The small model and the split come after that." }
  ]
});
