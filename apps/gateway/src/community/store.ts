import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { closeSync, lstatSync, mkdirSync, openSync } from 'node:fs'
import { resolve } from 'node:path'
import type { DatabaseSync, SQLOutputValue } from 'node:sqlite'
import {
  parseCityPost,
  parsePublicCity,
  postId,
  removalKey,
  type CityPost,
  type PublicCity,
} from '@marketverse/shared'

export const maxCities = 4096
export const pageSize = 24
const columns = 'id, date, title, theme, day, levels'
const application = 0x4d564331 // MVC1
const version = 1

function storeFile(directory: string, create: boolean) {
  if (!directory.trim()) throw new Error('社区目录为空')
  if (create) mkdirSync(directory, { recursive: true, mode: 0o700 })
  if (!lstatSync(directory).isDirectory()) throw new Error('无效的社区目录')
  const file = resolve(directory, 'cities.sqlite')
  if (create) {
    // SQLite inherits the file permissions when it creates a rollback journal.
    try {
      closeSync(openSync(file, 'wx', 0o600))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
  const info = lstatSync(file)
  if (!info.isFile() || info.nlink !== 1) throw new Error('无效的社区文件')
  return file
}

function initialize(db: DatabaseSync, create: boolean) {
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA secure_delete=ON; PRAGMA synchronous=FULL;')
  db.exec('BEGIN IMMEDIATE')
  const id = db.prepare('PRAGMA application_id').get()?.application_id
  const schema = db.prepare('PRAGMA user_version').get()?.user_version
  if (
    create &&
    id === 0 &&
    schema === 0 &&
    !db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()
  ) {
    // No arbitrary JSON, names, user keys, timestamps or request metadata.
    db.exec(`
      CREATE TABLE cities (
        seq INTEGER PRIMARY KEY,
        id TEXT UNIQUE NOT NULL CHECK(length(id)=32),
        date TEXT NOT NULL CHECK(length(date)=10),
        title INTEGER NOT NULL CHECK(title BETWEEN 0 AND 15),
        theme INTEGER NOT NULL CHECK(theme BETWEEN 0 AND 3),
        day INTEGER NOT NULL CHECK(day IN (0,1)),
        levels BLOB NOT NULL CHECK(length(levels) IN (4,9,16,25,36,49,64,100)),
        digest BLOB NOT NULL CHECK(length(digest)=32)
      ) STRICT;
      PRAGMA application_id=${application};
      PRAGMA user_version=${version};
    `)
  } else if (id !== application || schema !== version) {
    throw new Error('社区资料版本不匹配')
  }
  db.exec('COMMIT')
}

function project(row: Record<string, SQLOutputValue>): PublicCity {
  // Revalidate local data too. Never serialize a database row into a response.
  const city = parsePublicCity({
    id: row.id,
    date: row.date,
    post: {
      version,
      title: row.title,
      theme: row.theme,
      day: row.day === 0 ? false : row.day === 1 ? true : undefined,
      levels:
        row.levels instanceof Uint8Array && row.levels.length <= 100 ? [...row.levels] : undefined,
    },
  })
  if (!city) throw new Error('社区快照无效')
  return city
}

function digest(id: string, token: string) {
  // Only a random 256-bit capability is accepted; never a human password.
  return createHash('sha256')
    .update('MarketVerse:delete:v1:' + id + ':' + token)
    .digest()
}

export class CityStore {
  private constructor(private readonly db: DatabaseSync) {}

  static async open(directory: string, create = true) {
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(storeFile(directory, create), { timeout: 250 })
    try {
      initialize(db, create)
      return new CityStore(db)
    } catch (error) {
      // Closing also rolls back an incomplete schema transaction.
      db.close()
      throw error
    }
  }

  close() {
    this.db.close()
  }

  list(limit: number, before?: string) {
    if (!Number.isInteger(limit) || limit < 1 || limit > pageSize) throw new Error('无效的分页数量')
    // Read the cursor and page from one snapshot, even when a separate
    // administration process removes the cursor at the same time.
    this.db.exec('BEGIN')
    try {
      const cursor =
        before === undefined
          ? undefined
          : this.db.prepare('SELECT seq FROM cities WHERE id=?').get(before)?.seq
      if (before !== undefined && cursor === undefined) return
      const rows =
        cursor === undefined
          ? this.db
              .prepare(`SELECT ${columns} FROM cities ORDER BY seq DESC LIMIT ?`)
              .all(limit + 1)
          : this.db
              .prepare(`SELECT ${columns} FROM cities WHERE seq<? ORDER BY seq DESC LIMIT ?`)
              .all(cursor, limit + 1)
      return { cities: rows.slice(0, limit).map(project), more: rows.length > limit }
    } finally {
      this.db.exec('ROLLBACK')
    }
  }

  get(id: string) {
    const row = this.db.prepare(`SELECT ${columns} FROM cities WHERE id=?`).get(id)
    return row && project(row)
  }

  publish(input: CityPost, capacity: number) {
    const post = parseCityPost(input)
    if (!post || !Number.isSafeInteger(capacity) || capacity < 1 || capacity > maxCities)
      throw new Error('无效的社区快照或容量')
    const id = randomBytes(16).toString('hex')
    const token = randomBytes(32).toString('hex')
    const date = new Date().toISOString().slice(0, 10)
    // One write statement checks the cap and inserts atomically. A full
    // service refuses new posts instead of evicting another person's city.
    const inserted = this.db
      .prepare(
        `
      INSERT INTO cities(id,date,title,theme,day,levels,digest)
      SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM cities) < ?
    `,
      )
      .run(
        id,
        date,
        post.title,
        post.theme,
        Number(post.day),
        Uint8Array.from(post.levels),
        digest(id, token),
        capacity,
      )
    return inserted.changes === 1 ? { city: { id, date, post }, token } : undefined
  }

  revoke(id: string, token: string) {
    if (!postId.test(id) || !removalKey.test(token)) return false
    const supplied = digest(id, token)
    const stored = this.db.prepare('SELECT digest FROM cities WHERE id=?').get(id)?.digest
    if (
      !(stored instanceof Uint8Array) ||
      stored.length !== supplied.length ||
      !timingSafeEqual(stored, supplied)
    )
      return false
    return (
      this.db.prepare('DELETE FROM cities WHERE id=? AND digest=?').run(id, supplied).changes === 1
    )
  }

  // The operator already controls the local file. No network route calls this.
  removeAsOperator(id: string) {
    return postId.test(id) && this.db.prepare('DELETE FROM cities WHERE id=?').run(id).changes === 1
  }
}
