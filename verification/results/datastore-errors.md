# N/dataStore errors on invalid input

- **NetSuite version:** 2026.2
- **Account type:** sandbox
- **Date:** 2026-12-24
- **Method:** deployed RESTlet (the suitescript-verify runner)
- **Probe:** [datastore-errors](../probes/datastore-errors.js)

Which error does each kind of invalid input give, and is it thrown or does the Promise reject? Oracle lists the errors on each method's page, such as [insertOne](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/article_2201859374.html) and [updateOne](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/article_2201859376.html). The probe ran twice, with the same output.

## Test

```js
/**
 * Which errors do the `N/dataStore` methods give for invalid input, and do they
 * throw or reject? Includes the property-name length limit, and calls with the
 * query left out.
 *
 * Supports the `N/dataStore` typings (new in 2026.2); valid input is in
 * datastore-documents. `@writes`: it inserts a few documents in a new
 * collection named with the run's prefix, plus any an invalid insert turns out to
 * accept, and deletes them all in its own `finally`. NetSuite has no call to delete a
 * collection, so an empty one may remain.
 *
 * @NApiVersion 2.1
 * @scriptType Restlet
 * @writes
 */
define(["N/dataStore"], (dataStore) => ({
  async run(params, context) {
    const result = {};
    const failure = (e) =>
      `${e?.name}: ${String(e?.message).slice(0, 300)}` +
      ` (type ${e?.type}, instanceof Error ${e instanceof Error})`;
    const t = async (key, fn) => {
      let returned;
      try {
        returned = fn();
      } catch (e) {
        result[key] = `THROWS: ${failure(e)}`;
        return;
      }
      if (typeof returned?.then !== "function") {
        result[key] = `returned ${typeof returned}`;
        return;
      }
      try {
        const value = await returned;
        result[key] = `resolved, keys ${Object.keys(value ?? {}).sort()}`;
      } catch (e) {
        result[key] = `REJECTS: ${failure(e)}`;
      }
    };

    // Identifiers.
    await t("getCollection, empty id", () => dataStore.getCollection(""));
    await t("getCollection, space", () => dataStore.getCollection("a b"));
    await t("getCollection, number", () => dataStore.getCollection(123));
    await t("getCollection, 64 characters", () =>
      dataStore.getCollection("a".repeat(64)),
    );
    await t("getCollection, 65 characters", () =>
      dataStore.getCollection("a".repeat(65)),
    );
    await t("getCollection, no id", () => dataStore.getCollection());
    await t("getDatastore, empty id", () => dataStore.getDatastore(""));

    const collection = dataStore.getCollection(
      `${context.scratch.prefix}errors`,
    );
    try {
      await collection.insertOne({ number: 1, string: "a" });

      // Documents.
      const insert = (key, document) =>
        t(`insertOne, ${key}`, () => collection.insertOne(document));
      const circular = {};
      circular.self = circular;
      await insert("null", null);
      await insert("no document", undefined);
      await insert("an array", [1]);
      await insert("_id", { _id: "x" });
      await insert("nested _id", { nested: { _id: "x" } });
      await insert("empty property name", { "": 1 });
      await insert("dotted name", { "a.b": 1 });
      await insert("$ name", { $a: 1 });
      await insert("constructor", { constructor: 1 });
      await insert("NaN", { n: Number.NaN });
      await insert("1e126", { n: 1e126 });
      await insert("1e-131", { n: 1e-131 });
      await insert("function", { f() {} });
      await insert("circular", circular);
      // Oracle: a name's internal path is limited to 4,000 bytes of UTF-8,
      // escaping and path syntax included.
      await insert("3,900-byte name", { ["a".repeat(3900)]: 1 });
      await insert("4,001-byte name", { ["a".repeat(4001)]: 1 });
      await insert("2,001 two-byte characters", { ["\u00e9".repeat(2001)]: 1 });
      // The longest name accepted, from the limit down.
      result["longest name accepted, in bytes"] = "under 3,980";
      for (let length = 4000; length >= 3980; length--) {
        try {
          await collection.insertOne({ ["b".repeat(length)]: 1 });
          result["longest name accepted, in bytes"] = length;
          break;
        } catch (e) {
          if (e?.name !== "DATA_STORE_INVALID_DOCUMENT") throw e;
        }
      }
      await t("insertMany, one bad document", () =>
        collection.insertMany([{ good: true }, { _id: "x" }]),
      );
      // All or nothing: the good document must not have been saved.
      result["insertMany saved the good document"] =
        (await collection.findOne({ good: true })).document !== null;

      // Queries.
      const find = (key, query) =>
        t(`findOne, ${key}`, () => collection.findOne(query));
      await find("no query", undefined);
      await find("null", null);
      await find("$nor", { $nor: [{ number: 1 }] });
      await find("$regex", { string: { $regex: "a" } });
      await find("empty operator object", { number: {} });
      await find("object comparison", { number: { a: 1 } });
      await find("$and, empty array", { $and: [] });
      await find("$in, empty array", { number: { $in: [] } });
      const list = (length) => Array.from({ length }, (_, i) => i);
      await find("$in, 100 values", { number: { $in: list(100) } });
      await find("$in, 101 values", { number: { $in: list(101) } });
      await find("$exists 1", { number: { $exists: 1 } });
      await find("$gt boolean", { number: { $gt: true } });
      await find("$gt null", { number: { $gt: null } });
      await find("undefined value", { number: undefined });
      await find("Date value", { date: new Date(0) });
      await find("nested $elemMatch", {
        a: { $elemMatch: { b: { $elemMatch: { $gt: 1 } } } },
      });
      await t("find, no query", () => collection.find());

      // Updates.
      const update = (key, changes) =>
        t(`updateOne, ${key}`, () =>
          collection.updateOne({ string: "a" }, changes),
        );
      await update("no update", undefined);
      await update("{}", {});
      await update("no operator", { number: 2 });
      await update("$push", { $push: { number: 2 } });
      await update("empty $set", { $set: {} });
      await update("$set _id", { $set: { _id: "y" } });
      await update("$set dotted name", { $set: { "a.b": 1 } });
      await update("same property twice", {
        $inc: { number: 1 },
        $set: { number: 2 },
      });
      await update("$inc on a string", { $inc: { string: 1 } });
      await update("$inc, missing property", { $inc: { missing: 1 } });
      await update("$inc by a string", { $inc: { number: "1" } });

      // Which documents the two accepted but undocumented query values match.
      await collection.insertMany([
        { kind: "number", value: 1 },
        { kind: "null", value: null },
        { kind: "missing" },
        { kind: "date", value: new Date(0) },
      ]);
      const kinds = async (key, value) => {
        try {
          const found = [];
          const query = { kind: { $exists: true }, value };
          for await (const item of await collection.find(query)) {
            found.push(item.document.kind);
          }
          result[`find, ${key} matches`] = found.sort();
        } catch (e) {
          result[`find, ${key} matches`] = `REJECTS: ${failure(e)}`;
        }
      };
      await kinds("null value (control)", null);
      await kinds("undefined value", undefined);
      await kinds("Date value", new Date(0));

      // $inc on each kind of value that isn't a number.
      const { insertedId } = await collection.insertOne({
        array: [1],
        boolean: true,
        date: new Date(0),
        empty: "",
        nil: null,
        numeric: "5",
        object: { a: 1 },
        real: 1,
        text: "a",
      });
      const target = { _id: insertedId };
      const read = async () => JSON.stringify(await collection.findOne(target));
      const original = await read();
      for (const name of [
        "array",
        "boolean",
        "date",
        "empty",
        "nil",
        "numeric",
        "object",
        "text",
        "missing",
      ]) {
        const changes = { $inc: { [name]: 1 }, $set: { touched: true } };
        await t(`$inc on ${name}, updateOne`, () =>
          collection.updateOne(target, changes),
        );
        await t(`$inc on ${name}, updateMany`, () =>
          collection.updateMany(target, changes),
        );
        // A rejected update must leave the document and its version alone.
        result[`$inc on ${name}, document unchanged`] =
          (await read()) === original;
      }
      await t("$inc on a number (control)", () =>
        collection.updateOne(target, { $inc: { real: 1 } }),
      );
    } catch (e) {
      result.stopped = failure(e);
    } finally {
      // Oracle requires a query. This collection is the run's own.
      await t("deleteMany, no query", () => collection.deleteMany());
      await t("deleteMany, {}", () => collection.deleteMany({}));
      try {
        result["documents left"] =
          (await collection.findOne({})).document === null ? "none" : "some";
      } catch (e) {
        result["documents left"] = failure(e);
      }
    }
    return result;
  },
}));
```

