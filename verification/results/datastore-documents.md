# N/dataStore results on valid input

- **NetSuite version:** 2026.2
- **Account type:** sandbox
- **Date:** 2026-12-24
- **Method:** deployed RESTlet (the suitescript-verify runner)
- **Probe:** [datastore-documents](../probes/datastore-documents.js)

Do the [N/dataStore](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/article_2201859321.html) methods return what the typings declare, and do the query and update operators work as Oracle describes? Invalid input is in [datastore-errors](datastore-errors.md). The probe ran twice, with the same output.

## Test

```js
/**
 * What do the `N/dataStore` methods return, and do stored documents behave as the
 * typings say? Covers insert, find, update and delete on valid input: the shape of
 * each result, the query and update operators, governance units, and whether a
 * returned document and its metadata can be changed.
 *
 * Supports the `N/dataStore` typings (new in 2026.2); invalid input is in
 * datastore-errors. `@writes`: it inserts documents in three new collections named
 * with the run's prefix, and deletes them in its own `finally`. NetSuite has no
 * call to delete a collection or a data store, so empty ones may remain.
 *
 * @NApiVersion 2.1
 * @scriptType Restlet
 * @writes
 */
define(["N/dataStore", "N/runtime"], (dataStore, runtime) => ({
  async run(params, context) {
    const result = {};
    const units = () => runtime.getCurrentScript().getRemainingUsage();
    // Generated ids never go in the output, only their type.
    const clean = (value) =>
      JSON.parse(
        JSON.stringify(value === undefined ? "undefined" : value, (key, v) =>
          key === "_id" || key === "insertedId" ? `<${typeof v}>` : v,
        ),
      );
    const failure = (e) => `${e?.name}: ${String(e?.message).slice(0, 300)}`;
    // Runs one call and records how it settled, its value and what it cost.
    const t = async (key, fn) => {
      const before = units();
      let returned;
      try {
        returned = fn();
      } catch (e) {
        result[key] = `THROWS: ${failure(e)}`;
        return undefined;
      }
      const isPromise = typeof returned?.then === "function";
      try {
        const value = await returned;
        result[key] = {
          isPromise,
          units: before - units(),
          value: clean(value),
        };
        return value;
      } catch (e) {
        result[key] = `REJECTS: ${failure(e)}`;
        return undefined;
      }
    };
    const change = (object, key) => {
      const old = object[key];
      try {
        object[key] = "changed";
      } catch (e) {
        return `THROWS: ${e.name}`;
      }
      return object[key] === old ? "ignored" : "changed";
    };

    result.moduleMembers = Object.keys(dataStore)
      .map((key) => `${key}: ${typeof dataStore[key]}`)
      .sort();

    const id = `${context.scratch.prefix}docs`;
    const collection = dataStore.getCollection(id);
    const other = dataStore.getDatastore(id).getCollection(id);
    const many = dataStore.getCollection(`${id}-many`);
    try {
      // An empty collection.
      await t("findOne, no documents", () => collection.findOne({}));

      // Insert.
      const input = {
        array: [1, "x", null],
        boolean: true,
        date: new Date(0),
        nil: null,
        number: 1,
        object: { nested: 1 },
        string: "a",
      };
      const inserted = await t("insertOne", () => collection.insertOne(input));
      result["insertOne adds _id to its input"] = "_id" in input;
      const _id = inserted?.insertedId;
      await t("insertMany, empty array", () => collection.insertMany([]));
      await t("insertMany, two documents", () =>
        collection.insertMany([{}, { number: 5 }]),
      );

      // What comes back.
      const found = await t("findOne by _id", () =>
        collection.findOne({ _id }),
      );
      if (found?.document) {
        result["assign document._id"] = change(found.document, "_id");
        result["assign document.string"] = change(found.document, "string");
        result["assign metadata.version"] = change(found.metadata, "version");
        result["assign result.document"] = change(found, "document");
      }

      // The cursor.
      const cursor = await collection.find({ number: { $gte: 0 } });
      result["cursor members"] = {
        asyncIterator: typeof cursor[Symbol.asyncIterator],
        next: typeof cursor.next,
        return: typeof cursor.return,
        throw: typeof cursor.throw,
      };
      const seen = [];
      const before = units();
      for await (const item of cursor) seen.push(clean(item));
      result["for await over find"] = { items: seen, units: before - units() };
      await t("next after the last result", () => cursor.next());
      const closed = await collection.find({});
      await t("return", () => closed.return());
      await t("next after return", () => closed.next());

      // What find() and each next() cost, when documents match and when none do.
      const costs = async (key, from, query) => {
        try {
          let before = units();
          const measured = await from.find(query);
          const cost = { "find()": before - units() };
          let count = 0;
          for (let done = false; !done; ) {
            before = units();
            ({ done } = await measured.next());
            if (!done) count++;
            const used = before - units();
            // Only the calls that cost something, by position.
            if (used) cost[`next() number ${count + (done ? 1 : 0)}`] = used;
            // A cursor that never ends must not use up the script.
            if (count > 300) break;
          }
          result[`units, ${key}`] = { ...cost, documents: count };
        } catch (e) {
          result[`units, ${key}`] = `REJECTS: ${failure(e)}`;
        }
      };
      await costs("two matches", collection, { number: { $gte: 0 } });
      await costs("no matches", collection, { number: 99 });
      // Oracle: results are retrieved in groups of up to 100 documents.
      await many.insertMany(Array.from({ length: 101 }, (_, n) => ({ n })));
      await costs("100 matches", many, { n: { $lt: 100 } });
      await costs("101 matches", many, {});

      // Query operators: how many of the three documents each one matches.
      const matches = async (key, query) => {
        try {
          let count = 0;
          for await (const item of await collection.find(query)) {
            if (item) count++;
          }
          result[`query ${key}`] = count;
        } catch (e) {
          result[`query ${key}`] = `REJECTS: ${failure(e)}`;
        }
      };
      await matches("{} (expect 3)", {});
      await matches("shorthand (expect 1)", { string: "a" });
      await matches("$eq (expect 1)", { number: { $eq: 1 } });
      await matches("$ne (expect 1)", { number: { $ne: 1 } });
      await matches("$ne null (expect 0)", { number: { $ne: null } });
      await matches("$gt (expect 1)", { number: { $gt: 1 } });
      await matches("$gte and $lt (expect 1)", { number: { $gte: 1, $lt: 5 } });
      await matches("$lte string (expect 1)", { string: { $lte: "b" } });
      await matches("$in (expect 2)", { number: { $in: [1, 5] } });
      await matches("$in on an array field (expect 1)", {
        array: { $in: ["x"] },
      });
      await matches("$exists true on null (expect 1)", {
        nil: { $exists: true },
      });
      await matches("$exists false (expect 2)", { string: { $exists: false } });
      await matches("$elemMatch (expect 1)", {
        array: { $elemMatch: { $gt: 0 } },
      });
      await matches("array field, shorthand", { array: "x" });
      await matches("$and (expect 1)", {
        $and: [{ number: 1 }, { string: "a" }],
      });
      await matches("$or (expect 2)", { $or: [{ number: 1 }, { number: 5 }] });
      await matches("dot path (expect 1)", { "object.nested": 1 });
      await matches("string for a number (expect 0)", { number: "1" });
      await matches("date as an ISO string (expect 1)", {
        date: new Date(0).toISOString(),
      });

      // Update.
      await t("updateOne, $set $inc $unset", () =>
        collection.updateOne(
          { _id },
          { $inc: { number: 2 }, $set: { string: "b" }, $unset: { nil: true } },
        ),
      );
      await t("findOne after the update", () => collection.findOne({ _id }));
      await t("updateOne, no match", () =>
        collection.updateOne({ string: "none" }, { $set: { string: "c" } }),
      );
      await t("updateMany, all", () =>
        collection.updateMany({}, { $set: { touched: true } }),
      );

      // The same collection id in upper case, and in another data store.
      await t("same id in upper case finds the document", async () => {
        const upper = dataStore.getCollection(id.toUpperCase());
        return (await upper.findOne({ _id })).document !== null;
      });
      await t("another data store finds the document", async () => {
        return (await other.findOne({ _id })).document !== null;
      });
      await t("another data store, insertOne", () => other.insertOne({}));

      // A property set to undefined, which the typings do not allow.
      await t("insertOne, undefined value", () =>
        collection.insertOne({ marker: "undef", undef: undefined }),
      );
      await t("findOne, undefined value", () =>
        collection.findOne({ marker: "undef" }),
      );

      // Delete.
      await t("deleteOne, no match", () =>
        collection.deleteOne({ string: "none" }),
      );
      await t("deleteOne", () => collection.deleteOne({ _id }));
    } catch (e) {
      result.stopped = failure(e);
    } finally {
      // Also the cleanup.
      await t("deleteMany, all", () => collection.deleteMany({}));
      await t("another data store, deleteMany", () => other.deleteMany({}));
      await t("101 documents, deleteMany", () => many.deleteMany({}));
      await t("findOne after cleanup", () => collection.findOne({}));
    }
    return result;
  },
}));
```

