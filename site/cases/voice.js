// Voice agent. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const THREEPARTS = [
  { m: "dana>line:I can't come on Thursday", c: "Dana speaks." },
  { m: "line>ears:Her voice, as sound", c: "The call server passes the sound on." },
  { m: "ears>brain:Her words, as text", c: "A speech-to-text service writes down what she said." },
  { m: "brain>llm:Everything said so far", c: "The language model reads the conversation." },
  { m: "llm>brain:Which day is better?", c: "It writes what to say." },
  { m: "brain>speak:Say: which day is better?", c: "The text goes to a voice service." },
  { m: "speak>line:The same words, as sound", c: "It becomes speech." },
  { m: "line>dana:Which day is better?", c: "Dana hears the answer." }
];
const STREAMED = [
  { m: "line>ears:Sound, while she speaks", c: "The sound is passed on at once." },
  { m: "ears>brain:I can't come on...", c: "The words are written before she has finished." },
  { m: "brain>llm:Everything said so far", c: "The model starts right away." },
  { m: "llm>brain:Which day is better?", c: "Its first words arrive." },
  { m: "brain>speak:The first sentence", c: "The voice gets the first sentence, not the whole answer." },
  { m: "speak>line:The first bit of sound", c: "Dana can start hearing it." }
];
const LISTENS = [
  { m: ["ears>turn:I can't come on Thursday", "line>turn:How her voice sounds"], c: "A small model gets the words and the melody." },
  { m: "turn!:She isn't finished yet", c: "Her voice says that more is coming, so the agent waits." },
  { m: "dana>line:...afternoon", c: "She finishes the sentence." },
  { m: "ears>turn:...afternoon", c: "The word is written down." },
  { m: "turn>brain:She's finished, your turn", c: "Now the agent answers." }
];
const BARGEIN = [
  { m: "speak>line:...at ten, at eleven", c: "The agent is reading out free times." },
  { m: "dana>line:Later, please", c: "Dana speaks over it." },
  { m: "line!:Stops the voice after 'eleven'", c: "The call server goes quiet at once." },
  { m: ["line>ears:Later, please", "line>turn:Played up to 'eleven'"], c: "It passes on her words, and how much she heard." },
  { m: "ears>turn:Later, please", c: "Her words are written down." },
  { m: "turn>brain:She heard up to 'eleven'", c: "Times she never heard are removed from the conversation." }
];
const FILLER = [
  { m: "ears>turn:...perhaps on Friday", c: "Dana is still speaking." },
  { m: "turn>brain:She said Friday", c: "That one word is enough to start." },
  { m: "brain>cal:What is free on Friday?", c: "The agent asks the calendar early." },
  { m: "brain>speak:Let me look at Friday", c: "It says what it is doing, so there's no silence." },
  { m: "cal>brain:Ten, eleven and three", c: "The calendar answers, three seconds later." },
  { m: "brain>speak:I have ten, eleven...", c: "The agent reads out the free times." }
];
const HANDOVER = [
  { m: "turn>brain:Swollen face, and a fever", c: "Dana has said something serious." },
  { m: "brain!:Fixed rule: emergency", c: "A written rule decides, not the model." },
  { m: "brain>speak:Here is the emergency number", c: "She hears the number first." },
  { m: "brain>notes:What we know so far", c: "The story is saved." },
  { m: "brain>desk:Dana: swollen face, fever", c: "A person gets the story." },
  { m: "desk>brain:I'm taking over", c: "The front desk takes the call." }
];

