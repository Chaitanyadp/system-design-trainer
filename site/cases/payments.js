// Payments and ledger. The format is described in CLAUDE.md.
{
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const NUMBER = [
  { m: "omar>pay:Order 812: please charge me", c: "Omar presses Pay for order 812." },
  { m: "pay>pdb:Save payment 77: started", c: "First the payment gets a number and is saved." },
  { m: "pay>psp:Charge $50, key 77", c: "Only then the provider is asked, with 77 as the key." },
  { m: "omar>pay:Order 812: please charge me", c: "Nothing seems to happen, so Omar presses Pay again." },
  { m: "pdb>pay:Payment 77 is already under way", c: "The order already has a payment, so no second one is made." },
  { m: "pay>omar:One moment, please", c: "Omar sees how payment 77 is doing." }
];
const CHECK = [
  { m: "pay>pdb:Payment 77: we don't know yet", c: "No answer came, so that's what is saved." },
  { m: "pay>omar:We're checking", c: "Omar hears the truth, and isn't asked to pay again." },
  { m: "chk>pdb:Which payments are still open?", c: "A checker looks for payments without a clear answer." },
  { m: "chk>psp:What happened to payment 77?", c: "It asks the provider about each one." },
  { m: "psp>chk:Charged $50", c: "The provider had charged the card after all." },
  { m: "chk>pdb:Payment 77: paid", c: "Now the payment has a clear result." }
];
const HINT = [
  { m: "psp>chk:Message: news about payment 77", c: "The provider sends a message to our server." },
  { m: "chk>pdb:Save message 9001: to do", c: "It's checked and saved before anything else happens." },
  { m: "chk>psp:How does 77 stand now?", c: "The message only says where to look, so the current state is asked for." },
  { m: "psp>chk:Paid, and later refunded", c: "The answer is complete and up to date." },
  { m: "chk>pdb:77 refunded, message 9001 done", c: "The state and 'done' are saved in one step." }
];
const LINES = [
  { m: "chk>pdb:Payment 77: paid", c: "The checker saves that payment 77 is paid." },
  { m: "pdb>led:Three ledger lines for payment 77", c: "The same news is written into the ledger." },
  { m: "led!:The provider owes us $50", c: "One side: what we have, or are owed." },
  { m: "led!:We owe Lina $45", c: "Other side: whose money it is." },
  { m: "led!:Our fee is $5", c: "$45 plus $5 is $50, so the two sides are equal." }
];
const SUMS = [
  { m: "pay>books:Add 3 lines for one payment", c: "A sale writes its three lines. It changes no total." },
  { m: "pay>books:Add 3 lines for another", c: "Another payment does the same at the same moment." },
  { m: "pay>books:Add 3 lines for a third", c: "None of them has to wait for another." },
  { m: "led>bal:Total up to line 9,400", c: "Once a minute a job adds up the new lines and notes how far it got." },
  { m: "bal!:Exact balance: total plus newer lines", c: "Whoever needs the exact number adds only the few lines since then." }
];
const WAY = [
  { m: "out>led:$45 for Lina is on its way", c: "Before the bank hears anything, the ledger notes what's about to happen." },
  { m: "out>bank:Send Lina $45, with a key", c: "The key is her number and the week." },
  { m: "bank>out:Done", c: "The bank confirms." },
  { m: "out>led:$45 for Lina has arrived", c: "Two more lines finish the payout." },
  { m: "bank>lina:$45", c: "Lina has her money." }
];
const MATCH = [
  { m: "psp>mat:Report: 77 was $50, fee $1.75", c: "The provider's report lists every payment and its fee." },
  { m: "bank>mat:One sum for the whole day", c: "The bank shows what really arrived." },
  { m: "mat>led:For payment 77, $48.25 has arrived", c: "The job matches each line with our payment and writes it down." },
  { m: "led!:The provider owes us $0 for 77", c: "$48.25 came, and $1.75 is its fee. So it's zero." }
];

CASE({
  id: "payments",
  name: "Payments and ledger",
  prompt: "Design the payment system of an online marketplace: buyers pay by card, sellers get their share once a week, and the books always add up.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,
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
      why: "An auditor is someone who checks the books from outside. So nothing that was written down is ever changed or deleted, and every entry has to say why it exists." },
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
    intro: "1,200 payments a second is a quiet afternoon for many websites. Move the sliders and see where the real work is.",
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
      `The ledger is the list of every movement of money. Each payment becomes ${v.lines} lines in it${v.lines === 6 ? ": three when the card is charged, and three when the money arrives" : ""}. At about 200 bytes a line, seven years are ${v.pay * v.lines * 200 * 365 * 7 / 1e6 < 1 ? ABOUT(v.pay * v.lines * 200 * 365 * 7 / 1e3) + " GB" : ABOUT(v.pay * v.lines * 200 * 365 * 7 / 1e6) + " TB"}. So old months move to cheaper storage.`,
      `If a payment is $50 on average, $${ABOUT(v.pay * 50e6)} pass through every day. An error of one cent in every thousand dollars would be $${ABOUT(v.pay * 50e6 / 1e5)} a day.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "omar", k: "caller", c: 0, r: 1, t: ["Omar"], s: "buys a lamp", from: 0 },
    { id: "pay", k: "service", c: 1, r: 1, t: ["Payment", "service"], s: "starts payments", from: 0 },
    { id: "psp", k: "vendor", c: 1, r: 0, t: ["Payment", "provider"], from: 0 },
    { id: "pdb", k: "store", c: 2, r: 1, t: ["Payments"], s: "one row each", from: 1 },
    { id: "chk", k: "worker", c: 2, r: 0, t: ["Checker"], from: 2 },
    { id: "led", k: "store", c: 3, r: 1, t: ["Ledger"], from: 4 },
    { id: "bal", k: "store", c: 3, r: 2.15, t: ["Balances"], s: "a total each", from: 6 },
    { id: "out", k: "worker", c: 4, r: 1, t: ["Payout", "job"], s: "on Mondays", from: 0 },
    { id: "bank", k: "vendor", c: 5, r: 1, t: ["Bank"], from: 0 },
    { id: "lina", k: "caller", c: 5, r: 2.15, t: ["Lina"], s: "sold the lamp", from: 0 },
    { id: "mat", k: "worker", c: 4, r: 0, t: ["Daily", "matching"], s: "compares", from: 8 }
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
    psp: { job: "A company that collects the card number in its own form and talks to the banks. It charges only once for each key, for as long as it remembers the key: a day, for example." },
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
      say: "Omar buys a lamp for $50. A <b>payment provider</b>, a company that talks to the banks, does the charging. Nothing seems to happen, so Omar presses Pay again. Both requests get through, and he pays $100 for one lamp.",
      go: [{ m: "omar>pay:Please charge me $50", c: "Omar presses Pay." },
        { m: "pay>psp:Charge $50", c: "Our service asks the provider for the money." },
        { m: "omar!:Nothing happens...", c: "The page is slow." },
        { m: "omar>pay:Please charge me $50", c: "He presses Pay again." },
        { m: "pay>psp:Charge $50", c: "The provider can't know that this is the same purchase." },
        { m: "psp!x:$100 taken for one lamp", c: "Both charges go through." }],
      why: "Nothing connects the two requests, so each one looks like a new purchase.",
      tell: "Without a way to recognise a retry, a double click becomes a double charge.",
      m: ["Taken from Omar's card", "$100"] },
    { t: "The card stays away from us", on: [],
      say: "The card number goes straight into the provider's own form. We only get a <b>token</b>, a stand-in that's useless to a thief. So our servers never see a card.",
      go: [{ m: "omar>psp:His card number", c: "Omar types it into the provider's form." },
        { m: "psp>omar:A token in its place", c: "The provider hands back a stand-in." },
        { m: "omar>pay:Pay with this token", c: "Only the token reaches us." }],
      why: "What we never receive can't be stolen from us.",
      tell: "Card data goes directly to the provider, and we only handle tokens, which keeps us mostly out of PCI scope, the card-security rules.",
      m: ["Card numbers we store", "0"] },
    { t: "A number before any money moves", on: ["pdb"],
      say: "First we save payment 77 for order 812, and only then ask for the money. The number goes along as an <b>idempotency key</b>: asked twice with the same key, the provider charges once. When Omar presses Pay again, we find 77.",
      go: [NUMBER[0], { m: "pay>books:Save payment 77: started", c: "The payment gets a number and is saved first." }, NUMBER[2], NUMBER[3], { m: "books>pay:Payment 77 is already under way", c: "The order already has a payment, so no second one is made." }],
      why: "The second press leads to the same payment, so nothing new is charged.",
      tell: "I persist the payment first and use its ID as an idempotency key on every attempt.",
      m: ["Payments for this order", "1"] },
    { t: "No answer isn't a no", on: ["chk"],
      say: "The provider has charged the card, but its answer gets lost. We don't say 'failed', and we don't try another card. A <b>checker</b>, a program that runs in the background, asks the provider until it knows.",
      go: [{ m: "psp!:The card is charged", c: "The money has moved." },
        { m: "pay!x:No answer arrives", c: "Our service never hears about it." },
        { m: "pay>omar:We're checking", c: "Omar is told the truth." },
        { m: "chk>psp:What happened to payment 77?", c: "The checker asks." },
        { m: "psp>chk:Charged $50", c: "Now we know." }],
      why: "Saying 'failed' would invite Omar to pay a second time for money that already left.",
      tell: "A timeout leaves the payment in an unknown state, which I resolve by asking the provider.",
      m: ["Taken from Omar's card", "$50"] },
    { t: "Where the $50 went", on: ["led"],
      say: "In one step, 77 becomes 'paid' and the <b>ledger</b>, the list of all movements of money, gets three lines. The provider owes us $50. Of that, $45 belongs to Lina, who sold the lamp, and $5 is our fee. The two sides are equal.",
      go: [{ m: "chk>books:77 is paid, with 3 ledger lines", c: "State and lines are saved together." }].concat(LINES.slice(2)),
      why: "Every amount has a place and a reason, and a mistake would make the two sides unequal.",
      tell: "I record money movements in an append-only, double-entry ledger.",
      m: ["What came in = whose it is", "$50 = $45 + $5"] },
    { t: "The same news again", on: [],
      say: "The provider also sends us message 9001 about 77. We know already that 77 is paid, so it adds no lines. Then the same message comes again. Its number is marked 'done', so we skip it.",
      go: [{ m: "psp>chk:Message 9001: 77 was paid", c: "The provider tells us about the payment." },
        { m: "chk>books:9001 is new. How does 77 stand?", c: "We look up the payment." },
        { m: "books>chk:It's already paid", c: "So there's nothing to add." },
        { m: "psp>chk:Message 9001 again", c: "The provider sends it a second time." },
        { m: "chk>books:Is message 9001 new?", c: "We look up the message number." },
        { m: "books>chk:No, it's marked done", c: "It's skipped." }],
      why: "A repeated message changes nothing, so the provider may send it as often as it likes.",
      tell: "Handlers for webhooks, the provider's messages, are idempotent: I store event IDs and only move state forward.",
      m: ["Times it counts", "1"] },
    { t: "One very busy shop", on: ["bal"],
      say: "Another seller launches a game console and gets 300 payments a second. They don't fight over one total, because each payment only adds lines. A job adds them up every minute.",
      go: SUMS.slice(0, 4),
      why: "Adding a new line never waits for another payment. Changing one shared number would.",
      tell: "Payments append lines, and balances are computed asynchronously to avoid a hot row, one that every payment has to change.",
      m: ["Payments waiting for each other", "0"] },
    { t: "The money arrives", on: ["mat", "bank"],
      say: "Two days later the provider sends one sum for the whole day, and keeps a fee, which is $1.75 for 77. A <b>daily matching</b> job checks its report against that sum, and each line in it against our payments.",
      go: MATCH,
      why: "It compares our books with what really happened outside, payment by payment.",
      tell: "I reconcile the provider's report and the bank statement against the ledger every day.",
      m: ["The provider still owes us for 77", "$0"] },
    { t: "Monday is payday", on: ["out", "lina"],
      say: "77's money is here, so on Monday Lina gets her share. The $45 first moves to 'on its way' in the ledger, and only then to the bank. If the job dies in between, the next run knows exactly where it stopped.",
      go: [{ m: "led>out:We owe Lina $45", c: "The payout job reads what's owed." }, { m: "out>led:$45 is now on its way", c: "It notes what it's about to do." }, WAY[1], WAY[2], WAY[4], { m: "out>led:$45 has arrived", c: "The ledger is finished off." }],
      why: "At every moment the ledger says where the money is, even if the program stops.",
      tell: "A payout is a two-step state change around the bank call, with an idempotency key.",
      m: ["Lina gets", "$45, once"] },
    { t: "Every cent has a place", on: [],
      say: "$50 came from Omar. $45 went to Lina, and $5 was our fee. Of that, $1.75 paid the provider, and $3.25 stays with us. In seven years, an auditor can still follow every cent, line by line.",
      go: [{ m: "mat>led:Is anything left over?", c: "The daily job looks for open amounts." },
        { m: "led!:Nothing is left over", c: "Every account that should be empty is empty." }],
      why: "Because lines are never changed, the whole history can be read again later.",
      tell: "The ledger is immutable, so every balance can be explained and audited.",
      m: ["Cents nobody can explain", "0"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "once", short: "Charge once", touch: ["pay"],
      ask: "The page hangs, and Omar presses Pay a second time. How do you make sure that he pays once?",
      opts: [
        { t: "Grey out the button after the first press", red: ["omar", "psp"],
          go: [{ m: "omar>pay:Please charge me $50", c: "Omar presses Pay, and the button turns grey." },
            { m: "pay>psp:Charge $50", c: "The first charge is on its way." },
            { m: "omar!:Reloads the page", c: "The new page has a fresh button." },
            { m: "omar>pay:Please charge me $50", c: "He presses it." },
            { m: "pay>psp:Charge $50", c: "A second charge starts." },
            { m: "psp!x:$100 taken for one lamp", c: "The grey button didn't help." }],
          fx: "I'd do that too, because it stops most double clicks. But a reload, a second tab, or a phone that sends the request again all get past it. The button only knows about its own page." },
        { t: "Refuse a second payment of the same amount within a minute", red: ["pay", "omar"],
          go: [{ m: "omar>pay:One lamp for $50", c: "Omar buys a lamp." },
            { m: "pay>psp:Charge $50", c: "It's charged." },
            { m: "omar>pay:A second lamp for $50", c: "He wants another one, just after." },
            { m: "pay!x:Refused: it looks the same", c: "A real purchase is turned away." }],
          fx: "It stops the double click. But Omar may really want a second lamp. And when his first request hangs for 70 seconds, the minute is over, and he pays twice after all." },
        { t: "Give the payment a number first, and use it for every try", best: true,
          go: NUMBER,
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
          go: [{ m: "pay>psp:Charge $50, key 77", c: "Our service asks for the money." },
            { m: "psp!:The card is charged", c: "It works, but the answer gets lost." },
            { m: "pay>omar:It failed, please try again", c: "We guess, and guess wrong." },
            { m: "omar>pay:Here's another card", c: "Omar tries a second card." },
            { m: "pay>psp:Charge $50, key 78", c: "It's a new payment with a new key." },
            { m: "psp!x:$100 taken for one lamp", c: "He has now paid with both cards." }],
          fx: "It's quick, and often it's true. But maybe the charge went through, and only the answer got lost. If Omar now takes another card, he pays twice, once with each." },
        { t: "Nothing yet. Keep the page waiting until we know", red: ["pay", "omar"],
          go: [{ m: "pay>psp:Charge $50, key 77", c: "Our service asks for the money." },
            { m: "pay!:Still no answer", c: "The page keeps spinning." },
            { m: "omar!x:Closes the page", c: "Nobody is looking at it any more." },
            { m: "pay!x:Restarts, and forgets to ask", c: "The waiting request is gone for good." }],
          fx: "For the first few seconds that's right, and I'd ask again with the same key meanwhile. But it can take minutes. People close the page, our servers restart, and then nobody waits for the answer anymore." },
        { t: "'We're checking', and find out in the background", best: true,
          go: CHECK,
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
          go: [{ m: "psp>omar:Paid. Back to the shop now", c: "The provider sends Omar's browser back to us." },
            { m: "omar!x:Closes the tab", c: "The 'thank you' page never loads." },
            { m: "pay!x:We never hear of it", c: "He has paid, and the lamp isn't sent." }],
          fx: "That page is the right place to say thank you. But people close the tab before it loads, and anyone can type its address without having paid. So it can't decide whether we ship the lamp." },
        { t: "Apply each message as it comes in", red: ["chk", "pdb"],
          go: [{ m: "psp>chk:Message: 77 was refunded", c: "The later news happens to arrive first." },
            { m: "chk>pdb:Payment 77: refunded", c: "It's applied." },
            { m: "psp>chk:Message: 77 was paid", c: "The earlier news arrives second." },
            { m: "chk>pdb:Payment 77: paid", c: "It's applied too, over the newer state." },
            { m: "pdb!x:The older news has won", c: "A refunded payment now looks paid." }],
          fx: "Simple, and right most of the time. But messages can come twice, or in the wrong order. Here 'refunded' overtakes 'paid', and the older news wins. A rule that a payment only moves forward would stop that. But if 'paid' gets lost, we'd see a refund for money that never came in." },
        { t: "Take it as a hint, and ask the provider how things stand", best: true,
          go: HINT,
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
          go: [{ m: "chk>pdb:Payment 77: paid", c: "The payment succeeds." },
            { m: "pdb!:Lina's balance: $975 + $45", c: "One number is changed." },
            { m: "pdb!x:Why is it $1,020? Nobody knows", c: "The number keeps no history." }],
          fx: "One number, always ready to show. But it can't explain itself. When Lina asks why it's $1,020, or a bug adds $45 twice, there's nothing to check it against." },
        { t: "Add it up from the payments whenever somebody asks", red: ["pdb"],
          go: [{ m: "pdb!:Payments minus fees", c: "A report starts adding." },
            { m: "pdb!:Minus refunds, payouts and the rest", c: "Each kind lives in another table." },
            { m: "pdb!x:Two reports show two totals", c: "Each report counts a little differently." }],
          fx: "Nothing is stored twice, and for the first months it's fine. But soon there are refunds, disputes, payouts and card fees, each in its own table. Every report adds them up a little differently, and then two of them disagree." },
        { t: "Lines with two equal sides, which are never changed", best: true,
          go: LINES,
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
          go: [{ m: "pay>pdb:Payment 77: paid", c: "The payment is saved first." },
            { m: "pay!x:The program crashes", c: "It dies before the second step." },
            { m: "led!x:No lines for payment 77", c: "The ledger never hears of it." }],
          fx: "On a normal day that's fine. But if the program dies between the two, the payment is paid and the ledger has never heard of it. Lina doesn't get her $45, and at best it shows two days later, when money arrives that the ledger wasn't waiting for." },
        { t: "Put 'paid' in a queue, and let both read it from there", red: ["pdb", "led"],
          go: [{ m: "pay!:Into a queue: 77 is paid", c: "One message is written to a waiting line." },
            { m: "pdb!:Payment 77: paid", c: "The payments side reads it at once." },
            { m: "led!x:The ledger is 3 minutes behind", c: "For that time, the two disagree." }],
          fx: "It's a single write, so nothing can fall in between. But now both catch up at their own speed, and for a while they disagree. And if the ledger refuses an entry, because its two sides aren't equal, the payment has said 'paid' for a while, and there's no one left to tell." },
        { t: "One database, and one transaction for both", best: true,
          go: [{ m: "pay>books:77 is paid, with 3 ledger lines", c: "One request holds both changes. A transaction saves all of it or nothing." },
            { m: "pdb!:Payment 77: paid", c: "The payment row changes." },
            { m: "led!:Three lines for payment 77", c: "The lines appear at the same instant." }],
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
          go: [{ m: "pay>books:Lock, add $450, unlock", c: "Only one payment at a time may hold the lock." },
            { m: "led!:Each change takes 5 milliseconds", c: "It has to reach a second copy of the database." },
            { m: "led!x:Only 200 fit into one second", c: "300 arrive, so the line grows." }],
          fx: "It's correct, and for most sellers it's fine. But a change is only done when a second copy of the database has it, about 5 milliseconds. So one balance can change 200 times a second, and 300 want to. Payments get stuck in the line." },
        { t: "Keep the balance in Redis, which can add far faster", red: ["led"],
          go: [{ m: "pay>books:Add 3 ledger lines", c: "The lines are saved as usual." },
            { m: "led!:Redis adds $450 to the balance", c: "Redis keeps the number in memory." },
            { m: "led!x:It restarts: $135,000 is missing", c: "One second of 300 sales at $450 is forgotten." }],
          fx: "It's fast enough, and for showing a number on a page I'd do it. But when Redis restarts and forgets the last second, $135,000 is missing. The only cure is to add up the lines again. And once I have a job for that, I don't need Redis for the exact number." },
        { t: "Only add lines, and work out the balance from them", best: true,
          go: SUMS,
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
          go: [{ m: "led>out:We owe Lina $45", c: "The job reads what's owed." },
            { m: "out>bank:Send Lina $45", c: "The money goes out." },
            { m: "out!x:The job crashes", c: "Nothing was written down." },
            { m: "led>out:We owe Lina $45", c: "The next run sees the same debt." },
            { m: "out>bank:Send Lina $45", c: "It sends the money again." },
            { m: "lina!x:Lina gets $90", c: "She's been paid twice." }],
          fx: "If the program dies in between, the next run still sees $45 in the ledger and sends it again. A key for Lina and this week would stop an exact repeat. But after a refund it would be another amount under the same key, and our books can't say what the bank already has." },
        { t: "Write it down, then send the money", red: ["out", "lina"],
          go: [{ m: "out>led:Lina has been paid", c: "The job writes it down first." },
            { m: "out!x:The job crashes", c: "The bank never hears about it." },
            { m: "lina!x:Where's my money?", c: "The books say she has it." }],
          fx: "Nobody is ever paid twice. But if the program dies in between, the books say that she got her money, and she didn't. No later run will look at her again." },
        { t: "First 'on its way', then send it, then 'arrived'", best: true,
          go: WAY,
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
          go: [{ m: "led!:Both sides are equal", c: "Our own lines agree with each other." },
            { m: "psp!x:Charged number 88. You don't know it?", c: "A charge that we never saved doesn't unbalance anything." }],
          fx: "It proves that our own lines agree with each other. It can't show what's missing. If the provider charged a payment that we never saved, the two sides are still equal." },
        { t: "Compare the day's total with what the bank received", red: ["bank", "led"],
          go: [{ m: "led!:We expected $241,250,000", c: "That's the sum for the day." },
            { m: "bank!:$3,120.50 less has come in", c: "The totals don't match." },
            { m: "led!x:Which of 5 million payments?", c: "One total can't say where the gap is." }],
          fx: "I'd check that too, because the bank sends one sum for a whole day. But it only shows that something is off, not which of 5 million payments it is. And two mistakes can cancel each other out, such as one payment missing and another booked twice." },
        { t: "Match payment by payment, and watch what should be empty", best: true,
          go: MATCH,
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
      go: [{ m: "omar>pay:Order 840: please charge me", c: "Another purchase comes in." },
        { m: "pay>psp:Charge $50, key 90", c: "It's saved, and the provider is asked." },
        { m: "pay!x:No answer", c: "Nothing comes back." },
        { m: "chk>psp:What happened to payment 90?", c: "The checker asks." },
        { m: "chk!x:No answer to that either", c: "The provider is down." }],
      ask: "You have a contract with a second provider. Do you send everything there?",
      a: ["New payments, yes. After a few failures in a row, new orders get the second provider's form. A small test every minute shows when the first one is back.",
          "Payments that are 'unknown', no. The first provider may have charged them already. They wait for up to an hour, and Omar hears 'we're checking', not 'try again'. Then his order is cancelled, and if he was charged after all, the money goes straight back.",
          "Saved cards are the catch. A token from one provider means nothing to the other. So cards have to be saved with both from the start, or with a neutral company in between."],
      line: "New payments can move to another provider. A payment I'm not sure about can't." },
    { id: "fee", t: "For two hours, a bug takes 1% as our fee instead of 10%", red: ["led", "pay"],
      go: [{ m: "pay>books:Ledger lines for payment 95", c: "A sale of $50 is booked with the bug." },
        { m: "led!:The seller gets $49.50", c: "Too much goes to the seller." },
        { m: "led!x:Our fee is only $0.50", c: "It should have been $5." }],
      ask: "About 420,000 payments are wrong in the ledger. How do you put that right?",
      a: ["Not by changing the old lines. They show what our books said, and sellers may have seen those numbers already.",
          "For each payment, add lines that move the difference, $4.50 in this case, from the seller to our fees. Each correction is named after the payment it corrects, and a name can be used only once, so running the script twice does no harm.",
          "Stop the payout job until it's done, or sellers get too much on Monday. Try the script on a copy first, and have a second person compare the totals before and after."],
      line: "I never change what happened. I add what should follow from it." },
    { id: "forget", t: "The database switches to a copy that was a second behind", red: ["pdb", "led"],
      go: [{ m: "pay>books:Save payment 91: started", c: "A payment is saved." },
        { m: "pay>psp:Charge $50, key 91", c: "The provider is asked." },
        { m: "psp!:The card is charged", c: "The money has moved." },
        { m: "pdb!x:Payment 91? Never heard of it", c: "The copy that took over never received it." }],
      ask: "The provider has charged payment 91, and we have no record of it. How do you prevent that, and how would you notice?",
      a: ["We only call the provider once 'started' is saved on a second machine. But that helps only if this second machine takes over. So when the main database dies, a copy that's behind must never step in, even if nobody can pay for a while.",
          "I'd notice it in two ways. The provider's message about 91 finds no payment, and that alone is an alarm. And the daily matching finds a charge without a payment.",
          "Then put it right. The provider stored our numbers with the charge, so payment 91 can be created again. If the order is gone, Omar gets his money back. And real payment numbers are long and random. A counter could hand out 91 a second time, and the provider would take the next customer's $50 for a repeat."],
      line: "First make sure that you'll remember it, then ask for the money." },
    { id: "off", t: "One morning, the bank has $3,120.50 less than the books say", red: ["mat", "bank"],
      go: [{ m: "bank>mat:$3,120.50 too little", c: "The daily job compares the sums." },
        { m: "mat>led:Which payments are still open?", c: "It looks for those that didn't match." },
        { m: "led!x:62 payments are open", c: "These make up the difference." }],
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
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a ledger?", "A list of every movement of money. Each entry says where an amount came from and where it went, and nothing in it is ever changed."],
      ["What are the two sides?", "What we have or are owed, and whose money that is. Here the provider owes us $50, and of that $45 is Lina's and $5 is ours. The sides must be equal."],
      ["What does idempotent mean?", "Doing it twice has the same effect as doing it once. A key with each request lets the receiver recognise the repeat."]
    ],
    clarify: [
      ["Which question matters most here?", "What's worse, charging twice or losing a sale. It decides what you do whenever there's no answer."]
    ],
    size: [
      ["Why work out numbers if speed isn't the problem?", "To show that one database is enough, and to see how many payments end up unclear each day. That second number shapes the design."]
    ],
    decide: [
      ["Is double-entry bookkeeping really needed in an interview?", "You don't need accounting words. Say that lines are only added, both sides must be equal, and mistakes are fixed with new lines."]
    ],
    break: [
      ["What's the first thing to check after money goes wrong?", "Which single payments don't match, not only the total. Then ask what they have in common."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"The load is small, so I'll focus on never charging twice and never losing track of money.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Save before you charge, with a key. No answer isn't a no. Match every payment with the outside world each day."]
    ]
  }
});
}