## Results

```json
{
  "101 documents, deleteMany": {
    "isPromise": true,
    "units": 10,
    "value": {
      "deletedCount": 101
    }
  },
  "another data store finds the document": {
    "isPromise": true,
    "units": 2,
    "value": false
  },
  "another data store, deleteMany": {
    "isPromise": true,
    "units": 10,
    "value": {
      "deletedCount": 1
    }
  },
  "another data store, insertOne": {
    "isPromise": true,
    "units": 2,
    "value": {
      "insertedId": "<string>",
      "metadata": {
        "byteLength": 2,
        "version": "1"
      }
    }
  },
  "assign document._id": "changed",
  "assign document.string": "changed",
  "assign metadata.version": "changed",
  "assign result.document": "changed",
  "cursor members": {
    "asyncIterator": "function",
    "next": "function",
    "return": "function",
    "throw": "undefined"
  },
  "deleteMany, all": {
    "isPromise": true,
    "units": 10,
    "value": {
      "deletedCount": 3
    }
  },
  "deleteOne": {
    "isPromise": true,
    "units": 2,
    "value": {
      "deletedCount": 1
    }
  },
  "deleteOne, no match": {
    "isPromise": true,
    "units": 2,
    "value": {
      "deletedCount": 0
    }
  },
  "findOne after cleanup": {
    "isPromise": true,
    "units": 2,
    "value": {
      "document": null,
      "metadata": null
    }
  },
  "findOne after the update": {
    "isPromise": true,
    "units": 2,
    "value": {
      "document": {
        "_id": "<string>",
        "array": [
          1,
          "x",
          null
        ],
        "boolean": true,
        "date": "1970-01-01T00:00:00.000Z",
        "number": 3,
        "object": {
          "nested": 1
        },
        "string": "b"
      },
      "metadata": {
        "byteLength": 117,
        "version": "2"
      }
    }
  },
  "findOne by _id": {
    "isPromise": true,
    "units": 2,
    "value": {
      "document": {
        "_id": "<string>",
        "array": [
          1,
          "x",
          null
        ],
        "boolean": true,
        "date": "1970-01-01T00:00:00.000Z",
        "nil": null,
        "number": 1,
        "object": {
          "nested": 1
        },
        "string": "a"
      },
      "metadata": {
        "byteLength": 128,
        "version": "1"
      }
    }
  },
  "findOne, no documents": {
    "isPromise": true,
    "units": 2,
    "value": {
      "document": null,
      "metadata": null
    }
  },
  "findOne, undefined value": {
    "isPromise": true,
    "units": 2,
    "value": {
      "document": {
        "_id": "<string>",
        "marker": "undef",
        "undef": null
      },
      "metadata": {
        "byteLength": 31,
        "version": "1"
      }
    }
  },
  "for await over find": {
    "items": [
      {
        "document": {
          "_id": "<string>",
          "array": [
            1,
            "x",
            null
          ],
          "boolean": true,
          "date": "1970-01-01T00:00:00.000Z",
          "nil": null,
          "number": 1,
          "object": {
            "nested": 1
          },
          "string": "a"
        },
        "metadata": {
          "byteLength": 128,
          "version": "1"
        }
      },
      {
        "document": {
          "_id": "<string>",
          "number": 5
        },
        "metadata": {
          "byteLength": 12,
          "version": "1"
        }
      }
    ],
    "units": 10
  },
  "insertMany, empty array": {
    "isPromise": true,
    "units": 10,
    "value": {
      "inserted": [],
      "insertedCount": 0
    }
  },
  "insertMany, two documents": {
    "isPromise": true,
    "units": 10,
    "value": {
      "inserted": [
        {
          "insertedId": "<string>",
          "metadata": {
            "byteLength": 2,
            "version": "1"
          }
        },
        {
          "insertedId": "<string>",
          "metadata": {
            "byteLength": 12,
            "version": "1"
          }
        }
      ],
      "insertedCount": 2
    }
  },
  "insertOne": {
    "isPromise": true,
    "units": 2,
    "value": {
      "insertedId": "<string>",
      "metadata": {
        "byteLength": 128,
        "version": "1"
      }
    }
  },
  "insertOne adds _id to its input": false,
  "insertOne, undefined value": {
    "isPromise": true,
    "units": 2,
    "value": {
      "insertedId": "<string>",
      "metadata": {
        "byteLength": 31,
        "version": "1"
      }
    }
  },
  "moduleMembers": [
    "getCollection: function",
    "getDatastore: function"
  ],
  "next after return": {
    "isPromise": true,
    "units": 0,
    "value": {
      "done": true
    }
  },
  "next after the last result": {
    "isPromise": true,
    "units": 0,
    "value": {
      "done": true
    }
  },
  "query $and (expect 1)": 1,
  "query $elemMatch (expect 1)": 1,
  "query $eq (expect 1)": 1,
  "query $exists false (expect 2)": 2,
  "query $exists true on null (expect 1)": 1,
  "query $gt (expect 1)": 1,
  "query $gte and $lt (expect 1)": 1,
  "query $in (expect 2)": 2,
  "query $in on an array field (expect 1)": 1,
  "query $lte string (expect 1)": 1,
  "query $ne (expect 1)": 1,
  "query $ne null (expect 0)": 0,
  "query $or (expect 2)": 2,
  "query array field, shorthand": 1,
  "query date as an ISO string (expect 1)": 1,
  "query dot path (expect 1)": 1,
  "query shorthand (expect 1)": 1,
  "query string for a number (expect 0)": 0,
  "query {} (expect 3)": 3,
  "return": {
    "isPromise": true,
    "units": 0,
    "value": {
      "done": true
    }
  },
  "same id in upper case finds the document": {
    "isPromise": true,
    "units": 2,
    "value": true
  },
  "units, 100 matches": {
    "documents": 100,
    "find()": 10,
    "next() number 101": 10
  },
  "units, 101 matches": {
    "documents": 101,
    "find()": 10,
    "next() number 101": 10,
    "next() number 102": 10
  },
  "units, no matches": {
    "documents": 0,
    "find()": 10
  },
  "units, two matches": {
    "documents": 2,
    "find()": 10,
    "next() number 3": 10
  },
  "updateMany, all": {
    "isPromise": true,
    "units": 10,
    "value": {
      "updatedCount": 3
    }
  },
  "updateOne, $set $inc $unset": {
    "isPromise": true,
    "units": 2,
    "value": {
      "updatedCount": 1
    }
  },
  "updateOne, no match": {
    "isPromise": true,
    "units": 2,
    "value": {
      "updatedCount": 0
    }
  }
}
```

## Explanation

The typings match on every point tested:

- Every collection method returns a Promise. `getCollection` and `getDatastore` return at once.
- The result objects have the declared properties. `findOne` with no match gives `document: null` and `metadata: null`, and `version` is a string that goes from `"1"` to `"2"` on an update.
- Each query operator matched the number of documents expected, including `$ne: null` matching none and `$exists: true` matching a null.
- `updateOne` applied `$set`, `$unset` and `$inc` together.
- The one-document methods used 2 units, and the many-document methods used 10.
- `find` used 10 units, and each later retrieval another 10. When documents match, reaching the end always took one more retrieval, even with only two documents. A full loop used 10 units for no matches, 20 for 2 or 100 matches and 30 for 101.
- The cursor has `next` and `return` and works with `for await...of`.
- Collection ids are not case-sensitive, and each data store keeps its own documents.

Two things the typings do not say:

- A property set to `undefined` is stored as `null`, not left out. `DocumentValue` does not include `undefined`.
- The returned objects are not frozen: assigning to `document`, `_id` or `metadata.version` changes the local copy. The typings mark them `readonly`, except for the document's own properties.

Not tested: the size limits, and locking.

## Decision

No change to the types. The doc comment on `Cursor.next` says that reaching the end takes one more retrieval.
