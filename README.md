# System design trainer

A site for practising system design interviews, for classic systems and AI systems. In each case you:

1. **Watch** one request travel through the design as it's built.
2. **Clarify** what you're building, by choosing which questions to ask.
3. **Size** it, and learn how to say the numbers.
4. **Decide.** Weak choices break in front of you. Then you defend the strong one in four parts.
5. **Break** it, and say what happens next.
6. **Mock.** Claude plays the interviewer, and scores you at the end.
7. **Recall** it later, with cards that come back when you're about to forget them.

Ready now:

- Classic: chat app, news feed, Google Drive, YouTube, notification system, rate limiter, job scheduler, URL shortener, payments and ledger, airline booking, Uber, distributed queue, Google Docs, key-value store, distributed cache, web crawler, search autocomplete
- AI: enterprise RAG assistant, document extraction, LLM gateway, ChatGPT-style chat, voice agent, refunds agent, coding assistant, deep research agent, safe agent platform, code sandbox, long-term memory, agent evaluation, inference serving
- 29 basics, such as queues, caches, idempotency keys and embeddings. Each is a short animation that shows the same work without the idea and with it.

The other 13 cases are in [PLAN.md](PLAN.md).

To run it on your own computer:

```
python3 -m http.server -d site
```

The interviewer, speech and progress on other devices work only in the Claude version. Everything else works anywhere.

The people and traffic figures in the cases are invented for practice. "Seen in practice" links go to what companies have published.