## Results

```json
{
  "$inc on a number (control)": "resolved, keys updatedCount",
  "$inc on array, document unchanged": true,
  "$inc on array, updateMany": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on array, updateOne": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on boolean, document unchanged": true,
  "$inc on boolean, updateMany": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on boolean, updateOne": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on date, document unchanged": true,
  "$inc on date, updateMany": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on date, updateOne": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on empty, document unchanged": true,
  "$inc on empty, updateMany": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on empty, updateOne": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on missing, document unchanged": true,
  "$inc on missing, updateMany": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on missing, updateOne": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on nil, document unchanged": true,
  "$inc on nil, updateMany": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on nil, updateOne": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on numeric, document unchanged": true,
  "$inc on numeric, updateMany": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on numeric, updateOne": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "$inc on object, document unchanged": true,
  "$inc on object, updateMany": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on object, updateOne": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on text, document unchanged": true,
  "$inc on text, updateMany": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "$inc on text, updateOne": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "deleteMany, no query": "REJECTS: DATA_STORE_INVALID_QUERY: A query predicate must be a JSON object. (type error.SuiteScriptError, instanceof Error false)",
  "deleteMany, {}": "resolved, keys deletedCount",
  "documents left": "none",
  "find, Date value matches": [
    "date"
  ],
  "find, no query": "REJECTS: DATA_STORE_INVALID_QUERY: A query predicate must be a JSON object. (type error.SuiteScriptError, instanceof Error false)",
  "find, null value (control) matches": [
    "null"
  ],
  "find, undefined value matches": [
    "null"
  ],
  "findOne, $and, empty array": "REJECTS: DATA_STORE_INVALID_QUERY: Logical and membership operators require nonempty arrays. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $exists 1": "REJECTS: DATA_STORE_INVALID_QUERY: $exists requires true or false. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $gt boolean": "REJECTS: DATA_STORE_INVALID_QUERY: Use a number or string with ordering comparison operators. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $gt null": "REJECTS: DATA_STORE_INVALID_QUERY: Use a number or string with ordering comparison operators. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $in, 100 values": "resolved, keys document,metadata",
  "findOne, $in, 101 values": "REJECTS: DATA_STORE_INVALID_QUERY: Use no more than 100 values with each $in operator. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $in, empty array": "REJECTS: DATA_STORE_INVALID_QUERY: Logical and membership operators require nonempty arrays. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $nor": "REJECTS: DATA_STORE_INVALID_QUERY: Use $and or $or for logical query operations. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, $regex": "REJECTS: DATA_STORE_INVALID_QUERY: The field operator or direct object comparison isn’t supported. Use a supported operator or compare individual object properties. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, Date value": "resolved, keys document,metadata",
  "findOne, empty operator object": "REJECTS: DATA_STORE_INVALID_QUERY: Field operator objects must contain at least one operator. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, nested $elemMatch": "REJECTS: DATA_STORE_INVALID_QUERY: Nested $elemMatch isn’t supported. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, no query": "REJECTS: DATA_STORE_INVALID_QUERY: A query predicate must be a JSON object. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, null": "REJECTS: DATA_STORE_INVALID_QUERY: A query predicate must be a JSON object. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, object comparison": "REJECTS: DATA_STORE_INVALID_QUERY: The field operator or direct object comparison isn’t supported. Use a supported operator or compare individual object properties. (type error.SuiteScriptError, instanceof Error false)",
  "findOne, undefined value": "resolved, keys document,metadata",
  "getCollection, 64 characters": "returned object",
  "getCollection, 65 characters": "THROWS: TypeError: The collection identifier must be a string with 1 to 64 ASCII letters, digits, underscores, dots, or hyphens. (type undefined, instanceof Error true)",
  "getCollection, empty id": "THROWS: TypeError: The collection identifier must be a string with 1 to 64 ASCII letters, digits, underscores, dots, or hyphens. (type undefined, instanceof Error true)",
  "getCollection, no id": "THROWS: TypeError: The collection identifier must be a string with 1 to 64 ASCII letters, digits, underscores, dots, or hyphens. (type undefined, instanceof Error true)",
  "getCollection, number": "THROWS: TypeError: The collection identifier must be a string with 1 to 64 ASCII letters, digits, underscores, dots, or hyphens. (type undefined, instanceof Error true)",
  "getCollection, space": "THROWS: TypeError: The collection identifier must be a string with 1 to 64 ASCII letters, digits, underscores, dots, or hyphens. (type undefined, instanceof Error true)",
  "getDatastore, empty id": "THROWS: TypeError: The datastore identifier must be a string with 1 to 64 ASCII letters, digits, underscores, dots, or hyphens. (type undefined, instanceof Error true)",
  "insertMany saved the good document": false,
  "insertMany, one bad document": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Document IDs are generated automatically. Omit the top-level _id property when inserting documents. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, $ name": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Property names must be nonempty. They can’t contain dots, start with $, or use reserved property names. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, 1e-131": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Document numbers must be 0 or have an absolute value of at least 1e-130 and less than 1e126. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, 1e126": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Document numbers must be 0 or have an absolute value of at least 1e-130 and less than 1e126. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, 2,001 two-byte characters": "REJECTS: DATA_STORE_INVALID_DOCUMENT: The generated update path exceeds 4,000 bytes after UTF-8 encoding. Shorten the property name. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, 3,900-byte name": "resolved, keys insertedId,metadata",
  "insertOne, 4,001-byte name": "REJECTS: DATA_STORE_INVALID_DOCUMENT: The generated update path exceeds 4,000 bytes after UTF-8 encoding. Shorten the property name. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, NaN": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Document numbers must be finite, including numbers in nested objects and arrays. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, _id": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Document IDs are generated automatically. Omit the top-level _id property when inserting documents. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, an array": "REJECTS: java.lang.IllegalArgumentException: Arguments cannot be coerced to method parameters! (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, circular": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Data Store inputs must not contain circular references. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, constructor": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Property names must be nonempty. They can’t contain dots, start with $, or use reserved property names. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, dotted name": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Property names must be nonempty. They can’t contain dots, start with $, or use reserved property names. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, empty property name": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Property names must be nonempty. They can’t contain dots, start with $, or use reserved property names. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, function": "REJECTS: DATA_STORE_INVALID_DOCUMENT: Functions can’t be used as values in documents, queries, or updates. Replace each function with a supported value. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, nested _id": "resolved, keys insertedId,metadata",
  "insertOne, no document": "REJECTS: DATA_STORE_INVALID_DOCUMENT: A document must be a non-null object. (type error.SuiteScriptError, instanceof Error false)",
  "insertOne, null": "REJECTS: DATA_STORE_INVALID_DOCUMENT: A document must be a non-null object. (type error.SuiteScriptError, instanceof Error false)",
  "longest name accepted, in bytes": 3989,
  "updateOne, $inc by a string": "REJECTS: DATA_STORE_INVALID_UPDATE: Use a finite number as the $inc operand. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, $inc on a string": "REJECTS: UNEXPECTED_ERROR: An unexpected SuiteScript error has occurred (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, $inc, missing property": "REJECTS: DATA_STORE_INVALID_UPDATE: $inc requires an existing numeric property. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, $push": "REJECTS: DATA_STORE_INVALID_UPDATE: Only $set, $unset, and $inc are supported for updates. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, $set _id": "REJECTS: DATA_STORE_INVALID_UPDATE: The _id property can’t be updated. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, $set dotted name": "REJECTS: DATA_STORE_INVALID_UPDATE: Property names must be nonempty. They can’t contain dots, start with $, or use reserved property names. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, empty $set": "REJECTS: DATA_STORE_INVALID_UPDATE: The update and each operator operand must be JSON objects with at least one property. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, no operator": "REJECTS: DATA_STORE_INVALID_UPDATE: Only $set, $unset, and $inc are supported for updates. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, no update": "REJECTS: DATA_STORE_INVALID_UPDATE: The update and each operator operand must be JSON objects with at least one property. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, same property twice": "REJECTS: DATA_STORE_INVALID_UPDATE: Use only one update operation per property. (type error.SuiteScriptError, instanceof Error false)",
  "updateOne, {}": "REJECTS: DATA_STORE_INVALID_UPDATE: The update and each operator operand must be JSON objects with at least one property. (type error.SuiteScriptError, instanceof Error false)"
}
```

