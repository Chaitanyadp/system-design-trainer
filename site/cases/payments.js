// Payments and ledger. The format is described in CLAUDE.md.
CASE({
  id: "payments",
  name: "Payments and ledger",
  prompt: "Design the payment system of an online marketplace: buyers pay by card, sellers get their share once a week, and the books always add up.",
  top: 40,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "Do card numbers pass through our servers?", key: true,
      a: "No. A payment provider shows its own form and talks to the banks. We only get a token, a stand-in for the card.",
      why: "It keeps the strictest security rules away from us. And it means that the money moves in a system we don't control." },
    { q: "Which payment provider do we use?", key: false,
      a: "Assume a good one. We may add a second one later.",
      why: "The design around it is the same. Just save with every payment which provider took it, so you know whom to ask, and use your own words for its state." },
    { q: "What's worse: charging twice, or sometimes losing a sale?", key: true,
      a: "Charging twice. And never lose track of money that was taken.",
      why: "It decides what you do when there's no answer: check first, and don't just try again." },
    { q: "When do sellers get their money?", key: true,
      a: "Every Monday, for all sales whose card money has arrived by then. We keep 10% as our fee. There are 200,000 sellers.",
      why: "So we hold other people's money for days. In many countries that takes a licence, or a provider that has one. And we have to know at any moment how much belongs to whom." },
    { q: "How many payments are there?", key: true,
      a: "5 million a day. On the biggest sale day it's twenty times the average for a while.",
      why: "That's not much for a computer. The hard part here is being right, not being fast." },
    { q: "How exact do the books have to be?", key: true,
      a: "To the cent, every day. An auditor may ask about any payment from the last seven years.",
      why: "So nothing that was written down is ever changed or deleted, and every entry has to say why it exists." },
    { q: "Do we need several currencies?", key: false,
      a: "One for now.",
      why: "Store the currency next to every amount from the first day. The rest can wait." },
    { q: "Should I use SQL or NoSQL?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision to make. Ask what has to change together, then choose." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Few requests, but every one of them is money",
    intro: "1,200 payments a second is a quiet afternoon for many websites. Move the controls and see where the real work is.",
    inputs: [
      { k: "pay", label: "Payments a day", min: 0.5, max: 50, step: 0.5, val: 5, f: v => v + " million" },
      { k: "peak", label: "Busiest moment", min: 2, max: 50, step: 1, val: 20, f: v => v + " times the average" },
      { k: "lost", label: "Payments without a clear answer", min: 0.1, max: 5, step: 0.1, val: 1, f: v => +v.toFixed(1) + " in 1,000" },
      { k: "lines", label: "Ledger lines for each payment", min: 2, max: 12, step: 1, val: 6, f: v => String(v) }
    ],
    out: [
      { f: v => ABOUT(v.pay * 1e6 / 86400 * v.peak), t: "payments a second at the busiest moment" },
      { f: v => ABOUT(v.pay * 1e6 * v.lost / 1000), t: "payments a day where we don't know at first if the money moved" },
      { f: v => ABOUT(v.pay * 1e6 * v.lines), t: "new lines in the ledger every day" }
    ],
    say: v => `${v.pay} million payments a day is about ${ABOUT(v.pay * 1e6 / 86400)} a second, and ${ABOUT(v.pay * 1e6 / 86400 * v.peak)} at the busiest moment. ${v.pay * 1e6 / 86400 * v.peak <= 5000 ? "One good database can handle that, so speed isn't the hard part." : "That's too much for one database, so I'd have to split it."} But ${+v.lost.toFixed(1)} in 1,000 get no clear answer. That's ${ABOUT(v.pay * 1e6 * v.lost / 1000)} payments a day where we don't know whether the money moved. ${v.pay * 1e6 * v.lost / 1000 <= 500 ? "A few people could look into those, but not within minutes, so the design should still find out by itself." : "Nobody can look into those by hand, so the design has to find out by itself."}`,
    more: v => [
      `Each payment becomes ${v.lines} lines in the ledger${v.lines === 6 ? ": three when the card is charged, and three when the money arrives" : ""}. At about 200 bytes a line, seven years are ${v.pay * v.lines * 200 * 365 * 7 / 1e6 < 1 ? ABOUT(v.pay * v.lines * 200 * 365 * 7 / 1e3) + " GB" : ABOUT(v.pay * v.lines * 200 * 365 * 7 / 1e6) + " TB"}. So old months move to cheaper storage.`,
      `If a payment is $50 on average, $${ABOUT(v.pay * 50e6)} pass through every day. An error of one cent in every thousand dollars would be $${ABOUT(v.pay * 50e6 / 1e5)} a day.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "omar", k: "caller", c: 0, r: 1, t: ["Omar"], from: 0 },
    { id: "pay", k: "service", c: 1, r: 1, t: ["Payment", "service"], from: 0 },
    { id: "psp", k: "vendor", c: 1, r: 0, t: ["Payment", "provider"], from: 0 },
    { id: "pdb", k: "store", c: 2, r: 1, t: ["Payments"], from: 1 },
    { id: "chk", k: "worker", c: 2, r: 0, t: ["Checker"], from: 2 },
    { id: "led", k: "store", c: 3, r: 1, t: ["Ledger"], from: 4 },
    { id: "bal", k: "store", c: 3, r: 2.15, t: ["Balances"], from: 6 },
    { id: "out", k: "worker", c: 4, r: 1, t: ["Payout", "job"], from: 0 },
    { id: "bank", k: "vendor", c: 5, r: 1, t: ["Bank"], from: 0 },
    { id: "lina", k: "caller", c: 5, r: 2.15, t: ["Lina"], from: 0 },
    { id: "mat", k: "worker", c: 4, r: 0, t: ["Daily", "matching"], from: 8 }
  ],
  frames: [{ id: "books", over: ["pdb", "led"], from: 5 }],
  edges: [
    ["omar", "pay"], ["omar", "psp", { r: "vh" }], ["pay", "psp"],
    ["pay", "pdb", { to: 4 }], ["pay", "books"],
    ["chk", "psp"], ["chk", "pdb", { to: 4 }], ["chk", "books"],
    ["pdb", "led", { to: 4 }], ["led", "bal", { l: "every minute", la: "l" }],
    ["led", "out"], ["out", "bank"], ["bank", "lina"],
    ["mat", "led", { r: "hv" }], ["mat", "bank", { r: "hv" }], ["psp", "mat", { r: "over", my: 30 }]
  ],
  notes: [
    { n: "books", from: 5, t: "one database" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    omar: { job: "Buys a lamp. He may press Pay twice, close the page, or lose his connection." },
    pay: { job: "Starts a payment, saves it, and only then asks the provider for the money.",
      gone: "Another copy takes over. Whatever had been started is saved, and the checker finishes it.", hurts: [] },
    psp: { job: "Collects the card number in its own form and talks to the banks. It charges only once for each key, for as long as it remembers the key: a day, for example." },
    pdb: { job: "One row for each payment, with its state. An order can have only one payment that hasn't failed. It also keeps the provider's messages, marked 'to do' or 'done'.",
      gone: "Nobody can pay. That's better than taking money that we can't remember.", hurts: ["pay", "chk"] },
    chk: { job: "Asks the provider about every payment without a clear answer, and handles its messages.",
      gone: "Payments stay at 'we don't know yet'. Nobody is charged twice, but orders wait.", hurts: ["pdb"] },
    led: { job: "Every movement of money, as lines whose two sides are equal. Lines are added, never changed.",
      gone: "We'd still know who has paid, but nobody could say whose money it is.", hurts: ["out", "bal"] },
    bal: { job: "A total for each seller, worked out every minute, so that nobody has to add up a million lines.",
      gone: "Pages that show a balance get slow. No money is lost, because the totals can be worked out again.", hurts: [] },
    out: { job: "Every Monday, pays 200,000 sellers what we owe them for sales whose card money has arrived.",
      gone: "Sellers wait for their money. The ledger still knows what each one is owed.", hurts: ["lina"] },
    bank: { job: "Holds the money until we pay it out, and sends it to the sellers." },
    lina: { job: "Sold the lamp. She wants $45, once, and she wants to know why it isn't $50." },
    mat: { job: "Compares the provider's report and the bank statement with our ledger every day, payment by payment.",
      gone: "Mistakes stay hidden until a seller or an auditor finds them.", hurts: ["led"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "One lamp, two charges", step: 0, on: ["omar", "pay", "psp"],
      go: ["omar>pay:pay $50", "pay>psp:charge $50", "omar!:nothing happens...", "omar>pay:pay $50", "pay>psp:charge $50", "psp!x:$100 taken"],
      say: "Omar buys a lamp for $50. Nothing seems to happen, so he presses Pay again. Both requests get through, and he pays $100 for one lamp.",
      m: ["Taken from Omar's card", "$100"] },
    { t: "The card stays away from us", on: [],
      go: ["omar>psp:card number", "psp>omar:a token", "omar>pay:pay with this token"],
      say: "The card number goes straight into the provider's own form. We only get a token, a stand-in that's useless to a thief. So our servers never see a card.",
      m: ["Card numbers we store", "0"] },
    { t: "A number before any money moves", on: ["pdb"],
      go: ["omar>pay:order 812, pay", "pay>books:payment 77, started", "pay>psp:$50, key 77", "omar>pay:order 812, pay", "books>pay:77 is under way"],
      say: "First we save payment 77 for order 812, and only then ask for the money. When Omar presses Pay again, we find 77 and show him how it's doing.",
      m: ["Payments for this order", "1"] },
    { t: "No answer isn't a no", on: ["chk"],
      go: ["psp!:charged", "pay!x:no answer", "pay>omar:we're checking", "chk>psp:what about 77?", "psp>chk:charged $50"],
      say: "The provider has charged the card, but its answer gets lost. We don't say 'failed', and we don't try another card. A checker asks the provider until it knows.",
      m: ["Taken from Omar's card", "$50"] },
    { t: "Where the $50 went", on: ["led"],
      go: ["chk>books:77 is paid, with 3 lines", "led!:provider owes us $50", "led!:we owe Lina $45", "led!:our fee: $5"],
      say: "In one step, 77 becomes 'paid' and the ledger gets three lines. The provider owes us $50. Of that, $45 belongs to Lina, and $5 is our fee. The two sides are equal.",
      m: ["What came in = whose it is", "$50 = $45 + $5"] },
    { t: "The same news again", on: [],
      go: ["psp>chk:9001: 77 was paid", "chk>books:9001 is new. And 77?", "books>chk:already paid", "psp>chk:9001: 77 was paid", "chk>books:message 9001, new?", "books>chk:no, done before"],
      say: "The provider also sends us message 9001 about 77. We know already that 77 is paid, so it adds no lines. Then the same message comes again. Its number is marked 'done', so we skip it.",
      m: ["Times it counts", "1"] },
    { t: "One very busy shop", on: ["bal"],
      go: ["pay>books:3 lines", "pay>books:3 more", "pay>books:3 more", "led>bal:add up the new ones"],
      say: "Another seller launches a game console and gets 300 payments a second. They don't fight over one total, because each payment only adds lines. A job adds them up every minute.",
      m: ["Payments waiting for each other", "0"] },
    { t: "The money arrives", on: ["mat", "bank"],
      go: ["psp>mat:77: $50, fee $1.75", "bank>mat:one sum for the day", "mat>led:77: $48.25 has arrived", "led!:provider owes us $0"],
      say: "Two days later the provider sends one sum for the whole day, and keeps a fee, which is $1.75 for 77. A daily job checks its report against that sum, and each line in it against our payments.",
      m: ["The provider still owes us for 77", "$0"] },
    { t: "Monday is payday", on: ["out", "lina"],
      go: ["led>out:we owe Lina $45", "out>led:$45 is on its way", "out>bank:$45 for Lina, with a key", "bank>lina:$45", "out>led:$45 has arrived"],
      say: "77's money is here, so on Monday Lina gets her share. The $45 first moves to 'on its way' in the ledger, and only then to the bank. If the job dies in between, the next run knows exactly where it stopped.",
      m: ["Lina gets", "$45, once"] },
    { t: "Every cent has a place", on: [],
      go: ["mat>led:anything left over?", "led!:nothing"],
      say: "$50 came from Omar. $45 went to Lina, $1.75 to the provider, and $3.25 stays with us. In seven years, an auditor can still follow every cent, line by line.",
      m: ["Cents nobody can explain", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "once", short: "Charge once", touch: ["pay"],
      ask: "The page hangs, and Omar presses Pay a second time. How do you make sure that he pays once?",
      opts: [
        { t: "Grey out the button after the first press", red: ["omar", "psp"],
          go: ["omar>pay:pay $50", "pay>psp:charge $50", "omar!:reloads the page", "omar>pay:pay $50", "pay>psp:charge $50", "psp!x:$100 taken"],
          fx: "I'd do that too, because it stops most double clicks. But a reload, a second tab, or a phone that sends the request again all get past it. The button only knows about its own page." },
        { t: "Refuse a second payment of the same amount within a minute", red: ["pay", "omar"],
          go: ["omar>pay:a lamp, $50", "pay>psp:charge $50", "omar>pay:a second lamp, $50", "pay!x:refused, looks the same"],
          fx: "It stops the double click. But Omar may really want a second lamp. And when his first request hangs for 70 seconds, the minute is over, and he pays twice after all." },
        { t: "Give the payment a number first, and use it for every try", best: true,
          go: ["omar>pay:order 812, pay", "pay>pdb:payment 77, started", "pay>psp:$50, key 77", "omar>pay:order 812, pay", "pdb>pay:77 is under way", "pay>omar:one moment, please"],
          fx: "An order can have only one payment that hasn't failed, and the database enforces that. So the second press finds payment 77, whether it's under way or already paid, and shows how it's doing. The provider gets 77 as a key, so it can spot a repeat, too." }
      ],
      beats: [
        "Networks send things twice, and people press twice. So a repeat has to be harmless.",
        "I'd save payment 77 before I call the provider, with a unique rule in the database: an order can have only one payment that hasn't failed. The provider gets 77 as a key with every try, and stores 77 and the order number with the charge, so we can look it up. If the bank says no, the next card gets a new number.",
        "Every payment needs a row that survives a crash before any money moves. So saving it waits for a second copy of the database, a few milliseconds more.",
        "If there's no order, as with a donation, I'd let the page create the number when it opens."
      ],
      real: { t: "Stripe lets you send such a key with a request. If the same key comes back with a different amount, it answers with an error instead of guessing. Once a key is 24 hours old, Stripe may forget it.", u: "https://docs.stripe.com/api/idempotent_requests" } },

    { id: "unknown", short: "No answer",
      ask: "You ask for the money, and after 10 seconds there's no answer. What do you tell Omar?",
      opts: [
        { t: "'It failed. Please try again'", red: ["omar", "psp"],
          go: ["pay>psp:$50, key 77", "psp!:charged", "pay>omar:failed, try again", "omar>pay:here's another card", "pay>psp:$50, key 78", "psp!x:$100 taken"],
          fx: "It's quick, and often it's true. But maybe the charge went through, and only the answer got lost. If Omar now takes another card, he pays twice, once with each." },
        { t: "Nothing yet. Keep the page waiting until we know", red: ["pay", "omar"],
          go: ["pay>psp:$50, key 77", "pay!:still no answer", "omar!x:closes the page", "pay!x:restarts, forgets to ask"],
          fx: "For the first few seconds that's right, and I'd ask again with the same key meanwhile. But it can take minutes. People close the page, our servers restart, and then nobody waits for the answer anymore." },
        { t: "'We're checking', and find out in the background", best: true,
          go: ["pay>pdb:77: don't know yet", "pay>omar:we're checking", "chk>pdb:which ones are open?", "chk>psp:what about 77?", "psp>chk:charged $50", "chk>pdb:77: paid"],
          fx: "Next to 'paid' and 'failed', a payment can be 'we don't know yet'. A checker asks the provider until there's an answer, and Omar gets an email. If the provider has never heard of 77, the checker sends it again with the same key. Omar's lamp stays reserved meanwhile, for up to an hour." }
      ],
      beats: [
        "No answer isn't a no. The money may have moved.",
        "I'd give a payment three results: paid, failed, and unknown, and while it's unknown, nobody starts a second one. A checker asks the provider after five seconds, and then less and less often. If the provider has never heard of 77, the checker sends it again with the same key.",
        "For some people the answer takes minutes, and their lamp is reserved all that time. With 1 in 1,000, that's 5,000 orders a day. After an hour I cancel the order, and if 77 turns out to be paid after all, the money goes straight back.",
        "For a download that costs $2, I'd hand it over at once and accept a small loss."
      ] },

    { id: "hear", short: "Hear the result", touch: ["chk", "pdb"],
      ask: "Some results only come later, as a message from the provider to our server. What do you do with such a message?",
      opts: [
        { t: "Nothing. Omar's browser comes back to our 'thank you' page", red: ["omar", "pay"],
          go: ["psp>omar:paid, back to the shop", "omar!x:closes the tab", "pay!x:never hears of it"],
          fx: "That page is the right place to say thank you. But people close the tab before it loads, and anyone can type its address without having paid. So it can't decide whether we ship the lamp." },
        { t: "Apply each message as it comes in", red: ["chk", "pdb"],
          go: ["psp>chk:77 was refunded", "chk>pdb:77: refunded", "psp>chk:77 was paid", "chk>pdb:77: paid", "pdb!x:the older news won"],
          fx: "Simple, and right most of the time. But messages can come twice, or in the wrong order. Here 'refunded' overtakes 'paid', and the older news wins. A rule that a payment only moves forward would stop that. But if 'paid' gets lost, we'd see a refund for money that never came in." },
        { t: "Take it as a hint, and ask the provider how things stand", best: true,
          go: ["psp>chk:news about 77", "chk>pdb:message 9001: to do", "chk>psp:how does 77 stand?", "psp>chk:paid, then refunded", "chk>pdb:77 refunded, 9001 done"],
          fx: "The message only tells us where to look. We check its signature, save it as 'to do', and ask for the current state. That state and 'done' are saved in one step, so a crash loses nothing, and a repeat is skipped. And it doesn't matter in which order the messages come." }
      ],
      beats: [
        "The provider's messages can come late, twice, in the wrong order, or not at all.",
        "I'd check the signature, save the message as 'to do', and say 'got it' at once. Then the checker asks the provider how this payment stands, and saves that and 'done' in one step. A payment only moves forward: started or unknown, then paid or failed, then perhaps refunded.",
        "That's one more question for each message that brings news. And because a message can get lost, the checker also looks at every payment that's been open for ten minutes.",
        "If every message carried a version number, I'd trust the highest one and save the extra question."
      ],
      real: { t: "Stripe keeps trying to deliver such a message for up to three days. Its guide also tells you to guard against handling the same one twice.", u: "https://docs.stripe.com/events/manage-webhook-endpoints" } },

    { id: "ledger", short: "Write it down",
      ask: "Omar paid $50. $45 of it belongs to Lina, and $5 is our fee. How do you write that down?",
      opts: [
        { t: "A balance for each seller: add $45 to Lina's", red: ["pdb"],
          go: ["chk>pdb:77: paid", "pdb!:Lina: $975 + $45", "pdb!x:why $1,020? No idea"],
          fx: "One number, always ready to show. But it can't explain itself. When Lina asks why it's $1,020, or a bug adds $45 twice, there's nothing to check it against." },
        { t: "Add it up from the payments whenever somebody asks", red: ["pdb"],
          go: ["pdb!:payments minus fees", "pdb!:minus refunds, payouts...", "pdb!x:two reports, two totals"],
          fx: "Nothing is stored twice, and for the first months it's fine. But soon there are refunds, disputes, payouts and card fees, each in its own table. Every report adds them up a little differently, and then two of them disagree." },
        { t: "Lines with two equal sides, which are never changed", best: true,
          go: ["chk>pdb:77: paid", "pdb>led:3 lines for 77", "led!:provider owes us $50", "led!:we owe Lina $45", "led!:our fee: $5"],
          fx: "On one side stands what we have: the provider owes us $50. On the other stands whose it is: $45 for Lina, $5 for us. If the two sides aren't equal, the entry is refused. Mistakes are corrected with new lines." }
      ],
      beats: [
        "We hold other people's money, so we have to show where every cent came from and where it went.",
        "I'd keep a ledger with two sides. The $50 that the provider owes us equals $45 for Lina plus $5 for us. Lines are only ever added, and each one points to the payment that caused it.",
        "It's six lines where one number would do, and the team has to learn a little bookkeeping.",
        "If we never held money for others, say as a shop that sells its own lamps, a payments table and the accountant's software would be enough."
      ],
      real: { t: "Stripe keeps its money movements in a log that can't be changed, and uses two-sided entries to show that everything adds up. The log takes in five billion events a day.", u: "https://stripe.dev/blog/ledger-stripe-system-for-tracking-and-validating-money-movement" } },

    { id: "together", short: "Keep both in step", touch: ["pdb", "led"],
      ask: "77 is paid. The payment has to say so, and the ledger needs its three lines. How do you keep the two in step?",
      opts: [
        { t: "Save the payment, then call the ledger", red: ["pay", "led"],
          go: ["pay>pdb:77: paid", "pay!x:crash", "led!x:no lines for 77"],
          fx: "On a normal day that's fine. But if the program dies between the two, the payment is paid and the ledger has never heard of it. Lina doesn't get her $45, and at best it shows two days later, when money arrives that the ledger wasn't waiting for." },
        { t: "Put 'paid' in a queue, and let both read it from there", red: ["pdb", "led"],
          go: ["pay!:to the queue: 77 is paid", "pdb!:77: paid", "led!x:3 minutes behind"],
          fx: "It's a single write, so nothing can fall in between. But now both catch up at their own speed, and for a while they disagree. And if the ledger refuses an entry, because its two sides aren't equal, the payment has said 'paid' for a while, and there's no one left to tell." },
        { t: "One database, and one transaction for both", best: true,
          go: ["pay>books:77 is paid, with 3 lines", "pdb!:77: paid", "led!:3 lines for 77"],
          fx: "Either both are saved, or neither is. There's never a moment when they disagree, so there's nothing to repair afterwards." }
      ],
      beats: [
        "If money can be in one place and not in the other, sooner or later it will be.",
        "At 1,200 payments a second, one Postgres can hold both. So I'd save the payment's new state and its lines in one transaction. The entry is called '77 paid', and each name can be used only once, so if two checkers bring the same news, the second is refused.",
        "The payments team and the ledger team now share one database, and it's the one thing that must not go down.",
        "Once the ledger has a database of its own, I'd save a note in the payment's transaction, and a worker carries it over until the ledger has it. That's called an outbox."
      ] },

    { id: "hot", short: "One busy seller",
      ask: "One seller launches a game console and gets 300 payments a second. All of them add to the same balance. What happens?",
      opts: [
        { t: "Lock the balance, add the amount, unlock it", red: ["led", "pay"],
          go: ["pay>books:lock, add $450, unlock", "led!:done in 5 milliseconds", "led!x:200 fit in a second"],
          fx: "It's correct, and for most sellers it's fine. But a change is only done when a second copy of the database has it, about 5 milliseconds. So one balance can change 200 times a second, and 300 want to. Payments get stuck in the line." },
        { t: "Keep the balance in Redis, which can add far faster", red: ["led"],
          go: ["pay>books:3 lines", "led!:Redis: add $450", "led!x:restarts, $135,000 gone"],
          fx: "It's fast enough, and for showing a number on a page I'd do it. But when Redis restarts and forgets the last second, $135,000 is missing. The only cure is to add up the lines again. And once I have a job for that, I don't need Redis for the exact number." },
        { t: "Only add lines, and work out the balance from them", best: true,
          go: ["pay>books:3 lines", "pay>books:3 more", "pay>books:3 more", "led>bal:total, up to line 9,400", "bal!:exact: total + new lines"],
          fx: "Adding a line doesn't have to wait for another line. Every minute, a job adds up the new ones and saves a total, together with how far it has counted. The exact balance is that total plus the lines after it." }
      ],
      beats: [
        "Two payments can add lines at the same time. They can't change the same number at the same time.",
        "I'd let payments only add lines. Every minute, a job saves a total for each seller and how far it has counted. The exact balance is that total plus the newer lines.",
        "Reading a balance takes a little more work. And a line can get its number first and be saved later. So the job stops at the oldest transaction that's still open, and Postgres can tell it which one that is.",
        "If a payment had to be refused when the balance is too low, as with a wallet, I'd need the lock. Then I'd handle that account's payments in small batches."
      ] },

    { id: "payout", short: "Pay the sellers", touch: ["out", "led"],
      ask: "On Monday you send Lina $45 through the bank. The program could crash at any moment. What do you write down, and when?",
      opts: [
        { t: "Send the money, then write it down", red: ["out", "bank"],
          go: ["led>out:we owe Lina $45", "out>bank:$45 for Lina", "out!x:crash", "led>out:we owe Lina $45", "out>bank:$45 for Lina", "lina!x:$90"],
          fx: "If the program dies in between, the next run still sees $45 in the ledger and sends it again. A key for Lina and this week would stop an exact repeat. But after a refund it would be another amount under the same key, and our books can't say what the bank already has." },
        { t: "Write it down, then send the money", red: ["out", "lina"],
          go: ["out>led:Lina has been paid", "out!x:crash", "lina!x:where's my money?"],
          fx: "Nobody is ever paid twice. But if the program dies in between, the books say that she got her money, and she didn't. No later run will look at her again." },
        { t: "First 'on its way', then send it, then 'arrived'", best: true,
          go: ["out>led:$45 is on its way", "out>bank:$45 for Lina, with a key", "bank>out:done", "out>led:$45 has arrived", "bank>lina:$45"],
          fx: "The ledger has a third place for the money: on its way. The key is Lina's number and the week, so a second run can't move it again. After a crash, the next run finds it there, and sends it with the same key. If the bank returns it, two more lines put it back into her balance." }
      ],
      beats: [
        "The bank and our ledger can't change in the same moment, so there's always a gap in which we can crash.",
        "I'd take Lina's balance, minus sales whose card money isn't here yet. I move that $45 to an account called 'on its way', with her number and the week as the key, and send it with that key. When the bank confirms, two more lines finish it.",
        "A bank may take days to refuse a transfer, and may forget a key. So after a day on its way, money is only sent again if the bank statement doesn't show it.",
        "If a person sent ten transfers a week by hand, a checklist and a second pair of eyes would do."
      ] },

    { id: "match", short: "Compare with reality",
      ask: "Every evening, the two sides of your ledger are equal. Is the money really there?",
      opts: [
        { t: "Yes. If the sides are equal, everything is right", red: ["led", "psp"],
          go: ["led!:both sides are equal", "psp!x:charged 88. You don't know?"],
          fx: "It proves that our own lines agree with each other. It can't show what's missing. If the provider charged a payment that we never saved, the two sides are still equal." },
        { t: "Compare the day's total with what the bank received", red: ["bank", "led"],
          go: ["led!:$241,250,000 expected", "bank!:$3,120.50 less came in", "led!x:which of 5 million?"],
          fx: "I'd check that too, because the bank sends one sum for a whole day. But it only shows that something is off, not which of 5 million payments it is. And two mistakes can cancel each other out, such as one payment missing and another booked twice." },
        { t: "Match payment by payment, and watch what should be empty", best: true,
          go: ["psp>mat:77: $50, fee $1.75", "bank>mat:one sum for the day", "mat>led:77: $48.25 has arrived", "led!:provider owes us $0"],
          fx: "First, the provider's report has to add up to the sum in our bank. Then each of its lines is matched with one of our payments, and 'the provider owes us' goes back to zero for that payment. Whatever stays open for more than three days gets looked at." }
      ],
      beats: [
        "Equal sides show that our books agree with themselves. They don't show that they agree with the world.",
        "Every day I'd check that the provider's report adds up to the sum in our bank, and match its lines with our payments one by one. For each payment, 'the provider owes us' has to be back at zero within three days. Whatever isn't is my list of problems.",
        "Reports come in odd formats and at odd hours, and someone has to look at the leftovers every day.",
        "For ten payments a day, I'd have a person compare two lists."
      ],
      real: { t: "Stripe uses the same idea. Some accounts in its ledger should be empty when all is well, so money that's left in one points to a problem. 99.99% of the dollar volume is checked within four days.", u: "https://stripe.dev/blog/ledger-stripe-system-for-tracking-and-validating-money-movement" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "down", t: "The provider stops answering on a Friday evening", red: ["psp", "chk"],
      go: ["omar>pay:order 840, pay", "pay>psp:$50, key 90", "pay!x:no answer", "chk>psp:what about 90?", "chk!x:no answer"],
      ask: "You have a contract with a second provider. Do you send everything there?",
      a: ["New payments, yes. After a few failures in a row, new orders get the second provider's form. A small test every minute shows when the first one is back.",
          "Payments that are 'unknown', no. The first provider may have charged them already. They wait for up to an hour, and Omar hears 'we're checking', not 'try again'. Then his order is cancelled, and if he was charged after all, the money goes straight back.",
          "Saved cards are the catch. A token from one provider means nothing to the other. So cards have to be saved with both from the start, or with a neutral company in between."],
      line: "New payments can move to another provider. A payment I'm not sure about can't." },
    { id: "fee", t: "For two hours, a bug takes 1% as our fee instead of 10%", red: ["led", "pay"],
      go: ["pay>books:lines for payment 95", "led!:seller: $49.50", "led!x:our fee: $0.50"],
      ask: "About 420,000 payments are wrong in the ledger. How do you put that right?",
      a: ["Not by changing the old lines. They show what our books said, and sellers may have seen those numbers already.",
          "For each payment, add lines that move the difference, $4.50 in this case, from the seller to our fees. Each correction is named after the payment it corrects, and a name can be used only once, so running the script twice does no harm.",
          "Stop the payout job until it's done, or sellers get too much on Monday. Try the script on a copy first, and have a second person compare the totals before and after."],
      line: "I never change what happened. I add what should follow from it." },
    { id: "forget", t: "The database switches to a copy that was a second behind", red: ["pdb", "led"],
      go: ["pay>books:payment 91, started", "pay>psp:$50, key 91", "psp!:charged", "pdb!x:91? never heard of it"],
      ask: "The provider has charged payment 91, and we have no record of it. How do you prevent that, and how would you notice?",
      a: ["We only call the provider once 'started' is saved on a second machine. But that helps only if this second machine takes over. So when the main database dies, a copy that's behind must never step in, even if nobody can pay for a while.",
          "I'd notice it in two ways. The provider's message about 91 finds no payment, and that alone is an alarm. And the daily matching finds a charge without a payment.",
          "Then put it right. The provider stored our numbers with the charge, so payment 91 can be created again. If the order is gone, Omar gets his money back. And real payment numbers are long and random. A counter could hand out 91 a second time, and the provider would take the next customer's $50 for a repeat."],
      line: "First make sure that you'll remember it, then ask for the money." },
    { id: "off", t: "One morning, the bank has $3,120.50 less than the books say", red: ["mat", "bank"],
      go: ["bank>mat:$3,120.50 too little", "mat>led:which ones are open?", "led!x:62 payments"],
      ask: "How do you find out why, and when do you start to worry?",
      a: ["Don't search for the amount. Look at which payments didn't match. Here it's 62, and all of them are from the last second before midnight.",
          "Then ask what they have in common. Often it's harmless: the provider closed its day a second before we did, so they'll be in tomorrow's report. Sometimes it's a new kind of fee that our code doesn't know.",
          "Every difference gets a name, an owner and a date. Whatever nobody can explain after three days is treated like an outage, even if it's only $40."],
      line: "Small differences matter, because they show that we don't understand our own money." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "refund", q: "Omar sends the lamp back, but Lina has already been paid. Where do the $50 come from?",
      weak: "We ask Lina to send her $45 back.",
      strong: "From us, at first. Omar gets his $50, and the ledger gets new lines: Lina's balance goes to minus $45, and our fee of $5 is taken back. Her next sales fill the hole before she's paid again. If she stops selling, we've lost the money. So I'd hold back part of the payout for new sellers for a few weeks. The old lines stay as they are, because the sale did happen. And the card fee of $1.75 is usually gone, so a refund costs us something, too." },
    { id: "early", q: "On Sunday, Lina sells another lamp. Do you pay her for it on Monday?",
      weak: "Yes. The ledger says that we owe it to her.",
      strong: "Not yet. We do owe her that $45, but the provider sends us the money on Tuesday. On Monday I'd be paying it out of our own pocket, and for all sellers together that's $225 million for each day I'm early. So the payout is her balance minus every sale that the daily matching hasn't marked as settled. The rest waits for next Monday. Her page shows both numbers: ready on Monday, and still coming. The wait has another use, too: it gives us a few days to notice a stolen card or a fake shop before the money is gone." },
    { id: "dispute", q: "Three months later, Omar tells his bank that he never bought the lamp. What happens?",
      weak: "We send him proof that he did.",
      strong: "The bank takes the $50 back from us at once, plus a fee, and the provider sends us a message. In the ledger I'd move the amount to an account called 'disputed', so everyone can see that it isn't settled. Lina gets a few days to send proof, such as the delivery note. If the bank decides for her, the money moves back. If not, it ends like a refund: $45 comes out of her balance, and our $5 fee is taken back. Many disputes for one seller are a warning, so I'd hold her payouts and have someone look." },
    { id: "cents", q: "How do you store an amount of money?",
      weak: "As a decimal number with two digits.",
      strong: "As a whole number of the smallest unit, so 5000 cents, with the currency next to it. A decimal column in Postgres is exact, too. But on its way through JSON and other programs, such a number easily becomes a floating-point one, and those can't hold ten cents exactly. How many digits there are depends on the currency: the yen has none, and some have three. Splitting needs a rule as well. A third of $10 is $3.33, $3.33 and $3.34, and the extra cent always goes to the same place, so that both sides stay equal." },
    { id: "currency", q: "Now Omar pays in euros, and Lina wants dollars. What changes?",
      weak: "We convert the amount and save it.",
      strong: "Euros and dollars never stand in the same sum. So there are two entries, one for each currency, and each has two equal sides. Between them stands an account for exchange, which takes in euros and gives out dollars. The rate is saved with the payment, because tomorrow it's a different one. The provider exchanges at its own rate, so a little stays or is missing in that account. That's useful, because it shows what exchanging money really costs us." },
    { id: "grow", q: "In three years you have 100 times as many payments. What breaks first?",
      weak: "The payment service. We'd add more servers.",
      strong: "Writing to the one database. 120,000 payments a second don't fit in there. I'd split it by order number. Then a payment, its lines, and the rule of one payment for each order stay together in one part. A seller's lines are spread over all the parts. Each part keeps its own total for her, and the payout job adds those up. I wouldn't split by payment number, because two payments for one order could land in two parts, and neither would see the other. And not by seller: one busy shop would fill its part, and a basket from three shops would touch three of them." },
    { id: "hold", q: "Do you take the money when Omar presses Pay, or when the lamp is sent?",
      weak: "When he presses Pay. Then we have it.",
      strong: "Cards know two steps. First I ask the bank to hold $50, and later I take it. A hold runs out after some days, often about a week. For things that are sent soon, I'd hold the money with the order and take it when the parcel leaves. Then a cancelled order needs no refund. That adds two states to the payment, 'held' and 'released', and a timer that takes or releases every hold before it runs out. For a download I'd take the money at once." },
    { id: "testing", q: "Somebody tries 5,000 stolen cards with payments of $1. What do you do?",
      weak: "The provider will block them.",
      strong: "It blocks some. But every failed try costs us a fee, and too many of them hurt our standing with the banks. So before the provider is called, I'd count the tries for each device, network address and account, and ask for an extra check after a few failures. That has to answer within some 50 milliseconds, because it's in the way of every honest buyer. If the check itself is down, I can't wave small payments through, because this attack is made of small ones. So people who've paid before go on as usual, and everyone else gets three tries an hour, counted in our own payments table." },
    { id: "delete", q: "Omar wants his data deleted, and the auditor wants seven years. Who wins?",
      weak: "The auditor. We keep everything.",
      strong: "Both can, if I separate the two from the start. A ledger line only holds numbers: the payment, the accounts, the amount and the time. Omar's name and address live in another table, and that can be emptied when he asks, except for what the law makes us keep for invoices. That's why personal details never go into a line's text. Lines can't be changed, so whatever I write there stays for seven years." },
    { id: "exactly", q: "Can you promise that every payment happens exactly once?",
      weak: "Yes, because we use keys.",
      strong: "I can promise that it looks that way at the end. Messages will be sent twice, because after a timeout nobody can know if the first one arrived. So I send at least once, and make sure that every receiver ignores a repeat. The order can have only one payment that hasn't failed, the provider knows the key, and the ledger refuses an entry it has seen. What still slips through is found by the daily matching. If someone promises exactly once, I'd ask them where the repeats are thrown away." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, for fewer sellers.",
      strong: "FastAPI, one Postgres, and one provider with its ready-made form. Three tables: payments, ledger lines, and the provider's messages. A Celery job asks about open payments every few minutes. From day one I'd keep the number before the first charge, the state 'unknown', and lines that are never changed. Payouts start as a list that a person sends at the bank on Mondays. The second provider, the totals and the automatic matching come later. But from the first day, someone compares our list with the provider's every morning." }
  ]
});
