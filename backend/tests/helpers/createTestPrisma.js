import crypto from 'crypto';

function cuid() {
  return `test_${crypto.randomBytes(8).toString('hex')}`;
}

function matchWhere(item, where = {}) {
  for (const [key, val] of Object.entries(where)) {
    if (key === 'userId_matchId_inningsId_overNumber') {
      if (
        item.userId !== val.userId ||
        item.matchId !== val.matchId ||
        item.inningsId !== val.inningsId ||
        item.overNumber !== val.overNumber
      ) {
        return false;
      }
      continue;
    }
    if (key === 'matchId_seriesNumber_inningsNumber') {
      if (
        item.matchId !== val.matchId ||
        item.seriesNumber !== val.seriesNumber ||
        item.inningsNumber !== val.inningsNumber
      ) {
        return false;
      }
      continue;
    }
    if (val && typeof val === 'object' && !(val instanceof Date)) {
      if ('gt' in val && !(item[key] > val.gt)) return false;
      if ('gte' in val && !(item[key] >= val.gte)) return false;
      if ('lt' in val && !(item[key] < val.lt)) return false;
      if ('lte' in val && !(item[key] <= val.lte)) return false;
      if ('in' in val && !val.in.includes(item[key])) return false;
      continue;
    }
    if (item[key] !== val) return false;
  }
  return true;
}

function applyData(target, data) {
  const next = { ...target };
  for (const [key, val] of Object.entries(data)) {
    if (val && typeof val === 'object' && 'increment' in val) {
      next[key] = (next[key] || 0) + val.increment;
    } else if (val !== undefined) {
      next[key] = val;
    }
  }
  return next;
}

function sortList(list, orderBy) {
  if (!orderBy) return list;
  const [[field, dir]] = Object.entries(orderBy);
  return [...list].sort((a, b) => {
    const av = a[field] instanceof Date ? a[field].getTime() : a[field];
    const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
    if (av < bv) return dir === 'desc' ? 1 : -1;
    if (av > bv) return dir === 'desc' ? -1 : 1;
    return 0;
  });
}

function uniqueError() {
  const err = new Error('Unique constraint failed');
  err.code = 'P2002';
  return err;
}

/**
 * TEST-ONLY Prisma-interface harness for running Vitest suites when no local
 * PostgreSQL instance is running. Production code strictly uses real Prisma + PostgreSQL.
 */
export function createTestPrisma() {
  const store = {
    users: [],
    matches: [],
    innings: [],
    balls: [],
    commentaries: [],
    predictions: [],
    chatMessages: [],
  };

  function makeRepo(name, uniqueChecks = [], onSelect = null) {
    const arr = () => store[name];
    return {
      async findUnique({ where, select } = {}) {
        const found = arr().find((item) => matchWhere(item, where)) || null;
        return found ? project(found, select) : null;
      },
      async findFirst({ where, orderBy, select } = {}) {
        let list = arr().filter((item) => matchWhere(item, where));
        list = sortList(list, orderBy);
        return list[0] ? project(list[0], select) : null;
      },
      async findMany({ where, orderBy, take, select, include } = {}) {
        let list = arr().filter((item) => matchWhere(item, where));
        list = sortList(list, orderBy);
        if (take) list = list.slice(0, take);
        return list.map((item) => {
          const base = project(item, select);
          if (include?.user && name === 'chatMessages') {
            const u = store.users.find((x) => x.id === item.userId);
            base.user = u ? project(u, include.user.select) : null;
          }
          return base;
        });
      },
      async count({ where } = {}) {
        return arr().filter((item) => matchWhere(item, where)).length;
      },
      async create({ data }) {
        for (const check of uniqueChecks) {
          if (arr().some((item) => check(item, data))) throw uniqueError();
        }
        const now = new Date();
        const record = {
          id: data.id || cuid(),
          ...data,
          createdAt: data.createdAt || now,
          updatedAt: data.updatedAt || now,
        };
        arr().push(record);
        return { ...record };
      },
      async update({ where, data }) {
        const idx = arr().findIndex((item) => matchWhere(item, where));
        if (idx === -1) {
          const err = new Error('Record not found');
          err.code = 'P2025';
          throw err;
        }
        const updated = applyData(arr()[idx], data);
        updated.updatedAt = new Date();
        arr()[idx] = updated;
        return { ...updated };
      },
      async upsert({ where, create, update }) {
        const existing = arr().find((item) => matchWhere(item, where));
        if (existing) {
          return this.update({ where, data: update });
        }
        return this.create({ data: create });
      },
      async groupBy({ by, where, _sum, _count }) {
        const filtered = arr().filter((item) => matchWhere(item, where));
        const groups = new Map();
        const keyField = by[0];
        for (const item of filtered) {
          const k = item[keyField];
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(item);
        }
        const rows = [];
        for (const [k, items] of groups.entries()) {
          const row = { [keyField]: k };
          if (_sum) {
            row._sum = {};
            for (const f of Object.keys(_sum)) {
              row._sum[f] = items.reduce((acc, x) => acc + (x[f] || 0), 0);
            }
          }
          if (_count) {
            row._count = { _all: items.length };
          }
          rows.push(row);
        }
        return rows;
      },
      _onSelect: onSelect,
    };
  }

  function project(obj, select) {
    if (!select) return { ...obj };
    const out = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) out[k] = obj[k];
    }
    return out;
  }

  const client = {
    user: makeRepo('users', [(a, b) => a.email === b.email]),
    match: makeRepo('matches', [(a, b) => a.id === b.id]),
    innings: makeRepo('innings', [
      (a, b) =>
        a.matchId === b.matchId &&
        a.seriesNumber === b.seriesNumber &&
        a.inningsNumber === b.inningsNumber,
    ]),
    ball: makeRepo('balls', [(a, b) => a.matchId === b.matchId && a.seq === b.seq]),
    commentary: makeRepo('commentaries', [
      (a, b) => a.ballId === b.ballId || (a.matchId === b.matchId && a.seq === b.seq),
    ]),
    prediction: makeRepo('predictions', [
      (a, b) =>
        a.userId === b.userId &&
        a.matchId === b.matchId &&
        a.inningsId === b.inningsId &&
        a.overNumber === b.overNumber,
    ]),
    chatMessage: makeRepo('chatMessages'),
    async $transaction(fn) {
      return fn(client);
    },
    async $disconnect() {},
    _store: store,
  };

  return client;
}