## Explanation

- `getDatastore` and `getCollection` throw a `TypeError` for an invalid id. 64 characters are accepted and 65 are not.
- The collection methods never threw: every error came as a rejected Promise. Each was a `SuiteScriptError` and not an instance of `Error`.
- Invalid documents, queries and updates gave `DATA_STORE_INVALID_DOCUMENT`, `DATA_STORE_INVALID_QUERY` and `DATA_STORE_INVALID_UPDATE`, as documented, with the two exceptions below.
- `$in` accepts 100 values and rejects 101.
- One bad document in `insertMany` rejects the call, and the good one is not saved.
- The query is required: `find`, `findOne` and `deleteMany` reject without one.
- A 3,900-byte property name is accepted. Names of 4,001 and 4,002 bytes are rejected, the second made of 2,001 two-byte characters, so the limit counts bytes. Oracle's [Document page](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/article_2201859332.html) applies the 4,000-byte limit to the path generated from the name, so the longest name is shorter: 3,989 bytes for the plain letters tested. A name with characters that need escaping was not tested.

Two results differ from Oracle's error list or are not in it:

| Call | Oracle | NetSuite 2026.2 |
| --- | --- | --- |
| `$inc` on a property that holds a boolean, an array, an object or text such as `"a"` or an ISO date | `DATA_STORE_INVALID_UPDATE` | `UNEXPECTED_ERROR` |
| `insertOne` with an array | no matching error listed | `java.lang.IllegalArgumentException` |

`$inc` does give `DATA_STORE_INVALID_UPDATE` on a missing property, null, an empty string and the numeric string `"5"`. `updateOne` and `updateMany` gave the same error in every case, and the document and its version were unchanged after each one: the valid `$set` in the same update was not applied.

A query field set directly to `undefined` is accepted and compared as null: it matched the document that holds null, and not the one without the property. `undefined` inside an operator was not tested. A `Date` is accepted too, although the typings do not allow it in a query, and matched the document that holds the same date.

## Decision

The doc comments on `$inc`, `updateOne` and `updateMany` say what the runtime does with these values, and the one on `Query` says how `undefined` is compared. The property-name limit and `DATA_STORE_TOO_MANY_PARAMETERS` on `insertOne` and `insertMany` are added from Oracle's pages; the second was not tested.
