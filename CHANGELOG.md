# Changelog

## Unreleased

### Breaking changes

**`crypto.createHash` needs its options** (#489, @nemchik)

`crypto.createHash()` with no options throws `SSS_MISSING_REQD_ARGUMENT` on NetSuite 2026.2, so `options` is now required, as Oracle documents. Pass the algorithm, for example `crypto.createHash({ algorithm: crypto.HashAlg.SHA256 })`.

**`serverWidget` buttons need an `id`** (#497, @nemchik)

`addButton()` on a `Form` without `id` throws `SSS_MISSING_REQD_ARGUMENT` on NetSuite 2026.2, so `id` is now required in `AddButtonOptions`, as Oracle documents for `Form`, `List` and `Sublist`. Add one, for example `form.addButton({ id: 'custpage_update', label: 'Update' })`.

**`Form.addSecretKeyField` needs `restrictToScriptIds`** (#497, @nemchik)

`addSecretKeyField()` without `restrictToScriptIds` throws `SSS_MISSING_REQD_ARGUMENT` on NetSuite 2026.2, so it is now required, as Oracle documents. Pass the script ID, or a list of script IDs, that may use the key, for example `restrictToScriptIds: 'customscript_my_script'`.

### Documentation

- **N/crypto:** the doc comment on `CreateHashOptions.algorithm` names the `crypto.HashAlg` enum and no longer says "Default value is HEX", which describes an encoding, not an algorithm (#489).

## 2026.2.11

### Breaking changes (strict mode)

**`SuiteScriptError.id` can be null** (#479, @simeon-unicare)

An error made with `error.create` has an `id` of `null` on NetSuite 2026.2, so `SuiteScriptError.id` is now `string | null`. Code that passes it where a string is needed must allow for null, for example with `error.id ?? ''`. Errors that NetSuite's own modules throw have a string, which is often empty.

### New

- **Async entry points:** user event `beforeLoad`, `beforeSubmit` and `afterSubmit`, and Suitelet `onRequest`, are typed `void | Promise<void>`, as NetSuite waits for the promise each returns, verified on NetSuite 2026.2 (#478, @simeon-unicare). Client entry points keep their types, as NetSuite waits for none of them. The doc comments say how each behaves when async: client `saveRecord` and the validate entry points must stay synchronous, as NetSuite treats a returned promise as `true`.

### Fixes

- **N/error:** `SuiteScriptError` has the `type` property NetSuite gives it, typed as the literal `'error.SuiteScriptError'`, so that `e.type === 'error.SuiteScriptError'` narrows a caught value to one, as a SuiteScriptError is not an instance of `Error`. The doc comments on `stack` and `cause` say what they hold, read at runtime on NetSuite 2026.2 (#479, @simeon-unicare).
- **N/cache:** a `GetOptions.loader` can return any value, not only a string, as NetSuite runs `JSON.stringify()` on a value that isn't a string (#480, @tim88435).

### Documentation

- **N/record, N/email, N/search:** the promise forms that Oracle documents as client-only, such as `record.load.promise` and `PagedData.fetch.promise`, say that they also work in server scripts and whether they run asynchronously there, verified on NetSuite 2026.2 (#477, @simeon-unicare).

## 2026.2.10

### Breaking changes (strict mode)

**Four enum members that NetSuite doesn't have are removed** (#475, @simeon-unicare)

`search.Type.EMPLOYEE_CHANGE_TYPE`, `search.Type.FIN_RPT_AGGREGATE_F_R`, `serverWidget.FieldType.PASSPORT` and `format.Timezone.ASIA_MAGADAN` aren't present at runtime on NetSuite 2026.2, so code that used them passed `undefined` to NetSuite. Only `EMPLOYEE_CHANGE_TYPE` is in Oracle's documentation; for employee change request types, use `search.Type.EMPLOYEE_CHANGE_REQUEST_TYPE`.

### New

- **N/dataStore:** Typings for the new module in NetSuite 2026.2, which stores application data as JSON documents in collections, without custom records. It covers `dataStore.getDatastore()`, `dataStore.getCollection()`, the `Datastore`, `Collection` and `Cursor` objects, and the result objects. Collections are generic, so `dataStore.getCollection<Checkpoint>('checkpoints')` types the documents that `find()` and `findOne()` return, and the documents and updates you pass in. A cursor works with `for await...of`. Queries accept the field operators NetSuite supports (`$eq`, `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$exists` and `$elemMatch`) and `$and` and `$or`, and updates accept `$set`, `$unset` and `$inc`, so an unsupported operator such as `$nin` doesn't compile.
- **Enum values:** `search.Type`, `serverWidget.FieldType` and `format.Timezone` now have the string values NetSuite uses, read at runtime on NetSuite 2026.2, completing #468 (#475, @simeon-unicare). `search.Type` values are mostly lower case (`search.Type.SALES_ORDER` is `'salesorder'`, but `search.Type.SYSTEM_NOTE` is `'SystemNote'`), and `format.Timezone` values are Olson names (`format.Timezone.AUSTRALIA_PERTH` is `'Australia/Perth'`).

### Fixes

- **N/query:** `ResultSet.asMappedResults()` and `Result.asMap()` now infer their row type from the variable they're assigned to, so `const rows: { id: number }[] = resultSet.asMappedResults()` compiles without a cast. Each pair of overloads is now one generic signature that defaults to `QueryResultMap`, so `asMappedResults<{ id: number }>()`, casts and code that names no type work as before (#307).
- **N/query:** `query.DateId` is now a plain `enum` instead of a `const enum`, so it can be used with `isolatedModules`, which per-file transpilers such as SWC, Babel and esbuild need (it gave `TS2748: Cannot access ambient const enums when 'isolatedModules' is enabled`). Its values are unchanged and were read at runtime on NetSuite 2026.2. tsc now emits `query.DateId.DAYS_AGO` instead of inlining `"dago"`, which works the same at runtime (#474).

## 2026.2.9

### Breaking changes (strict mode)

**A client record's `id` can be an empty string** (#467, @simeon-unicare)

In the browser, a client script's current record has an `id` of `''` while it's being created or copied, not `null`. `ClientCurrentRecord.id` is now `number | '' | null`, while `Record.id` stays `number | null`. Code that tests `id === null` to spot a new record treats a new client record as saved, and the compiler now flags it:

```typescript
const recordId = context.currentRecord.id;
if (recordId) {
  // Saved record: recordId is a number here
}
```

**`Script.getParameter()` can return `null` or `undefined`** (#470, @tim88435)

Oracle documents the return type as `number | Date | string | boolean | null | undefined`, such as for a parameter that isn't set on the deployment. Casts like `getParameter({ name: 'custscript_folder' }) as number` still compile. Calling a method directly on the result, such as `.toString()`, now needs a check.

### New

- **Enum values:** 674 members of 64 enums now have the string values NetSuite uses, read at runtime on NetSuite 2026.2, so hovers and template literal types such as `` `${file.Encoding}` `` show the real strings, and a member can be passed where a `string` is expected (#468, @simeon-unicare). Many values aren't their keys: `config.Type.FEATURES` is `'companyfeatures'`, and `query.PeriodCode.LAST_FISCAL_YEAR` is `'LFY'`. The modules are cache, certificateControl, compress, config, crypto, crypto/certificate, documentCapture, encode, file, format/i18n, http, pgp, query, recordContext, render, runtime, search, sftp, ui/serverWidget, url, workbook and xml. Only code that treats a member as a number stops compiling.

### Documentation

- `@throws`, `@governance` and `@since` tags for N/task (#447, @nemchik).
- **N/search:** `Search.columns` explains that reading it returns `search.Column` objects, even for columns assigned as strings, and is null for a search created without columns (#238).
- `isNew` on a record is false in a user event's beforeLoad for a copy and in beforeSubmit for a create, so the doc comment suggests testing `id` instead (#467, @simeon-unicare).

## 2026.2.8

### Breaking changes (strict mode)

**Record value and text getters can return `undefined`** (#460, @sjbartley)

`getValue()`, `getText()`, `getSublistValue()`, `getSublistText()`, `getCurrentSublistValue()` and `getCurrentSublistText()` now include `undefined` in their return types. NetSuite returns `undefined` when the record doesn't have the field. This happens for a field the form doesn't include, a custom field that isn't applied to every record type, or a field like `createdfrom` that only exists in some states.

Casts and conversions still compile, such as `rec.getValue('amount') as number` or `Number(rec.getValue('total'))`. Passing a result straight into another API now needs a check:

```typescript
// Before: compiled, but could pass undefined at runtime
rec.setValue({ fieldId: 'memo', value: other.getValue('memo') });

// After: decide what a missing field should mean
rec.setValue({ fieldId: 'memo', value: other.getValue('memo') ?? null });

const createdFrom = rec.getValue('createdfrom');
if (createdFrom !== undefined) {
  record.load({ type: record.Type.SALES_ORDER, id: createdFrom as number });
}
```

### New

- **N/task:** task objects have a read-only `id`, status objects have a read-only `taskId`, and `QueryTask` and `DocumentCaptureTask` have read-only `inboundDependencies` (#401, @nemchik).
- **N/search:** `Result.getValue()` and `Result.getText()` accept an options object, such as `getValue({ name: 'amount', join: 'customer' })` (#463, @nemchik).
- **N/email:** `recipients`, `cc` and `bcc` accept arrays that mix internal IDs and email addresses (#462, @nemchik).
- **N/query:** `query.create()` accepts plain column and condition objects, including formula columns and conditions, not just ones made with `createColumn()` and `createCondition()` (#464, @nemchik).
- **N/commerce/recordView:** `viewItems()` and `viewWebsite()` now take their options and have return types based on runtime testing (#385, @nemchik). `viewItems()` returns an object keyed by item ID, and `viewWebsite()` returns a single object of field values. `viewItems()` requires `fields` as an array, because a single string throws `SSS_INVALID_TYPE_ARG`.

### Fixes

- **N/query:** `query.Type.O_AUTH2_CLIENT_CREDENTIALS` now has its runtime value, `'oauth2clientcredentials'` (#465, @sjbartley).

### Documentation

- `@throws`, `@governance` and `@since` tags for N/dataset, N/query and N/runtime (#415, #437, #442, @nemchik).

---

## 2026.2.7

### New

- **Event Subscriber script type:** `EntryPoints.EventSubscriber.handle` and `handleContext`, for the new SuiteScript 2.1 script type in the October 2026 release. The context provides `context.recordType` and `payload.recordId`.
- **N/llm:** `llm.reRank()`, `llm.reRank.promise()`, the `ReRankResponse` and `DocumentRank` objects, and the `ReRankModelFamily` enum.
- **N/runtime:** `isNextActive()`, `Script.apiVersion`, and the `OCRPLUGIN` and `RECORDACTION` context types (#400, @nemchik).
- **N/runtime:** 13 more feature IDs for `isFeatureInEffect()`, including `MULTIBOOK` and `FULLMULTIBOOK` (#461, @xjannavratil). The `feature` option also accepts any string now, because Oracle's feature list is incomplete. Editors still suggest the known IDs.
- **N/query:** 146 missing `query.Type` values (#395), plus `listTables()`, the `metaDataProvider` option for SuiteQL, and the `caseSensitive` and `label` options (#396, @nemchik).
- **N/search:** 30 missing `search.Type` values (#397, @nemchik).
- **N/workbook:** missing create functions, enum values and members (#398, @nemchik).
- **N/dataset:** `createTranslation()`, `describe()`, `listPaged()`, `load.promise()` and `Condition.caseSensitive` (#399, @nemchik).
- **N/task:** `fileId` on search, query and SuiteQL tasks accepts a string ID, such as a loaded file's `id`.

### Fixes

- **N/task:** `TaskType.SUITE_QL` has its runtime value, `'SUITEQL'`. The `DedupeEntityType`, `DedupeMode` and `MasterSelectionMode` enums now have string values, so Oracle's examples compile, such as assigning `task.DedupeEntityType.CUSTOMER` to a dedupe task (#391, @sjbartley). Code that compared these dedupe enums to numbers will need updating.

### Deprecations

- `@deprecated` tags for members Oracle no longer supports or documents (#402, @nemchik). These include N/sso, the `external` option on `https.requestSuitelet()`, and the old N/workbook sort and measure functions.

### Documentation

- `@throws`, `@governance` and `@since` tags across about 50 modules (#403 to #459, @nemchik).

---

## 2026.2.6

### Breaking changes (strict mode)

**Sublist, field and column getters can return `null`** (#393, @sjbartley)

`getSublist()`, `getSublistField()`, `getCurrentSublistField()` and `Sublist.getColumn()` now return `null` when the item doesn't exist, such as a custom column missing from one form. `getField()` already did. Add a check before using the result:

```typescript
const field = rec.getSublistField({ sublistId: 'item', fieldId: 'custcol_example', line: 0 });
if (field) field.isDisabled = true;
```

**Loaded and copied files have a string ID** (#394, @sjbartley)

`file.load()` and `file.copy()` return a `FileCabinetFile`, whose `id` is a string, such as `'16027508'`. That's what NetSuite returns at runtime. A file from `file.create()` has a `null` `id` and `url`, even after `save()`, which returns the new ID without updating the object. `description` can also be `null`, and `fileType` can be a type that `file.Type` doesn't list.

Code that treats a loaded file's `id` as a number needs updating. That includes `loaded.id == 123`. Note that `file.copy()` itself rejects a string ID, so convert it with `Number(loaded.id)`.

**Other signature changes**

- **N/redirect:** the `toSearchResult()` option is `search`, not `Search`, as Oracle documents (#383, @nemchik).
- **N/record:** `getMatrixSublistField()` requires `column`, as Oracle documents (#390, @sjbartley).

### New

- **N/render:** the `inCustLocale` option for `bom()`, `packingSlip()` and `pickingTicket()` (#382, @nemchik).
- **N/record and N/search:** record setters and `search.createFilter()` accept readonly arrays (#392, @sjbartley).

### Fixes

- **N/query:** `query.delete()` can now be called. It takes a string script ID and returns void (#388, @nemchik).
- **N/action:** `executeBulk()`'s `params` is an array. `params`, `condition` and `paramCallback` are optional, and `recordId` accepts a number or string (#384, @nemchik).
- **N/documentCapture:** `documentToText.promise()` takes the same options as `documentToText()` (#386, @nemchik).
- **N/https:** the doc comments on `SecureString.appendString()` and `appendSecureString()` were swapped (#387, @nemchik).
