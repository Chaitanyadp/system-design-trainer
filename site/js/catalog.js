// Every question on the map. A case gets its own station; a twist changes one requirement of that case.
// ready: the file cases/<id>.js exists. next: planned for the current batch.
// Case files call CASE({...}). ABOUT rounds the way you would out loud: 231,481 becomes 230,000.
window.CASES = {}; window.CASE = c => { CASES[c.id] = c; };
window.N = n => Math.round(n).toLocaleString("en-US");
window.ABOUT = n => { const r = Number(n.toPrecision(2)); return r >= 1e9 ? r / 1e9 + " billion" : r >= 1e6 ? r / 1e6 + " million" : N(r); };
window.CATALOG = [
  { group: "Classic systems", lines: [
    { id: "web", name: "Web basics", hue: 85, cases: [
      { id: "notification", name: "Notification system", ready: true },
      { id: "limiter", name: "Rate limiter", ready: true, twists: ["Token rate limiter"] },
      { id: "jobs", name: "Job scheduler", ready: true },
      { id: "shortener", name: "URL shortener", ready: true },
      { id: "topk", name: "Top-K", next: true, twists: ["Game leaderboard"] },
      { id: "autocomplete", name: "Search autocomplete", ready: true },
      { id: "crawler", name: "Web crawler", ready: true, twists: ["News aggregator"] }
    ] },
    { id: "social", name: "Social and real time", hue: 240, cases: [
      { id: "chat", name: "Chat app", ready: true },
      { id: "feed", name: "News feed", ready: true },
      { id: "docs", name: "Google Docs", ready: true },
      { id: "game", name: "Multiplayer game", twists: ["Online chess"] }
    ] },
    { id: "files", name: "Files and media", hue: 300, cases: [
      { id: "drive", name: "Google Drive", ready: true },
      { id: "youtube", name: "YouTube", ready: true, twists: ["Spotify"] },
      { id: "s3", name: "Amazon S3" },
      { id: "recs", name: "YouTube recommendations", next: true }
    ] },
    { id: "money", name: "Money and booking", hue: 145, cases: [
      { id: "payments", name: "Payments and ledger", ready: true },
      { id: "airline", name: "Airline booking", ready: true, twists: ["Hotel booking"] },
      { id: "shop", name: "E-commerce store" },
      { id: "broker", name: "Stock broker" }
    ] },
    { id: "location", name: "Location", hue: 35, cases: [
      { id: "uber", name: "Uber", ready: true, twists: ["Yelp"] },
      { id: "maps", name: "Google Maps" }
    ] },
    { id: "infra", name: "Infrastructure", hue: 265, cases: [
      { id: "queue", name: "Distributed queue", ready: true },
      { id: "kv", name: "Key-value store", ready: true },
      { id: "cache", name: "Distributed cache", ready: true },
      { id: "monitoring", name: "Monitoring system", next: true }
    ] }
  ] },
  { group: "AI systems", lines: [
    { id: "knowledge", name: "Knowledge", hue: 190, cases: [
      { id: "rag", name: "Enterprise RAG assistant", ready: true, twists: ["Internal search with permissions", "Hospital records assistant"] },
      { id: "documents", name: "Document extraction", ready: true },
      { id: "memory", name: "Long-term memory", ready: true }
    ] },
    { id: "agents", name: "Agents", hue: 350, cases: [
      { id: "refunds", name: "Refunds agent", ready: true, twists: ["Multi-agent support"] },
      { id: "evals", name: "Agent evaluation", ready: true },
      { id: "coding", name: "Coding assistant", ready: true, twists: ["Code review agent", "Code explorer"] },
      { id: "platform", name: "Safe agent platform", ready: true, twists: ["Multi-agent workflow"] },
      { id: "research", name: "Deep research agent", ready: true },
      { id: "sandbox", name: "Code sandbox", ready: true },
      { id: "spam", name: "Spam review", twists: ["Ticket triage"] }
    ] },
    { id: "products", name: "LLM products", hue: 115, cases: [
      { id: "chatgpt", name: "ChatGPT-style chat", ready: true, twists: ["Conversation storage", "Prompt playground"] },
      { id: "gateway", name: "LLM gateway", ready: true, twists: ["MCP tool gateway"] },
      { id: "voice", name: "Voice agent", ready: true }
    ] },
    { id: "compute", name: "AI infrastructure", hue: 60, cases: [
      { id: "serving", name: "Inference serving", ready: true, twists: ["Request batching"] },
      { id: "batch", name: "Batch inference", next: true, twists: ["Text-to-video"] },
      { id: "gpu", name: "GPU scheduler" },
      { id: "weights", name: "Model weight distribution" },
      { id: "metering", name: "Token billing", next: true }
    ] }
  ] }
];

