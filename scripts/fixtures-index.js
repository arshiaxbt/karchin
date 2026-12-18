// SQLite exercises the real index DDL and SQL without live bindings or inference.
import { DatabaseSync } from 'node:sqlite'

export function mockIndex() {
  const sqlite = new DatabaseSync(':memory:')
  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql)
      let params = []
      return {
        bind(...args) { params = args; return this },
        async run() { return {meta:statement.run(...params)} },
        async all() { return {results:statement.all(...params)} }
      }
    },
    close() { sqlite.close() }
  }
}
