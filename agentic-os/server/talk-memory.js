import {randomUUID} from 'node:crypto';

// Where a conversation stopped, and the figures that were on screen. Each entry names the sources it came
// from; closing one of them deletes the entry in the same transaction, whichever page did it.
export class TalkMemory {
  constructor(db, root, clock = Date.now) {
    Object.assign(this, {db, root, clock, session: randomUUID()});
    db.exec(`CREATE TABLE IF NOT EXISTS autos_talks(id TEXT PRIMARY KEY, root TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS talks_recent ON autos_talks(root,at);
      CREATE TABLE IF NOT EXISTS autos_talk_sources(talk TEXT NOT NULL, source TEXT NOT NULL, PRIMARY KEY(talk,source));
      CREATE TRIGGER IF NOT EXISTS talks_cleanup AFTER DELETE ON autos_talks
        BEGIN DELETE FROM autos_talk_sources WHERE talk=OLD.id; END;
      CREATE TRIGGER IF NOT EXISTS talks_withdraw AFTER INSERT ON canvas_denied
        BEGIN DELETE FROM autos_talks WHERE id IN (SELECT talk FROM autos_talk_sources WHERE source=NEW.id); END;`);
  }
  save(data, sources) {
    const {db, root, session} = this;
    db.exec('SAVEPOINT talk_save');
    try {
      db.prepare('INSERT INTO autos_talks VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at, data=excluded.data').run(session, root, this.clock(), JSON.stringify(data));
      db.prepare('DELETE FROM autos_talk_sources WHERE talk=?').run(session);
      const add = db.prepare('INSERT OR IGNORE INTO autos_talk_sources VALUES(?,?)');
      for (const id of new Set(sources)) add.run(session, id);
      db.prepare('DELETE FROM autos_talks WHERE root=? AND id NOT IN (SELECT id FROM autos_talks WHERE root=? ORDER BY at DESC LIMIT 40)').run(root, root);
      db.exec('RELEASE talk_save');
    } catch (error) { db.exec('ROLLBACK TO talk_save'); db.exec('RELEASE talk_save'); throw error; }
  }
  // Earlier conversations only, newest first.
  earlier() {
    return this.db.prepare('SELECT at,data FROM autos_talks WHERE root=? AND id<>? ORDER BY at DESC').all(this.root, this.session).map(({at, data}) => ({at, ...JSON.parse(data)}));
  }
  // Coming back after a while starts a new entry, so "last time" stays what it was.
  begin() { this.session = randomUUID(); }
  clear() { this.db.prepare('DELETE FROM autos_talks WHERE root=?').run(this.root); }
}
export function when(at, now) {
  const a = new Date(at), b = new Date(now), day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(b) - day(a)) / 86400000), time = `${a.getHours()}:${String(a.getMinutes()).padStart(2, '0')}`;
  return days <= 0 ? `今天 ${time}` : days === 1 ? `昨天 ${time}` : days === 2 ? `前天 ${time}` : `${a.getMonth() + 1} 月 ${a.getDate()} 日`;
}
