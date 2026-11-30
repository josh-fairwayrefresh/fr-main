'use strict';

// Every read, including metadata and supplemental registers, shares one historical boundary.
function firestoreSnapshot(db, readTime) {
  const originals = new WeakMap();
  function wrap(target) {
    const proxy = new Proxy(target, {
      get(object, property) {
        if (['set', 'update', 'delete', 'add', 'create'].includes(property)) {
          return () => { throw new Error('Historical report reads cannot write'); };
        }
        if (property === 'get') return () => db.runTransaction(tx => tx.get(object), { readOnly: true, readTime });
        const value = object[property];
        if (typeof value !== 'function') return value;
        if (['collection', 'doc', 'where', 'orderBy', 'limit', 'select', 'startAfter'].includes(property)) {
          return (...args) => wrap(value.apply(object, args));
        }
        return value.bind(object);
      },
    });
    originals.set(proxy, target);
    return proxy;
  }
  return {
    collection: name => wrap(db.collection(name)),
    collectionGroup: name => wrap(db.collectionGroup(name)),
    doc: path => wrap(db.doc(path)),
    runTransaction: fn => db.runTransaction(tx => fn({
      get: ref => tx.get(originals.get(ref) || ref),
      set: () => { throw new Error('Historical report reads cannot write'); },
    }), { readOnly: true, readTime }),
  };
}

module.exports = { firestoreSnapshot };