CASE({
  id: "voice",
  name: "Voice agent",
  prompt: "Design a voice agent: people call their dentist, and a computer answers, understands them, and moves the appointment. It should feel like talking to a good receptionist.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "What should the agent be able to do?", key: true,
      a: "Find, book, move and cancel appointments, and answer simple questions such as opening hours.",
      why: "So it changes things, and doesn't just talk. Then you need to see what it understood before it counts." },
    { q: "How many calls are there?", key: false,
      a: "50,000 a day from 400 practices, about three minutes each. Monday mornings are the worst.",
      why: "You need it for the size. In the busiest moment, that's about 630 calls at once." },
    { q: "How fast does it have to answer?", key: true,
      a: "Like a person. After about a second, people start to ask 'hello?'.",
      why: "That's the hardest requirement. Hearing, thinking and speaking all have to fit into about one second." },
    { q: "Do people call from a phone, or from an app?", key: true,
      a: "From a phone, often in a car or on the street.",
      why: "So the sound is poor, there's noise, and there's no screen that could show anything." },
    { q: "Is there somebody who can take over?", key: true,
      a: "Yes, the front desk of each practice, during opening hours. But only for about 1 of 10 calls.",
      why: "So the agent may give up. But it needs a rule for when, and something for the night." },
    { q: "Should it sound like a certain person?", key: false,
      a: "No. Friendly and clear is enough.",
      why: "The voice can be changed later. It doesn't decide the design." },
    { q: "What does a mistake cost?", key: true,
      a: "Somebody stands in front of a closed door. Or worse, somebody with an emergency gets an appointment next week.",
      why: "So the agent reads back what it's about to do. And some calls must never stay with a machine." },
    { q: "Which languages do people speak?", key: false,
      a: "English at first, Spanish later.",
      why: "Good to know, because hearing and speaking then have to be replaceable." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "One second for everything",
    intro: "The last two controls decide how the call feels. Set the silence to 800 milliseconds, as many simple systems do, and watch the second number.",
    inputs: [
      { k: "calls", label: "Calls a day", min: 1000, max: 1000000, step: 1000, val: 50000, f: v => N(v) },
      { k: "mins", label: "Length of a call", min: 1, max: 15, step: 1, val: 3, f: v => v === 1 ? "1 minute" : v + " minutes" },
      { k: "wait", label: "Silence before we answer", min: 100, max: 1500, step: 50, val: 300, f: v => N(v) + " ms" },
      { k: "model", label: "Model until its first sentence", min: 100, max: 3000, step: 50, val: 450, f: v => N(v) + " ms" }
    ],
    // Monday morning: six times the day's average. Text 50 ms, first sound 150 ms, phone line 150 ms.
    // Example prices for a minute: hearing 0.6 cents, model 1, voice 3, phone line 1.
    out: [
      { f: v => ABOUT(Math.max(1, Math.round(v.calls / 86400 * 6 * v.mins * 60))), t: "calls at the same time on a Monday morning" },
      { f: v => ((v.wait + v.model + 350) / 1000).toFixed(1), t: "seconds until the caller hears something" },
      { f: v => "$" + ABOUT(v.calls * v.mins * 0.056), t: "a day, at example prices" }
    ],
    say: v => { const s = (v.wait + v.model + 350) / 1000;
      return `${N(v.calls)} calls a day with ${v.mins === 1 ? "one minute" : v.mins + " minutes"} each: on a Monday morning, that's about ${ABOUT(Math.max(1, Math.round(v.calls / 86400 * 6 * v.mins * 60)))} at the same time, and each keeps a line open. When somebody stops speaking, we wait ${N(v.wait)} milliseconds to be sure. The model needs ${N(v.model)} for its first sentence. Text, voice and phone line take another 350. That's ${s.toFixed(1)} seconds. ${+s.toFixed(1) > 1.4 ? "That's too long. People will start to ask 'hello?'." : "That's about what people accept on the phone."} And a call costs about ${ABOUT(v.mins * 5.6)} cents.`; },
    more: v => [
      `A Monday morning here means six times the average of the day, because people call when the practices open. That's about ${ABOUT(v.calls / 1440 * 6)} new calls a minute. Each one lasts ${v.mins === 1 ? "one minute" : v.mins + " minutes"}, so about ${ABOUT(Math.max(1, Math.round(v.calls / 86400 * 6 * v.mins * 60)))} are there at once.`,
      "If every part waited for the one before, it would be 5.2 seconds: 0.8 for the silence, 0.5 for the text, 2.5 for the whole answer, 1.2 for the whole sound, and 0.15 for the line.",
      `A person at the front desk costs about $${(v.mins * 25 / 60).toFixed(2)} for the same call, at $25 an hour. But on a Monday morning, you can't get ${ABOUT(Math.max(1, Math.round(v.calls / 86400 * 6 * v.mins * 60)))} people for two hours.`
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "dana", k: "caller", c: 0, r: 1.05, t: ["Dana"], s: "on the street", from: 0 },
    { id: "line", k: "service", c: 1.2, r: 1.05, t: ["Call", "server"], from: 0 },
    { id: "brain", k: "service", c: 3.8, r: 1.05, t: ["Conversation"], from: 0 },
    { id: "cal", k: "vendor", c: 3.8, r: 2.2, t: ["Calendar"], from: 0 },
    { id: "ears", k: "vendor", c: 2.5, r: 0, t: ["Speech", "to text"], from: 1 },
    { id: "llm", k: "vendor", c: 5.1, r: 1.05, t: ["Language", "model"], from: 1 },
    { id: "speak", k: "vendor", c: 2.5, r: 2.2, t: ["Text", "to speech"], from: 1 },
    { id: "turn", k: "service", c: 3.8, r: 0, t: ["Finished", "speaking?"], from: 3 },
    { id: "notes", k: "store", c: 5.1, r: 0, t: ["Notes on", "the call"], from: 7 },
    { id: "desk", k: "caller", c: 5.1, r: 2.2, t: ["Front desk"], from: 7 }
  ],
  edges: [
    ["dana", "line"], ["line", "brain", { to: 0 }], ["brain", "cal"],
    ["line", "ears", { r: "hvh" }], ["ears", "brain", { r: "hv", to: 2 }], ["ears", "turn"], ["line", "turn", { r: "over", my: -8 }], ["turn", "brain"],
    ["brain", "llm"], ["brain", "speak", { r: "hvh" }], ["speak", "line", { r: "hvh" }],
    ["brain", "notes", { r: "hvh" }], ["brain", "desk", { r: "hvh" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    dana: { job: "Can't come to the dentist on Thursday afternoon. She's calling from the street, and doesn't have much time." },
    line: { job: "Holds the phone line, and passes on sound in both directions, 50 small packets a second. It stops the agent's voice when Dana speaks, and knows how much was played. It doesn't understand a word, so it rarely has to be changed.",
      gone: "The calls on this machine are cut off. New ones go to another machine.", hurts: ["dana"] },
    ears: { job: "Turns speech into text while somebody's still speaking. It isn't always right, above all with names and numbers.",
      gone: "The agent is deaf. The sound goes to a second provider instead. If that's down, too, callers hear the emergency number, and press 1 for a call back.", hurts: ["turn"] },
    turn: { job: "A small model that listens to the words and the melody, and decides: is this person finished, or just thinking?",
      gone: "The text goes straight to the conversation, and a simple timer takes over: 0.8 seconds of silence. Everything feels slower, but it works.", hurts: ["brain"] },
    brain: { job: "Leads the conversation. It checks who's calling, knows what's been said, asks the model, uses the calendar, and follows the fixed rules.",
      gone: "Another machine reads the notes, and asks Dana to repeat her last sentence.", hurts: ["speak"] },
    llm: { job: "Understands what Dana wants, and writes what to say next. It suggests what to do in the calendar, but it can't do it itself.",
      gone: "After three failures in a row, a second provider gets all questions. If that's slow, too, callers are offered a call back, and only emergencies go to the front desk.", hurts: ["brain"] },
    speak: { job: "Turns text into a voice. It starts with the first sentence, while the second one is still being written.",
      gone: "The agent has no voice. A second provider takes over, and sounds a little different. Until then, callers hear a recorded sentence.", hurts: ["line"] },
    cal: { job: "The appointments of the practice. It belongs to other software, and sometimes needs three seconds for an answer.",
      gone: "Nothing can be moved. The agent takes down the wish, and the practice calls back.", hurts: ["brain"] },
    notes: { job: "Saved after each sentence, and before each change: who's calling, what they want, what's being held, and what has been tried.",
      gone: "The call goes on. But if the machine dies now, everything has to be said again.", hurts: ["desk"] },
    desk: { job: "People. They take the calls that a machine shouldn't, and see the notes when they pick up.",
      gone: "It's night, or nobody picks up. In an emergency, Dana has already heard the number to call. Everybody else gets a call back.", hurts: ["dana"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Press 1 for appointments", step: 0, on: ["dana", "line"],
      say: "Dana can't come to the dentist on Thursday afternoon. She calls, and hears a menu. None of the keys fits. After four minutes in the queue, she hangs up. On Monday mornings, about 630 people call at the same time.",
      go: [{ m: "dana>line:Calls her dentist", c: "Dana wants to move an appointment." },
        { m: "line>dana:Press 1, 2 or 3", c: "A menu answers." },
        { m: "dana>line:3", c: "None of the keys really fits." },
        { m: "line>dana:Please hold the line", c: "She waits for a person." },
        { m: "dana!x:Hangs up", c: "After four minutes, she gives up." }],
      why: "A menu can't understand what she wants.",
      tell: "A phone menu fails as soon as the request doesn't fit a key.",
      m: ["Waiting for a person", "4 minutes"] },
    { t: "Hear, think, speak", step: 1, on: ["ears", "brain", "llm", "speak", "cal"],
      say: "Now there are three parts. One turns <b>speech into text</b>, a <b>language model</b> thinks, and one turns <b>text into speech</b>. Everything in between is there in writing. But each part waits for the one before, and that takes 5.2 seconds.",
      go: THREEPARTS,
      why: "It works, but far too slowly for a phone call.",
      tell: "I chain speech to text, a model and text to speech.",
      m: ["Until Dana hears something", "5.2 seconds"] },
    { t: "Everybody starts early", step: 2, on: [],
      say: "Now nobody waits for the end of anything. The text is written while Dana speaks. The voice starts with the first sentence, while the model is still writing the second. Half of the time that's left is spent waiting through silence, to be sure she has stopped.",
      go: STREAMED,
      why: "Each part works on the first piece it gets.",
      tell: "Every stage streams into the next.",
      m: ["Until Dana hears something", "1.6 seconds"] },
    { t: "Is she finished?", step: 3, on: ["turn"],
      say: "Dana pauses in the middle of a sentence. A short timer would interrupt her. A small model listens to the words and the melody instead, and waits. When she's clearly finished, 0.3 seconds are enough.",
      go: LISTENS,
      why: "The agent neither interrupts nor waits too long.",
      tell: "A turn detection model decides, not just a silence timer.",
      m: ["Until Dana hears something", "1.1 seconds"] },
    { t: "Look it up early", on: [],
      say: "'Perhaps on Friday', says Dana. That word is enough to ask the <b>calendar</b>, even before she's finished. The answer takes three seconds. The agent fills them with one true sentence: 'Let me look at Friday.'",
      go: FILLER,
      why: "A slow lookup doesn't turn into silence.",
      tell: "I call tools early and say what I'm doing.",
      m: ["Longest silence", "about 1 second"] },
    { t: "Dana interrupts", on: [],
      say: "'At ten, at eleven...' 'Later, please', says Dana. The voice stops at once. The model had already written more, but Dana never heard it. So that's taken out of the conversation, and the agent goes on with three o'clock.",
      go: BARGEIN,
      why: "The agent knows what she really heard.",
      tell: "On barge-in I stop playback and truncate the history.",
      m: ["Stops after", "0.2 seconds"] },
    { t: "Three, or free?", on: [],
      say: "The text says 'free is good'. The model guesses that she means three, but it doesn't move anything yet. The agent has checked her date of birth. Now it holds the time, and reads everything back in one sentence. Only after Dana's yes does the appointment move.",
      go: [{ m: "dana>line:Three is good", c: "Dana picks three o'clock." },
        { m: "ears>turn:Written down: free is good", c: "The speech-to-text service mishears." },
        { m: "brain>cal:Hold Friday 15:00 for 5 minutes", c: "The model takes it to mean three. The time is held, but nothing moves yet." },
        { m: "brain>speak:So Friday at three, right?", c: "The agent reads it back." },
        { m: "line>dana:So Friday at three, right?", c: "Dana hears it." },
        { m: "dana>line:Yes", c: "She agrees." },
        { m: "brain>cal:Move appointment 4471-1", c: "Only now is the calendar changed." }],
      why: "A wrong word can't change the calendar by itself.",
      tell: "I confirm before any action that changes data.",
      m: ["Moved without a yes", "0"] },
    { t: "Not a case for a machine", on: ["notes", "desk"],
      say: "Then Dana says that her face is swollen, and that she has a fever. That's on the list of things that a machine doesn't handle. She hears the emergency number, and seconds later, the front desk. The whole story is on their screen.",
      go: [{ m: "dana>line:And my face is swollen", c: "Dana adds something serious." },
        { m: "turn>brain:Swollen face, and a fever", c: "The agent gets her words." },
        { m: "brain!:Fixed rule: emergency", c: "A written rule decides, not the model." },
        { m: "brain>speak:Here is the emergency number", c: "She hears the number first." },
        { m: "brain>notes:What we know so far", c: "The story is saved." },
        { m: "brain>desk:Dana: swollen face, fever", c: "The front desk gets it on screen." },
        { m: "desk>brain:I'm taking over", c: "A person takes the call." }],
      why: "Serious cases reach a person, with nothing to repeat.",
      tell: "Fixed rules decide when to hand over, with the context.",
      m: ["Dana has to repeat", "nothing"] },
    { t: "After the call", on: [],
      say: "After each call, a program goes through the notes: what was understood, how long the slowest answer took, and whether the calendar says what Dana said. The text is deleted after 30 days, and sound is only kept if she agreed. A call costs about 17 cents.",
      go: [{ m: "notes!:Moved, then handed over", c: "The notes say what happened." },
        { m: "notes!:Slowest answer: 1.3 seconds", c: "They also say how fast it was." },
        { m: "cal!:Friday, 15:00: correct", c: "The calendar matches what Dana said." }],
      why: "Mistakes are found, and private data is not kept long.",
      tell: "I check every call against what really changed.",
      m: ["One call", "17 cents"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "chain", short: "One model or three",
      ask: "Somebody calls and speaks. The answer has to be speech again, and in between, an appointment has to be moved. What do you build?",
      opts: [
        { t: "A menu: press 1 for appointments", red: ["line", "dana"],
          go: [{ m: "line>dana:Press 1, 2 or 3", c: "A menu." },
            { m: "dana>line:3", c: "The nearest key." },
            { m: "line>dana:Please hold the line", c: "A queue." },
            { m: "dana!x:Hangs up", c: "She gives up." }],
          fx: "It never misunderstands anything, and costs nearly nothing. For 'are you open today' it's fine. It could even read out free times, one after the other. But Dana wants 'Friday, rather later', and no menu has a key for that. So she presses until she gets a person, and there aren't enough of those." },
        { t: "One model that hears and speaks by itself", red: ["brain"],
          go: [{ m: "dana>line:I can't come on Thursday", c: "Dana speaks." },
            { m: "line>brain:Her voice, as sound", c: "One model gets the sound." },
            { m: "brain>cal:Move it to Friday", c: "It acts on what it heard." },
            { m: "brain>line:Its answer, as sound", c: "It answers in speech." },
            { m: "brain!x:What exactly did it say?", c: "There is no text to check." }],
          fx: "It's fast, sounds natural, hears the tone of voice, and gets better every month. Its request to the calendar even comes in writing. But what it says is out before any rule of mine can read it. And the text of what Dana said is only a by-product, which can differ from what it heard. I also can't replace just the voice, or just the model." },
        { t: "Three parts in a row: speech to text, a language model, text to speech", best: true,
          go: THREEPARTS,
          fx: "Between the parts, there's text. I can check it before anything's said or booked, and see later what went wrong. Each part can be replaced, for another language, for example. The price: three steps take longer than one, and the tone of voice gets lost on the way." }
      ],
      beats: [
        "This agent changes appointments. So I want to see in writing what it understood, and what it's going to say.",
        "I'd take three parts: speech to text, a language model, and text to speech. A service in the middle leads the conversation, and is the only one that touches the calendar.",
        "Each part adds a delay, so I have to overlap them. And the text doesn't tell me whether Dana sounds angry or afraid.",
        "For a language teacher, I'd take one model that hears and speaks. There, the tone matters more than the record."
      ] },

    { id: "early", short: "Start before it's finished", touch: ["ears", "brain", "speak"],
      ask: "Each part takes its time. If they wait for each other, Dana hears nothing for 5.2 seconds. How do you get down to about one?",
      opts: [
        { t: "Keep the order, but make each step twice as fast", red: ["brain", "speak"],
          go: [{ m: "ears!:The whole text: 0.25 s", c: "Faster, but still first." },
            { m: "brain>llm:The whole answer, please", c: "Then the model." },
            { m: "llm>brain:Done, 1.3 s later", c: "It takes its time." },
            { m: "speak!:The whole sound: 0.6 s", c: "Then the voice." },
            { m: "dana!x:Hello? Anybody there?", c: "The waits still add up." }],
          fx: "Clean, and easy to test. But a model writes word by word, and a whole answer simply takes a while. Even if text, model and voice all get twice as fast, Dana still waits for three seconds. And that already costs a lot of money." },
        { t: "Say 'one moment, please' while it's working", red: ["dana"],
          go: [{ m: "speak>line:One moment, please", c: "A recorded sentence." },
            { m: "line>dana:One moment, please", c: "Dana hears it." },
            { m: "dana>line:Friday", c: "She answers." },
            { m: "line>dana:One moment, please", c: "The same again." },
            { m: "dana!x:Every single time", c: "It grates, and hides nothing." }],
          fx: "That helps once, when something really takes long. But in a call, the agent answers about ten times. If every answer starts with 'one moment, please', nobody feels that they're having a conversation. It hides the waiting, but the call gets even longer." },
        { t: "Each part starts with the first piece that it gets", best: true,
          go: STREAMED,
          fx: "The text is written while Dana is still speaking. The first sentence goes to the voice as soon as it's complete, while the model writes the second one. And the phone plays the first sound while the rest is being made. So only the first piece of each part counts." }
      ],
      beats: [
        "Dana doesn't notice when the answer is finished. She notices when it starts.",
        "So nobody waits for the end of anything. The text comes while she speaks, the voice starts with the first sentence, and the phone plays the first sound. That turns 5.2 seconds into 1.6.",
        "The first sentence has already been said when the model finds out in the third that it was wrong. So it starts with something it won't have to take back, such as a short question.",
        "Where nobody's waiting, as with an e-mail, I'd finish the answer and check it first."
      ],
      real: { t: "Twilio, which connects such agents with the phone network, gives targets for this chain: about 1.1 seconds from the last word until the caller hears something, and no more than 1.4. The two largest parts are the text, with 0.35 seconds, and the start of the model's answer, with 0.375.", u: "https://www.twilio.com/en-us/blog/developers/best-practices/guide-core-latency-ai-voice-agents" } },

    { id: "turn", short: "Is she finished?",
      ask: "Dana says: 'I can't come on Thursday...' and stops. After half a second, she goes on: '...afternoon.' When should the agent start to speak?",
      opts: [
        { t: "After 0.8 seconds of silence", red: ["ears", "dana"],
          go: [{ m: "dana>line:Friday would be good", c: "Dana is finished." },
            { m: "ears!:Waits for 0.8 s of silence", c: "The timer runs." },
            { m: "line>dana:Friday, okay", c: "Only then the answer." },
            { m: "dana!x:Everything is so slow", c: "Every turn has this wait." }],
          fx: "It hardly ever interrupts anybody, and it's just one number in a setting. But each answer takes 1.6 seconds, even after a simple 'yes'. You could start the model early, and throw its answer away if she goes on. That's quick, but you pay for many answers that nobody hears. And whoever looks into their calendar for a second is still interrupted." },
        { t: "After 0.3 seconds of silence", red: ["ears", "dana"],
          go: [{ m: "dana>line:I can't come on Thursday", c: "She pauses here." },
            { m: "ears!:0.3 s of silence", c: "The timer fires." },
            { m: "line>dana:No problem, I'll cancel it", c: "The agent answers half a sentence." },
            { m: "dana>line:...afternoon!", c: "She wasn't finished." },
            { m: "dana!x:Interrupted", c: "And it got her wrong." }],
          fx: "Now an answer takes only 1.1 seconds. But people also pause in the middle of a sentence, when they think, or look into their calendar. After 0.3 seconds of silence, you can't tell the difference yet. So the agent interrupts her again and again, and answers half a sentence." },
        { t: "A small model decides whether the sentence sounds finished", best: true,
          go: LISTENS,
          fx: "It looks at the words, and hears the melody, because it gets the sound, too. 'Which day?' 'Friday.' That's finished, so 0.3 seconds are enough. If a voice stays up in the middle of a thought, it waits for up to 1.5 seconds. So it's quick after clear sentences, and patient when somebody's thinking." }
      ],
      beats: [
        "Silence alone doesn't tell me whether somebody's finished, or just thinking.",
        "So I'd add a small model that listens to the words and the melody. If it's sure, the work starts after 0.3 seconds of silence. If it isn't, it waits for up to 1.5.",
        "It's still wrong sometimes. So a mistake has to be harmless: if Dana goes on speaking, the agent stops at once, and nothing has been booked yet. And if it waits although she's finished, the answer takes 2.3 seconds.",
        "While somebody reads out a long number, I'd wait longer, because people do that in groups."
      ],
      real: { t: "LiveKit, which makes tools for voice agents, says what a simple timer costs: 0.8 seconds of silence add nearly a full second to each answer.", u: "https://livekit.com/blog/turn-detection-voice-agents-vad-endpointing-model-based-detection" } },

    { id: "barge", short: "When she interrupts", touch: ["line", "speak"],
      ask: "The agent says: 'I have Friday at ten, at eleven, at three...' After 'eleven', Dana says: 'Later, please.' What happens?",
      opts: [
        { t: "The agent finishes its sentence, and then listens", red: ["speak", "dana"],
          go: [{ m: "speak>line:...at ten, at eleven", c: "The agent reads on." },
            { m: "dana>line:Later, please", c: "Dana speaks." },
            { m: "line>dana:...or on Monday at nine", c: "The agent doesn't stop." },
            { m: "dana!x:Talks to a wall", c: "She isn't heard." }],
          fx: "Everything gets said, and nothing is mixed up. Announcements at a station work like that. But a conversation doesn't. Dana has to wait until it's finished, and then say it again, because nobody was listening." },
        { t: "It stops at every sound", red: ["line"],
          go: [{ m: "speak>line:I have Friday at...", c: "The agent speaks." },
            { m: "dana!:Coughs", c: "Just a noise." },
            { m: "line!x:Stops the voice", c: "It takes it for speech." },
            { m: "dana!:Silence", c: "She has nothing to say." },
            { m: "line!:Silence too", c: "Both wait." }],
          fx: "Very polite, and easy to build. But Dana coughs, says 'mhm', or a tram goes by. Each time, the agent breaks off in the middle of a word, and then both wait for the other one. On a busy street, she never hears a whole sentence." },
        { t: "It stops when she really says something, and remembers what she has heard", best: true,
          go: BARGEIN,
          fx: "Within 0.2 seconds, the voice goes quiet. If a word follows, even just 'no', it stops for good. If it was only a cough or an 'mhm', the sentence goes on. And the call server says how much was played. The model had already written about three o'clock and Monday, but Dana never heard that. So it isn't part of the conversation, and the agent can still offer it." }
      ],
      beats: [
        "People interrupt when they've heard enough. That isn't a fault, it's how talking works.",
        "So the call server keeps listening while the agent speaks. When it hears a voice, it goes quiet within 0.2 seconds. If a word follows, the rest is thrown away. If not, the sentence goes on.",
        "What wasn't played is taken out of the conversation. Otherwise the model believes that it has told her about Monday. So we've paid for words that nobody heard. And on a busy street, the agent sometimes hesitates without a reason.",
        "When it says something that she has to hear, such as an emergency number, I'd let it finish."
      ],
      real: { t: "OpenAI's interface for speech does the same. When somebody interrupts, the part of the answer that wasn't played is removed, so that the model knows where it was interrupted.", u: "https://developers.openai.com/api/docs/guides/realtime-conversations" } },

    { id: "slow", short: "When the calendar is slow", touch: ["brain", "cal"],
      ask: "The calendar of the practice sometimes needs three seconds to find free times. What does Dana hear in the meantime?",
      opts: [
        { t: "Nothing. Three seconds aren't that long", red: ["cal", "dana"],
          go: [{ m: "brain>cal:What is free on Friday?", c: "The agent asks." },
            { m: "cal!:3 seconds", c: "The calendar is slow." },
            { m: "dana>line:Hello? Are you there?", c: "Nothing was said meanwhile." },
            { m: "dana!x:Talks into the silence", c: "She thinks the call dropped." }],
          fx: "On a website, three seconds are fine, because something turns on the screen. On the phone, there's no screen. After a second or two, Dana thinks that the line is dead, and says 'hello?'. The agent takes that as her next sentence, and now everything's mixed up." },
        { t: "The model answers right away, and we check later", red: ["brain"],
          go: [{ m: "brain>speak:Friday at ten is free", c: "The model guesses." },
            { m: "line>dana:Friday at ten is free", c: "Dana believes it." },
            { m: "cal>brain:No, it isn't", c: "The calendar disagrees." },
            { m: "dana!x:But you just said...", c: "The agent has to take it back." }],
          fx: "There's no pause at all. But the model doesn't know what's free. It only says what sounds likely. Three seconds later, it has to take it back. After that, Dana doesn't believe anything it says." },
        { t: "Ask the calendar early, and say what you're doing", best: true,
          go: FILLER,
          fx: "The word 'Friday' is enough to start looking, before she's finished. That only reads something, so it does no harm if she changes her mind. If the answer isn't there in time, the agent says a short sentence that's true: 'Let me look at Friday.'" }
      ],
      beats: [
        "On the phone, silence means that something's broken.",
        "So I'd start to read early, as soon as a day is mentioned. Often, the answer is there when she's finished. If not, the agent says in a few words what it's doing.",
        "So we ask the calendar more often than we'd have to, because people change their minds. That's why I only do it with questions, and never with changes.",
        "If a look took 20 seconds, I'd offer a text message, and not keep her on the line."
      ] },

    { id: "confirm", short: "Before it counts", touch: ["brain", "cal"],
      ask: "Dana says: 'Three is good.' The text says: 'Free is good.' How do you make sure that the right thing ends up in the calendar?",
      opts: [
        { t: "Book what the model has understood", red: ["cal", "brain"],
          go: [{ m: "dana>line:Three is good", c: "Dana says three." },
            { m: "ears>turn:Written down: free is good", c: "It is misheard." },
            { m: "brain>cal:Move it to the first free one", c: "The model guesses and acts." },
            { m: "cal!:Friday, 10:00", c: "The wrong time is saved." },
            { m: "dana!x:Comes at three", c: "Nobody expects her." }],
          fx: "The call is short, and the model is usually right. But on a phone line, 'three' and 'free' sound nearly the same. If only 1 of 100 bookings is wrong, that's hundreds of people a day who come at the wrong time. And nobody notices before they're at the door." },
        { t: "Ask after every single answer", red: ["dana"],
          go: [{ m: "line>dana:Friday, is that right?", c: "A question." },
            { m: "dana>line:Yes", c: "Fine." },
            { m: "line>dana:At three, is that right?", c: "Another question." },
            { m: "dana>line:Yes!", c: "She is getting annoyed." },
            { m: "dana!x:It's like filling in a form", c: "Too many checks." }],
          fx: "Safe, and for a money transfer I'd think about it. But with ten answers, at five seconds for each question, the call gets nearly a minute longer. After the fourth 'is that right?', people say yes without listening. And then the questions don't protect anybody." },
        { t: "Read everything back once, and change it only after a yes", best: true,
          go: [{ m: "brain>cal:Hold Friday 15:00 for 5 minutes", c: "The time is held." },
            { m: "brain>speak:So Friday at three, right?", c: "Everything is read back once." },
            { m: "line>dana:So Friday at three, right?", c: "Dana hears it." },
            { m: "dana>line:Yes", c: "She agrees." },
            { m: "brain>cal:Move appointment 4471-1", c: "Only now it changes." },
            { m: "cal>brain:Done", c: "The calendar confirms." }],
          fx: "One sentence with everything in it: 'I'm moving you from Thursday at two to Friday at three. Is that right?' Her yes only counts if she has heard all of it. Until then, the new time is only held, for this call, and for five minutes at most. And each change has a number of its own, so it happens once, even if it has to be sent twice." }
      ],
      beats: [
        "Understanding speech goes wrong now and then. So a mistake has to be noticed before it counts.",
        "The agent checks who's calling, collects everything, reads it back in one sentence, and changes the calendar only after a clear yes. That rule is in the code, and not in the instructions for the model.",
        "It costs about five seconds in each call. And a 'yes' can be misheard, too, so she also gets a text message with the new time.",
        "For things that are easy to undo, such as a reminder, I'd just do it, and say so."
      ] },

    { id: "person", short: "When a person takes over",
      ask: "Dana says: 'My face is swollen, and I have a fever.' What does the agent do?",
      opts: [
        { t: "It answers. The model knows a lot about teeth", red: ["brain", "dana"],
          go: [{ m: "brain>llm:Swollen face, and a fever", c: "The model is asked." },
            { m: "llm>brain:Some advice", c: "It answers confidently." },
            { m: "line>dana:Some advice", c: "Dana hears it." },
            { m: "dana!x:Nobody has examined her", c: "It may be an emergency." }],
          fx: "The model would say something sensible most of the time. But a swollen face with a fever can be an emergency, and here, one wrong answer in a thousand is too many. Nobody has examined her. This agent moves appointments. It doesn't give medical advice." },
        { t: "At the end of each call, it asks whether she'd like to speak to a person", red: ["dana"],
          go: [{ m: "line>dana:Would you like a person?", c: "Asked only at the end." },
            { m: "dana>line:Yes", c: "She would." },
            { m: "line>dana:You're number 14", c: "She joins the queue." },
            { m: "dana!x:Has to say everything again", c: "Nothing was passed on." }],
          fx: "Then nobody gets stuck with a machine, and that's good. But it comes too late for somebody in trouble. And if everybody is asked, many say yes, and the front desk is as busy as before. Then Dana has to tell her whole story again." },
        { t: "Fixed rules say when to hand over, and the story goes along", best: true,
          go: HANDOVER,
          fx: "The rules are in the code: signs of an emergency, the second misunderstanding in a row, or the wish for a person. No list has every word, so the model can raise the alarm, too. In an emergency, Dana hears the emergency number first, day or night. Then the desk rings, with the whole story on the screen. If nobody picks up, she already has the number." }
      ],
      beats: [
        "The agent has to know what it isn't there for. That decides whether people trust it.",
        "So there are fixed rules: signs of an emergency, two misunderstandings in a row, or the wish for a person. In an emergency, Dana first hears the emergency number. Then the call goes to the front desk, with the notes on the screen.",
        "About 1 of 10 calls still needs a person. On a Monday morning, that's 60 at once, or one for every seven practices. If a desk gets two at once, the emergency goes first, and the other one is called back.",
        "If the agent only said when we're open, a text message with a phone number would do."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "dies", t: "The machine that leads 60 calls dies", red: ["brain"],
      go: [{ m: "brain!x:This machine is gone", c: "It was leading 60 calls." },
        { m: "line!:Keeps the call open", c: "The call server is a different machine." },
        { m: "notes>brain:Call 4471, so far", c: "Another machine reads the notes." },
        { m: "brain>speak:Sorry, once more please?", c: "It asks for the last sentence again." },
        { m: "line>dana:Sorry, once more please?", c: "Dana repeats it, and carries on." }],
      ask: "630 calls are running on about ten machines. One of them dies in the middle of a sentence. What do Dana and 60 others notice?",
      a: ["If the phone line ended on the same machine, 60 people would be cut off, and all of them would call again at once. So the line is held by a separate, very simple service. If a machine behind it gives no sign of life for a second, it asks another one.",
          "The conversation is saved after each sentence: what was said, what's being held, and what still has to be asked. Another machine loads that in less than a second, and says: 'Sorry, could you say that again?' One sentence is lost, and not the call. A change was saved with its number before it was sent, so the new machine can send it again without harm.",
          "For our own releases it's easier. A machine that's going to be replaced takes no new calls, and finishes the ones it has. After ten minutes, it's nearly empty, and the last calls are moved in the same way."],
      line: "Keep the phone line simple, so that everything behind it can be replaced." },
    { id: "echo", t: "The agent interrupts itself", red: ["line", "ears"],
      go: [{ m: "speak>line:Friday at ten or eleven", c: "The agent speaks." },
        { m: "dana!:On speakerphone", c: "Her microphone hears the agent." },
        { m: "line>ears:Friday at ten or eleven", c: "Its own words come back." },
        { m: "line!x:Stops: somebody is speaking", c: "It interrupts itself." },
        { m: "ears>turn:Friday at ten or eleven", c: "And would answer itself." }],
      ask: "Dana has put the phone on speaker in the car. The microphone picks up the agent's own voice. The agent thinks that it's being interrupted, stops, and answers itself. What do you do?",
      a: ["The first answer is old and good: remove the echo. We know exactly which sound we've just sent, so it can be taken out of what comes back. That has to happen at the call server, because both sounds are there.",
          "The second one is a check of the text. If three or more of our own words come back in the same order while we're still speaking, it isn't Dana. A single 'eleven' could be her answer, so that counts. But our own 'right?' never counts as a yes.",
          "And the agent has to notice when it's going in circles. If it's interrupted three times in ten seconds and no new word comes, it stops being so polite, and finishes its sentences. If that doesn't help, it hands over to a person."],
      line: "Before you listen to somebody, make sure that it isn't you." },
    { id: "monday", t: "On Monday at nine, the language model gets slow", red: ["llm"],
      go: [{ m: "brain>llm:Everything said so far", c: "A normal question." },
        { m: "llm!x:2 seconds, not 0.45", c: "Today it is slow." },
        { m: "dana>line:Hello?", c: "Dana wonders." },
        { m: "brain!:Asks a second provider", c: "Another model is tried." }],
      ask: "Normally, the first sentence comes after 0.45 seconds. Today, it takes two for 1 of 5 answers. On the phone, you can't hide that. What do you do?",
      a: ["The average doesn't help me here. People remember the slowest answer of a call. With ten answers and 1 of 5 slow, 9 of 10 calls have at least one of them.",
          "So if there's no first word after 0.7 seconds, the same question also goes to a second provider, and whoever's first is heard. That costs a bit more for those answers. And it's safe, because a question to a model changes nothing. Dana still waits 1.8 seconds, so a recorded 'let me see' fills the gap.",
          "If both are slow, the agent does more without a model: greetings, opening hours and 'could you repeat that?' are ready in advance. And if it's still too slow, new callers hear honestly that it takes a moment, get the emergency number, and are offered a call back."],
      line: "On the phone, the slowest answer is the one that counts." },
    { id: "names", t: "It never understands the name", red: ["ears"],
      go: [{ m: "dana>line:Dana Wojcik", c: "She says her name." },
        { m: "ears>turn:Written down: Donna Voytek", c: "It is misheard." },
        { m: "brain>cal:Is there a Donna Voytek?", c: "The agent looks it up." },
        { m: "cal!x:Nobody with that name", c: "It can't go on like this." }],
      ask: "Dana's last name is Wojcik. The text says 'Voytek', and the calendar doesn't know a Voytek. She has said it twice now. How do you get out of this?",
      a: ["Names, numbers and addresses are the weak spot of speech to text, because the rest of the sentence doesn't help. So I wouldn't look for the exact spelling. This practice has 4,000 patients, and only one of them sounds like that and has an appointment on Thursday.",
          "It also helps to know her before she speaks. In most cases, her number is on file. So the agent asks for her date of birth, and if both fit, it knows who she is. It doesn't say her name first, because somebody else could be using the phone.",
          "If all that fails, there's another way in: she can type her date of birth on the keys. And after the second failure in a row, a person takes over. That rule is there already. Nobody should have to say their name three times."],
      line: "Don't ask 'what did she say?'. Ask 'who could it be?'." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "tell", q: "Do you tell people that they're talking to a machine? And may you record the call?",
      weak: "We don't mention it. The voice is so good that nobody notices.",
      strong: "I'd say it in the first sentence: 'Hello, this is the digital assistant of the practice.' In many places, the law demands it, and people get angry when they find out later. It also helps, because they speak more clearly. For recordings, the rules differ from country to country, so legal decides, and often people have to agree first. I'd keep as little as possible: the text of the call for 30 days, and the sound only if she agreed. Both can say something about her health, so few people may open them. All three providers have to promise in writing that they don't keep anything." },
    { id: "good", q: "How do you know that it works well?",
      weak: "We ask the callers for a rating at the end.",
      strong: "Few people answer, and mostly the angry ones. So I'd count what happened. How many calls were finished without a person? How often did somebody hang up in the middle, or call again on the same day? For each call, I'd keep the slowest answer. And a second model compares the calendar with what was said: she said three, is it three? Before each change, 200 recorded calls are played to the new version, with noise, with accents, with people who interrupt. People check 50 calls a week by ear. And the results are kept separately for each accent, because an average hides whom it doesn't understand." },
    { id: "cost", q: "17 cents a call. Where can you save?",
      weak: "We take a smaller language model.",
      strong: "First I'd look where the money goes. A minute costs 5.6 cents: 3 for the voice, 1 for the model, 1 for the phone line, and 0.6 for the text. So a smaller model saves little. The voice is more than half. Many sentences are always the same, such as the greeting, 'let me look at Friday', or the opening hours. Those are made once, and then played from a file. If that's a third of what it says, a minute costs 1 cent less. Shorter answers save the most, because they also save phone time, and people like them better." },
    { id: "spanish", q: "Next month, it should also speak Spanish. What changes?",
      weak: "We translate the instructions.",
      strong: "The design stays, and that's the advantage of the three parts. In the first few seconds, the agent finds out which language it is, and offers it: 'También hablo español.' Then hearing and voice change, and the model gets instructions that somebody wrote in Spanish, not a translation. The rules in the code need new words, above all those for an emergency. I'd test it like a new product: 200 recorded calls in Spanish, from different countries. And some people switch in the middle of a sentence. So the part that hears has to understand both at once, or the call goes to a person who does." },
    { id: "fake", q: "Somebody calls and pretends to be Dana. What can they do?",
      weak: "Nothing. We ask for the name.",
      strong: "A name is no proof. Voices can be copied, and even phone numbers can be faked. So I'd ask what a stranger could do in the worst case, and keep that small. To move an appointment, the phone number and the date of birth have to fit. If the number is a different one, she gets a code by text message to the one we know. The agent never says why she's coming, or what was done last time. And after each change, a message goes to the number on file. If it wasn't Dana, she notices, and the old time is still held for an hour." },
    { id: "calls", q: "Now the agent should call people itself, to fill free appointments. What's different?",
      weak: "Not much. It just dials instead of picking up.",
      strong: "The person isn't expecting it, and that changes a lot. First, people must have agreed to such calls, and 'don't call me again' has to work at once and for good. Second, times: not at seven in the morning, and never twice a day. Third, many calls end at an answering machine. The agent has to notice that within a few seconds, and leave a short message without anything private in it. And one free time must not be offered to five people at once, so it's held while the agent is speaking. And it only calls as many people as the front desk could handle." },
    { id: "one", q: "Models that hear and speak by themselves are getting better. When would you switch?",
      weak: "As soon as they sound better.",
      strong: "They already sound better, and that isn't what holds me back. I'd let both do the same 200 recorded calls and compare three numbers: wrong appointments, time until the first sound, and price. If the single model is as good there, I'd switch one practice, and then more. But I'd keep the fence around it. It may only suggest changes, and the code still reads the time back and waits for a yes. For that, its request to the calendar has to come in writing. Speech to text keeps running next to it, for the emergency rule. And I'd keep the three parts as a way out." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "The same design for one practice.",
      strong: "I'd rent the line, the ears, the voice and the part that notices when somebody's finished. There are platforms for this, and it's the hardest part to build. We build the conversation: a FastAPI service with two tools, 'find free times' and 'move an appointment', and the rule that nothing changes without a yes. The notes go into Postgres. One practice, only for moving appointments, and only when it's closed. Nobody picks up then, so nobody can take over. In an emergency, the agent reads out the emergency number at once. What it can't do, it writes down for a call back. Then we read every call for two weeks." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is the call server?", "The part that holds the phone line and passes sound both ways. It doesn't understand any words."],
      ["What is a language model?", "The program that reads the conversation as text and writes what to say next."],
      ["Why hold a time before booking it?", "So nobody else takes it while Dana is asked to confirm."]
    ],
    clarify: [
      ["Which question matters most here?", "How fast the answer has to come. On the phone, a long silence sounds like a dropped call."]
    ],
    size: [
      ["What makes this hard if the traffic is small?", "The time budget. About one second has to cover hearing, thinking and speaking."]
    ],
    decide: [
      ["Why three parts and not one model that does it all?", "With text in between, you can check what was heard and what will be said."]
    ],
    break: [
      ["Which failure should I mention first?", "The machine leading the calls dies. It shows why notes are saved during the call."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"It is a phone call, so the whole design is a time budget of about a second.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Let every part start early. Read back before changing anything. Hand over by fixed rules."]
    ]
  }
});
