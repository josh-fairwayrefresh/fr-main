'use strict';

/*
 * Minimal in-memory Firestore test double for the fairway_backend fleet
 * modules. Supports only the operations the fleet modules actually use
 * (document get/set/update, subcollections, add() with an auto ID,
 * where/limit queries with '==' and 'in', and an atomic batch). Intended
 * only for local unit testing; not a general Firestore emulator.
 */

class FakeQuerySnapshot {
  constructor(docs) {
    this.docs = docs;
    this.empty = docs.length === 0;
    this.size = docs.length;
  }
}

class FakeDocSnapshot {
  constructor(db, path, value) {
    this.ref = new FakeDocRef(db, path);
    this.id = path.split('/').pop();
    this.exists = value !== undefined;
    this._value = value;
  }

  data() {
    return this._value;
  }

  get(field) {
    return this._value ? this._value[field] : undefined;
  }
}

function matchesFilter(data, filter) {
  const actual = data[filter.field];
  const comparable = (value) => (
    value instanceof Date ? value.getTime() :
      value && typeof value.toDate === 'function' ? value.toDate().getTime() : value
  );
  const actualValue = comparable(actual);
  const filterValue = comparable(filter.value);
  if (filter.op === '==') {
    return actual === filter.value;
  }
  if (filter.op === 'in') {
    return Array.isArray(filter.value) && filter.value.includes(actual);
  }
  if (filter.op === '>') return actualValue > filterValue;
  if (filter.op === '>=') return actualValue >= filterValue;
  if (filter.op === '<') return actualValue < filterValue;
  if (filter.op === '<=') return actualValue <= filterValue;
  throw new Error(`Unsupported fake Firestore query operator: ${filter.op}`);
}

class FakeQuery {
  constructor(db, collectionPath, filters, limitCount, ordering, selectedFields, cursor) {
    this.db = db;
    this.collectionPath = collectionPath;
    this.filters = filters || [];
    this.limitCount = limitCount || null;
    this.ordering = ordering || null;
    this.selectedFields = selectedFields;
    this.cursor = cursor;
  }

  where(field, op, value) {
    return new FakeQuery(this.db, this.collectionPath, [...this.filters, { field, op, value }], this.limitCount, this.ordering, this.selectedFields, this.cursor);
  }

  orderBy(field, direction = 'asc') {
    return new FakeQuery(this.db, this.collectionPath, this.filters, this.limitCount, { field, direction }, this.selectedFields, this.cursor);
  }

  limit(count) {
    return new FakeQuery(this.db, this.collectionPath, this.filters, count, this.ordering, this.selectedFields, this.cursor);
  }

  select(...fields) {
    return new FakeQuery(this.db, this.collectionPath, this.filters, this.limitCount, this.ordering, fields, this.cursor);
  }

  startAfter(snapshot) {
    if (typeof this.ordering?.field === 'string' || !this.ordering) {
      throw new Error('Fake cursor only supports document-ID ordering');
    }
    return new FakeQuery(this.db, this.collectionPath, this.filters, this.limitCount, this.ordering, this.selectedFields, snapshot.id);
  }

  async get() {
    const prefix = `${this.collectionPath}/`;
    const matches = [];

    for (const [path, value] of this.db._docs.entries()) {
      if (!path.startsWith(prefix)) {
        continue;
      }

      const remainder = path.slice(prefix.length);
      if (remainder.includes('/')) {
        continue; // only direct children of this collection, not nested subcollection docs
      }

      if (this.filters.every((filter) => matchesFilter(value, filter))) {
        matches.push(new FakeDocSnapshot(this.db, path, value));
      }

    }

    if (this.ordering) {
      const { field, direction } = this.ordering;
      matches.sort((left, right) => {
        const leftValue = typeof field === 'string' ? left.data()[field] : left.id;
        const rightValue = typeof field === 'string' ? right.data()[field] : right.id;
        const leftComparable = leftValue instanceof Date ? leftValue.getTime() : leftValue;
        const rightComparable = rightValue instanceof Date ? rightValue.getTime() : rightValue;
        const comparison = leftComparable < rightComparable ? -1 : leftComparable > rightComparable ? 1 : 0;
        return direction === 'desc' ? -comparison : comparison;
      });
    }

    const afterCursor = this.cursor ? matches.filter(snapshot => snapshot.id > this.cursor) : matches;
    const limited = this.limitCount ? afterCursor.slice(0, this.limitCount) : afterCursor;
    return new FakeQuerySnapshot(this.selectedFields === undefined ? limited : limited.map(snapshot =>
      new FakeDocSnapshot(this.db, snapshot.ref.path, Object.fromEntries(this.selectedFields
        .filter(field => Object.hasOwn(snapshot.data(), field)).map(field => [field, snapshot.data()[field]])))));
  }
}

let autoIdCounter = 0;
function nextAutoId() {
  autoIdCounter += 1;
  return `auto-${autoIdCounter}`;
}

