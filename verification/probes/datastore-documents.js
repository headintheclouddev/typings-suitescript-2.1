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
