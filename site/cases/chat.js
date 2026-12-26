// Chat app. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const OPEN = [
  { m: ["asha>gwA:Open a line, and keep it", "ben>gwB:Open a line, and keep it"], c: "Each phone connects once." }
];
const LOOKUP = [
  { m: "chat>reg:Which gateway has Ben?", c: "The chat service asks." },
  { m: "reg>chat:Gateway 7", c: "One lookup." },
  { m: "chat>gwB:Running late", c: "Sent to the right server." },
  { m: "gwB>ben:Running late", c: "It reaches his phone." }
];
const SENT = [
  { m: "asha>gwA:Running late (ID a7f)", c: "Her phone gives it an ID." },
  { m: "gwA>chat:Running late (ID a7f)", c: "The gateway passes it on." },
  { m: "chat>db:Store it as message 42", c: "Saved on several machines." },
  { m: "db>chat:Stored", c: "It can't get lost now." },
  { m: "chat>q:To do: deliver message 42", c: "A job for later." },
  { m: "chat>gwA:It's safe", c: "Only after both." },
  { m: "gwA>asha:One tick", c: "She sees it was sent." }
];
const BOOKMARK = [
  { m: ["chat>inbox:Ben's inbox, entry 908", "chat>push:New message for Ben"], c: "A pointer is added, and a notification asked for." },
  { m: "push>ben:1 new message", c: "His phone shows it." },
  { m: "ben>gwB:I have everything up to entry 907", c: "His bookmark." },
  { m: "inbox>gwB:What's after it: entry 908", c: "Only that is read." },
  { m: "gwB>ben:Message 43", c: "Nothing is missing." }
];
const ONECOPY = [
  { m: "chat>db:Store the text once", c: "One copy." },
  { m: "chat>q:To do: deliver message 88", c: "A job for the workers." },
  { m: "q>fan:Deliver message 88", c: "A worker takes it." },
  { m: ["fan>inbox:Add a pointer to 200 inboxes", "fan>gwB:Message 88"], c: "Pointers for all, the text to those online." },
  { m: "gwB>ben:Dinner at 8?", c: "Ben sees it." }
];
const WATCHING = [
  { m: "asha>gwA:I'm looking at Ben's chat", c: "Her app asks to be told." },
  { m: "gwA>pres:Asha is watching Ben", c: "It's noted." },
  { m: "pres>gwA:Ben is online", c: "From his heartbeats." },
  { m: "gwA>asha:Ben is online", c: "Only she is told." }
];

