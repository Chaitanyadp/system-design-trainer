// ChatGPT-style chat. The format is described in CLAUDE.md.
CASE({
  id: "chatgpt",
  name: "ChatGPT-style chat",
  prompt: "Design a chat service like ChatGPT: people ask a question, the answer appears word by word, and every conversation is there when they come back.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How many people use it, and how long is an answer?", key: true,
      a: "100 million people a day, with about 10 questions each. An answer is about 400 tokens and takes 10 seconds to write. A token is roughly three quarters of a word.",
      why: "An answer takes 10 seconds, not 10 milliseconds. So hundreds of thousands of them are being written at any moment." },
    { q: "Which model should I use?", key: false,
      a: "Ours, on our own GPUs. Treat it as a service: text goes in, and words come out one by one.",
      why: "Good to know, but the design around it is the same for any model." },
    { q: "How soon must the first words appear?", key: true,
      a: "Within a second. After that, at least as fast as people read.",
      why: "It rules out waiting for the whole answer, and it puts a limit on every step before the model." },
    { q: "What if someone closes the app in the middle of an answer?", key: true,
      a: "The answer should be there when they come back, on any device.",
      why: "So writing an answer can't depend on a connection. That changes the whole middle of the design." },
    { q: "Should I use WebSockets?", key: false,
      a: "What would you pick, and why?",
      why: "That's your decision. Ask who has to talk to whom, then choose." },
    { q: "How long do we keep conversations?", key: true,
      a: "Until the person deletes them. A deleted one must really be gone within 30 days.",
      why: "Storage grows forever, old chats are hardly ever opened, and a delete has to reach every copy." },
    { q: "Do free and paying users get the same?", key: true,
      a: "No. When it's full, paying users go first, and free users may get a smaller model.",
      why: "There will be times when not everyone fits, so you need a place to wait and a rule for who goes first." },
    { q: "Do we need voice and pictures?", key: false,
      a: "Not today.",
      why: "They'd bring other models, but a message would still take the same path." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "Count the answers in progress, not the requests",
    intro: "Traffic at the busiest time is three times the average. Move the controls and see how many answers are being written at the same moment.",
    inputs: [
      { k: "dau", label: "People a day", min: 10, max: 500, step: 10, val: 100, f: v => v + " million" },
      { k: "q", label: "Questions each person asks", min: 1, max: 30, step: 1, val: 10, f: v => String(v) },
      { k: "len", label: "Tokens in an answer", min: 100, max: 2000, step: 100, val: 400, f: v => N(v) },
      { k: "speed", label: "Tokens the model writes a second", min: 20, max: 100, step: 5, val: 40, f: v => String(v) }
    ],
    out: [
      { f: v => ABOUT(v.dau * 1e6 * v.q / 86400 * 3), t: "questions a second at peak" },
      { f: v => ABOUT(v.dau * 1e6 * v.q / 86400 * 3 * v.len / v.speed), t: "answers being written at the same moment" },
      { f: v => ABOUT(v.dau * 1e6 * v.q / 86400 * 3 * v.len), t: "tokens a second that the GPUs have to write" }
    ],
    say: v => `${v.dau} million people with ${v.q} ${v.q === 1 ? "question" : "questions"} each is about ${ABOUT(v.dau * 1e6 * v.q / 86400)} questions a second, so ${ABOUT(v.dau * 1e6 * v.q / 86400 * 3)} at peak. An answer of ${N(v.len)} tokens at ${v.speed} a second takes ${v.len === v.speed ? "a second" : +(v.len / v.speed).toFixed(1) + " seconds"}. So about ${ABOUT(v.dau * 1e6 * v.q / 86400 * 3 * v.len / v.speed)} answers are being written at any moment. That's the number I'd design for: open connections and room on the GPUs, not requests.`,
    more: v => [
      `How many GPUs is that? If one GPU can write 50 answers at once, it's about ${ABOUT(Number((v.dau * 1e6 * v.q / 86400 * 3 * v.len / v.speed).toPrecision(2)) / 50)} at peak. The 50 is my guess, so I'd measure it first.`,
      `Storage is the smaller problem. A question and its answer are about ${ABOUT((100 + v.len) * 4)} bytes of text, so a day adds ${v.dau * v.q * (100 + v.len) * 4 >= 1e6 ? ABOUT(v.dau * v.q * (100 + v.len) * 4 / 1e6) + " TB" : ABOUT(v.dau * v.q * (100 + v.len) * 4 / 1e3) + " GB"} before copies.`,
      `The history isn't free, though. In a chat with 20 questions, every new one sends the earlier text again. That's about ${ABOUT(20 * (100 + v.len))} tokens to read for an answer of ${N(v.len)}.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "asha", k: "caller", c: 0, r: 1, t: ["Asha's", "laptop"], from: 0 },
    { id: "api", k: "service", c: 1, r: 1, t: ["Chat", "API"], from: 0 },
    { id: "model", k: "worker", c: 5, r: 1, t: ["Model", "servers"], from: 0 },
    { id: "phone", k: "caller", c: 0, r: 2.15, t: ["Asha's", "phone"], from: 2 },
    { id: "live", k: "store", c: 2, r: 1, t: ["Live", "answers"], from: 2 },
    { id: "work", k: "worker", c: 3, r: 1, t: ["Answer", "workers"], from: 2 },
    { id: "db", k: "store", c: 1, r: 2.15, t: ["Chats"], from: 3 },
    { id: "q", k: "queue", c: 2, r: 0, t: ["Waiting", "line"], from: 5 },
    { id: "arch", k: "store", c: 1, r: 3.2, t: ["Archive"], from: 6 },
    { id: "safe", k: "service", c: 4.3, r: 2.15, t: ["Safety", "check"], from: 7 }
  ],
  edges: [
    ["asha", "api"], ["phone", "api"],
    ["api", "model", { to: 1 }],
    ["api", "work", { r: "over", my: 92, to: 4 }],
    ["api", "q", { r: "vh" }], ["q", "work", { r: "hv" }],
    ["work", "model"], ["work", "live"], ["live", "api"],
    ["api", "db"], ["work", "db", { r: "vh" }],
    ["db", "arch"], ["work", "safe", { r: "vh", l: "each sentence" }]
  ],
  notes: [
    { n: "asha", from: 1, to: 1, t: "words as they come" },
    { n: "model", from: 4, t: "reuses the start" }
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    asha: { job: "Asks, and shows the words as they arrive. It remembers the last piece it got, and from which version of the answer." },
    phone: { job: "Can open any chat, and join an answer that's still being written." },
    api: { job: "Checks who's asking, saves the question, and passes on the words. It keeps nothing in its own memory.",
      gone: "Another API server takes over. The browser reconnects and asks for everything after its last number.", hurts: [] },
    q: { job: "Holds questions until a model server has room. Paying users go first.",
      gone: "At busy times questions pile up at each model server, and nobody can put paying users first.", hurts: ["model", "work"] },
    work: { job: "Prepares the prompt, reads what the model writes, and puts each piece in the live store.",
      gone: "Questions are saved, but nobody answers them.", hurts: ["model", "live"] },
    live: { job: "Holds each answer while it's being written, in numbered pieces. They're deleted a minute after the answer is saved. Later readers get it from the database.",
      gone: "People stop seeing words appear. The finished answer still reaches the database.", hurts: ["api", "asha"] },
    model: { job: "Turns a prompt into words, one at a time. Slow, expensive, and always short of room." },
    db: { job: "Every chat, message and summary. Split by person.",
      gone: "Nobody can open a chat or save a question, so asking stops.", hurts: ["api", "work"] },
    arch: { job: "Chats that nobody has opened for 90 days, in cheap file storage.",
      gone: "The expensive database fills up with chats that nobody reads.", hurts: ["db"] },
    safe: { job: "A small model that reads the question, and then each new sentence together with everything before it. Nothing is shown until it has passed.",
      gone: "A harmful answer is on the screen before anyone could stop it.", hurts: ["work"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Ask, and stare at nothing", step: 0, on: ["asha", "api", "model"],
      go: ["asha>api:Plan a week in Kerala", "api>model:Plan a week in Kerala", "model!:writing for 10 seconds", "model>api:the whole answer", "api>asha:the whole answer"],
      say: "Asha asks for a week in Kerala. The model needs 10 seconds to write it, and she sees nothing until it's done. Most people would have left by then.",
      m: ["Time to the first words", "10 seconds"] },
    { t: "Save the question first", on: ["db"],
      go: ["asha>api:Plan a week in Kerala", "api>db:message 41"],
      say: "Her question goes into the database before anything else happens. Whatever breaks after this, she never has to type it again.",
      m: ["Can the question be lost now?", "No"] },
    { t: "Wait for a free place", on: ["q", "work"],
      go: ["api>q:message 41", "q>work:message 41"],
      say: "The model servers can only write so many answers at once. A short line in front of them hands Asha's question to a worker when there's room.",
      m: ["Asha waits", "0.1 seconds"] },
    { t: "Remind the model", on: [], hot: ["db"],
      go: ["db>work:summary + all since", "work>model:same start, new end"],
      say: "The model remembers nothing between questions. So the worker sends what it needs: the instructions, a summary of the older part of this chat, and every message since.",
      m: ["Tokens the model reads", "3,000, not 10,000"] },
    { t: "Word by word", on: ["live"],
      go: ["model>work:Day 1: Kochi", "work>live:pieces 1 to 4", "live>api:pieces 1 to 4", "api>asha:Day 1: Kochi"],
      say: "The worker writes each piece into the live store, with a number on it. An API server reads it there and passes it on, so Asha starts reading after less than a second.",
      m: ["Time to the first words", "0.9 seconds"] },
    { t: "Check it on the way", on: ["safe"],
      go: ["model>work:the next sentence", "work>safe:the next sentence", "safe>work:fine", "work>live:pieces 5 to 20"],
      say: "A small safety model reads each sentence before it's shown, together with what came before. If one fails, the answer stops there, and Asha gets a short note instead.",
      m: ["Sentences checked", "All of them"] },
    { t: "The laptop closes", on: [],
      go: ["asha!x:laptop closed", "model>work:Day 4: Munnar", "work>live:pieces 21 to 300"],
      say: "She shuts her laptop at the station. Nothing stops, because the worker never knew that she was reading. The answer keeps growing.",
      m: ["Words lost", "0"] },
    { t: "On the train, on her phone", on: ["phone"],
      go: ["phone>api:answer 42, please", "live>api:pieces 1 to 300", "api>phone:pieces 1 to 300"],
      say: "Her phone asks for the same answer. It gets everything written so far, and then follows along live. If the train enters a tunnel, it asks again for 'everything after 300'.",
      m: ["Devices that can read along", "All of hers"] },
    { t: "Wrong direction? Stop", on: [],
      go: ["phone>api:stop answer 42", "api>live:stop 42", "live>work:stop 42", "work>model:cancel", "work>db:42, as far as it got"],
      say: "It's planning hills, and she wanted beaches. Stop is a message of its own, so the model really stops, and its place is free for someone else.",
      m: ["GPU time wasted", "Under a second"] },
    { t: "Ninety days later", on: ["arch"],
      go: ["db>arch:quiet for 90 days", "phone>api:open the Kerala chat", "api>db:the Kerala chat?", "arch>db:here it is", "db>api:the Kerala chat", "api>phone:the Kerala chat"],
      say: "Nobody opened the chat for 90 days, so its text moved to cheap storage. When she looks for it before her trip, it's back within two seconds.",
      m: ["Chats she can still find", "All of them"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "stream", short: "Show the answer", touch: ["asha", "api"],
      ask: "The model needs 10 seconds to write an answer. What does Asha see in the meantime?",
      opts: [
        { t: "A spinner, and then the whole answer", red: ["api", "asha"],
          go: ["asha>api:Plan a week in Kerala", "api>model:Plan a week in Kerala", "model!:writing for 10 seconds", "asha!x:still nothing"],
          fx: "The simplest to build, and fine for something short, such as a title. But 10 seconds of nothing feels broken. She also can't see early that the answer is going the wrong way." },
        { t: "The page asks once a second for what's new", red: ["asha", "api"],
          go: ["asha>api:anything new?", "api>asha:not yet", "asha>api:anything new?", "api>asha:12 more words", "asha!x:up to a second late"],
          fx: "It works on any network, and small requests like these are cheap. But asking once a second adds up to a second before the first words, and that's our whole limit. Asking ten times a second would fix it, but that's 3.5 million requests a second." },
        { t: "Keep the response open, and send words as the model writes them", best: true,
          go: ["asha>api:Plan a week in Kerala", "api>model:Plan a week in Kerala", "model>api:Day 1:", "api>asha:Day 1:", "model>api:Kochi", "api>asha:Kochi"],
          fx: "Asha starts reading after a second, while the rest is still being written. Only the server has something to say here, so an ordinary web response that stays open is enough. The format is called server-sent events." }
      ],
      beats: [
        "The answer takes 10 seconds, and people can start reading after one.",
        "I'd stream it over a normal HTTP response with server-sent events, because the words only go one way.",
        "At peak, 350,000 responses stay open at once. And every proxy on the way has to pass words on at once instead of collecting them.",
        "If people could speak or type while it's answering, I'd use a WebSocket, because then both sides talk."
      ] },

    { id: "own", short: "Survive a closed laptop",
      ask: "Three seconds into the answer, Asha closes her laptop. What happens to the answer?",
      opts: [
        { t: "Stop the model, because nobody is reading", red: ["api", "model"],
          go: ["asha!:laptop closed", "api>model:stop", "model!x:a third of an answer"],
          fx: "It saves GPU time, and for typing suggestions it's right. But a train in a tunnel looks the same as a closed laptop. We were told that the answer has to be there when she comes back." },
        { t: "The API server finishes it anyway, and saves it at the end", red: ["api"],
          go: ["asha!:laptop closed", "model>api:the rest", "api!x:crash, the words are gone"],
          fx: "Better, and a careful release can even wait until the answers are done. But when that server crashes, all its answers are gone. And her phone lands on some other server, which has none of the words." },
        { t: "A separate worker writes it into a shared store, in numbered pieces", best: true,
          go: ["api>work:Asha's question", "work>model:Asha's question", "model>work:words", "work>live:pieces 1 to 120", "phone>api:answer 42, please", "live>api:pieces 1 to 120", "api>phone:pieces 1 to 120"],
          fx: "The worker doesn't know or care who's reading. Every piece has a number. So her phone can ask for all of them, and her laptop can say 'I have up to 120' and get the rest." }
      ],
      beats: [
        "People lose their connection all the time, and an answer is too expensive to throw away.",
        "I'd have a worker write the answer into Redis, with a number on each piece. API servers read it there and pass it on, starting after whatever number the browser names.",
        "Every piece makes two extra hops, which adds a few milliseconds. The text is small, about 4 GB at peak. But it's 14 million tokens a second, so workers write several at a time, and the answers are split over many Redis servers.",
        "For answers of a second or two, I'd stream straight from the model, and let people ask again."
      ],
      real: { t: "OpenAI's own API can work this way, in what it calls background mode. Every event has a sequence number, and after a lost connection you resume by naming the last one you got.", u: "https://developers.openai.com/api/docs/guides/background.md" } },

    { id: "save", short: "Save the exchange",
      ask: "When do you write Asha's question and the answer to the database?",
      opts: [
        { t: "Both together, when the answer is finished", red: ["work", "asha"],
          go: ["asha>api:Plan a week in Kerala", "api>work:Asha's question", "work!x:crash", "asha!x:my question is gone"],
          fx: "One write for each exchange, and you never store half an answer. But if the worker dies on the way, the question is gone too, and Asha has to type it again." },
        { t: "The question at once, and the answer after every word", red: ["work"],
          go: ["model>work:one more word", "work!x:14 million writes a second"],
          fx: "Nothing is ever lost. But at peak that's 14 million writes a second, each one on disk and out of date a moment later. Even one save a second for each answer makes 350,000. That's five times what two saves per exchange need, and it only helps if Redis and the worker fail together." },
        { t: "The question at once, and the answer when it's finished", best: true,
          go: ["asha>api:Plan a week in Kerala", "api>db:message 41", "api>work:message 41", "work>live:pieces, as they come", "work>db:answer 42, complete"],
          fx: "The question is safe before a GPU starts. While the answer grows, the live store holds it. The database only gets two writes for each exchange." }
      ],
      beats: [
        "The question is the part that only Asha can give us, and the answer changes many times a second until it's done.",
        "I'd save the question first, together with an empty answer marked 'in progress'. The worker fills that in once, at the end.",
        "For those 10 seconds the newest text exists only in Redis and in the worker. If both fail, the answer has to be written again.",
        "If an answer took half an hour, as in deep research, I'd save each finished step, because starting over would cost too much."
      ] },

    { id: "context", short: "Remind the model", touch: ["work", "db"],
      ask: "Asha's 22nd question is, 'Make it cheaper.' The model remembers nothing. What do you send it?",
      opts: [
        { t: "Only the new question", red: ["model"],
          go: ["work>model:Make it cheaper.", "model!x:make what cheaper?"],
          fx: "Cheap and fast. But every request starts from nothing, so the model has no idea what 'it' is. The conversation has to travel with the question." },
        { t: "The whole conversation, every time", red: ["model"],
          go: ["db>work:all 42 messages", "work>model:all 42 messages", "model!x:10,000 tokens to read"],
          fx: "Right for a short chat, and that's where I'd start. Most of it can even be reused, because the start never changes. But after a break there's nothing to reuse, and the first words come too late. And all that text takes up room on the GPU until the answer is done, so fewer people fit." },
        { t: "The instructions, a summary of the older part, and every message since", best: true,
          go: ["db>work:summary + all since", "work>model:same start, new end", "model!:I know this start"],
          fx: "The model gets what it needs, in 3,000 to 5,000 tokens. A new question only adds to the end. So the model servers can reuse the work they did on everything before it." }
      ],
      beats: [
        "The model keeps nothing between questions, and reading the history is most of what a long chat costs.",
        "I'd send the instructions first, then a summary of the older part, then every message since, word for word. After ten more messages, a small model renews the summary. Until then each question just adds to the end, so everything before it can be reused.",
        "A summary loses details, and after each new one the model reads everything afresh once. And the reused work sits on one group of servers, so her next question should go there too, unless they're full.",
        "If exact wording matters, as with a contract, I'd keep everything and pay for it."
      ],
      real: { t: "Anthropic passes this saving on to people who use its API. Reused input costs a tenth of the normal price or less. But the start of the prompt has to be exactly the same, and by default it's kept for only five minutes after its last use.", u: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching" } },

    { id: "full", short: "More than fits",
      ask: "On Monday at 9:00, twice as many people ask as the GPUs can answer. What do you do?",
      opts: [
        { t: "Send everything to the model servers and let them cope", red: ["model"],
          go: ["work>model:twice what fits", "model!x:a line at every server", "asha>api:try again"],
          fx: "Model servers can keep a line of their own. But then there are hundreds of lines, and nobody can put paying users first across all of them. A question stuck at one server can't move to another that has room. People press 'try again', and that adds even more work." },
        { t: "Refuse whoever doesn't fit", red: ["api", "asha"],
          go: ["asha>api:Plan a week in Kerala", "api>asha:full, try later", "asha!x:but I'm paying"],
          fx: "The servers stay healthy. But it's luck who gets in, so a paying customer is refused in the same second as a free one is served." },
        { t: "Let questions wait in a short line, paying users first", best: true,
          go: ["api>q:message 41", "q!:4 seconds to go", "q>work:message 41", "work>model:prompt"],
          fx: "The model servers only get what they can handle. Asha sees that she's in line. When the line gets too long, free users are offered a smaller, faster model." }
      ],
      beats: [
        "A GPU with too many answers gets slow for all of them, so some questions have to wait. One line in front of all the servers can decide who goes first.",
        "I'd put a short line before the workers, paying users first, and three places at most for each person. A question leaves it when a model server has room. After a few seconds, free users are offered a smaller model on servers of its own, so paying users can't crowd them out.",
        "The first words come later at busy times. And a line that's too long is worse than a clear no, so it needs a limit.",
        "For work that nobody is watching, such as nightly summaries, I'd let the line grow for hours."
      ] },

    { id: "store", short: "Store every chat",
      ask: "2 TB of new messages arrive every day, and people mostly open this week's chats. How do you store them?",
      opts: [
        { t: "One large database, with copies for reading", red: ["db"],
          go: ["api>db:70,000 writes a second", "db!x:one machine takes them all"],
          fx: "It goes further than most people think, because opening chats is reading, and copies help with that. But every write goes through one machine, and at 70,000 a second plus 2 TB a day it runs out of room." },
        { t: "A new database for each month", red: ["db"],
          go: ["api>db:everything goes to May", "db!x:May is full, April sleeps"],
          fx: "Old months are easy to pack away. But everyone writes to the current month, so one database does all the work while the others do nothing." },
        { t: "Split by person, and move quiet chats to cheap storage", best: true,
          go: ["api>db:Asha's chats?", "db>api:titles and dates", "db>arch:quiet for 90 days", "arch>db:opened again"],
          fx: "Everything of Asha's sits together, so her list of chats is one quick read. Chats that nobody has opened for 90 days move to file storage, and come back when she opens them." }
      ],
      beats: [
        "Almost every read is 'my chats' or 'this chat', so one person's data should sit together.",
        "I'd split by user ID across many databases. Chats that were quiet for 90 days are copied to file storage, and only then removed. The title stays behind.",
        "Opening an old chat takes a second or two longer. And a chat that's shared between two people needs a separate look-up, because they live in different places.",
        "Up to about three million people a day, which is 2,000 writes a second and 60 GB a day, I'd stay with one Postgres and a few copies. That's far less to run."
      ],
      real: { t: "OpenAI served 800 million ChatGPT users with one main PostgreSQL server and nearly 50 copies for reading. That works because most of the load is reading. Write-heavy data that's easy to split moved to another system, and new tables go there from the start.", u: "https://openai.com/index/scaling-postgresql/" } },

    { id: "safety", short: "Check while writing",
      ask: "An answer may turn harmful halfway through. When do you check it?",
      opts: [
        { t: "When it's finished, before Asha sees any of it", red: ["asha", "work"],
          go: ["model>work:the whole answer", "work!:checking", "asha!x:10 seconds of nothing"],
          fx: "The safest choice, and for medical advice I might take it. But it brings back the 10 seconds of silence for everyone, because of a few bad answers." },
        { t: "Check only the question", red: ["model"],
          go: ["work!:the question looks fine", "work>model:prompt", "model!x:drifts off halfway"],
          fx: "Fast, and it stops the obvious cases. But a harmless question can lead to a harmful answer, and in a long chat someone can steer the model there step by step." },
        { t: "The question first, then the answer sentence by sentence", best: true,
          go: ["work>safe:the question", "safe>work:fine", "model>work:sentence 1", "work>safe:sentence 1", "safe>work:fine", "work>live:sentence 1"],
          fx: "Asha gets each sentence as soon as it has passed, and the page types it out word by word. If a later one fails, the answer stops there, and she sees a short note instead." }
      ],
      beats: [
        "The words go out while they're being written. One check at the end comes too late, and one at the start sees too little.",
        "I'd check the question while the model reads the prompt, so that costs no extra time. Then a small safety model reads each new sentence, or part of a long one, together with everything before it. Only what passes goes out.",
        "The first words come a few hundred milliseconds later, because there has to be something to check. And now and then Asha sees an answer stop halfway.",
        "If a bad sentence did little harm, I'd show the words at once and take them back when a check fails. For medical advice, I'd hold back the whole answer."
      ] },

    { id: "stop", short: "Really stop", touch: ["api", "live", "work"],
      ask: "Asha sees that the answer is going the wrong way, and presses Stop. How does the model find out?",
      opts: [
        { t: "It doesn't. The page just stops showing words", red: ["model"],
          go: ["asha!:pressed Stop", "model>work:still writing", "model!x:8 seconds for nobody"],
          fx: "It looks right to Asha. But the model goes on writing for nobody. At our size, those seconds add up to a lot of GPUs." },
        { t: "The page closes the connection, and we treat that as Stop", red: ["api"],
          go: ["asha!:connection closed", "api!x:Stop, or a tunnel?"],
          fx: "Many simple chat apps do it this way. But we decided that a lost connection must not stop the answer. From here, a tunnel and a Stop button look the same." },
        { t: "The page sends a separate 'stop' for this answer", best: true,
          go: ["asha>api:stop answer 42", "api>live:stop 42", "live>work:stop 42", "work>model:cancel", "work>db:42, as far as it got"],
          fx: "The worker looks for a stop before it starts, and again before it writes each piece, so the GPU is free within a fraction of a second. What was written so far is kept. If she asks on at once, the next worker reads it from the live store, so her question can refer to it." }
      ],
      beats: [
        "A lost connection and a pressed button mean different things, so they need different signals.",
        "I'd give every answer an ID and make Stop an ordinary request that leaves a mark in the live store. The worker sees it and cancels the model's work.",
        "It's one more message that can come early, late or twice. So the worker looks for the mark before it starts, too, and stopping a finished answer does nothing.",
        "If answers only took a second or two, I'd just hide the text, because there'd be little left to save."
      ],
      real: { t: "OpenAI's API has a separate cancel request for answers that run in the background. Sending it twice is safe.", u: "https://developers.openai.com/api/docs/guides/background.md" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "worker", t: "An answer worker dies in the middle of 200 answers", red: ["work", "live"],
      go: ["work!x:crash", "live!:stuck at piece 120", "q!:41 is waiting again", "q>work:message 41", "work>live:try 2 starts", "live>work:pieces 1 to 120", "work>model:carry on from here", "work>live:pieces 121 onwards"],
      ask: "Asha is reading when the text stops growing. What does she see next?",
      a: ["A pause of a few seconds. Workers report every two seconds that they're alive. After six quiet seconds, their questions go back in the line, in front of the new ones.",
          "The next worker first announces its own try, then reads the 120 pieces from the live store. It gives them to the model as the start of the answer and asks it to carry on, so Asha simply sees the text grow again.",
          "The old worker may only have been cut off, and still be writing. So putting a question back in the line raises its try number in the database. After that, the live store and the database both refuse anything from an older try."],
      line: "The text so far lives outside the worker, so a crash costs seconds, not the answer." },
    { id: "gpu", t: "A third of the model servers go down", red: ["model", "q"],
      go: ["model!x:a third is gone", "q!x:the line grows", "work>model:moved to other servers", "model!x:reads it all from the start"],
      ask: "The other two thirds are healthy. Why does it feel worse than losing a third?",
      a: ["The servers that are left get half as much work again. And they've never seen the chats that moved to them, so they can't reuse anything and have to read each history from the start.",
          "Answers that were being written there aren't lost, because the workers hold the text so far. But another server has to read the whole prompt and that text before it can carry on. That's extra work at the worst moment.",
          "So take in less: a shorter line, the smaller model for free users, shorter answers. And make 'try again' wait a random time, or everyone comes back in the same second."],
      line: "Losing a third of the GPUs costs more than a third, so I cut demand before the rest falls over." },
    { id: "viral", t: "A new feature goes viral, and ten times as many people come", red: ["api", "db"],
      go: ["asha>api:sign me up", "api>db:10 times the writes", "db!x:can't keep up"],
      ask: "You have enough GPUs for it. What breaks first?",
      a: ["The database. Ten times the people means 700,000 writes a second instead of 70,000. We split by person, so every part gets ten times its load. And adding parts means moving people's data while it's busy, which takes days.",
          "Move the writes that can wait into a queue: finished answers, titles, statistics, welcome emails. The live store keeps an answer until it's saved. Only signing in and saving questions stay on the direct path.",
          "Slow down the front door. New people come in at a steady rate, with an honest waiting page. Those who are in the middle of a chat shouldn't feel it."],
      line: "I decide which writes can wait before the day they all come at once.",
      real: { t: "Something like this happened to OpenAI. When its image feature launched, over 100 million people signed up in a week and database writes rose more than tenfold. That caused its one most serious PostgreSQL incident in twelve months.", u: "https://openai.com/index/scaling-postgresql/" } },
    { id: "empty", t: "The live store restarts, and it's empty", red: ["live"],
      go: ["live!x:restarted, empty", "api!x:nothing to read", "work>live:the whole answer so far", "live>api:from piece 1", "api>asha:here it is again"],
      ask: "350,000 answers were being written. Which of them are lost?",
      a: ["None of the finished ones, because those are in the database. For the others, the worker still has the text in its own memory. Each write names the piece before it, so the worker notices that 120 is missing and writes everything back.",
          "Readers notice a small jump. The browser asks for 'everything after 120'. If that number doesn't exist yet, it gets the answer from the beginning and replaces what's on the screen.",
          "Only an answer whose worker died in the same moment is gone. Its question is saved, so it's answered again, as version 2. A browser that asks for 'version 1, after 120' then gets version 2 from the beginning, not the end of a different answer."],
      line: "Redis holds answers in progress. It never has the only copy of something I can't make again." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "second", q: "Walk me through the one second before the first words.",
      weak: "Most of it is the model.",
      strong: "About 50 milliseconds for the network, and 50 to save the question and load the chat. Then perhaps 100 to wait for a place, and 300 for the model to read the prompt, even if nothing can be reused. The question is checked during that time. A whole sentence can take 600 to write, so the first check takes only a dozen tokens: 300 to write them and 100 to check them. That's 900, so there's little to spare. When the start of the prompt can be reused, reading takes under 100, and that makes up for a longer wait." },
    { id: "double", q: "Her phone sends the same question twice, because the network was slow. Does she get two answers?",
      weak: "She can delete one of them.",
      strong: "The app gives each question an ID before the first try, and uses it again when it tries again. Saving the question and its empty answer is one transaction, and the ID can exist only once. So the second request finds answer 42 in progress and simply joins it. Without that, every shaky connection would cost us two answers." },
    { id: "gap", q: "The question is saved, and then the API server dies before it reaches the line. What happens?",
      weak: "Asha asks again.",
      strong: "Her app will try again with the same ID, and the server then finds a saved question whose answer hasn't started. So it puts it in the line, instead of only saying 'I have that already'. If her app is gone too, a small job looks for answers that have been waiting for more than 30 seconds and puts them in the line. A question may enter twice, but only one worker can claim answer 42." },
    { id: "edit", q: "Asha changes her third question out of ten. What happens to the rest?",
      weak: "We delete everything after it.",
      strong: "She may want it back, so I wouldn't delete anything. Every message stores which one it follows. The changed question is a new message that follows the same one as before, so the chat becomes a tree. The screen shows one path through it, with arrows to switch. The prompt is built by walking up from the newest message, so the model doesn't see the branch she left. A summary could still give it away. So each summary notes the last message it covers, and I use it only if that message is on the path." },
    { id: "delete", q: "She deletes a chat. Where are all the copies?",
      weak: "We delete the row.",
      strong: "In more places than people expect: the database and its copies, the archive, the live store, logs and backups. I'd stop any answer that's still being written, and mark the chat as deleted, so it disappears from every screen at once. Within two days, a job removes it from each place, its summary too, and ticks them off. Nobody edits backups, so they have to expire. The last one with her chat can be made two days after she pressed Delete, so I'd keep them for 25 days, not 30. And after restoring one, I'd run all later deletes again before anyone can read it." },
    { id: "price", q: "What does one answer cost, and how would you halve it?",
      weak: "We'd use a cheaper model.",
      strong: "Take Asha's long chat. With the whole history, that's 10,000 tokens to read and 400 to write. At example prices of $3 and $15 per million, it's 3 cents for reading and 0.6 for writing. With the summary we read about 4,000, which is 1.2 cents, so the total is already halved, from 3.6 to 1.8. If three quarters of that can be reused at a tenth of the price, reading drops to 0.4, and the answer costs 1 cent. Now the writing costs most. So next I'd send easy questions to a smaller model, and ask for shorter answers." },
    { id: "deploy", q: "350,000 answers are being written, and you want to release a new version. How?",
      weak: "At night, when fewer people are online.",
      strong: "Somewhere it's always daytime, so a release has to be boring. API servers keep nothing, so I can close their connections. The browser reconnects and asks for everything after its last number. Workers stop taking questions and finish the answers they have, which takes about 10 seconds. I'd move a few percent at a time, so that the reconnects don't all come in the same second." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design, with fewer servers.",
      strong: "FastAPI, Postgres and Redis, with a hosted model behind them. FastAPI streams the words with server-sent events, and a background worker writes them to a Redis stream, which numbers the pieces for me. From day one I'd keep three things: the question is saved first, the answer doesn't depend on the connection, and Stop really stops the model. The archive, the smaller model and splitting the database can wait." }
  ]
});