// The basics: one short animation for each, in basics/<file>.js. cases: where a finished case uses it. later: the case it will be needed for.
window.BASICS = [
  { group: "Handle the load", hue: 240, file: "load", items: [
    { id: "queue", name: "Queue", line: "Keeps work until somebody has time for it.", cases: ["notification", "jobs", "chat", "feed", "rag", "documents", "evals", "youtube", "memory", "crawler"] },
    { id: "balancer", name: "Load balancer", line: "Spreads requests over several servers, and leaves out the broken ones.", cases: ["limiter", "serving"] },
    { id: "backpressure", name: "Backpressure", line: "Tells the sender to slow down before the receiver breaks.", cases: ["limiter", "serving", "chatgpt", "evals", "gateway", "airline", "cache", "crawler"] },
    { id: "cache", name: "Cache", line: "Keeps the answer to a question that many people ask.", cases: ["feed", "notification", "shortener", "youtube", "cache", "autocomplete"] },
    { id: "flight", name: "Single flight", line: "When many want the same thing at once, only one goes and gets it.", cases: ["shortener", "youtube", "cache"] },
    { id: "little", name: "How many at once", line: "How many come in a second, times how long each one stays.", cases: ["notification", "jobs", "chatgpt", "serving", "limiter", "gateway", "voice", "sandbox"] },
    { id: "push", name: "Open connection", line: "The server speaks first, so nobody has to keep asking.", cases: ["chat", "chatgpt", "drive", "voice", "uber", "docs"] }
  ] },
  { group: "Store and find", hue: 190, file: "data", items: [
    { id: "index", name: "Index", line: "Finds one row without looking at all of them.", cases: ["jobs", "airline"] },
    { id: "log", name: "Log with bookmarks", line: "Messages stay in a numbered list, and each reader remembers how far it has got.", cases: ["chat", "drive", "chatgpt", "notification", "youtube", "shortener", "queue", "uber", "docs", "cache", "autocomplete"] },
    { id: "replica", name: "Read copies", line: "One database takes the changes. Copies answer questions, and one takes over when it fails.", cases: ["chatgpt", "payments", "jobs", "drive", "airline", "cache"] },
    { id: "shard", name: "Sharding", line: "Splits the data over several machines by a key.", cases: ["chat", "drive", "chatgpt", "payments", "limiter", "jobs", "shortener", "uber", "docs", "crawler", "kv"] },
    { id: "ring", name: "Consistent hashing", line: "When a server joins, only a few keys have to move.", cases: ["chat", "shortener", "kv", "cache"] },
    { id: "bloom", name: "Bloom filter", line: "Says 'surely not' or 'perhaps' without looking anything up.", cases: ["feed", "shortener", "kv", "crawler", "cache"] }
  ] },
  { group: "Survive failures", hue: 35, file: "failures", items: [
    { id: "retry", name: "Random waits", line: "Try again later, but not all at the same moment.", cases: ["notification", "chat", "limiter", "chatgpt", "drive", "gateway", "uber"] },
    { id: "idem", name: "Idempotency key", line: "Asking twice has the same effect as asking once.", cases: ["payments", "refunds", "notification", "jobs", "chat", "airline", "voice", "queue", "uber", "docs"] },
    { id: "breaker", name: "Circuit breaker", line: "Stops calling something that's down, so it can't take you down, too.", cases: ["notification", "limiter", "feed", "payments", "gateway", "voice"] },
    { id: "outbox", name: "Outbox", line: "Saves the message together with the data, so neither is ever there alone.", cases: ["notification", "jobs", "feed", "payments", "chat", "documents", "airline", "uber"] },
    { id: "wal", name: "Write-ahead log", line: "First write down what you're going to do. Then do it.", cases: ["payments", "airline", "kv"] }
  ] },
  { group: "Keep one truth", hue: 300, file: "truth", items: [
    { id: "version", name: "Version check", line: "Save only if nobody was faster.", cases: ["drive", "airline", "memory", "uber"] },
    { id: "lease", name: "Lease with a number", line: "A job belongs to one worker for a limited time, and late results are refused.", cases: ["jobs", "chatgpt", "coding", "airline", "uber", "queue", "cache", "docs", "crawler"] },
    { id: "quorum", name: "Majority vote", line: "More than half have to agree, so there can't be two truths.", cases: ["queue", "kv"] }
  ] },
  { group: "Work with language models", hue: 115, file: "models", items: [
    { id: "testset", name: "Test set", line: "The same questions before and after every change, so you see what got worse.", cases: ["evals", "rag", "coding", "serving", "documents", "gateway", "research", "voice", "memory", "platform"] },
    { id: "context", name: "Context window", line: "About your task, a model only knows what's in front of it, and that has a limit.", cases: ["coding", "chatgpt", "research", "memory"] },
    { id: "embed", name: "Embeddings", line: "Turns text into a point, so that similar meanings are close together.", cases: ["rag", "coding", "memory"] },
    { id: "chunk", name: "Chunking", line: "Cuts documents into pieces, so a search finds the paragraph and not the book.", cases: ["rag", "coding"] },
    { id: "rerank", name: "Two-step search", line: "First fast and rough, then slow and careful.", cases: ["rag", "feed"] },
    { id: "reuse", name: "Prompt reuse", line: "The same start of a prompt is only read once.", cases: ["serving", "chatgpt", "coding", "gateway", "research"] },
    { id: "gpu", name: "Batching on a GPU", line: "Many answers share each step of the model.", cases: ["serving"] },
    { id: "loop", name: "Tool loop", line: "The model asks for something, your program does it, and the model looks at the result.", cases: ["refunds", "coding", "evals", "research", "platform"] }
  ] }
];
