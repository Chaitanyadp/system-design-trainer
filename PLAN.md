# Plan

43 systems to design, plus 19 twists. Together they cover 19 classic questions, 29 AI questions that companies have asked recently, and 14 additions.

**The rule for a case.** A question gets its own case only if it has at least four decisions that no other case teaches. Otherwise it's a twist: the interviewer changes one requirement of an existing case, and you redo only what changes.

## Order

| Batch | Cases |
|---|---|
| 1, ready | Enterprise RAG assistant, chat app, notification system |
| 2, ready | Refunds agent, job scheduler, ChatGPT-style chat, rate limiter, agent evaluation |
| 3, ready | Payments and ledger, inference serving, news feed, coding assistant, Google Drive, and the basics |
| 4, ready | Document extraction, LLM gateway, deep research agent, voice agent, airline booking, YouTube, URL shortener |
| 5, ready | Long-term memory, safe agent platform, code sandbox, Uber, distributed queue |
| 6, ready | Google Docs, key-value store, distributed cache, web crawler, search autocomplete |
| 7, next | Top-K with the game leaderboard, YouTube recommendations, monitoring system, batch inference, token billing |
| 8 | The other 8 cases, the twists, and the playground |

## The map

| Line | Cases (twists in brackets) |
|---|---|
| Web basics | Notification system, rate limiter (token rate limiter), job scheduler, URL shortener, top-K (game leaderboard), search autocomplete, web crawler (news aggregator) |
| Social and real time | Chat app, news feed, Google Docs, multiplayer game (online chess) |
| Files and media | Google Drive, YouTube (Spotify), Amazon S3, YouTube recommendations |
| Money and booking | Payments and ledger, airline booking (hotel booking), e-commerce store, stock broker |
| Location | Uber (Yelp), Google Maps |
| Infrastructure | Distributed queue, key-value store, distributed cache, monitoring system |
| Knowledge | Enterprise RAG assistant (internal search with permissions, hospital records assistant), document extraction, long-term memory |
| Agents | Refunds agent (multi-agent support), agent evaluation, coding assistant (code review agent, code explorer), safe agent platform (multi-agent workflow), deep research agent, code sandbox, spam review (ticket triage) |
| LLM products | ChatGPT-style chat (conversation storage, prompt playground), LLM gateway (MCP tool gateway), voice agent |
| AI infrastructure | Inference serving (request batching), batch inference (text-to-video), GPU scheduler, model weight distribution, token billing |

Added to the original lists: job scheduler, top-K, payments and ledger, Uber, document extraction, Google Docs, key-value store, distributed cache, and the twists Yelp, game leaderboard, news aggregator, online chess, hotel booking and hospital records assistant.

## The site

| Part | What it's for | State |
|---|---|---|
| Map | Every question, what's ready, and how far you've got | Ready |
| Cases | Watch, clarify, size, decide, break, mock, recall | 30 ready |
| Basics | 29 short animations of the parts that keep coming back, such as queues, caches, sharding and embeddings. Each shows the same work without the idea and with it | Ready |
| Review | One daily queue of cards from every case and every basic, and a surprise mock interview | Ready |
| Playground | Change the traffic or remove a part, and see what fails | Batch 8 |

## How a case gets made

1. **Research.** Read primary sources: engineering blogs, papers and official docs. Note every number with its link.
2. **Write.** One file in `site/cases/`, in the format described in `CLAUDE.md`.
3. **Challenge.** A separate reviewer, who didn't write it, checks each fact and each sum against its source, and argues for the options the case rejects.
4. **Animate.** The walkthrough, the decisions and the failures all play from the same file.
5. **Test.** Run both checks, then look at every stage on a desktop and on a phone, in light and dark.

Nothing goes live until it passes steps 3 and 5.
