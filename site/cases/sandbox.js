// Code sandbox. The format is described in CLAUDE.md.
{
// The busiest moment has five times the day's average. A host has 350 GB of memory for boxes.
const STARTS = v => v.runs / 86400 * 5;
const BOXES = v => Math.max(1, Math.round(STARTS(v) * v.secs));
const HOSTS = v => Math.ceil(BOXES(v) * v.mem / 1024 / 350);

CASE({
  id: "sandbox",
  name: "Code sandbox",
  prompt: "Design a sandbox for programs that an AI has written: thousands run at once, each starts in under a second, and none can reach anything that it shouldn't.",

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "Who writes the programs?", key: true,
      a: "An AI, for whoever's asking. Nobody reads them before they run.",
      why: "So you have to treat each one as if an attacker had written it. Someone may have tricked the AI." },
    { q: "Do different customers share the same machines?", key: true,
      a: "Yes. Thousands of companies, and we can't buy a machine for each.",
      why: "Then the wall between two programs is a wall between two companies. It has to be a strong one." },
    { q: "How long may the start take?", key: true,
      a: "Under a second. Somebody's sitting there and waiting for an answer.",
      why: "Starting a computer with all its libraries takes longer than that. So you need something that's prepared." },
    { q: "Which language?", key: false,
      a: "Mostly Python, with the usual libraries for data. Some JavaScript.",
      why: "Good to know. It decides what's prepared, but not how the walls are built." },
    { q: "Do programs need the internet?", key: true,
      a: "Some do: for exchange rates, or to install a library.",
      why: "The same way out can carry a customer's data to a stranger." },
    { q: "Do people come back to their work?", key: true,
      a: "Yes. They ask a second question about the same file, ten minutes later.",
      why: "So a program's files and results have to survive, without a machine running all the time." },
    { q: "How long do programs run?", key: false,
      a: "Most for a few seconds. After a minute, we stop them.",
      why: "You need it for the size. Programs that run for hours would be another conversation." },
    { q: "Do we need graphics cards?", key: false,
      a: "Not in the first version.",
      why: "Good to leave out. They're hard to share safely." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "What counts is how long a box stays",
    intro: "Each program gets a small computer of its own: a box. Move the second control, and look at the last number.",
    inputs: [
      { k: "runs", label: "Boxes started in a day", min: 10000, max: 50000000, step: 10000, val: 2000000, f: v => ABOUT(v) },
      { k: "secs", label: "Seconds that a box stays", min: 5, max: 900, step: 5, val: 60, f: v => N(v) },
      { k: "mem", label: "Memory for a box, in MB", min: 128, max: 4096, step: 128, val: 512, f: v => N(v) }
    ],
    out: [
      { f: v => ABOUT(Math.max(1, Math.round(STARTS(v)))), t: "boxes start each second, at the busiest moment" },
      { f: v => ABOUT(BOXES(v)), t: "boxes are there at the same time" },
      { f: v => HOSTS(v) === 1 ? "1 machine" : N(HOSTS(v)) + " machines", t: "with 350 GB of memory for boxes" }
    ],
    say: v => `${ABOUT(v.runs)} boxes a day are ${ABOUT(Math.max(1, Math.round(STARTS(v))))} a second at the busiest moment, if that's five times the average. Each stays for ${N(v.secs)} seconds, so ${ABOUT(BOXES(v))} are there at the same time. With ${N(v.mem)} MB each, they need ${HOSTS(v) === 1 ? "one large machine" : N(HOSTS(v)) + " large machines"}, and I'd add a few in case some fail. If each box waited 15 minutes for the next question, I'd need ${N(Math.ceil(STARTS(v) * 900 * v.mem / 1024 / 350))} of them. So a box that isn't working has to go away quickly.`,
    more: v => [
      `I count memory, because a box keeps it the whole time. Processors can take turns: a box's programs work for only about ${N(Math.min(5, v.secs))} of its ${N(v.secs)} seconds. So the ${ABOUT(350 * 1024 / v.mem)} boxes on a machine keep about ${ABOUT(350 * 1024 / v.mem * Math.min(5, v.secs) / v.secs)} processors busy. A large machine has 100 or more. If you move the controls and it's more than that, processors run out first.`,
      "The walls themselves cost little. A very small virtual machine needs only a few MB for itself."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "hana", k: "caller", c: 0, r: 1, t: ["Hana"], from: 0 },
    { id: "ai", k: "service", c: 1.4, r: 1, t: ["Assistant"], from: 0 },
    { id: "srv", k: "service", c: 2.8, r: 1, t: ["Our own", "server"], from: 0, to: 0 },
    { id: "web", k: "vendor", c: 5.5, r: 0, t: ["The web"], from: 0 },
    { id: "api", k: "service", c: 2.8, r: 1, t: ["Sandbox", "service"], from: 1 },
    { id: "box", k: "worker", c: 4.2, r: 1, t: ["Boxes"], from: 1 },
    { id: "snap", k: "store", c: 5.5, r: 1, t: ["Snapshots"], from: 2 },
    { id: "door", k: "service", c: 4.2, r: 0, t: ["Way out"], from: 3 },
    { id: "save", k: "store", c: 4.2, r: 2.15, t: ["Saved", "work"], from: 5 },
    { id: "place", k: "service", c: 2.8, r: 0, t: ["Placement"], from: 6 },
    { id: "view", k: "service", c: 1.4, r: 2.15, t: ["Result", "viewer"], from: 7 }
  ],
  edges: [
    ["hana", "ai"], ["ai", "srv", { to: 0 }], ["srv", "web", { r: "hvh", to: 0 }],
    ["ai", "api"], ["api", "box"], ["snap", "box"], ["box", "web", { r: "hvh", from: 1, to: 2 }], ["box", "door"], ["door", "web"],
    ["box", "save"], ["place", "api"], ["save", "view"], ["view", "hana", { r: "hv" }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    hana: { job: "Works in sales. She has uploaded a file with 400,000 orders, and asks which region has grown the most." },
    ai: { job: "Understands Hana's question, and writes a small Python program that works out the answer. It never runs anything itself.",
      gone: "No new programs. Files and results are safe.", hurts: ["hana"] },
    api: { job: "Takes a program, gets a box for it, passes on what it prints, and ends it when it's done or takes too long.",
      gone: "Nothing starts. Programs that are running end after 60 seconds at the latest, because the host keeps the time.", hurts: ["ai"] },
    box: { job: "A very small computer with its own system core, for one person and one conversation. It knows only the files that it was given.",
      gone: "If one box dies, one person has to run something again. If a host dies, about 700 do.", hurts: ["api"] },
    snap: { job: "Pictures of boxes in which Python and its libraries are already started. A new box continues from there.",
      gone: "Boxes have to start from zero. That takes 8 seconds, and not a third of a second.", hurts: ["box"] },
    door: { job: "The only way from a box to the outside. It knows which addresses are allowed, and adds passwords that the box never sees.",
      gone: "Programs without internet go on. The others get an error.", hurts: ["box"] },
    web: { job: "Exchange rates, libraries, other companies' services. And also everybody who'd like to have Hana's file." },
    save: { job: "Hana's files, and what her programs have made. Each conversation has a drawer of its own. The machine around the box opens it, so the box itself never holds a key.",
      gone: "Running boxes go on, but nothing new can be kept. A second copy in another building takes over.", hurts: ["box", "view"] },
    place: { job: "Knows how much memory is free on each machine, and reserves room for each new box. It also keeps two empty machines for a rush.",
      gone: "New boxes go to a random machine. If that's full, it says no, and the next one is tried. After a restart, this part asks all machines what's running there.", hurts: ["api"] },
    view: { job: "Shows tables, charts and files that a program has made. It treats all of them as something from a stranger.",
      gone: "The answer as text still arrives. Charts and files have to wait.", hurts: ["hana"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Run it right here", step: 0, on: ["hana", "ai", "srv", "web"],
      go: ["hana>ai:which region grew?", "ai>srv:a Python program", "srv!:looks for the file", "srv!x:finds our passwords", "srv>web:all of them"],
      say: "Hana asks a question about her sales file. The assistant writes a program, and our own server runs it. But a note in the file has tricked the AI. The program collects all passwords on the server, and sends them away.",
      m: ["What it can reach", "everything"] },
    { t: "A small computer for one program", step: 1, on: ["api", "box"], off: ["srv"],
      go: ["hana>ai:which region grew?", "ai>api:a Python program", "api>box:program, and her file", "box!:only knows this file", "box>api:North, plus 18%", "api>ai:North, plus 18%"],
      say: "Now each program gets a small computer of its own, with its own system core. In there, it can do what it likes. It finds one file and no passwords. When Hana's conversation is over, the box is thrown away.",
      m: ["Passwords in the box", "0"] },
    { t: "Ready in a third of a second", step: 2, on: ["snap"],
      go: ["ai>api:a Python program", "snap>box:Python, already started", "box!:new name, new dice", "api>box:program, and her file", "box>api:North, plus 18%"],
      say: "Starting Python with all its libraries takes 8 seconds. So we did it once, and took a picture of the whole memory. Each new box continues from that picture. It only gets new random numbers and a name of its own.",
      m: ["Start", "0.3 seconds, not 8"] },
    { t: "One way out", step: 3, on: ["door"],
      go: ["box>door:today's exchange rates?", "door!:adds our password", "door>web:today's exchange rates?", "web>door:$1.09", "door>box:$1.09", "box>door:upload.example.com", "door>box:not on the list"],
      say: "Some of her orders are in euros, so the program needs exchange rates. It can only leave through one door. The door knows a short list of addresses, and adds the password itself. Everything else stays closed.",
      m: ["Addresses it can reach", "1"] },
    { t: "A program that never ends", step: 4, on: [],
      go: ["ai>api:a new program", "api>box:program", "box!:runs in circles", "box!x:stopped after 60 s", "api>ai:stopped, too slow", "ai>api:a better one"],
      say: "The next program has a mistake and runs in circles. After 60 seconds, the machine around the box ends it. The program can't prevent that, because the clock is outside. The assistant reads the reason, and writes a better one.",
      m: ["Limit for one program", "60 seconds"] },
    { t: "Hana gets a coffee", step: 5, on: ["save"],
      go: ["box!:nothing to do for 30 s", "box>save:files, and memory", "box!:gone", "hana>ai:and without returns?", "save>box:back as it was", "box>api:then it's South"],
      say: "Hana gets a coffee. After 30 seconds without work, the box is saved and disappears. Ten minutes later, she asks: and without returns? The box comes back, and the table with her 400,000 orders is still there.",
      m: ["Memory in use meanwhile", "0"] },
    { t: "Monday, 9 o'clock", step: 6, on: ["place"],
      go: ["ai>api:1,200 more programs", "api>place:room for 1,200?", "place>api:machines 9, 10 and 11", "api>box:1,200 more programs", "place!:2 new machines, please"],
      say: "On Monday at 9, 1,200 boxes more than usual are needed within a minute. One part knows how much memory is free on each machine, and spreads them. Two spare machines, empty until now, join in. So there's time to get new ones.",
      m: ["Longest wait for a box", "0.9 seconds"] },
    { t: "The chart comes from a stranger, too", on: ["view"],
      go: ["box>save:chart.html", "save>view:chart.html", "view!:in a locked frame", "view>hana:growth by region"],
      say: "The program has made a chart as a small web page. That's a stranger's page as well. So it's shown in a locked frame at another address. It can't see Hana's login, and can't load anything from the internet.",
      m: ["What the chart can reach", "nothing"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "wall", short: "What keeps it in",
      ask: "Hana's program runs on the same machine as those of 700 other people. What's between them?",
      opts: [
        { t: "An AI reads the program first, and stops dangerous ones", red: ["srv"],
          go: ["ai!:reads it. Looks harmless", "ai>srv:a Python program", "srv!:loads its real part later", "srv!x:it wasn't harmless"],
          fx: "That's cheap, and it finds the clumsy ones. I'd use it to find people who misuse the service. But whether a program is dangerous often shows only when it runs. It can put a command together from pieces, or load it later. As the only wall, it's a wall that can be talked to." },
        { t: "A container for each program", red: ["srv"],
          go: ["ai>srv:program A", "ai>srv:program B", "srv!:one shared system core", "srv!x:a hole, and A is in B"],
          fx: "Containers start fast, and everybody knows them. For programs by our own teams, I'd take them. But all containers on a machine share one system core, with hundreds of functions that a program can call. A mistake in one of them is found every few months. Then a program gets out, and is with 700 other people." },
        { t: "A very small virtual machine for each conversation, used once", best: true,
          go: ["ai>api:a Python program", "api>box:program, and her file", "box!:its own system core", "box>api:North, plus 18%", "box!:thrown away"],
          fx: "Each box has its own system core, and the processor itself keeps them apart. If a program breaks its own core, it's only broken its own box. What remains to be attacked is much smaller: a few simple devices. One thing still leaks: two programs on one processor core can measure a little of what the other one does. So two customers never use the same core at the same moment. And a box is never cleaned for the next person, but thrown away." }
      ],
      beats: [
        "Nobody has read these programs. So the wall has to hold even if one is written by an attacker.",
        "A small virtual machine gives each conversation a system core of its own. It's used for one person, and then thrown away.",
        "It needs more care than containers: our own system images, and machines that allow this. And some libraries that want to talk to special hardware don't work.",
        "If only our own teams' code ran there, I'd take containers with strict settings."
      ],
      real: { t: "Amazon built Firecracker for this, and runs its Lambda service on it. Its makers say that such a small machine starts in under 125 milliseconds and needs less than 5 MB for itself.", u: "https://firecracker-microvm.github.io/" } },

    { id: "start", short: "Start fast",
      ask: "The small machine is up in an eighth of a second. But Python with its libraries for data needs 8 seconds more. What do you do?",
      opts: [
        { t: "Start from zero, and make the libraries smaller", red: ["box", "hana"],
          go: ["ai>api:a Python program", "api>box:start", "box!:loads the libraries", "box!:still loading", "hana!x:waits 8 seconds"],
          fx: "Nothing has to be prepared, and nothing can be out of date. With a small image and only what's needed, 8 seconds may become 3. I'd do that anyway. But Hana waits for each new box, and most of her programs only run for one second." },
        { t: "Keep enough finished boxes waiting", red: ["box"],
          go: ["box!:1,000 wait, unused", "ai>api:a Python program", "api>box:take one", "box!:500 GB for waiting", "box!x:9:00, all taken"],
          fx: "Then a box is there at once, and it's simple. But up to 120 start each second, and making a new one takes 8 seconds. So about 1,000 have to wait, with half a GB each. And that's for one set of libraries. With ten sets, nobody knows how many of each will be needed." },
        { t: "Start it once, take a picture of the memory, and continue from there", best: true,
          go: ["snap>box:Python, already started", "box!:new name, new dice", "api>box:program, and her file", "box>api:North, plus 18%"],
          fx: "A snapshot contains the whole memory of a box in which everything is loaded. A new box continues from there, and only fetches the pages that it touches. That takes 0.3 seconds. But all boxes are the same at first. So each one gets a new name, the right time and new random numbers." }
      ],
      beats: [
        "The machine isn't slow. Loading the libraries is, and that's the same work every time.",
        "So I'd do it once for each set of libraries, save the memory, and start every box from that picture.",
        "Copies are too similar. Whatever is random or secret must only come after the start. And after each security update, all pictures have to be made again.",
        "If the programs ran for ten minutes, 8 seconds wouldn't matter, and I'd start from zero."
      ],
      real: { t: "Amazon does this for Lambda, and calls it SnapStart. Its manual has the same warning: random number generators, unique names and saved passwords from before the picture are shared by all copies.", u: "https://docs.aws.amazon.com/lambda/latest/dg/snapstart-runtime-hooks-custom.html" } },

    { id: "net", short: "The way out",
      ask: "Hana's program needs today's exchange rates from a service that we pay for. How does it get there?",
      opts: [
        { t: "Open internet. The box has nothing that's worth stealing", red: ["box", "web"],
          go: ["box>web:today's exchange rates?", "web>box:$1.09", "box>web:and here's Hana's file", "web!x:400,000 orders"],
          fx: "Everything works, and there are no complaints about libraries that can't be installed. But one thing in the box is valuable: Hana's file. If somebody has tricked the AI, it takes one line to send it away. And others would use our machines to attack someone." },
        { t: "No internet at all", red: ["box", "hana"],
          go: ["box!:exchange rates?", "box!x:no connection", "api>ai:not possible", "ai>hana:please paste them in"],
          fx: "That's the safest way, and it should be the normal case: most programs only work with their file. But some questions can't be answered then, and no library can be installed. People then copy things in by hand, or run the program on their laptop. That's worse." },
        { t: "Closed, except for one door with a list. The door has the passwords", best: true,
          go: ["box>door:today's exchange rates?", "door!:adds our password", "door>web:today's exchange rates?", "web>door:$1.09", "door>box:$1.09", "box>door:upload.example.com", "door>box:not on the list"],
          fx: "The box's network leads to only one place: a small service outside of it. It knows which addresses this customer has allowed. The password for the exchange rates is only there, and only goes to that one address. So a program can use the service, but can't take the password with it. The door makes the secure connection itself, otherwise it couldn't read or add anything. It also looks up all names, because even a question for the address of hanas-secret.example.com would tell its owner the secret. And a name on the list may never lead to our own machines. Every request is written down." }
      ],
      beats: [
        "The wall keeps a program in. But a wall with an open door doesn't protect her file.",
        "So there's no network, except through a service outside the box. It has a list for each customer, and it adds the passwords.",
        "An allowed address can be misused as well. If a site lets anybody upload something, it doesn't belong on the list. And each new address is a question for somebody.",
        "If the box never contained anything private, for example in a course, I'd only stop attacks and spam."
      ],
      real: { t: "Anthropic built it like this for its coding tool. The box reaches the internet only through a service that runs outside of it. In their own use, people had to be asked for permission 84% less often.", u: "https://www.anthropic.com/engineering/claude-code-sandboxing" } },

    { id: "limits", short: "How much it may use", touch: ["box", "api"],
      ask: "A program has a mistake: it copies its table into itself, again and again. What happens to the 700 others on this machine?",
      opts: [
        { t: "A time limit inside the program", red: ["box"],
          go: ["api>box:stop after 60 seconds", "box!:the program deletes that", "box!x:runs in circles for hours"],
          fx: "It's one line, and helps with honest mistakes, because the program can still say something before it ends. But it's in the same box as the program. A program can remove it, on purpose or not. And in 60 seconds, it can fill all the memory it gets." },
        { t: "Let them share, and stop the largest one if the machine gets tight", red: ["box"],
          go: ["box!:needs 1, 2, 4... GB", "box!:the machine is full", "box!x:Hana's box is stopped"],
          fx: "This way, nothing's wasted: most programs need far less than they're allowed. For our own jobs, I'd do it. A limit for each box doesn't save this, if all limits together are more than the machine has. Then a stranger decides when it gets tight. All 700 get slow, and the one that's stopped may be the wrong one. Hana loses her work, because of somebody else's mistake." },
        { t: "Fixed limits for each box, kept from outside", best: true,
          go: ["ai>api:a new program", "api>box:program", "box!:runs in circles", "box!x:stopped after 60 s", "api>ai:stopped, too slow", "ai>api:a better one"],
          fx: "The machine around the box counts: 60 seconds for a program, 512 MB of memory, 1 GB of disk, 1 MB of output. Whoever goes over only hurts themselves. Memory is reserved. Boxes from the same picture could share the parts that none of them has changed, but I still count the full 512, because a program can change all of it at any moment. Processors are shared, but each box gets its part when it's tight. The assistant is told which limit it was." }
      ],
      beats: [
        "One bad program must never slow down 700 others. So each box has fixed limits, and something outside of it keeps them.",
        "Memory and disk are reserved. Time on the processor is shared, because a box waits most of the time.",
        "A box that needs 100 MB still takes up 512. That's the price for quiet neighbors. And some honest programs are stopped, so larger boxes can be had for more money.",
        "If all programs were ours, I'd let them share the memory, and use fewer machines."
      ] },

    { id: "state", short: "Come back later",
      ask: "Hana's table took 20 seconds to load. She gets a coffee, and comes back after ten minutes with another question. What about her box?",
      opts: [
        { t: "Keep it running for an hour", red: ["box"],
          go: ["box!:waits for Hana", "box!:400,000 others wait, too", "box!x:no room for new ones"],
          fx: "Then the answer comes at once, and for a course with 50 people I'd do it. But at the busiest moment, 120 new boxes are started each second. If each one waits for an hour, there are more than 400,000 of them. That's about 600 machines for boxes that do nothing." },
        { t: "Throw it away, and run all her programs again", red: ["hana", "box"],
          go: ["box!:thrown away", "hana>ai:and without returns?", "api>box:programs 1 to 6, again", "box!:other exchange rates", "hana!x:other numbers"],
          fx: "Nothing has to be stored, and that's clean. But after six questions, six programs run again before the seventh. And they don't always do the same: exchange rates have changed, and something that was sent to another service is sent twice." },
        { t: "Save files and memory, and give the machine back", best: true,
          go: ["box!:nothing to do for 30 s", "box>save:files, and memory", "box!:gone", "hana>ai:and without returns?", "save>box:back as it was", "box>api:then it's South"],
          fx: "Files are saved after each program. After 30 seconds without work, the whole box is saved, with the table in its memory. That's the same trick as with the first start. Only what has changed since the starting picture is written, say 50 MB and not 512. With 120 boxes a second, that's 6 GB a second and not 60. The box only goes when everything is stored. When she comes back, it goes on in under a second, on any machine with the same kind of processor. It gets the right time and new random numbers again. After a day, only the files are kept, and after 30 days they're deleted, too." }
      ],
      beats: [
        "People think for minutes, and programs run for seconds. So most of the time, a box is only waiting.",
        "After 30 seconds, I'd save its memory and its files, and free the machine. When she comes back, it continues where it was.",
        "With 50 MB for each of 2 million boxes, one day is 100 TB of customers' data, all encrypted. A saved box only runs on the same kind of processor. And after a security update, only the files come back.",
        "If a box is asked only one thing, I'd save the results and nothing else."
      ] },

    { id: "place", short: "Find room",
      ask: "On Monday at 9, starts jump from 100 to 120 a second. After a minute, that's 1,200 boxes more. Nine machines are nearly full. Where do the new boxes go?",
      opts: [
        { t: "Fill one machine, then go on to the next", red: ["box", "api"],
          go: ["api>box:all onto machine 10", "box!:120 starts a second", "box!x:0.3 becomes 6 seconds"],
          fx: "Then machines that aren't needed stay empty, and can be switched off at night. That's how I'd save money when it's quiet. But each start loads a picture from the disk, and say a disk can do 20 a second. If all 120 start on the same machine, the last one waits 6 seconds. It helps to fill the gaps on older machines first. But the 20 extra a second still land on one machine. That's all it can do, and a slightly larger rush is too much." },
        { t: "Ask for new machines when it gets full", red: ["api", "hana"],
          go: ["api>box:1,200 more programs", "box!:full", "api!:a new machine: 4 minutes", "hana!x:waits 30 seconds"],
          fx: "You only pay for what's needed, and for slow changes it's right. But a new machine takes four minutes until it can take its first box. The nine have 300 places left, and they're gone after 15 seconds. From then on, about 105 boxes end each second, but 120 people come. After four minutes, about 3,400 people are in line, and each waits half a minute. We've promised less than a second." },
        { t: "Spread them by free memory and running starts, with two machines in reserve", best: true,
          go: ["ai>api:1,200 more programs", "api>place:room for 1,200?", "place>api:machines 9, 10 and 11", "api>box:1,200 more programs", "place!:2 new machines, please"],
          fx: "One service knows for each machine what's reserved, and how many boxes are just starting there. It takes the one that has room and the fewest starts, and reserves the place at once, so that two requests can't get the same one. Two spare machines, with the pictures already loaded, only join when the others are nearly full. Then no disk has much more than 11 starts a second. At the same moment, new machines are ordered. If it's still too much, there's a short line, and it says how long." }
      ],
      beats: [
        "There are two things to look out for: free memory, and how many boxes are starting there right now.",
        "So I'd take the machine with room and the fewest starts. Two more stay empty until the others are nearly full, because a new one takes four minutes.",
        "Two empty machines out of eleven cost money, and most of the time they do nothing. I know that people come at 9 on Mondays, so I can order more at 8:30.",
        "If nobody waited for the result, as at night, I'd fill the machines one by one and use a queue."
      ] },

    { id: "out", short: "What comes out",
      ask: "Hana's program has made a chart that she can click on: a small web page with a script. How do you show it to her?",
      opts: [
        { t: "Put it right into our page", red: ["ai", "hana"],
          go: ["box>api:chart.html", "api>ai:chart.html", "ai>hana:chart, with a script", "hana!:the script reads her login", "hana!x:all her chats are open"],
          fx: "It looks good at once, and all functions work. But a script in our page can do everything that Hana can do there: read her chats, share files, write in her name. All the walls around the box were for nothing, because we've carried it out ourselves." },
        { t: "Only allow text and pictures", red: ["hana"],
          go: ["box>api:chart.html", "api>ai:chart.html", "ai!:pages aren't allowed", "ai>hana:a picture", "hana!x:which bar is Leeds?"],
          fx: "Pictures without scripts are safe, if we make them again from their pixels. For a first version, I'd do that. But a chart that shows the numbers when you point at it is one of the best things that such programs can make. And people also want to download tables." },
        { t: "Show it in a locked frame, from another address", best: true,
          go: ["box>save:chart.html", "save>view:chart.html", "view!:in a locked frame", "view>hana:growth by region"],
          fx: "The chart comes from an address that has nothing to do with our app, so the browser gives it no access to Hana's login. The frame may not load or send anything, not even a picture, because its address could carry a number out. For the same reason, it can't go to another page, and links in it don't work. The text of the answer gets the same rule: our page never loads a picture from an address that a program has printed. For files to download, there's a check for known viruses, and a note that a program has made them." }
      ],
      beats: [
        "The box is safe. But what it makes gets out, and lands in Hana's browser. That's a door as well.",
        "So everything that comes out is treated as a stranger's page: another address, a locked frame, and no network.",
        "Charts can't load maps or fonts from the internet. They have to bring everything along, so we give the programs a few libraries for that.",
        "If the programs only ever returned a number, I'd check that it's a number, and be done."
      ] }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "escape", t: "A program gets out of its box", red: ["box"],
      go: ["box!x:a hole in the wall", "box!:now on the machine", "box>door:who else is here?", "door>box:not on the list"],
      ask: "One day, somebody finds a hole in the small virtual machine itself. Their program is now on the host, next to 700 boxes. What can it reach, and what have you done beforehand?",
      a: ["I'd plan for that day. The part that runs a box has no rights on the host: it sees only its own files, and may call only a few functions. So a second wall comes right after the first one.",
          "And there's little to find. The host has no list of customers and no passwords for other systems. It reaches only the sandbox service, the door, the starting pictures, which it can't change, and the drawers of the boxes that are running there. Each drawer has a key of its own, which the host only gets while that box is running.",
          "I'd still say honestly: whoever is really on the host can read the memory of the 700 boxes there, open their drawers, and use the door in their name. So hosts live for a day at most, then they're deleted and set up again. Something on the host that starts a program that we don't know sets off an alarm. Then all boxes there are ended, and those customers are told."],
      line: "Build the second wall before the first one breaks." },
    { id: "same", t: "Two customers got the same secret link", red: ["snap", "box"],
      go: ["snap>box:box A", "snap>box:box B", "box!:A: link 7f3a91...", "box!:B: link 7f3a91...", "box!x:B's guest sees A's file"],
      ask: "Two programs at two companies each made up a random link with 32 characters, to share a file. Both links were exactly the same. The chance for that is practically zero. How could it happen?",
      a: ["Both boxes come from the same picture. A random number generator is only a long calculation with a starting number. If that number was already in the memory when we took the picture, all copies roll the same dice.",
          "So each box gets fresh randomness after the start, before any program runs. A saved box gets it too, each time it comes back. The system core has a source for that. But libraries often keep their own starting number in memory, and those have to be set anew, too. That's in a list, and it's part of making a picture.",
          "I'd test it like this: start 1,000 boxes from each new picture, let each one draw ten random numbers of 32 characters with every library, and compare. With numbers that long, two the same can't be chance, and the picture isn't used. And for the two customers: both links are switched off, and they're told."],
      line: "Copies roll the same dice, unless you give them new ones." },
    { id: "mine", t: "400 new accounts use up all processors", red: ["box", "place"],
      go: ["ai>api:400 new accounts", "api>box:looks like maths", "box!:always at 100%", "place!:no room", "hana!x:waits"],
      ask: "Since last night, 400 free accounts have been starting boxes all the time. Each keeps to its limits. Together they use half of all machines. They're producing digital coins, at our expense. What do you do?",
      a: ["First, I'd protect the others. Free accounts only get what's left over, in a group of their own that can't use more than a fifth of the machines. Then Hana wouldn't have noticed anything.",
          "Then I'd look at what they have in common, because each one alone looks fine. They were opened within an hour, run the same program, and are at 100% all day. Normal programs work for a few seconds, and then wait. So the limit isn't only for each box, but also for each account and day.",
          "And it mustn't pay off. A new account gets 10 minutes of processor time a day, until it has a card or a confirmed company. All 400 together then get less than three processors. The door can't stop this: it's closed for coin networks anyway, but the result of hours of maths fits into one printed line. The limit won't stop everybody, but whoever does this counts every cent, and will go somewhere else."],
      line: "Limit the account and the group, and not only the box." },
    { id: "host", t: "A machine dies, with 700 boxes on it", red: ["box"],
      go: ["box!x:no power", "api!:no sign of life for 5 s", "save>box:Hana's files", "api>ai:gone, program 6 is unclear", "ai>hana:shall I run it again?"],
      ask: "A machine fails while Hana's sixth program is running. It was just sending a list to her company's stock system. Do you simply run it again somewhere else?",
      a: ["The box itself is easy. After five seconds without a sign of life, Hana gets a new one on another machine. Perhaps the old machine is only cut off and still working. So from now on, her drawer and the door refuse everything from the old box. Her files were saved after each program, so she's only lost what program six was doing. The table has to be loaded again, because the last picture of the memory is older than her files.",
          "Running it again is only fine if it did nothing outside. The door knows that, because every request goes through it. If program six only read something, it's started again, and Hana hardly notices.",
          "If it had sent something, nobody can be sure how far it got. Then the assistant doesn't guess. It says what the door has seen: one list was sent at 10:42, and there was no answer. It checks the stock system first, or asks Hana. That's slower, but nothing gets ordered twice."],
      line: "You can start it again, if you know what it has done outside." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "pip", q: "A program wants to install a library from the internet. Do you allow it?",
      weak: "Yes, installing libraries is normal.",
      strong: "Yes, but not straight from the internet. The door leads to a copy that we run ourselves. It has the 5,000 most used libraries, and new versions come in only after three days, because poisoned ones are usually found by then. If a name doesn't exist, the answer is no. AIs sometimes invent names, and attackers register exactly those. Something bad could still get in. But then it's in a box with one file, without a password, and with a closed door. The libraries that people use most are in the picture already, so most programs don't install anything at all." },
    { id: "gvisor", q: "Couldn't you make containers safe enough, and save the virtual machines?",
      weak: "No, containers are never safe.",
      strong: "You can get closer. There's a way in between: a program that stands between the container and the system core, and answers most calls itself. Google's gVisor does this. It runs on any machine, also where virtual machines aren't possible. The price is that programs which read many small files get slower, and that some calls aren't supported. I'd decide by who shares a machine. For one company's own agents, a strict container or something like gVisor is enough. For thousands of companies that don't know each other, I want the processor to keep them apart. The rest of the design stays the same either way.",
      real: { t: "Anthropic uses both. Programs that Claude writes on claude.ai run in gVisor containers that are thrown away afterwards. Claude Cowork runs them in a full virtual machine on the person's own computer.", u: "https://www.anthropic.com/research/how-we-contain-claude" } },
    { id: "browser", q: "Why not run the program in Hana's browser? Then it costs us nothing.",
      weak: "Because browsers are too slow.",
      strong: "For small things, I'd really do that. Python runs in a browser today. The file never leaves her laptop, it's free, and the browser is a good box. But it has limits. A tab gets a few GB at most, some libraries don't work there, and her phone gets hot. If she closes the laptop, it's over. And the assistant can't go on by itself while she's in a meeting. So I'd have both behind the same interface: small programs with small files in the browser, and everything else with us. The program shouldn't notice where it runs. I'd start with ours, because it can do everything." },
    { id: "long", q: "Some programs should run for six hours. What changes?",
      weak: "We raise the time limit to six hours.",
      strong: "Then the assumption that boxes are short is gone. In six hours, a machine will fail or need an update. So the box is saved every ten minutes, with files and memory, and goes on somewhere else if it has to. Connections break when that happens, and what it did outside since the last save would happen twice. So the program has to check first. It's no longer a request that somebody waits for, but a job: it has a number, you can look how far it is, and you get a message at the end. And it costs something, so there's a budget before it starts." },
    { id: "prove", q: "How do you prove to a customer that the walls hold?",
      weak: "We use the same technology as Amazon.",
      strong: "Good technology can still be set up badly. So a program of our own attacks every day. It runs in normal boxes and tries everything: reach the neighbors, reach the host, get out past the door, read what's left of the person before. If one attempt works, no new boxes start, and somebody is woken up. Before each new version, all of that runs first. Twice a year, outsiders get a box and two weeks, and a reward if they get out. Customers get to see their report. They can also pay for machines of their own." },
    { id: "seen", q: "What do you write down, and what don't you?",
      weak: "Everything, in case we need it.",
      strong: "I write down what happened at the edges: who started which box, on which machine, when it ended and why, how much it used, and every address at the door. That's enough to answer most questions after an incident. The program itself is kept for 30 days, like the conversation it belongs to. What I don't log is what it printed, and what's in the files, because that's Hana's data. A log is read by many more people than a drawer in a store. If something went wrong, she can share that one run with us." },
    { id: "gpu", q: "Now customers want graphics cards for their programs. What's the problem?",
      weak: "They're expensive, so we need more money.",
      strong: "The price is one part. The larger problem is the wall. A graphics card has a large driver and memory of its own, and it wasn't made to be shared by people who don't trust each other. What's left in its memory may be readable for the next one. So a card belongs to one customer at a time, is passed through to one box, and is reset in between. And a card that's waiting costs dollars an hour. So here I'd use a queue, and not a box that's ready at once. Many who ask for one only need a larger processor." },
    { id: "simple", q: "You have two weeks and two engineers. What do you ship?",
      weak: "Docker containers on our server.",
      strong: "I'd rent the boxes. Several companies offer such small virtual machines by the second, and building them well takes months. My part is what's around them. A FastAPI service takes the program, gets a box, sets 60 seconds and 512 MB, and returns text and files. No network at all in the first version. Each conversation gets its own box, and it's thrown away after ten minutes, only the files are kept. Results are text, tables and pictures, no web pages. If we aren't allowed to rent, because of the data, I'd put gVisor on machines that do nothing else, and never let two customers onto the same one." }
  ]
});
}
