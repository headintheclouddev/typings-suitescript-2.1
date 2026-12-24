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
