// What you've done, per case. Saved in this browser at once, and in your private part of the page's database.
{
const blank = () => ({ watched: 0, ask: [], asked: false, size: {}, picks: {}, shown: {}, text: {}, cards: {}, scores: [], at: 0 });
const S = {}, jobs = {};
let own = null; // your private collection, once it has answered
const key = id => "sdt2-" + id, copy = v => JSON.parse(JSON.stringify(v));
const readLocal = id => { try { return JSON.parse(localStorage.getItem(key(id))); } catch { return null; } };
const writeLocal = id => { try { localStorage.setItem(key(id), JSON.stringify(S[id])); } catch {} };

function merge(mine, stored) { // keep the most recent review of each card, and everything either copy has
  const cards = { ...stored.cards };
  for (const k in mine.cards) if (!cards[k] || mine.cards[k].at > cards[k].at) cards[k] = mine.cards[k];
  const scores = [...(stored.scores || []), ...mine.scores].filter((s, i, l) => l.findIndex(x => x.at === s.at) === i).sort((a, b) => a.at - b.at).slice(-30);
  const newer = (mine.at || 0) >= (stored.at || 0) ? [stored, mine] : [mine, stored];
  return { ...blank(), ...newer[0], ...newer[1], watched: Math.max(mine.watched || 0, stored.watched || 0), asked: mine.asked || stored.asked || false,
    ask: newer[1].ask?.length ? newer[1].ask : newer[0].ask || [], picks: { ...newer[0].picks, ...newer[1].picks }, shown: { ...stored.shown, ...mine.shown },
    text: { ...newer[0].text, ...newer[1].text }, size: { ...newer[0].size, ...newer[1].size }, cards, scores };
}
async function push(id) { // one write at a time for each case
  const j = jobs[id]; if (!own || j.busy || !j.dirty) return;
  j.busy = true; j.dirty = false;
  try { await own.doc(id).set(copy(S[id])); } catch { j.dirty = true; }
  j.busy = false; if (j.dirty) { clearTimeout(j.t); j.t = setTimeout(() => push(id), 8000); }
}
window.Store = {
  of(id) { return S[id] ??= { ...blank(), ...readLocal(id) }; },
  save(id) { const s = this.of(id); s.at = Date.now(); writeLocal(id); const j = jobs[id] ??= {}; j.dirty = true; clearTimeout(j.t); j.t = setTimeout(() => push(id), 900); },
  flush() { for (const id in S) { writeLocal(id); if (jobs[id]) push(id); } },
  // Resolves true when the stored copy was read and merged
  async connect(db, uid, tries = 3) {
    const col = db.collection("data/users/" + uid), snap = await col.get();
    if (snap.metadata?.fromCache) { // not a real answer yet, so don't risk overwriting what is stored
      if (!tries) return false;
      await new Promise(r => setTimeout(r, 4000)); return this.connect(db, uid, tries - 1);
    }
    for (const d of snap.docs) if (d.exists) { S[d.id] = merge(this.of(d.id), copy(d.data())); writeLocal(d.id); }
    own = col; for (const id in jobs) push(id);
    return true;
  }
};
addEventListener("pagehide", () => Store.flush());
}
