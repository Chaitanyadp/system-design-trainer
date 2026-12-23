// Airline booking. The format is described in CLAUDE.md.
CASE({
  id: "airline",
  name: "Airline booking",
  prompt: "Design a booking system for an airline: people look for flights, choose a seat, pay, and get a ticket. And nobody ends up with a seat that somebody else has, too.",

  /* ---------- 1. Clarify ---------- */
  pick: 6,
  questions: [
    { q: "How many searches are there for one booking?", key: true,
      a: "About a thousand. People compare days and come back three times.",
      why: "So looking and booking are two different jobs. One has to be fast, the other one has to be right." },
    { q: "How big is the airline?", key: false,
      a: "800 flights a day with 180 seats each. You can book 330 days ahead. 100,000 bookings a day.",
      why: "You need it for the size. 47 million seats sound like a lot, but one database can hold them." },
    { q: "Do people choose a seat before they pay?", key: true,
      a: "Yes. Then they type in names and card numbers, which takes about eight minutes.",
      why: "So the seat has to belong to somebody who hasn't paid yet, and who may never come back." },
    { q: "Are there trips with several flights?", key: true,
      a: "Yes, and the second flight often belongs to a partner airline with its own system.",
      why: "Then two systems have to say yes, and only one of them is yours." },
    { q: "How do people pay?", key: true,
      a: "Mostly by card, through a payment provider.",
      why: "Cards can set an amount aside first and take it later, and the steps of paying build on that. A bank transfer would need other steps." },
    { q: "May you sell more tickets than there are seats?", key: true,
      a: "Yes, a few. On average, 5 of 100 passengers don't show up.",
      why: "So 'sold out' is a decision about money and trouble, and not just a number of seats." },
    { q: "Are there days when everybody comes at once?", key: true,
      a: "Yes. When cheap seats go on sale at noon, half a million people are waiting.",
      why: "More seats don't appear, however fast you are. You need an order in which people get in." },
    { q: "Does it have to work in several languages?", key: false,
      a: "Yes, in nine.",
      why: "That's work for the pages. The booking behind them stays the same." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Nearly everybody is just looking",
    intro: "The two halves have nothing in common. Move the second control to 10,000, and see which number changes and which two don't.",
    inputs: [
      { k: "book", label: "Bookings a day", min: 1000, max: 1000000, step: 1000, val: 100000, f: v => N(v) },
      { k: "look", label: "Searches for one booking", min: 10, max: 20000, step: 10, val: 1000, f: v => N(v) },
      { k: "hold", label: "A seat is held for", min: 5, max: 60, step: 5, val: 15, f: v => v + " minutes" },
      { k: "leave", label: "Holds that end unpaid", min: 0, max: 90, step: 1, val: 67, f: v => v + "%" }
    ],
    // Busiest moment: five times the day's average.
    out: [
      { f: v => ABOUT(v.book * v.look / 86400 * 5), t: "searches a second at the busiest moment" },
      { f: v => { const b = v.book / 86400 * 5; return b < 1 ? "under 1" : ABOUT(b); }, t: "finished bookings a second at the busiest moment" },
      { f: v => ABOUT(Math.max(1, Math.round(v.book / (1 - v.leave / 100) / 86400 * 5 * v.hold * 60))), t: "seats held by people who haven't paid yet" }
    ],
    say: v => { const b = v.book / 86400 * 5, h = Math.max(1, Math.round(v.book / (1 - v.leave / 100) / 86400 * 5 * v.hold * 60));
      return `${N(v.book)} bookings a day are ${b < 1 ? "less than one" : "about " + ABOUT(b)} a second at the busiest moment of a normal day. But for each of them there are ${N(v.look)} searches, and that makes ${ABOUT(v.book * v.look / 86400 * 5)} a second. So searching and booking get separate systems. ${v.leave ? `${v.leave} of 100 people who choose a seat never pay. ` : ""}If a seat is held for ${v.hold} minutes, about ${ABOUT(h)} seats are blocked at the busiest moment. Of 47 million, that's nothing. On one popular flight, it can be the last ten.`; },
    more: v => [
      `800 flights a day, 330 days ahead, with 180 seats each: that's 47 million rows. At about 200 bytes each, that's less than 10 gigabytes. It fits on one machine.`,
      `If each search looks at 40 flights, the busiest moment needs ${ABOUT(v.book * v.look / 86400 * 5 * 40)} looks at a flight every second. That's what the copy for searching is there for.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "marco", k: "caller", c: 0, r: 0.55, t: ["Marco"], from: 0 },
    { id: "yara", k: "caller", c: 0, r: 1.6, t: ["Yara"], from: 0 },
    { id: "wait", k: "queue", c: 1.15, r: 1.08, t: ["Waiting", "room"], from: 7 },
    { id: "book", k: "service", c: 2.3, r: 1.08, t: ["Booking", "service"], from: 0 },
    { id: "seats", k: "store", c: 3.7, r: 1.08, t: ["Seats"], from: 0 },
    { id: "search", k: "store", c: 3.7, r: 0, t: ["Copy for", "searching"], from: 1 },
    { id: "orders", k: "store", c: 2.3, r: 2.2, t: ["Orders"], from: 4 },
    { id: "pay", k: "vendor", c: 3.7, r: 2.2, t: ["Payment", "provider"], from: 4 },
    { id: "partner", k: "vendor", c: 5, r: 1.08, t: ["Partner", "airline"], from: 5 }
  ],
  edges: [
    ["marco", "book", { r: "hvh", to: 6 }], ["yara", "book", { r: "hvh", to: 6 }],
    ["marco", "wait", { r: "hvh" }], ["yara", "wait", { r: "hvh" }], ["wait", "book"],
    ["marco", "search", { r: "hvh", mx: 193 }], ["book", "seats"], ["seats", "search"],
    ["book", "orders"], ["book", "pay", { r: "hvh" }], ["book", "partner", { r: "over", my: 106 }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    marco: { job: "Wants to fly from Lisbon to Berlin on 18 December. He looks a lot, and books once." },
    yara: { job: "Wants the same seat, in the same second." },
    book: { job: "Does everything that has to be right: takes seats, holds them, asks for the money. It keeps nothing itself, so there can be many copies.",
      gone: "Nobody can book. Searching still works. Orders that were half done are finished when it's back.", hurts: ["orders"] },
    seats: { job: "The truth: one row for each seat of each flight, with who has it and until when. Nearly 50 million rows, on one machine. A change only counts when a second machine has it, too.",
      gone: "Nobody can book for about a minute, until the second machine takes over. It knows every sale, so no seat is sold again. Searching goes on.", hurts: ["book", "search"] },
    search: { job: "A copy of prices and free seats, arranged for searching. It's about three seconds behind.",
      gone: "Nobody finds a flight. Whoever already has a seat can still pay.", hurts: ["marco"] },
    orders: { job: "One row for each order, with every step: paying, money set aside, seat sold, money taken. It also keeps the provider's stand-in for the card, never its number. If an order stops, another server sees where, and has what it needs to go on.",
      gone: "Nothing can be paid, because nobody could finish it after a crash.", hurts: ["book"] },
    pay: { job: "Talks to Marco's bank for us. It sets an amount aside on his card, and takes it later. It knows each request by our order number.",
      gone: "Seats can still be held, but not sold. We hold them for a while longer.", hurts: ["orders"] },
    partner: { job: "Another airline with its own system. We can ask it to hold a seat, to confirm it, and to cancel. And we can ask how an order of ours stands.",
      gone: "Trips with the partner aren't offered. Our own flights still are.", hurts: ["marco"] },
    wait: { job: "A simple page in front of the booking. Normally, everyone walks straight through. When a sale starts, whoever wants one of its flights gets a number, and 100 people a second are let in. All the others still walk through.",
      gone: "On a normal day, people go straight to the booking. In a rush, the booking is overrun.", hurts: ["book"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Everyone asks the same database", step: 0, on: ["marco", "yara", "book", "seats"],
      go: ["marco>book:Lisbon to Berlin, 18 Dec?", "book>seats:free seats on 40 flights?", "yara>book:Lisbon to Berlin, 19 Dec?", "book>seats:and on 40 others?", "seats!x:5,800 times a second"],
      say: "Marco looks for a flight from Lisbon to Berlin. He tries five dates, closes the page, and comes back in the evening. For one booking there are about a thousand searches. And each one asks the database that also sells the seats.",
      m: ["Searches for one booking", "1,000"] },
    { t: "A copy for looking around", step: 1, on: ["search"],
      go: ["seats>search:NB 210: 3 seats left", "marco>search:Lisbon to Berlin, 18 Dec?", "search>marco:$189, 3 seats left"],
      say: "Now searches are answered from a copy. It hears about each sale about three seconds later. That's good enough for looking around. What's really free is decided when somebody books, and only there.",
      m: ["Searches at the real database", "0"] },
    { t: "Two people, one seat", step: 2, on: [],
      go: ["marco>book:seat 14C", "yara>book:seat 14C", "book>seats:14C for Marco, if free", "seats>book:done", "book>seats:14C for Yara, if free", "seats>book:not free anymore"],
      say: "Marco and Yara tap on 14C in the same second. Both requests say: take this seat, but only if it's still free. The database does one after the other. Marco gets it. Yara hears 'just taken', and picks 14D.",
      m: ["People in 14C", "1"] },
    { t: "Yours until 12:15", step: 3, on: [],
      go: ["seats!:14C: Marco, until 12:15", "book>marco:you have 15 minutes", "yara>book:14C, once more?", "seats!:12:07, still Marco's"],
      say: "It's noon. Marco hasn't paid yet, but the seat is his until 12:15. That's written next to the seat in the database. If he closes his laptop, nobody has to clean up: from 12:15 on, the seat simply counts as free.",
      m: ["Nobody else gets 14C", "until 12:15"] },
    { t: "First, the money is set aside", step: 4, on: ["orders", "pay"],
      go: ["marco>book:pay $189", "book>orders:order 7731: paying", "book>seats:14C until 12:30", "book>pay:set aside $189 for 7731", "pay>book:yes"],
      say: "At 12:14, Marco presses 'pay'. The payment provider has to ask his bank, and that can take minutes. So the service first notes the order, and gives him more time, until 12:30. Then the bank sets $189 aside on his card. It isn't taken yet.",
      m: ["Taken from the card", "$0"] },
    { t: "Then the seat, then the money", step: 4, on: [],
      go: ["book>seats:14C sold to 7731", "book>pay:now take the $189", "pay>book:done", "book>orders:7731: ticket issued", "book>marco:your ticket"],
      say: "Only now is the seat sold, and only after that is the money really taken. If something breaks in between, another server reads the order and goes on. In the worst case, an amount is set aside for nothing, and let go of again.",
      m: ["Taken from the card", "$189"] },
    { t: "Two flights, or none", step: 5, on: ["partner"],
      go: ["book>seats:hold 14C to Madrid", "book>partner:hold a seat to Berlin", "partner>book:yes, until 12:30", "book>pay:set aside $189 for 7731", "book>partner:confirm", "book>seats:14C sold to 7731"],
      say: "One thing was missing so far: Marco has to change planes in Madrid. The second flight belongs to a partner airline with its own database. So both seats are held first, and only then does he pay. Nobody ends up stranded in Madrid.",
      m: ["Trips with only one half", "0"] },
    { t: "185 tickets for 180 seats", step: 6, on: [],
      go: ["seats!:NB 210: all 180 taken", "yara>book:one more ticket?", "book>seats:entry 181, if it's free", "seats>book:done: seat at the gate"],
      say: "The plane has 180 seats, but on average 9 people don't show up. So the database gets 185 entries, and the last five say 'seat at the gate'. On 96 of 100 flights, that works out. On the others, somebody stays behind, and is paid for it.",
      m: ["Flights where somebody stays", "4 of 100"] },
    { t: "Noon, and half a million people", on: ["wait"],
      go: ["marco>wait:20,000 seats for $29!", "yara>wait:me, too!", "wait!:a number for everyone", "wait>book:100 people a second", "book>seats:as on any other day"],
      say: "At noon, 20,000 cheap seats go on sale, and 500,000 people are there. Everyone gets a number, drawn by lot, and sees their place in line. 100 a second are let in, and they can book in peace. When it's over, all the others hear it at once.",
      m: ["Let in each second", "100"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "search", short: "Looking isn't booking",
      ask: "At the busiest moment, there are 5,800 searches a second, and 6 bookings. Each search looks at about 40 flights. Who answers them?",
      opts: [
        { t: "The database that also sells the seats", red: ["seats", "book"],
          go: ["marco>book:Lisbon to Berlin, 18 Dec?", "book>seats:free seats on 40 flights?", "seats!x:230,000 looks a second", "yara!x:waits to pay"],
          fx: "Then every answer is exactly right, and there's one thing less to build. For a ferry with three trips a day, I'd do it. But 5,800 searches with 40 flights each are 230,000 looks a second. And the six people who want to pay stand in the same line." },
        { t: "Save each finished answer for an hour", red: ["book", "marco"],
          go: ["marco>book:Lisbon to Berlin, 18 Dec?", "book>marco:$189, saved at 11:05", "marco>book:that one, please", "book>marco:sold out since 11:20", "marco!x:and now?"],
          fx: "Cheap and quick for popular questions. But there are so many combinations of days, places and passengers that many questions come only once. And on a full flight, an hour is a long time: the last seats are shown long after they're gone." },
        { t: "A separate copy that hears about every sale", best: true,
          go: ["seats>search:NB 210: 3 seats left", "marco>search:Lisbon to Berlin, 18 Dec?", "search>marco:$189, 3 seats left"],
          fx: "Every sale is saved together with a short message, so none gets lost, and about three seconds later the copy knows. It's arranged for searching, so one question is one quick look. It can be slightly wrong, and that's fine, because the booking always asks the real seats again." }
      ],
      beats: [
        "There are a thousand searches for each booking, and the two need different things. Searching has to be fast. Booking has to be right.",
        "So I'd separate them. Searches go to a copy that follows the sales by a few seconds. Only a booking touches the real seats.",
        "Now and then, somebody clicks on a seat that was sold two seconds ago. They hear it right away, and see the next best one.",
        "With a few flights and a few hundred searches an hour, one database does both."
      ],
      real: { t: "Amadeus, which runs booking systems for airlines, says that there used to be as few as 10 searches for a booking, and that today it can easily be 1,000.", u: "https://amadeus.com/en/blog/articles/solving-the-challenge-of-ever-increasing-flight-search-volumes" } },

    { id: "sell", short: "One seat, one person", touch: ["seats", "book"],
      ask: "Marco and Yara tap on seat 14C in the same second. How do you make sure that only one of them gets it?",
      opts: [
        { t: "Look whether it's free, and then write the name in", red: ["book", "seats"],
          go: ["book>seats:is 14C free? (Marco)", "book>seats:is 14C free? (Yara)", "seats>book:yes, and yes", "book>seats:14C is Marco's", "book>seats:14C is Yara's", "seats!x:two people, one seat"],
          fx: "That's how everybody would say it, and in a test it always works. But between looking and writing, there are a few milliseconds. If Yara's question comes in just then, both hear 'free'. The second name overwrites the first, and at the gate, two people want 14C." },
        { t: "Lock the seat in a separate service while somebody is working on it", red: ["book"],
          go: ["book!:lock on 14C, 10 seconds", "book!x:Marco's request hangs", "book!:time's up. Yara's turn", "book>seats:14C is Yara's", "book>seats:14C is Marco's, too", "seats!x:two people, one seat"],
          fx: "It works nearly always. But a lock has to end by itself, in case its owner dies. If Marco's request hangs for 11 seconds, Yara gets the lock. Then his wakes up, and writes as well. So the database has to check anyway, and then you don't need the lock." },
        { t: "One command: take it, but only if it's still free", best: true,
          go: ["marco>book:seat 14C", "yara>book:seat 14C", "book>seats:14C for Marco, if free", "seats>book:done", "book>seats:14C for Yara, if free", "seats>book:not free anymore"],
          fx: "Each seat is a row in a table. 'Give 14C to Marco if it's still free' is one single command, and the database lets only one at a time change a row. It answers how many rows have changed. For Yara that's zero, so she hears 'just taken'." }
      ],
      beats: [
        "Between looking and writing, the world can change. So both have to be one step.",
        "Each seat is a row, and I change it with a condition: only if it's still free. The database puts both requests in order, and the second one changes nothing.",
        "It needs one place that decides about each seat, so I can't write in two data centers at once. Each change also waits until a second machine has it. If the first one fails, no sale is lost, but nobody can book for about a minute.",
        "If I sold something without numbers, such as 500 tickets for a museum, I'd lower a counter, with the same kind of condition."
      ] },

    { id: "hold", short: "Time to pay", touch: ["seats", "book"],
      ask: "Marco has chosen 14C. Now he types in names, passport numbers and his card, and that takes eight minutes. Whose seat is it in the meantime?",
      opts: [
        { t: "Nobody's. Whoever pays first gets it", red: ["marco", "book"],
          go: ["marco!:types for 8 minutes", "yara>book:14C, here's my card", "book>yara:your ticket", "marco>book:here's my card", "book>marco:sorry, it's gone", "marco!x:8 minutes for nothing"],
          fx: "No seat is ever blocked for nothing, and where nobody chooses a place, it can work. But on a popular flight, this happens to Marco three times in a row. Each time he types everything again, and then he flies with somebody else." },
        { t: "It's Marco's until he pays or cancels", red: ["seats"],
          go: ["seats!:14C is Marco's", "marco!:closes the laptop", "yara>book:14C?", "seats!x:still his, on Friday"],
          fx: "Friendly, and simple to build. But two of three people who choose a seat never pay. They don't cancel either, they just close the page. After a week, the flight looks full, and two of three seats belong to nobody." },
        { t: "It's his for 15 minutes. After that, it's free by itself", best: true,
          go: ["seats!:14C: Marco, until 12:15", "book>marco:you have 15 minutes", "yara>book:14C?", "book>yara:taken. How about 14D?"],
          fx: "The row says 'Marco, until 12:15'. The condition just gets longer: take it if it's free, or if its time is up. If Marco taps twice, he hears 'it's yours' again, and the time stays the same. So no clean-up program has to run on time. The copy for searching gets the time, too, because at 12:15, nothing is written that it could hear about." }
      ],
      beats: [
        "People need minutes to pay, and most of those who choose a seat never do.",
        "So I'd hold the seat for 15 minutes, and write the end into its row. After that, the next one may take it, and nobody has to clean up.",
        "For up to 15 minutes, a seat can be blocked for nothing. On the last free seats that hurts, so there I'd give only ten. Five wouldn't do, because people need eight.",
        "If there were nothing to type, as with a saved card, I'd only hold the seat while the bank is thinking."
      ],
      real: { t: "In the US, the rules know a much longer hold. If you book at least seven days ahead, the airline has to let you cancel for free within 24 hours, or hold a booking at the quoted price for 24 hours without payment.", u: "https://www.transportation.gov/individuals/aviation-consumer-protection/refunds" } },

    { id: "pay", short: "The seat and the money",
      ask: "At 12:14, Marco presses 'pay'. His seat is held until 12:15, and the bank answers at 12:17. What comes first, the seat or the money?",
      opts: [
        { t: "Take the money, and then sell the seat", red: ["book", "marco"],
          go: ["marco>book:pay $189", "seats!:12:15: 14C is free", "yara>book:14C, please", "book>seats:14C: Yara, until 12:31", "book!:12:17, the money is here", "marco!x:paid, and has no seat"],
          fx: "Many shops do it like this, because they can order another one. But 14C exists only once. While the bank is thinking, the 15 minutes are over, and Yara gets the seat. A longer hold makes that rare. But when it happens, Marco has paid for nothing, and gets his $189 back in a week." },
        { t: "Sell the seat, and then take the money", red: ["seats", "book"],
          go: ["book>seats:14C sold to Marco", "book!x:crashes", "seats!x:sold, and never paid"],
          fx: "Then the seat is safe, and nobody can take it away. But if the card is refused, or the service dies in between, 14C is sold and nobody has paid. A hold would end by itself. A sold seat doesn't, and if nobody finds it, the plane flies with an empty one." },
        { t: "Give more time, set the money aside, sell the seat, and then take the money", best: true,
          go: ["book>orders:order 7731: paying", "book>seats:14C until 12:30", "book>pay:set aside $189 for 7731", "pay>book:yes", "book>seats:14C sold to 7731", "book>pay:now take the $189"],
          fx: "Cards can do this in two steps: first an amount is set aside, later it's taken. In between, the seat is sold. The order notes how far it got. If the service dies, another one reads the order, asks the bank about number 7731, and goes on from there. If the card is refused, the seat is still his until 12:30, and he can try another one, under a new number." }
      ],
      beats: [
        "The seat is with us, and the money is with the bank. No single transaction covers both, so one has to go first.",
        "I'd extend the hold, have the money set aside, sell the seat, and only then take the money. An order remembers each step, so another server can go on after a crash.",
        "That's four steps instead of one, and each needs an answer to 'what if it stops here?'. And not every way of paying can set money aside.",
        "For a bank transfer, I'd hold the seat for three days, and sell it when the money has arrived."
      ] },

    { id: "trip", short: "Two flights, or none",
      ask: "Marco has to change planes in Madrid. The first flight is ours, the second belongs to a partner airline with its own system. How do you sell him both?",
      opts: [
        { t: "Book one, and then the other", red: ["marco", "book"],
          go: ["book>seats:Lisbon to Madrid: sold", "book!:now the second flight", "book!x:the partner says: full", "marco!x:a ticket to Madrid only"],
          fx: "Most of the time, both have seats, so this often goes well. But on a full day, the second one says no, and Marco has a ticket to Madrid, where he doesn't want to go. Now you have to cancel a flight that's already sold and paid for." },
        { t: "One transaction over both databases", red: ["book", "seats"],
          go: ["book>seats:begin, 14C is locked", "book!:waits for the partner", "seats!x:locked for 40 seconds", "yara!x:waits, too"],
          fx: "If both databases were ours, I'd think about it. But the partner won't let us keep a transaction open in its system. And while we wait for its answer, our seat stays locked. If the connection breaks at the wrong moment, nobody knows whether the trip is booked." },
        { t: "Hold both, then pay, then confirm both", best: true,
          go: ["book>seats:hold 14C to Madrid", "book>partner:hold a seat to Berlin", "partner>book:yes, until 12:30", "book>pay:set aside $189 for 7731", "book>partner:confirm", "partner>book:confirmed", "book>seats:14C sold to 7731"],
          fx: "A hold costs nothing and ends by itself. Marco sees the time of the one that ends first. If the partner says no, we let go of our seat, and nobody has paid. If both say yes, the money is set aside. Then the partner confirms first, because it's the one that could still say no. Our own seat comes last." }
      ],
      beats: [
        "There are two systems, and one of them isn't ours. So I can't make both change in the same moment.",
        "But I can ask both to hold a seat first. When both have said yes, the money is set aside, the partner confirms, and then we do.",
        "There's a small window in which the partner has confirmed and we crash. The order knows that, so the next server finishes it, or cancels at the partner.",
        "If both flights were in our own database, I'd change both rows in one transaction."
      ] },

    { id: "over", short: "More tickets than seats", touch: ["seats"],
      ask: "A plane has 180 seats. On average, 5 of 100 passengers don't show up. A ticket brings $150. How many do you sell?",
      opts: [
        { t: "180, so nobody ever has to stay behind", red: ["seats"],
          go: ["seats!:180 sold", "yara>book:one more ticket?", "book>yara:sorry, full", "seats!x:9 seats fly empty"],
          fx: "Nobody ever gets angry, and you could advertise with it. But on average, nine seats stay empty on every flight that was sold out. That's $1,350 each time, and people like Yara would have paid for them." },
        { t: "189, because nine don't come", red: ["seats", "yara"],
          go: ["seats!:189 sold", "seats!:183 at the gate", "yara!x:has to stay behind"],
          fx: "On average, that fills the plane exactly. But the average hardly ever happens. Sometimes 5 people don't come, sometimes 14. On 39 of 100 flights, somebody has to stay behind, and then it's more than two people on average." },
        { t: "As many as the risk is worth. Here, that's 185", best: true,
          go: ["seats!:NB 210: all 180 taken", "yara>book:one more ticket?", "book>seats:entry 181, if it's free", "seats>book:done: seat at the gate"],
          fx: "Ticket 185 brings $150. With it, a little over 4 more people have to stay in 100 flights. Each costs $1,700: $600 for the person, and the rest for a hotel and a seat elsewhere. That's $72 for each flight, so it's worth it. Ticket 186 would already cost $154." }
      ],
      beats: [
        "An empty seat loses $150, and somebody who has to stay costs about $1,700. So I'm looking for the ticket that isn't worth the risk anymore.",
        "If 5 percent don't come, that's 185 tickets for 180 seats. The table simply gets 185 rows for the flight, and the last five say 'seat at the gate'. So the booking works as before.",
        "On 4 of 100 flights, somebody has to stay. That's if each passenger decides alone. If they all flew in pairs, it would be 15, so I'd check past flights. We ask for volunteers first, and pay them.",
        "For the last flight before Christmas, when nearly everybody comes, I'd sell 180."
      ],
      real: { t: "In the US, selling more tickets than seats isn't illegal, and airlines do it because some people don't show up. But before anybody is made to stay, the airline has to ask for volunteers. Whoever then arrives more than two hours late on a domestic flight gets 400% of the one-way fare. Airlines may cap that at $2,150.", u: "https://www.transportation.gov/individuals/aviation-consumer-protection/bumping-oversales" } },

    { id: "rush", short: "Half a million at noon",
      ask: "At noon, 20,000 seats for $29 go on sale. 500,000 people are sitting in front of the page. What happens at 12:00:00?",
      opts: [
        { t: "Everyone may try. The database makes sure that no seat is sold twice", red: ["book", "seats"],
          go: ["marco>book:a seat for $29!", "yara>book:me, too!", "book>seats:500,000 at once", "seats!x:waits and waits", "marco!x:an error, again"],
          fx: "True, nothing would be sold twice. But 500,000 people press the button again and again. Those who already have a seat don't get through to pay. Their 15 minutes run out, and the seat goes back into the chaos. The winners are the ones with the fastest programs." },
        { t: "Many more servers for that hour", red: ["seats"],
          go: ["book!:50 times the servers", "book>seats:500,000 at once", "seats!x:one place decides"],
          fx: "It helps with showing the pages, and I'd do some of that. But all of them end up at the same place: the database that decides about each seat. It can do a few thousand changes a second. If 500,000 people press every two seconds, 250,000 arrive. You could split it by flight. But then the fastest programs still win." },
        { t: "A waiting room that lets in only as many as the booking can take", best: true,
          go: ["marco>wait:20,000 seats for $29!", "yara>wait:me, too!", "wait!:a number for everyone", "wait>book:100 people a second", "book>wait:sold out"],
          fx: "Everybody who's there before noon takes part in a draw, with one number for each account, so neither fast clicking nor 100 open pages help. Then 100 people a second get a pass, and with it they can book in peace. After 200 seconds, all seats are held, but some come back unpaid. So the line stays until the last one is sold. Then the others hear it at once." }
      ],
      beats: [
        "The number of seats doesn't change, only the number of people. So I don't need more speed, I need a fair line.",
        "A waiting room in front of these flights gives each account one number, and lets in 100 people a second. It's one simple page that does hardly anything, so it can stand half a million people.",
        "People have to wait, and most of them for nothing. So the page has to be honest: your place, how many seats are sold and how many only held, and when it's over.",
        "If a rush were only twice the normal load, I'd let people try again after a few seconds."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "silent", t: "The bank never answers", red: ["pay", "orders"],
      go: ["book>pay:set aside $189 for 7731", "pay!x:no answer", "book>orders:7731: we don't know", "book>pay:what about 7731?", "pay>book:yes, it's set aside", "book>seats:14C sold to 7731"],
      ask: "The request to the bank was sent, and then the connection was gone. Did it work or not? Marco's seat is held until 12:30. What do you do?",
      a: ["Not knowing is a state of its own, so the order says 'we don't know'. What I mustn't do is send a request with a new number, because then $189 could be set aside twice. And I mustn't tell Marco that it failed. He'd book another flight, and end up with two.",
          "The request had our order number. So I ask the bank: what about 7731? If it knows the number, we go on. If it has never heard of it, the same request goes out again, with the same number, so it can't count twice.",
          "If the bank is down for longer, time becomes the problem. Before 12:30, I'd extend our hold, and ask the partner for more time, because somebody who has done everything right shouldn't lose his trip. If the partner says no, or after an hour, the order is cancelled. As soon as the bank is back, it hears that, too, so the money is free again."],
      line: "'No answer' isn't 'no'." },
    { id: "snow", t: "Snow in Madrid, and 120 flights are cancelled", red: ["seats", "book"],
      go: ["seats!x:120 flights are gone", "marco!:and now?", "book>seats:hold 14F tomorrow", "book>wait:tomorrow, 10:05. Okay?", "wait>marco:tomorrow, 10:05. Okay?"],
      ask: "At six in the morning, the airline cancels 120 flights. 18,000 people need another seat, and all of them open the app at the same time. What does your system do?",
      a: ["It doesn't wait for them to search. As soon as the flights are cancelled, a program looks for a new seat for each person, and holds it. The message says: 'Tomorrow, 10:05. Is that okay?' Most people say yes, and never have to search.",
          "Who gets the few seats today? That rule has to be written before the storm: people who are stuck in the middle of a trip first, then those who need help or travel with small children, then the others. Otherwise, the fastest phone wins.",
          "These holds last for hours, and not 15 minutes, because people are asleep or on a train. And on this day, new customers can't buy the last seats on these routes. That costs money, and it's right."],
      line: "When everyone needs the same thing, don't let them search. Make them an offer." },
    { id: "bots", t: "A program holds all the window seats, and never pays", red: ["seats"],
      go: ["book>seats:hold 1A", "book>seats:hold 2A, 3A, 4A...", "seats!x:all held, nobody pays", "yara!:is there a window seat?", "book>wait:all taken", "wait>yara:all taken"],
      ask: "Every 15 minutes, somebody holds all the window seats of a flight again, and never pays. Real customers don't find a single one. What do you do?",
      a: ["First, holding has to cost something. Nobody can hold more seats than they have passengers. And after five unpaid holds in a day, the next one needs a card. With two, I'd stop normal people, because they come back three times.",
          "Second, the fuller the flight, the shorter the hold. With 100 free seats, 15 minutes are fine. With the last few, it's ten. Not less, because people need eight. That's more work for the program, and seats come back sooner.",
          "And I'd look for the pattern, not at single requests: 40 holds on one flight that all end unpaid, and start again in the same second. Those have to go through the waiting room and prove that they're people. That may annoy a few real customers. A flight without any window seat annoys all of them."],
      line: "If blocking something is free, somebody will block it." },
    { id: "half", t: "The partner has confirmed, and then our server dies", red: ["book", "orders"],
      go: ["book>partner:confirm", "partner>book:confirmed", "book!x:crashes", "book>orders:what's still open?", "orders>book:7731: ask the partner", "book>partner:what about 7731?", "partner>book:confirmed", "book>seats:14C sold to 7731"],
      ask: "Marco has a seat from Madrid to Berlin. Our own flight to Madrid isn't sold yet, and the server that was doing it is gone. Who notices, and what happens?",
      a: ["The order notices. Each step was written down before it was done, so it says: the money is set aside, and the partner is being asked to confirm. Every ten seconds, the other servers look for orders that haven't moved for a while. If two find the same one, only one goes on, because each step is saved with a condition, just like a seat.",
          "The next server can't know whether the partner got the last message. So it asks with our number, hears 'confirmed', and goes on with our own seat. That one is still held, because the hold was extended when he paid.",
          "If our seat were gone after all, there are two ways: another seat on the same flight, or cancelling at the partner, letting go of the money and telling Marco. It just mustn't stay like that. So an order that's still open an hour after the partner's 'confirmed' lands on a person's desk."],
      line: "Write down what you're about to do. Then somebody else can finish it." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "price", q: "The search said $189. When Marco pays, it's $212. What happened, and what do you do?",
      weak: "Prices change. He has to pay the new one.",
      strong: "The copy for searching was a few seconds old, or somebody bought the last cheap seat in between. I can't avoid that, but it mustn't happen at the last moment. So the price is fixed when the seat is held: the row says '14C, $189, until 12:15'. Between searching and holding, it can still change. Then he sees both numbers before he types anything, and can say no. The price always comes from our row, and never from his browser. Otherwise somebody sets it to one dollar. If he needs more than 15 minutes, the offer is over, and he sees today's price.",
      real: { t: "IATA, the association of the airlines, says that saving results is the only way to deal with that many searches in near real time, and that a price can therefore change slightly after the click.", u: "https://airlines.iata.org/2025/11/03/toward-more-efficient-online-shopping-search" } },
    { id: "cancel", q: "A customer cancels after 20 hours. What has to happen?",
      weak: "We delete the booking and send the money back.",
      strong: "Nothing is deleted. The order gets a new state: 'cancelled, money to return'. The seat becomes free, if it still belongs to this order, and can be sold again. The money comes after that, with the number of the order, so that two clicks don't lead to two refunds. If a partner flies the second half, it has to cancel, too, and that can fail. So these are steps, just like when buying, only backwards. And the rule about the money belongs in data and not in code: free within 24 hours, later depending on the ticket. When the rule changes, old tickets keep the one they were bought with." },
    { id: "group", q: "A family of five wants to sit together. Does your design still work?",
      weak: "They book five seats, one after the other.",
      strong: "Then they may end up with three, because the other two are gone. So it's one transaction with five rows, each with the condition 'if it's still free'. If only four change, everything is undone, and they see five other seats. There's one trap. If two families want some of the same seats, each can hold one that the other needs, and both wait for each other. So I always take seats in the same order, by their number. Then one waits, and the other gets through. And the page suggests five free seats next to each other, instead of letting them click on single ones." },
    { id: "stale", q: "The copy is three seconds behind. How often does somebody click on a seat that's gone?",
      weak: "That can't happen. It's only three seconds.",
      strong: "Let me work it out for a popular flight. Of the last 20 seats, one is taken every three minutes, and a hold counts, too. In the three seconds of delay, one is taken in 1 of 60 cases, and it's only sometimes the one they want. But people don't click right away. They look at the page for a minute, and in a minute, one of the 20 is taken in 1 of 3 cases. So the open page is 20 times worse than our delay. I'd refresh the seats while somebody's looking at them, and make 'just taken' friendly: the next best seat is already selected." },
    { id: "split", q: "How would you split the database if one isn't enough anymore?",
      weak: "By customer, so that everyone finds their bookings in one place.",
      strong: "First I'd ask whether I have to. Six bookings a second is very little, and 50 million rows fit on one machine. If it's needed, I'd split by flight and date. The hard part of a booking is about the seats of one flight, and they stay together. So a condition over several rows still works in one transaction. Orders go somewhere else, split by customer, because people look for their own. A trip with two of our flights can then touch two parts. I already have a way for that: hold both, then confirm both, as with the partner. What I'd avoid is splitting the seats of one flight." },
    { id: "agents", q: "AI assistants now search for flights on behalf of people. One of them asks 10,000 times for one trip. What do you do?",
      weak: "We block all programs.",
      strong: "I wouldn't block them, because there's a customer behind some of them. But they don't get the same door. Each assistant needs a key, and a key comes with a number of searches for each booking. Whoever searches a lot and never books pays for it. Then I'd offer them a better question: not 10,000 single ones, but 'the cheapest days in May', with an answer that's worked out in advance every hour. The booking doesn't notice any of this, because searches never touch it. And a booking by an assistant gets the same hold and the same limits as one by a person.",
      real: { t: "OAG, which collects flight data, estimates 10,000 to 20,000 searches for each ticket today. It says that Amadeus and Sabre both expect up to 200,000.", u: "https://www.oag.com/look-to-book-travel-tech-architecture" } },
    { id: "prove", q: "How do you show that no seat is ever sold twice?",
      weak: "We try it by hand with two browsers.",
      strong: "First, a rule in the database: for each flight and each seat, there can be only one valid ticket. Even if our code has a mistake, the second one is refused. Then a test in which 1,000 programs fight for 50 seats, while servers are killed at random. At the end, there have to be exactly 50 tickets and 50 payments, and no amount that's still set aside. That runs after every change. And every night, a query looks for seats with two people, for tickets without money, and for money without a ticket. It should never find anything. If it does, somebody gets a message." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design without the partner airline.",
      strong: "One Postgres with three tables: flights, seats with their hold in the row, and orders. FastAPI in front of it. Searches ask a read copy of the same database, with an index on route and date. That's enough for a few hundred a second. Taking a seat is one command with a condition. Paying goes through a provider that can set money aside, and every minute, a Celery job looks for orders that got stuck. No waiting room, no partner, and exactly as many tickets as seats. Then I'd add the waiting room, because the first sale will come, and after that the partner." }
  ]
});
