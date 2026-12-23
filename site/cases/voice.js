// Voice agent. The format is described in CLAUDE.md.
CASE({
  id: "voice",
  name: "Voice agent",
  prompt: "Design a voice agent: people call their dentist, and a computer answers, understands them, and moves the appointment. It should feel like talking to a good receptionist.",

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
    { id: "dana", k: "caller", c: 0, r: 1.05, t: ["Dana"], from: 0 },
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
      go: ["dana>line:calls her dentist", "line>dana:press 1, 2 or 3", "dana>line:3", "line>dana:please hold the line", "dana!x:hangs up"],
      say: "Dana can't come to the dentist on Thursday afternoon. She calls, and hears a menu. None of the keys fits. After four minutes in the queue, she hangs up. On Monday mornings, about 630 people call at the same time.",
      m: ["Waiting for a person", "4 minutes"] },
    { t: "Hear, think, speak", step: 1, on: ["ears", "brain", "llm", "speak", "cal"],
      go: ["dana>line:I can't come on Thursday", "line>ears:sound", "ears>brain:the text", "brain>llm:the conversation so far", "llm>brain:Which day is better?", "brain>speak:the text", "speak>line:sound", "line>dana:Which day is better?"],
      say: "Now there are three parts. One turns speech into text, a language model thinks, and one turns text into speech. Everything in between is there in writing. But each part waits for the one before, and that takes 5.2 seconds.",
      m: ["Until Dana hears something", "5.2 seconds"] },
    { t: "Everybody starts early", step: 2, on: [],
      go: ["line>ears:sound, as it comes", "ears>brain:I can't come on...", "brain>llm:the conversation so far", "llm>brain:Which day is better?", "brain>speak:the first sentence", "speak>line:the first sound"],
      say: "Now nobody waits for the end of anything. The text is written while Dana speaks. The voice starts with the first sentence, while the model is still writing the second. Half of what's left is waiting for silence.",
      m: ["Until Dana hears something", "1.6 seconds"] },
    { t: "Is she finished?", step: 3, on: ["turn"],
      go: [["ears>turn:I can't come on Thursday", "line>turn:the sound itself"], "turn!:not finished yet", "dana>line:...afternoon", "ears>turn:...afternoon", "turn>brain:finished, your turn"],
      say: "Dana pauses in the middle of a sentence. A short timer would interrupt her. A small model listens to the words and the melody instead, and waits. When she's clearly finished, 0.3 seconds are enough.",
      m: ["Until Dana hears something", "1.1 seconds"] },
    { t: "Look it up early", on: [],
      go: ["ears>turn:...perhaps on Friday", "turn>brain:Friday", "brain>cal:free on Friday?", "brain>speak:let me look at Friday", "cal>brain:ten, eleven, three", "brain>speak:I have ten, eleven..."],
      say: "'Perhaps on Friday', says Dana. That word is enough to ask the calendar, even before she's finished. The answer takes three seconds. The agent fills them with one true sentence: 'Let me look at Friday.'",
      m: ["Longest silence", "about 1 second"] },
    { t: "Dana interrupts", on: [],
      go: ["speak>line:...at ten, at eleven", "dana>line:later, please", "line!:quiet after 'eleven'", ["line>ears:later, please", "line>turn:played until 'eleven'"], "ears>turn:later, please", "turn>brain:she heard until 'eleven'"],
      say: "'At ten, at eleven...' 'Later, please', says Dana. The voice stops at once. The model had already written more, but Dana never heard it. So that's taken out of the conversation, and the agent goes on with three o'clock.",
      m: ["Stops after", "0.2 seconds"] },
    { t: "Three, or free?", on: [],
      go: ["dana>line:three is good", "ears>turn:free is good", "brain>cal:hold Friday 15:00, 5 min", "brain>speak:so Friday at three, right?", "line>dana:so Friday at three, right?", "dana>line:yes", "brain>cal:move it, change 4471-1"],
      say: "The text says 'free is good'. The model guesses that she means three, but it doesn't move anything yet. The agent has checked her date of birth. Now it holds the time, and reads everything back in one sentence. Only after Dana's yes does the appointment move.",
      m: ["Moved without a yes", "0"] },
    { t: "Not a case for a machine", on: ["notes", "desk"],
      go: ["dana>line:and my face is swollen", "turn>brain:swollen, and a fever", "brain!:rule: emergency", "brain>speak:the emergency number", "brain>notes:what we know so far", "brain>desk:Dana, swollen, fever", "desk>brain:I'm taking over"],
      say: "Then Dana says that her face is swollen, and that she has a fever. That's on the list of things that a machine doesn't handle. She hears the emergency number, and seconds later, the front desk. The whole story is on their screen.",
      m: ["Dana has to repeat", "nothing"] },
    { t: "After the call", on: [],
      go: ["notes!:moved, then handed over", "notes!:slowest answer: 1.3 s", "cal!:Friday, 15:00: correct"],
      say: "After each call, a program goes through the notes: what was understood, how long the slowest answer took, and whether the calendar says what Dana said. The text is deleted after 30 days, and sound is only kept if she agreed. A call costs about 17 cents.",
      m: ["One call", "17 cents"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "chain", short: "One model or three",
      ask: "Somebody calls and speaks. The answer has to be speech again, and in between, an appointment has to be moved. What do you build?",
      opts: [
        { t: "A menu: press 1 for appointments", red: ["line", "dana"],
          go: ["line>dana:press 1, 2 or 3", "dana>line:3", "line>dana:please hold the line", "dana!x:hangs up"],
          fx: "It never misunderstands anything, and costs nearly nothing. For 'are you open today' it's fine. It could even read out free times, one after the other. But Dana wants 'Friday, rather later', and no menu has a key for that. So she presses until she gets a person, and there aren't enough of those." },
        { t: "One model that hears and speaks by itself", red: ["brain"],
          go: ["dana>line:I can't come on Thursday", "line>brain:sound", "brain>cal:move it to Friday", "brain>line:sound", "brain!x:what exactly did it say?"],
          fx: "It's fast, sounds natural, hears the tone of voice, and gets better every month. Its request to the calendar even comes in writing. But what it says is out before any rule of mine can read it. And the text of what Dana said is only a by-product, which can differ from what it heard. I also can't replace just the voice, or just the model." },
        { t: "Three parts in a row: speech to text, a language model, text to speech", best: true,
          go: ["dana>line:I can't come on Thursday", "line>ears:sound", "ears>brain:the text", "brain>llm:the conversation so far", "llm>brain:Which day is better?", "brain>speak:the text", "speak>line:sound", "line>dana:Which day is better?"],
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
          go: ["ears!:the whole text: 0.25 s", "brain>llm:the whole answer, please", "llm>brain:1.3 s later", "speak!:the whole sound: 0.6 s", "dana!x:hello? anybody there?"],
          fx: "Clean, and easy to test. But a model writes word by word, and a whole answer simply takes a while. Even if text, model and voice all get twice as fast, Dana still waits for three seconds. And that already costs a lot of money." },
        { t: "Say 'one moment, please' while it's working", red: ["dana"],
          go: ["speak>line:one moment, please", "line>dana:one moment, please", "dana>line:Friday", "line>dana:one moment, please", "dana!x:every single time"],
          fx: "That helps once, when something really takes long. But in a call, the agent answers about ten times. If every answer starts with 'one moment, please', nobody feels that they're having a conversation. It hides the waiting, but the call gets even longer." },
        { t: "Each part starts with the first piece that it gets", best: true,
          go: ["line>ears:sound, as it comes", "ears>brain:I can't come on...", "brain>llm:the conversation so far", "llm>brain:Which day is better?", "brain>speak:the first sentence", "speak>line:the first sound"],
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
          go: ["dana>line:Friday would be good", "ears!:0.8 s of silence", "line>dana:Friday, okay", "dana!x:everything's so slow"],
          fx: "It hardly ever interrupts anybody, and it's just one number in a setting. But each answer takes 1.6 seconds, even after a simple 'yes'. You could start the model early, and throw its answer away if she goes on. That's quick, but you pay for many answers that nobody hears. And whoever looks into their calendar for a second is still interrupted." },
        { t: "After 0.3 seconds of silence", red: ["ears", "dana"],
          go: ["dana>line:I can't come on Thursday", "ears!:0.3 s of silence", "line>dana:No problem, I'll cancel it", "dana>line:...afternoon!", "dana!x:interrupted"],
          fx: "Now an answer takes only 1.1 seconds. But people also pause in the middle of a sentence, when they think, or look into their calendar. After 0.3 seconds of silence, you can't tell the difference yet. So the agent interrupts her again and again, and answers half a sentence." },
        { t: "A small model decides whether the sentence sounds finished", best: true,
          go: [["ears>turn:I can't come on Thursday", "line>turn:the sound itself"], "turn!:not finished yet", "dana>line:...afternoon", "ears>turn:...afternoon", "turn>brain:finished, your turn"],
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
          go: ["speak>line:...at ten, at eleven", "dana>line:later, please", "line>dana:...or on Monday at nine", "dana!x:talks to a wall"],
          fx: "Everything gets said, and nothing is mixed up. Announcements at a station work like that. But a conversation doesn't. Dana has to wait until it's finished, and then say it again, because nobody was listening." },
        { t: "It stops at every sound", red: ["line"],
          go: ["speak>line:I have Friday at...", "dana!:coughs", "line!x:stops", "dana!:silence", "line!:silence, too"],
          fx: "Very polite, and easy to build. But Dana coughs, says 'mhm', or a tram goes by. Each time, the agent breaks off in the middle of a word, and then both wait for the other one. On a busy street, she never hears a whole sentence." },
        { t: "It stops when she really says something, and remembers what she has heard", best: true,
          go: ["speak>line:...at ten, at eleven", "dana>line:later, please", "line!:quiet after 'eleven'", ["line>ears:later, please", "line>turn:played until 'eleven'"], "ears>turn:later, please", "turn>brain:she heard until 'eleven'"],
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
          go: ["brain>cal:free on Friday?", "cal!:3 seconds", "dana>line:hello? are you there?", "dana!x:talks into the silence"],
          fx: "On a website, three seconds are fine, because something turns on the screen. On the phone, there's no screen. After a second or two, Dana thinks that the line is dead, and says 'hello?'. The agent takes that as her next sentence, and now everything's mixed up." },
        { t: "The model answers right away, and we check later", red: ["brain"],
          go: ["brain>speak:Friday at ten is free", "line>dana:Friday at ten is free", "cal>brain:no, it isn't", "dana!x:but you just said..."],
          fx: "There's no pause at all. But the model doesn't know what's free. It only says what sounds likely. Three seconds later, it has to take it back. After that, Dana doesn't believe anything it says." },
        { t: "Ask the calendar early, and say what you're doing", best: true,
          go: ["ears>turn:...perhaps on Friday", "turn>brain:Friday", "brain>cal:free on Friday?", "brain>speak:let me look at Friday", "cal>brain:ten, eleven, three", "brain>speak:I have ten, eleven..."],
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
          go: ["dana>line:three is good", "ears>turn:free is good", "brain>cal:move it to the first one", "cal!:Friday, 10:00", "dana!x:comes at three"],
          fx: "The call is short, and the model is usually right. But on a phone line, 'three' and 'free' sound nearly the same. If only 1 of 100 bookings is wrong, that's hundreds of people a day who come at the wrong time. And nobody notices before they're at the door." },
        { t: "Ask after every single answer", red: ["dana"],
          go: ["line>dana:Friday, is that right?", "dana>line:yes", "line>dana:at three, is that right?", "dana>line:yes!", "dana!x:talks to a form"],
          fx: "Safe, and for a money transfer I'd think about it. But with ten answers, at five seconds for each question, the call gets nearly a minute longer. After the fourth 'is that right?', people say yes without listening. And then the questions don't protect anybody." },
        { t: "Read everything back once, and change it only after a yes", best: true,
          go: ["brain>cal:hold Friday 15:00, 5 min", "brain>speak:so Friday at three, right?", "line>dana:so Friday at three, right?", "dana>line:yes", "brain>cal:move it, change 4471-1", "cal>brain:done"],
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
          go: ["brain>llm:swollen face, and a fever", "llm>brain:some advice", "line>dana:some advice", "dana!x:nobody has examined her"],
          fx: "The model would say something sensible most of the time. But a swollen face with a fever can be an emergency, and here, one wrong answer in a thousand is too many. Nobody has examined her. This agent moves appointments. It doesn't give medical advice." },
        { t: "At the end of each call, it asks whether she'd like to speak to a person", red: ["dana"],
          go: ["line>dana:would you like a person?", "dana>line:yes", "line>dana:you're number 14", "dana!x:says everything again"],
          fx: "Then nobody gets stuck with a machine, and that's good. But it comes too late for somebody in trouble. And if everybody is asked, many say yes, and the front desk is as busy as before. Then Dana has to tell her whole story again." },
        { t: "Fixed rules say when to hand over, and the story goes along", best: true,
          go: ["turn>brain:swollen, and a fever", "brain!:rule: emergency", "brain>speak:the emergency number", "brain>notes:what we know so far", "brain>desk:Dana, swollen, fever", "desk>brain:I'm taking over"],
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
      go: ["brain!x:gone", "line!:keeps the call", "notes>brain:call 4471, so far", "brain>speak:sorry, once more please?", "line>dana:sorry, once more please?"],
      ask: "630 calls are running on about ten machines. One of them dies in the middle of a sentence. What do Dana and 60 others notice?",
      a: ["If the phone line ended on the same machine, 60 people would be cut off, and all of them would call again at once. So the line is held by a separate, very simple service. If a machine behind it gives no sign of life for a second, it asks another one.",
          "The conversation is saved after each sentence: what was said, what's being held, and what still has to be asked. Another machine loads that in less than a second, and says: 'Sorry, could you say that again?' One sentence is lost, and not the call. A change was saved with its number before it was sent, so the new machine can send it again without harm.",
          "For our own releases it's easier. A machine that's going to be replaced takes no new calls, and finishes the ones it has. After ten minutes, it's nearly empty, and the last calls are moved in the same way."],
      line: "Keep the phone line simple, so that everything behind it can be replaced." },
    { id: "echo", t: "The agent interrupts itself", red: ["line", "ears"],
      go: ["speak>line:Friday at ten or eleven", "dana!:on speakerphone", "line>ears:Friday at ten or eleven", "line!x:stops: somebody speaks", "ears>turn:Friday at ten or eleven"],
      ask: "Dana has put the phone on speaker in the car. The microphone picks up the agent's own voice. The agent thinks that it's being interrupted, stops, and answers itself. What do you do?",
      a: ["The first answer is old and good: remove the echo. We know exactly which sound we've just sent, so it can be taken out of what comes back. That has to happen at the call server, because both sounds are there.",
          "The second one is a check of the text. If three or more of our own words come back in the same order while we're still speaking, it isn't Dana. A single 'eleven' could be her answer, so that counts. But our own 'right?' never counts as a yes.",
          "And the agent has to notice when it's going in circles. If it's interrupted three times in ten seconds and no new word comes, it stops being so polite, and finishes its sentences. If that doesn't help, it hands over to a person."],
      line: "Before you listen to somebody, make sure that it isn't you." },
    { id: "monday", t: "On Monday at nine, the language model gets slow", red: ["llm"],
      go: ["brain>llm:the conversation so far", "llm!x:2 seconds, not 0.45", "dana>line:hello?", "brain!:asks a second provider"],
      ask: "Normally, the first sentence comes after 0.45 seconds. Today, it takes two for 1 of 5 answers. On the phone, you can't hide that. What do you do?",
      a: ["The average doesn't help me here. People remember the slowest answer of a call. With ten answers and 1 of 5 slow, 9 of 10 calls have at least one of them.",
          "So if there's no first word after 0.7 seconds, the same question also goes to a second provider, and whoever's first is heard. That costs a bit more for those answers. And it's safe, because a question to a model changes nothing. Dana still waits 1.8 seconds, so a recorded 'let me see' fills the gap.",
          "If both are slow, the agent does more without a model: greetings, opening hours and 'could you repeat that?' are ready in advance. And if it's still too slow, new callers hear honestly that it takes a moment, get the emergency number, and are offered a call back."],
      line: "On the phone, the slowest answer is the one that counts." },
    { id: "names", t: "It never understands the name", red: ["ears"],
      go: ["dana>line:Dana Wojcik", "ears>turn:Donna Voytek", "brain>cal:Donna Voytek?", "cal!x:nobody with that name"],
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
  ]
});