CASE({
  id: "chat",
  name: "Chat app",
  prompt: "Design a chat app like WhatsApp: one-to-one and group messages, delivered in real time, and never lost.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many people are connected at the same moment?", key: true,
      a: "500 million people use it each day, and about 100 million are connected at once.",
      why: "Open connections, not messages, decide how many front-line servers you need." },
    { q: "Do messages have to survive if the phone is off?", key: true,
      a: "Yes. A message must never be lost, even if the phone is off for a week. We also keep the history, so a new device can load old chats.",
      why: "You have to store before you confirm, and keep track of what each person hasn't received." },
    { q: "Should I use WebSockets?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision to make. Ask how quickly messages must arrive, then choose." },
    { q: "How big can a group get?", key: true,
      a: "Up to 1,000 people.",
      why: "At 1,000 you can still write something for every member. At a million you couldn't." },
    { q: "What should the chat bubbles look like?", key: false,
      a: "Leave that to the design team.",
      why: "It doesn't change a single server." },
    { q: "Does the order of messages matter?", key: true,
      a: "Inside one chat, everyone must see the same order. Between chats, it doesn't matter.",
      why: "A huge simplification. You need one small counter per chat, not one for the whole world." },
    { q: "Do we need stickers and polls?", key: false,
      a: "Not today.",
      why: "They're just other kinds of message. Leaving them out is fine, but the answer wouldn't change your design." },
    { q: "Can one person use several devices?", key: true,
      a: "Yes. A phone and up to four others, all showing the same messages.",
      why: "You now track what each device has received, and the sender's own devices need a copy too." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Connections decide the servers. Groups decide the load.",
    intro: "500 million people use the app each day. Move the controls and see which number grows fastest.",
    inputs: [
      { k: "online", label: "People connected at once", min: 10, max: 200, step: 10, val: 100, f: v => v + " million" },
      { k: "per", label: "Connections per gateway server", min: 100, max: 1000, step: 100, val: 500, f: v => v < 1000 ? v + ",000" : "1 million" },
      { k: "sent", label: "Messages each person sends a day", min: 10, max: 100, step: 10, val: 40, f: v => String(v) },
      { k: "reach", label: "People who receive each message, on average", min: 1, max: 50, step: 1, val: 5, f: v => String(v) }
    ],
    out: [
      { f: v => N(Math.ceil(v.online * 1000 / v.per)), t: "gateway servers, before any spare" },
      { f: v => ABOUT(500e6 * v.sent / 86400 * 3), t: "messages sent a second, at three times the average" },
      { f: v => ABOUT(500e6 * v.sent / 86400 * 3 * v.reach), t: "deliveries a second at that peak, each one also an inbox write" }
    ],
    say: v => `${v.online} million open connections at ${v.per < 1000 ? v.per + ",000" : "a million"} per server is ${N(Math.ceil(v.online * 1000 / v.per))} gateways, plus spare. 500 million people sending ${v.sent} messages a day is about ${ABOUT(500e6 * v.sent / 86400)} a second on average, so I'd plan for ${ABOUT(500e6 * v.sent / 86400 * 3)} at peak. If each message reaches ${v.reach} ${v.reach === 1 ? "person" : "people"}, that's ${ABOUT(500e6 * v.sent / 86400 * 3 * v.reach)} deliveries a second.${v.reach > 2 ? " So delivering is the heavy part, not sending." : ""}`,
    more: v => [
      `To do this in your head, call a day 100,000 seconds. ${N(500 * v.sent / 1000)} billion messages a day is then about ${ABOUT(500e6 * v.sent / 1e5)} a second. Being 15% off doesn't change any decision here.`,
      `Storage grows steadily. ${N(500 * v.sent / 1000)} billion messages a day at about 200 bytes each is ${N(500e6 * v.sent * 200 / 1e12)} TB a day, before you keep extra copies.`,
      `Every delivery also adds an entry to someone's inbox. At about 40 bytes each, that's another ${+(500e6 * v.sent * v.reach * 40 / 1e12).toFixed(1)} TB a day, and it makes the inboxes the busiest store.`,
      "WhatsApp reported more than 2 million connections on one server in 2012. I'd plan for far fewer. When a server dies, every phone on it reconnects at the same moment."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "asha", k: "caller", c: 0, r: 1.05, t: ["Asha's", "phone"], from: 0 },
    { id: "ben", k: "caller", c: 5, r: 1.05, t: ["Ben's", "phone"], from: 0 },
    { id: "chat", k: "service", c: 2, r: 1.05, t: ["Chat", "service"], from: 0 },
    { id: "db", k: "store", c: 2, r: 2.2, t: ["Message", "store"], s: "all texts", from: 0 },
    { id: "gwA", k: "service", c: 1, r: 1.05, t: ["Gateway 1"], from: 1 },
    { id: "gwB", k: "service", c: 4, r: 1.05, t: ["Gateway 7"], from: 1 },
    { id: "reg", k: "store", c: 3, r: 2.2, t: ["Connection", "registry"], from: 2 },
    { id: "inbox", k: "store", c: 4, r: 2.2, t: ["Inboxes"], from: 6 },
    { id: "push", k: "vendor", c: 4, r: 0, t: ["Apple and", "Google push"], from: 6 },
    { id: "q", k: "queue", c: 3, r: 0, t: ["Delivery", "queue"], from: 7 },
    { id: "fan", k: "worker", c: 3, r: 1.05, t: ["Fan-out", "workers"], from: 7 },
    { id: "pres", k: "store", c: 1, r: 2.2, t: ["Who's", "online"], s: "in memory", from: 8 }
  ],
  edges: [
    ["asha", "chat", { to: 0 }], ["ben", "chat", { to: 0 }],
    ["asha", "gwA"], ["gwA", "chat"],
    ["chat", "gwB", { to: 6 }], ["gwB", "ben"],
    ["chat", "db"],
    ["chat", "reg", { to: 6 }],
    ["chat", "inbox", { to: 6, mx: 714 }], ["chat", "push", { to: 6, mx: 714 }],
    ["gwB", "inbox", { l: "catch up", la: "r" }], ["push", "ben", { r: "hv" }],
    ["chat", "q", { r: "vh" }], ["q", "fan"], ["fan", "gwB"], ["fan", "reg", { l: "where is he?", la: "l" }],
    ["fan", "inbox"], ["fan", "push"],
    ["gwA", "pres"]
  ],
  notes: [
    { n: "db", from: 3, to: 4, t: "stored, then ticked" },
    { n: "db", from: 5, t: "by chat and month" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    asha: { job: "Gives every message its own ID, and sends it again until the server confirms." },
    ben: { job: "Shows messages in number order, and asks for anything that's missing." },
    gwA: { job: "Holds Asha's open connection and passes messages along. It makes no decisions.",
      gone: "Asha's phone reconnects to another gateway within about a minute. That's why gateways are kept simple.", hurts: ["asha"] },
    chat: { job: "Checks that Asha belongs to the chat, gives the message the next number, stores it, and queues its delivery.",
      gone: "Phones stay connected, but nobody can send anything.", hurts: ["gwA", "q"] },
    db: { job: "Keeps every message, grouped by chat and month, in order. It also knows who is in each chat.",
      gone: "Nothing can be confirmed as sent, so sending stops. That's better than losing messages.", hurts: ["chat"] },
    q: { job: "Holds delivery jobs when more arrive than the workers can handle.",
      gone: "Sending can only go as fast as delivering. At midnight on New Year's Eve, everyone waits.", hurts: ["chat", "fan"] },
    fan: { job: "Adds a pointer to the inbox of everyone in the chat, the sender too. Then it finds who is connected and sends them the message.",
      gone: "Messages are stored and ticked, but nobody receives them.", hurts: ["gwB", "push", "inbox"] },
    reg: { job: "Remembers which gateway holds each device. If a gateway's own heartbeat stops, its entries stop counting.",
      gone: "Everyone looks offline. Messages wait in the inboxes until the gateways fill the registry again.", hurts: ["fan"] },
    inbox: { job: "One ordered log per person, across all their chats. Each numbered entry points to a message. A device's bookmark is the last entry it has with no gaps.",
      gone: "A phone that was off has to check every chat to find out what it missed.", hurts: ["gwB", "ben"] },
    gwB: { job: "Holds Ben's open connection, and sends him messages the moment they arrive. If he doesn't confirm, it closes the line, so his phone reconnects and catches up.",
      gone: "Ben's phone notices the dead line and reconnects to another gateway, with nothing lost.", hurts: ["ben"] },
    push: { job: "Wakes a phone whose app is closed. Only Apple and Google can do that.",
      gone: "Ben sees new messages only when he happens to open the app.", hurts: ["ben"] },
    pres: { job: "Knows who is online from their heartbeats, and tells only people who are looking.",
      gone: "'Online' and 'last seen' disappear. Every message still arrives.", hurts: [] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Everyone keeps a line open", on: ["asha", "gwA", "gwB", "ben"],
      say: "Asha wants to tell Ben that she's late. A server can't call a phone out of nowhere. So each app opens one connection to a <b>gateway</b>, a server that only holds connections, and keeps it open. Now the server can speak first.",
      go: OPEN,
      why: "News can be pushed the moment it arrives.",
      tell: "Each client holds a WebSocket to a stateless-logic gateway tier.",
      m: ["Open connections", "100,000,000"] },
    { t: "Write down who is where", on: ["reg"],
      say: "There are 200 gateways, and Asha and Ben are on different ones. A <b>registry</b>, a fast list in memory, notes which gateway holds each device. A gateway removes a phone that goes silent.",
      go: [{ m: "reg!:Note: Asha is on gateway 1", c: "Her gateway writes it down." },
        { m: "reg!:Note: Ben is on gateway 7", c: "So does his." }],
      why: "Any server can now find Ben with one lookup.",
      tell: "A connection registry maps each device to its gateway, with expiry.",
      m: ["Gateway servers", "200"] },
    { t: "Asha presses send", on: ["chat"],
      say: "Her phone gives the message an ID and sends it down the open line. The gateway only passes it on. The <b>chat service</b> makes the decisions.",
      go: [{ m: "asha>gwA:Running late", c: "Down the open line." },
        { m: "gwA>chat:Running late", c: "The gateway only passes it on." }],
      why: "Connection handling and chat rules can be changed and scaled apart.",
      tell: "Gateways are kept dumb, and the chat logic sits behind them.",
      m: ["Ticks on Asha's screen", "0"] },
    { t: "Store it, then say 'sent'", on: ["db", "q"],
      say: "It's stored as message 42, and a delivery job goes into a <b>queue</b>, a waiting line of jobs. Only after both does Asha see one tick. If anything fails before that, her phone sends it again.",
      go: [{ m: "chat>db:Store it as message 42", c: "The next number in this chat." },
        { m: "db>chat:Stored", c: "On several machines." },
        { m: "chat>q:To do: deliver message 42", c: "A job in a queue." },
        { m: "chat>gwA:It's safe", c: "Only after both." },
        { m: "gwA>asha:One tick", c: "She sees it was sent." }],
      why: "A tick is a promise that the message won't be lost.",
      tell: "I persist and enqueue before acknowledging, and the client retries until then.",
      m: ["Ticks on Asha's screen", "1"] },
    { t: "Put it in Ben's inbox", on: ["fan", "inbox"],
      say: "Delivery is a separate job, so slow delivery never slows down sending. A <b>worker</b> adds an entry to Ben's <b>inbox</b>, his own list of what's arrived. The entry has its own number, 907, and points to message 42.",
      go: [{ m: "q>fan:Deliver message 42", c: "A worker takes the job." },
        { m: "fan>inbox:Ben's entry 907: see message 42", c: "An entry that points to the text." }],
      why: "Everything Ben has to receive is in one ordered list.",
      tell: "Workers fan out a pointer into each recipient's inbox log.",
      m: ["Ticks on Asha's screen", "1"] },
    { t: "Find Ben and deliver it", on: [],
      say: "Then the worker asks where Ben is, and hands the message to gateway 7. When the first of Ben's devices confirms, that news goes into Asha's inbox, and she sees a second tick.",
      go: [{ m: "fan>reg:Which gateway has Ben?", c: "The worker asks." },
        { m: "reg>fan:Gateway 7", c: "From the registry." },
        { m: "fan>gwB:Message 42", c: "To the right server." },
        { m: "gwB>ben:Running late", c: "Down his open line." },
        { m: "ben>gwB:Got it", c: "His phone confirms." },
        { m: "fan>inbox:For Asha: Ben has it", c: "Noted in her inbox." },
        { m: "gwA>asha:Second tick", c: "She sees it arrived." }],
      why: "The second tick means a device really has it.",
      tell: "Delivery is acknowledged by the device, and the receipt goes back to the sender.",
      m: ["Ticks on Asha's screen", "2"] },
    { t: "Ben steps into a lift", on: ["push"], cut: ["gwB>ben"],
      say: "His line drops. New messages still go into his inbox, as entries 908 and 909. Apple or Google, whose <b>push</b> service can wake a phone, shows a notification once he has signal again. Asha sees one tick on these, not two.",
      go: [{ m: "fan>inbox:Ben's entries 908 and 909", c: "They're kept for him." },
        { m: "fan>gwB:Message 43", c: "A try to deliver." },
        { m: "gwB!x:No answer from Ben", c: "His line is gone." },
        { m: "fan>push:Tell Ben there's news", c: "Apple or Google can reach his phone." },
        { m: "push>ben:2 new messages", c: "Shown once he has signal." }],
      why: "Nothing depends on Ben being online.",
      tell: "Offline users get a push notification, and messages wait in the inbox.",
      m: ["Waiting for Ben", "2 messages"] },
    { t: "Back online", on: [],
      say: "He reconnects, maybe to a different gateway, and sends his <b>bookmark</b>: entry 907. The server reads the entries after it, fetches those messages and sends them. There are no gaps, and the phone ignores any repeat.",
      go: [{ m: "ben>gwB:I have everything up to entry 907", c: "His bookmark." },
        { m: "inbox>gwB:Entries 908 and 909", c: "What came after." },
        { m: "gwB>ben:Messages 43 and 44", c: "The texts, from the store." }],
      why: "Each device gets exactly what it missed.",
      tell: "On reconnect, the client syncs from its last inbox cursor.",
      m: ["Waiting for Ben", "0 messages"] },
    { t: "A group of 200", on: [],
      say: "In a group of 200, the text is stored once. Workers add a short <b>pointer</b> to each member's inbox, and send the message to those who are connected.",
      go: ONECOPY,
      why: "Each member has one place to look, and the text exists once.",
      tell: "I fan out pointers, not copies, for group messages.",
      m: ["Copies of the text", "1"] },
    { t: "Is Ben online?", on: ["pres"],
      say: "Online status changes all the time, and hardly anyone looks. So it lives in memory, fed by a <b>heartbeat</b>, a small regular 'still here'. It goes only to people who have Ben's chat open.",
      go: WATCHING,
      why: "A few watchers are told, not all 300 contacts.",
      tell: "Presence is ephemeral, and published only to active subscribers.",
      m: ["Contacts who are told", "1 of 300"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "connect", short: "Reach the phone",
      ask: "Asha sends a message. Ben's app is open but idle. How does the message get onto his screen?",
      opts: [
        { t: "Ben's app asks for new messages every 5 seconds", red: ["chat", "ben"],
          go: [{ m: "ben>chat:Anything new?", c: "His app asks." },
            { m: "chat>ben:No", c: "Nothing." },
            { m: "ben>chat:Anything new?", c: "5 seconds later." },
            { m: "chat>ben:No", c: "Still nothing." },
            { m: "chat!x:20 million such questions a second", c: "From 100 million phones." }],
          fx: "100 million phones asking every 5 seconds is 20 million requests a second, and almost every answer is 'nothing new'. A message still waits 2.5 seconds on average." },
        { t: "Ben's app asks once, and the server holds the request open until there's news", red: ["chat"],
          go: [{ m: "ben>chat:Tell me when there's news", c: "The request is held open." },
            { m: "asha>chat:hi", c: "A message arrives." },
            { m: "chat>ben:hi", c: "The held request is answered." },
            { m: "ben>chat:Tell me when there's news", c: "He has to ask again." },
            { m: "chat!:A new request after each message", c: "And another for sending." }],
          fx: "This is long polling. It works, and it's a good fallback. But after every message the phone has to ask again, and Ben's own messages need separate requests." },
        { t: "Keep one two-way connection open (a WebSocket)", best: true,
          go: [...OPEN,
              { m: "asha>gwA:hi", c: "Asha sends." },
              { m: "gwA>chat:hi", c: "Passed on." },
              { m: "chat>gwB:hi", c: "The server speaks first." },
              { m: "gwB>ben:hi", c: "It's on his screen." }],
          fx: "The server can speak first. An idle connection costs a little memory and a small heartbeat. A layer of gateway servers does nothing except hold these lines." }
      ],
      beats: [
        "The server has the news, so it needs a way to speak first, to 100 million phones at once.",
        "I'd keep a WebSocket open from each phone to a thin layer of gateways, separate from the chat logic.",
        "Gateways now hold state. They're harder to deploy and balance, and when one dies, every phone on it has to reconnect.",
        "If updates came every few minutes, as with order tracking, I'd use push notifications or polling instead."
      ],
      real: { t: "WhatsApp reported more than 2 million open connections on a single server in 2012.", u: "https://blog.whatsapp.com/1-million-is-so-2011" } },

    { id: "route", short: "Find the recipient",
      ask: "Ben is connected to one of 200 gateways. How does Asha's message reach the right one?",
      opts: [
        { t: "Send every message to all 200 gateways", red: ["gwA", "gwB"],
          go: [{ m: ["chat>gwA:hi, for Ben", "chat>gwB:hi, for Ben"], c: "Every gateway is told." },
            { m: ["gwA!x:Not one of mine", "gwB!:Ben is mine"], c: "199 of 200 throw it away." }],
          fx: "Every gateway now has to look at every message in the world: about 690,000 a second at peak, almost all for people it doesn't hold." },
        { t: "Work out Ben's gateway from his user ID", red: ["gwB"],
          go: [{ m: "ben!:I'm always sent to gateway 7", c: "His user ID decides." },
            { m: "gwB!x:But that's far from where he is", c: "He can't use a closer one." }],
          fx: "No lookup needed, and with consistent hashing, a way to share people out, only a few move when servers change. But Ben can't use the gateway closest to him, and something at the front door has to send each person to exactly the right server." },
        { t: "Write down who is on which gateway, and look it up", best: true,
          go: LOOKUP,
          fx: "The registry says 'Ben: gateway 7'. One lookup, one delivery. People can connect to any healthy gateway, including the closest one." }
      ],
      beats: [
        "Any gateway might hold Ben, and asking all 200 for every message doesn't scale.",
        "I'd keep a registry in Redis that maps each device to its gateway. The gateway adds its own phones, and removes the ones that go silent. One heartbeat per gateway covers them all, so if it dies, its entries stop counting.",
        "It's a lookup for every recipient, and an entry can be wrong for about 30 seconds after a phone drops off.",
        "If most traffic were in large shared channels, I'd map each channel to a server instead of each person."
      ],
      real: { t: "Slack does it the other way round. Each channel is hashed to one channel server, which passes messages to every gateway that has a subscriber.", u: "https://slack.engineering/real-time-messaging/" } },

    { id: "ack", short: "Say 'sent' safely", touch: ["chat", "db"],
      ask: "When should Asha's app show the first tick?",
      opts: [
        { t: "As soon as the gateway receives the message", red: ["gwA"],
          go: [{ m: "asha>gwA:hi", c: "Asha sends." },
            { m: "gwA>asha:One tick", c: "Straight away." },
            { m: "gwA!x:The server crashes", c: "The message was only in memory." },
            { m: "asha!x:It shows 'sent', but it's gone", c: "A broken promise." }],
          fx: "Fast. But if that server dies a moment later, the message is gone while Asha's screen says it was sent." },
        { t: "When Ben's phone confirms it", red: ["ben", "asha"],
          go: [{ m: "asha>gwA:hi", c: "Asha sends." },
            { m: "gwA>chat:hi", c: "Passed on." },
            { m: "chat>gwB:hi", c: "Towards Ben." },
            { m: "gwB!x:Ben's phone is off", c: "No confirmation." },
            { m: "asha!x:Still waiting for a tick", c: "It looks as if it failed." }],
          fx: "Ben's phone is off, so Asha looks at a clock icon all day. The message is safe, but it looks as if it failed." },
        { t: "Once the message is stored on more than one machine", best: true,
          go: [...SENT.slice(0, 4), ...SENT.slice(5)],
          fx: "A tick now means 'we have it, and we won't lose it'. Reaching Ben is a second, separate tick." }
      ],
      beats: [
        "A message must never be lost, so 'sent' has to mean 'stored', not 'one server saw it'.",
        "I'd write the message to storage in more than one data centre, record that it still has to be delivered, and only then confirm. The phone gives each message its own ID and resends until confirmed, and the server never stores the same ID twice.",
        "Every send waits for two writes, which is a few milliseconds, and the server has to check for repeats.",
        "For typing indicators I'd skip storage completely, because losing one costs nothing."
      ],
      real: { t: "Slack treats typing indicators exactly that way. They travel over the open connection and are never saved to the database.", u: "https://slack.engineering/real-time-messaging/" } },

    { id: "order", short: "Agree on the order", touch: ["chat", "db"],
      ask: "Asha and Ben both send at the same moment. How do all phones end up showing the same order?",
      opts: [
        { t: "Sort by the time on each phone", red: ["asha", "ben"],
          go: [{ m: ["asha!:10:04 on her clock: Coming?", "ben!:10:01 on his clock: Yes!"], c: "His clock is 3 minutes slow." },
            { m: "chat!x:Shown as: Yes! ... Coming?", c: "The answer comes before the question." }],
          fx: "Every phone agrees, but on the wrong order. Ben's clock is 3 minutes slow, so his answer appears above the question." },
        { t: "Use one counter for every message in the world", red: ["chat", "db"],
          go: [{ m: "chat>db:What's the next number?", c: "One counter for everything." },
            { m: "db!x:690,000 askers a second", c: "All wait in one line." }],
          fx: "The order is perfect everywhere, but nobody needs that. Every message in the world now waits for the same counter. And a jump in a chat's numbers no longer means that a message is missing." },
        { t: "Number the messages inside each chat", best: true,
          go: [{ m: "asha>gwA:Coming?", c: "Asha sends." },
            { m: "gwA>chat:Coming?", c: "Passed on." },
            { m: "chat>db:Chat 812: number 42", c: "The next one in this chat." },
            { m: "db!:42 is now taken", c: "Nobody else can use it." }],
          fx: "Chat 812 has messages 41, 42 and 43. Every phone sorts them the same way, and a phone that has 41 and 43 knows that 42 is missing." }
      ],
      beats: [
        "Everyone in a chat must see the same order, but two different chats have nothing to do with each other.",
        "I'd give each chat its own counter, and stamp each message with the next number when it's stored. The store refuses a number that's taken, so if two servers both try 43, one has to take 44.",
        "All sends in one chat now go through one counter, so a very busy chat can only go as fast as that counter.",
        "For a live event with thousands of messages a second, I'd sort by IDs based on server time and accept small differences."
      ] },

    { id: "store", short: "Lay out the storage", touch: ["db"],
      ask: "The most common read is 'show me the latest messages in this chat'. How do you spread 20 billion messages a day across machines?",
      opts: [
        { t: "By message ID, so the load is perfectly even", red: ["db"],
          go: [{ m: "chat>db:Latest in chat 812?", c: "The common read." },
            { m: "db!x:Every machine has to be asked", c: "Its messages are everywhere." }],
          fx: "Writes are beautifully even. But opening one chat now means asking every machine for a few messages and stitching them together." },
        { t: "By the person who sent them", red: ["db"],
          go: [{ m: "chat>db:Latest in chat 812?", c: "The common read." },
            { m: "db!x:10 senders, 10 places to read", c: "The chat is split up." }],
          fx: "Everything Asha wrote is together, but a chat between 10 people lives in 10 places." },
        { t: "By chat and month, sorted by message number", best: true,
          go: [{ m: "chat>db:Chat 812, December", c: "The key is chat and month." },
            { m: "db>chat:Messages 41, 42, 43", c: "One place, already in order." }],
          fx: "Opening a chat reads one place, already in order, or two when a month has just started. The month stops a ten-year-old group from growing into one enormous block." }
      ],
      beats: [
        "People open a chat and read the end of it, so messages that are read together should be stored together.",
        "I'd use a wide-column store, a database made for huge numbers of rows on many machines, such as Cassandra or ScyllaDB, split by chat and month, and sorted by message number.",
        "It answers one question well. Search needs another copy of the data, and in a quiet chat I may have to read back through several months to fill one screen.",
        "Below a few thousand messages a second, I'd use Postgres with an index on chat and number."
      ],
      real: { t: "Discord splits messages by channel and time window. Its channels can be far bigger than our groups, and one hot channel could slow the whole cluster. So they merge identical reads before they reach the database.", u: "https://discord.com/blog/how-discord-stores-trillions-of-messages" } },

    { id: "offline", short: "Catch up after offline",
      ask: "Ben's phone was off for two days, and his laptop wasn't. How does each device get exactly what it missed?",
      opts: [
        { t: "Mark every message as delivered or not, for each device", red: ["db"],
          go: [{ m: "chat>db:Message 43", c: "Stored once." },
            { m: "chat>db:43: not yet on the phone", c: "A mark per device." },
            { m: "chat>db:43: not yet on the laptop", c: "And another." },
            { m: "db!x:6 writes for 1 message", c: "Say he has five devices." }],
          fx: "This can work if you delete each mark once it's confirmed. But with five devices, one message becomes six writes. A bookmark is one number per device, however many messages it covers." },
        { t: "Load the last 50 messages of every chat again", red: ["chat", "db"],
          go: [{ m: "ben>gwB:I'm back", c: "After two days." },
            { m: "gwB>chat:Last 50 of all 200 chats", c: "Load everything again." },
            { m: "chat>db:200 reads", c: "One per chat." },
            { m: "db!x:10,000 messages", c: "Most of them he has." }],
          fx: "Simple. But Ben is in 200 chats, so that's 10,000 messages to fetch, and he already has most of them. And a chat with 51 new ones needs a second request." },
        { t: "Keep one ordered inbox per person, and a bookmark per device", best: true,
          go: BOOKMARK,
          fx: "Ben's inbox has its own numbers, across all his chats. The phone says 'I have everything up to entry 907' and gets what comes after. The laptop's bookmark is further along. Both read the same log." }
      ],
      beats: [
        "Devices go offline for different lengths of time, and each one needs only its own gap.",
        "I'd add a pointer to the inbox log of everyone in the chat, Asha too, so her laptop shows what she sent from her phone. Each device keeps a bookmark. If the app is closed, I'd also send a push notification through Apple or Google.",
        "That's an extra write for every recipient, about 3.5 million a second at peak. I'd keep entries for 30 days. A device that's been away longer reloads its chats from the message store.",
        "If people had only a few chats, I'd compare the last number in each chat and skip the inbox."
      ],
      real: { t: "Facebook Messenger keeps an ordered queue of updates for each user, and a bookmark for how far the app has got. The bookmark stays put while the phone is offline.", u: "https://engineering.fb.com/2014/10/09/production-engineering/building-mobile-first-infrastructure-for-messenger/" } },

    { id: "groups", short: "Fan out to a group",
      ask: "Someone posts in a group of 1,000 people. How many copies do you make?",
      opts: [
        { t: "1,000 full copies, one for each member", red: ["inbox"],
          go: [{ m: "chat>inbox:1,000 full copies", c: "One for each member." },
            { m: "inbox!x:200 KB for one short text", c: "Five times what pointers need." }],
          fx: "One 200-byte text becomes 200 KB, about five times what pointers need. That's fine in a small group, but a busy large one repeats it all day. Editing or deleting it means finding 1,000 copies." },
        { t: "One copy, and each member's phone checks the group for news", red: ["ben", "db"],
          go: [{ m: "chat>db:Store it once", c: "Cheap to write." },
            { m: "ben>gwB:News in any of my 200 chats?", c: "His phone wakes up." },
            { m: "gwB>chat:Check all 200", c: "One by one." },
            { m: "db!x:200 reads each time he wakes", c: "Mostly for nothing." }],
          fx: "Cheap to write, and it can work. But Ben is in 200 chats, so every time his phone wakes up the server has to check all 200, and most have nothing new." },
        { t: "One copy of the text, and 1,000 small pointers to it", best: true,
          go: [...ONECOPY.slice(0, 3),
              { m: ["fan>inbox:Add 1,000 small pointers", "fan>gwB:Message 88"], c: "Pointers for all, the text to those online." },
              ONECOPY[4]],
          fx: "The text is stored once. Workers add 'chat 812, December, message 88' to each member's inbox, and send it to those who are connected." }
      ],
      beats: [
        "Each person needs one place to look, but the text only needs to exist once.",
        "I'd store the message once, put a delivery job in a queue, and let workers write a pointer to each member's inbox in parallel.",
        "One post in a large group becomes 1,000 small writes, so the last member may get it a second or two after the first. Catching up also needs a second read, to fetch the texts.",
        "For a channel with 100,000 members or more, I'd stop writing to inboxes and let people read the channel when they open it."
      ],
      real: { t: "Discord found that about 90% of the connections to its large communities weren't actively using them. Sending those far less made fan-out about 90% cheaper.", u: "https://discord.com/blog/maxjourney-pushing-discords-limits-with-a-million-plus-online-users-in-a-single-server" } },

    { id: "presence", short: "Show who's online",
      ask: "Ben opens the app. Who needs to be told that he's online?",
      opts: [
        { t: "All his contacts, straight away", red: ["gwA", "gwB", "fan"],
          go: [{ m: "ben>gwB:I'm online", c: "He opens the app." },
            { m: "gwB!x:Tell all 300 contacts", c: "Each time." },
            { m: "fan!x:300 deliveries", c: "More than the messages." }],
          fx: "With 300 contacts, every time someone opens or closes the app costs 300 deliveries. That soon outweighs the messages themselves." },
        { t: "Nobody. Apps ask every few seconds", red: ["chat", "gwA"],
          go: [{ m: "asha>gwA:Is Ben online?", c: "Her app asks." },
            { m: "gwA>chat:Is Ben online?", c: "Passed on." },
            { m: "chat>gwA:Yes", c: "An answer." },
            { m: "gwA>asha:Yes", c: "She sees it." },
            { m: "asha>gwA:And now?", c: "A few seconds later." },
            { m: "chat!x:The same answer again", c: "Nothing had changed." }],
          fx: "That's polling again. Every open chat keeps asking about someone whose status hasn't changed." },
        { t: "Only the people who have his chat open right now", best: true,
          go: WATCHING,
          fx: "Asha opens Ben's chat, and her app subscribes to his status. When she leaves, it stops. A few watchers instead of 300." }
      ],
      beats: [
        "Status changes far more often than anyone looks at it.",
        "I'd keep it in memory, refresh it with a heartbeat, let it expire after about 30 seconds of silence, and send changes only to people with that chat open.",
        "It can be up to 30 seconds wrong, and it's lost when a server restarts. Nobody minds.",
        "At a support desk, where 'available' decides who gets the next customer, I'd make it exact and store it."
      ],
      real: { t: "Slack sends presence updates only for the people visible on your screen at that moment.", u: "https://slack.engineering/real-time-messaging/" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "gateway", t: "Gateway 7 crashes with 500,000 phones on it", red: ["gwB", "reg"], cut: ["gwB>ben"],
      go: [{ m: "gwB!x:Gateway 7 crashes", c: "500,000 phones were on it." },
        { m: "ben!:His line is dead", c: "The phone notices." },
        { m: "ben!:He waits 0 to 60 seconds", c: "A random time." },
        { m: "reg!x:The registry still says gateway 7", c: "It's out of date for a while." }],
      ask: "What happens in the next 60 seconds, and what could make it worse?",
      a: ["No message is lost, because each one was stored before the tick. Ben's phone notices the dead line and connects to another gateway.",
          "The danger is 500,000 phones doing that in the same second. If each one waits a random time of up to a minute, the other gateways share about 8,300 new connections a second.",
          "For a while the registry still says 'gateway 7'. A failed delivery there counts as offline, so the message waits in the inbox until Ben reconnects with his bookmark."],
      line: "Losing a gateway costs a reconnect, not a message." },
    { id: "lostack", t: "The network drops just after a message is stored", red: ["gwA"],
      go: [{ m: "asha>gwA:hi, ID a7f", c: "The first try." },
        { m: "gwA>chat:hi, ID a7f", c: "Passed on." },
        { m: "chat>db:Store it as message 42", c: "Saved." },
        { m: "gwA!x:The connection drops", c: "No tick reaches Asha." },
        { m: "asha>gwA:hi, ID a7f", c: "Her phone tries again." },
        { m: "gwA>chat:hi, ID a7f", c: "The same ID." },
        { m: "chat!:I already have a7f", c: "Not stored twice." },
        { m: "chat>q:To do: deliver message 42", c: "Queued again, to be sure." },
        { m: "chat>gwA:It's safe, number 42", c: "The same answer." },
        { m: "gwA>asha:One tick", c: "Now she has it." }],
      ask: "Asha never got her tick, so her phone sends it again. What stops Ben from seeing it twice?",
      a: ["Her phone created the message's ID before the first try, and uses the same ID for every retry.",
          "The server keeps a lookup from ID to number, so it answers 'sent, 42' without storing the message again. It does queue the delivery again, in case the first try never got that far.",
          "Ben's phone follows the same rule and ignores a number it already has. So a repeat anywhere on the way does no harm."],
      line: "I can't prevent retries, so I make a retry harmless." },
    { id: "newyear", t: "It's midnight on New Year's Eve, with 10 times the usual traffic", red: ["q", "fan"],
      go: [{ m: "asha>gwA:Happy New Year!", c: "Everyone at once." },
        { m: "gwA>chat:10 times the normal rate", c: "It all arrives." },
        { m: "chat>db:Stored", c: "Sending still works." },
        { m: "chat>q:To do: deliver", c: "The jobs pile up." },
        { m: "q!x:The queue grows fast", c: "Faster than workers." },
        { m: "fan!:The workers catch up later", c: "Messages arrive late." }],
      ask: "You can't keep everything fast for the next five minutes. What do you protect, and what do you give up?",
      a: ["Sending comes first: store the message, queue its delivery and show the tick. The workers fall behind, so messages arrive late instead of failing.",
          "Switch off what nobody will miss for five minutes, such as online status, typing indicators and read receipts.",
          "Add gateways, workers and storage days before. The date is known, and you can't move 100 million connections in a minute. With workers for only three times the average, messages would end up about 12 minutes late."],
      line: "I decide in advance what to switch off, so the messages keep moving." },
    { id: "registry", t: "The connection registry loses its data", red: ["reg", "fan"],
      go: [{ m: "reg!x:The registry is empty", c: "Its data is lost." },
        { m: "fan>inbox:Ben's entry 908", c: "The message is noted." },
        { m: "fan>reg:Which gateway has Ben?", c: "The worker asks." },
        { m: "reg>fan:No idea", c: "He looks offline." },
        { m: "fan>push:Tell Ben there's news", c: "The fallback." },
        { m: "push>ben:1 new message", c: "He's told." },
        { m: "reg!:Note: Ben is on gateway 7", c: "Gateways fill it again." },
        { m: "ben>gwB:I have everything up to entry 907", c: "His bookmark." },
        { m: "inbox>gwB:Entry 908", c: "What's after it." },
        { m: "gwB>ben:Message 43", c: "Nothing lost." }],
      ask: "Nobody knows who is on which gateway. Do messages stop?",
      a: ["Sending still works, because storing a message doesn't need the registry.",
          "Every recipient looks offline, so messages go to the inboxes, and phones get push notifications. It's slower, but nothing is lost.",
          "Each gateway knows who it holds, so within about 30 seconds it writes its entries back. A phone that never lost its line doesn't know it missed anything, so its gateway asks for its bookmark and sends the rest."],
      line: "The registry is a shortcut, not the truth, so I can lose it and rebuild it." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "crash", q: "The chat service stores a message, then crashes before it queues the delivery. What happens?",
      weak: "The queue retries it.",
      strong: "The queue can't retry a job it never got. But Asha has no tick yet, so her phone sends the message again, and the server queues the delivery then. That's why the tick comes after both steps. If I didn't want sending to depend on the queue, I'd save a to-do row with the message and let a relay queue it. That's the outbox pattern." },
    { id: "e2ee", q: "What changes if messages are end-to-end encrypted?",
      weak: "Not much. The connection already uses TLS.",
      strong: "TLS only protects the trip to our servers. Now we store text we can't read, so search, spam checks and link previews move to the phone. Each device has its own keys, so a one-to-one message is encrypted once for each of Ben's devices and each of Asha's others. That ends 'one copy of the text' there, and a new device has to get old chats from the phone. In a group, the sender first shares a key with every member's devices, then sends one encrypted message that the server copies to everyone. When someone leaves, that key changes." },
    { id: "receipts", q: "How do read receipts work in a group of 1,000?",
      weak: "Each reader sends a receipt to everyone in the group.",
      strong: "That's 1,000 readers telling 1,000 people: a million messages for one post. A read receipt is really one number: 'Ben has read this chat up to message 43'. I'd store it per member per chat, send updates only to the author, and show a count. The list of names loads only when the author taps it." },
    { id: "media", q: "How do you send photos and videos?",
      weak: "We put the file inside the message.",
      strong: "Never through the chat path, because one video would block the small messages behind it. The phone uploads the file to object storage in pieces, so a dropped connection can resume. Then it sends a normal message with a link, a tiny preview and a checksum. Ben's phone downloads the file from a CDN when he wants it." },
    { id: "deploy", q: "How do you release a new gateway version without dropping 100 million connections?",
      weak: "We restart the servers one at a time.",
      strong: "Restarting even one drops 500,000 phones at once. I'd stop sending new connections to a gateway, then ask its phones to move over about five minutes, which is fewer than 2,000 a second. Each one reconnects elsewhere with its bookmark, so nobody notices. With 200 gateways I'd do several at a time, and keep spare room for the phones that move." },
    { id: "regions", q: "Asha is in Mumbai and Ben is in São Paulo. Where does their chat live?",
      weak: "In every region, and we keep the copies in sync.",
      strong: "In one home region, because one counter gives out the numbers. Each of them connects to the nearest gateway, and it passes messages to the chat's home. The person far away gets the first tick maybe 300 milliseconds later, which nobody minds in a chat. To survive losing a whole region, the tick also waits for a copy in a second region nearby, which adds some tens of milliseconds." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, but smaller.",
      strong: "Two FastAPI servers holding WebSockets, Redis to pass messages between them, and one Postgres table with messages numbered per chat. No queue and no separate inbox. I'd keep three things from day one: store before the tick, IDs created on the phone, and catching up from the last number. They're cheap now and painful to add later." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a WebSocket?", "A connection between an app and a server that stays open, and that both sides can send on at any time."],
      ["What is a gateway here?", "A server that only holds open connections and passes messages along."],
      ["What is fan-out?", "Taking one message and doing something for each person who should get it."]
    ],
    clarify: [
      ["Which question matters most here?", "Whether messages have to survive a phone being off. It forces storing before confirming."]
    ],
    size: [
      ["Why are connections and deliveries so different?", "Connections set how many gateways you need. Deliveries set the load on workers and inboxes, and grow with group size."]
    ],
    decide: [
      ["Why a bookmark and not a delivered mark?", "A bookmark is one number per device. Marks need a write for every message on every device."]
    ],
    break: [
      ["Which failure should I mention first?", "A lost confirmation. Say that the retry carries the same ID, so nothing is stored twice."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"Two things matter: never lose a message, and keep 100 million connections open.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Store before the tick. Number messages per chat. Catch up from a bookmark."]
    ]
  }
});
