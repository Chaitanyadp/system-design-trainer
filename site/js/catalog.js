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
      { id: "shortener", name: "URL shortener" },
      { id: "topk", name: "Top-K", twists: ["Game leaderboard"] },
      { id: "autocomplete", name: "Search autocomplete" },
      { id: "crawler", name: "Web crawler", twists: ["News aggregator"] }
    ] },
    { id: "social", name: "Social and real time", hue: 240, cases: [
      { id: "chat", name: "Chat app", ready: true },
      { id: "feed", name: "News feed", next: true },
      { id: "game", name: "Multiplayer game", twists: ["Online chess"] }
    ] },
    { id: "files", name: "Files and media", hue: 300, cases: [
      { id: "drive", name: "Google Drive", next: true },
      { id: "youtube", name: "YouTube", twists: ["Spotify"] },
      { id: "s3", name: "Amazon S3" },
      { id: "recs", name: "YouTube recommendations" }
    ] },
    { id: "money", name: "Money and booking", hue: 145, cases: [
      { id: "payments", name: "Payments and ledger", next: true },
      { id: "airline", name: "Airline booking", twists: ["Hotel booking"] },
      { id: "shop", name: "E-commerce store" },
      { id: "broker", name: "Stock broker" }
    ] },
    { id: "location", name: "Location", hue: 35, cases: [
      { id: "uber", name: "Uber" },
      { id: "maps", name: "Google Maps" }
    ] },
    { id: "infra", name: "Infrastructure", hue: 265, cases: [
      { id: "queue", name: "Distributed queue" },
      { id: "monitoring", name: "Monitoring system" }
    ] }
  ] },
  { group: "AI systems", lines: [
    { id: "knowledge", name: "Knowledge", hue: 190, cases: [
      { id: "rag", name: "Enterprise RAG assistant", ready: true, twists: ["Internal search with permissions", "Hospital records assistant"] },
      { id: "documents", name: "Document extraction" },
      { id: "memory", name: "Long-term memory" }
    ] },
    { id: "agents", name: "Agents", hue: 350, cases: [
      { id: "refunds", name: "Refunds agent", ready: true, twists: ["Multi-agent support"] },
      { id: "evals", name: "Agent evaluation", ready: true },
      { id: "coding", name: "Coding assistant", next: true, twists: ["Code review agent", "Code explorer"] },
      { id: "platform", name: "Safe agent platform", twists: ["Multi-agent workflow"] },
      { id: "research", name: "Deep research agent" },
      { id: "sandbox", name: "Code sandbox" },
      { id: "spam", name: "Spam review", twists: ["Ticket triage"] }
    ] },
    { id: "products", name: "LLM products", hue: 115, cases: [
      { id: "chatgpt", name: "ChatGPT-style chat", ready: true, twists: ["Conversation storage", "Prompt playground"] },
      { id: "gateway", name: "LLM gateway", twists: ["MCP tool gateway"] },
      { id: "voice", name: "Voice agent" }
    ] },
    { id: "compute", name: "AI infrastructure", hue: 60, cases: [
      { id: "serving", name: "Inference serving", next: true, twists: ["Request batching"] },
      { id: "batch", name: "Batch inference", twists: ["Text-to-video"] },
      { id: "gpu", name: "GPU scheduler" },
      { id: "weights", name: "Model weight distribution" },
      { id: "metering", name: "Token billing" }
    ] }
  ] }
];