class FakeDocRef {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split('/').pop();
  }

  collection(name) {
    return new FakeCollectionRef(this.db, `${this.path}/${name}`);
  }

  async listCollections() {
    const prefix = `${this.path}/`;
    const names = new Set([...this.db._docs.keys()].filter(path => path.startsWith(prefix))
      .map(path => path.slice(prefix.length).split('/')[0]));
    return [...names].map(name => new FakeCollectionRef(this.db, `${prefix}${name}`));
  }

  async get() {
    return new FakeDocSnapshot(this.db, this.path, this.db._docs.get(this.path));
  }

  async set(data, options) {
    const opts = options || {};
    if (opts.merge) {
      const current = this.db._docs.get(this.path) || {};
      this.db._docs.set(this.path, { ...current, ...data });
    } else {
      this.db._docs.set(this.path, { ...data });
    }
  }

  async update(data) {
    if (!this.db._docs.has(this.path)) {
      throw new Error(`No document to update at ${this.path}`);
    }
    const current = this.db._docs.get(this.path);
    this.db._docs.set(this.path, { ...current, ...data });
  }

  async delete() {
    this.db._docs.delete(this.path);
  }
}

class FakeCollectionRef {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split('/').at(-1);
  }

  async listDocuments() {
    const prefix = `${this.path}/`;
    const ids = new Set([...this.db._docs.keys()].filter(path => path.startsWith(prefix))
      .map(path => path.slice(prefix.length).split('/')[0]));
    return [...ids].map(id => this.doc(id));
  }

  doc(id) {
    return new FakeDocRef(this.db, `${this.path}/${id || nextAutoId()}`);
  }

  async add(data) {
    const ref = this.doc();
    await ref.set(data);
    return ref;
  }

  async get() {
    return new FakeQuery(this.db, this.path).get();
  }

  where(field, op, value) {
    return new FakeQuery(this.db, this.path, [{ field, op, value }]);
  }

  orderBy(field, direction) {
    return new FakeQuery(this.db, this.path).orderBy(field, direction);
  }

  limit(count) {
    return new FakeQuery(this.db, this.path, [], count);
  }
}

class FakeBatch {
  constructor(db) {
    this.db = db;
    this._ops = [];
  }

  set(ref, data, options) {
    this._ops.push({ ref, data, options: options || {} });
    return this;
  }

  update(ref, data) {
    this._ops.push({ ref, data, update: true });
    return this;
  }

  async commit() {
    for (const { ref, data, options, update } of this._ops) {
      // eslint-disable-next-line no-await-in-loop
      await (update ? ref.update(data) : ref.set(data, options));
    }
  }
}

class FakeTransaction {
  constructor(db) {
    this.db = db;
    this.operations = [];
  }

  async get(ref) {
    if (this.operations.length > 0) {
      throw new Error('Fake transaction read after write');
    }
    return ref.get();
  }

  set(ref, data, options) {
    this.operations.push({ type: 'set', ref, data, options: options || {} });
    return this;
  }

  update(ref, data) {
    this.operations.push({ type: 'update', ref, data });
    return this;
  }

  delete(ref) {
    this.operations.push({ type: 'delete', ref });
    return this;
  }

  commit() {
    const nextDocs = new Map(this.db._docs);
    for (const operation of this.operations) {
      if (operation.type === 'delete') {
        nextDocs.delete(operation.ref.path);
      } else if (operation.type === 'update') {
        if (!nextDocs.has(operation.ref.path)) {
          throw new Error(`No document to update at ${operation.ref.path}`);
        }
        nextDocs.set(operation.ref.path, { ...nextDocs.get(operation.ref.path), ...operation.data });
      } else if (operation.options.merge) {
        nextDocs.set(operation.ref.path, { ...(nextDocs.get(operation.ref.path) || {}), ...operation.data });
      } else {
        nextDocs.set(operation.ref.path, { ...operation.data });
      }
    }
    this.db._docs = nextDocs;
    return this;
  }
}

class FakeFirestore {
  constructor() {
    this._docs = new Map();
    this._transactionTail = Promise.resolve();
    this.failNextTransactionCommit = false;
  }

  collection(name) {
    return new FakeCollectionRef(this, name);
  }

  doc(path) {
    return new FakeDocRef(this, path);
  }

  batch() {
    return new FakeBatch(this);
  }

  async runTransaction(updateFunction) {
    const transactionRun = this._transactionTail.then(async () => {
      const transaction = new FakeTransaction(this);
      const result = await updateFunction(transaction);
      if (this.failNextTransactionCommit) {
        this.failNextTransactionCommit = false;
        throw new Error('Simulated transaction commit failure');
      }
      transaction.commit();
      return result;
    });
    this._transactionTail = transactionRun.catch(() => undefined);
    return transactionRun;
  }
}

module.exports = { FakeFirestore };
