# serverWidget required options and FieldType.DATETIME

- **NetSuite version:** 2026.2
- **Account type:** sandbox
- **Date:** 2026-12-24 (probes), 2026-12-16 (user event script)
- **Method:** deployed Suitelet (the suitescript-verify runner's Suitelet host), and a user event script by hand
- **Probes:** [serverwidget-options](../probes/serverwidget-options.js) and [serverwidget-addbutton-id](../probes/serverwidget-addbutton-id.js)

Oracle documents `id` as required for `addButton` ([Form](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_4337761696.html), [List](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_4340555101.html), [Sublist](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_453578124999.html)) and `restrictToScriptIds` as required for [Form.addSecretKeyField](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_4550325064.html). The typings had both as optional. Does NetSuite need them? And does `FieldType.DATETIME`, which the typings leave out, exist and work?

The first probe also ran on 2026-12-16 in the [biome-plugin-suitescript](https://github.com/nemchik/biome-plugin-suitescript/blob/423a68b0e0ce8761f6c91af9a9d7a5512a22c385/docs/verification/results/serverwidget-options.md) repository. It was copied here with only its comments changed, and the rerun gave the same output. The user event script was not rerun.

## Test

The probe, as a Suitelet under SuiteScript 2.1:

```js
/**
 * Does `serverWidget` need `addButton`'s `id` and `addSecretKeyField`'s
 * `restrictToScriptIds`, as Oracle documents, and does `FieldType.DATETIME`,
 * which the typings leave out, exist and work? The form is built and never
 * written. The other cases are controls.
 *
 * Supports issue #494.
 *
 * @NApiVersion 2.1
 * @scriptType Suitelet
 */
define(["N/ui/serverWidget"], (ui) => ({
  run() {
    const result = {};
    const t = (key, fn) => {
      try {
        result[key] = fn();
      } catch (e) {
        result[key] = `THROWS: ${e.name}: ${e.message}`;
      }
    };
    // Which SuiteScript engine ran this.
    t("engine", () => ({
      graal: typeof Graal,
      guess:
        typeof Object.prototype.toSource === "function"
          ? "2.0"
          : typeof Promise === "function"
            ? "2.1"
            : "unknown",
      promise: typeof Promise,
      toSource: typeof Object.prototype.toSource,
    }));
    const form = ui.createForm({ title: "probe" });

    // Options Oracle documents as required.
    t("addButton with id", () =>
      Boolean(
        form.addButton({ functionName: "f", id: "custpage_b1", label: "B1" }),
      ),
    );
    t("addButton without id", () =>
      Boolean(form.addButton({ functionName: "f", label: "B2" })),
    );
    t("addSecretKeyField with restrictToScriptIds", () =>
      Boolean(
        form.addSecretKeyField({
          id: "custpage_s1",
          label: "S1",
          restrictToScriptIds: ["customscript_probe"],
        }),
      ),
    );
    t("addSecretKeyField without restrictToScriptIds", () =>
      Boolean(form.addSecretKeyField({ id: "custpage_s2", label: "S2" })),
    );

    // FieldType.DATETIME, which the typings leave out.
    t("typeof FieldType.DATETIME", () => typeof ui.FieldType.DATETIME);
    t("FieldType.DATETIMETZ", () => ui.FieldType.DATETIMETZ);
    t("FieldType keys", () => Object.keys(ui.FieldType).sort());
    // The member itself, not the string 'datetime': if it exists,
    // what it holds and what addField and addColumn do with it.
    t("FieldType.DATETIME", () => ({
      typeof: typeof ui.FieldType.DATETIME,
      value: String(ui.FieldType.DATETIME),
    }));
    t("addField FieldType.DATETIME", () =>
      Boolean(
        form.addField({
          id: "custpage_dt_member",
          label: "x",
          type: ui.FieldType.DATETIME,
        }),
      ),
    );
    t("addField type 'datetime'", () =>
      Boolean(
        form.addField({ id: "custpage_d1", label: "D1", type: "datetime" }),
      ),
    );
    t("addField FieldType.DATETIMETZ", () =>
      Boolean(
        form.addField({
          id: "custpage_d2",
          label: "D2",
          type: ui.FieldType.DATETIMETZ,
        }),
      ),
    );
    t("Sublist.addField CHECKBOX", () =>
      Boolean(
        form
          .addSublist({
            id: "custpage_l1",
            label: "L",
            type: ui.SublistType.LIST,
          })
          .addField({
            id: "custpage_c1",
            label: "C",
            type: ui.FieldType.CHECKBOX,
          }),
      ),
    );

    // List.addColumn: Oracle says CHECKBOX, DATETIME, DATETIMETZ, FILE, HELP,
    // INLINEHTML, LABEL, MULTISELECT, SELECT and RADIO are not supported.
    const list = ui.createList({ title: "probe list" });
    t("List.addColumn TEXT (control)", () =>
      Boolean(
        list.addColumn({
          id: "custpage_t",
          label: "T",
          type: ui.FieldType.TEXT,
        }),
      ),
    );
    t("List.addColumn CHECKBOX", () =>
      Boolean(
        list.addColumn({
          id: "custpage_cb",
          label: "CB",
          type: ui.FieldType.CHECKBOX,
        }),
      ),
    );
    t("List.addColumn DATETIMETZ", () =>
      Boolean(
        list.addColumn({
          id: "custpage_dt",
          label: "DT",
          type: ui.FieldType.DATETIMETZ,
        }),
      ),
    );
    t("List.addColumn 'datetime'", () =>
      Boolean(
        list.addColumn({ id: "custpage_d", label: "D", type: "datetime" }),
      ),
    );
    t("List.addColumn FieldType.DATETIME", () =>
      Boolean(
        list.addColumn({
          id: "custpage_dt_member",
          label: "x",
          type: ui.FieldType.DATETIME,
        }),
      ),
    );
    t("List.addColumn SELECT", () =>
      Boolean(
        list.addColumn({
          id: "custpage_sel",
          label: "S",
          type: ui.FieldType.SELECT,
        }),
      ),
    );

    // Control: ids without the custpage prefix on a standalone form.
    t("createForm: addField id without custpage", () =>
      Boolean(
        form.addField({
          id: "probe_plain",
          label: "P",
          type: ui.FieldType.TEXT,
        }),
      ),
    );
    t("createForm: addButton id without custpage", () =>
      Boolean(
        form.addButton({ functionName: "f", id: "probe_btn", label: "P" }),
      ),
    );
    return result;
  },
}));
```

The second probe, [serverwidget-addbutton-id](../probes/serverwidget-addbutton-id.js), calls `addButton` with and without `id` on a `Form`, a `List` and two types of `Sublist`.

The `addButton` check on a user event form, run by hand in create, view and edit on a disposable custom record type:

```js
/**
 * q5: form.addButton without an id, in create, edit and view.
 *
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(["N/log", "N/ui/serverWidget"], (log, serverWidget) => {
    const attempt = (fn) => {
        try {
            const value = fn();
            return {
                ok: true,
                value: value === undefined ? "undefined" : String(value),
            };
        } catch (e) {
            return {
                ok: false,
                name: e.name,
                message: e.message,
                type: e.type,
            };
        }
    };
    const beforeLoad = (context) => {
        const form = context.form;
        const result = { mode: context.type };
        result.noId = attempt(() => {
            const button = form.addButton({ label: "B", functionName: "f" });
            return button
                ? JSON.stringify({ id: button.id, label: button.label })
                : button;
        });
        result.withId = attempt(() => {
            const button = form.addButton({
                id: "custpage_b",
                label: "B2",
                functionName: "f",
            });
            return button
                ? JSON.stringify({ id: button.id, label: button.label })
                : button;
        });
        log.debug("q5 addButton", JSON.stringify(result));
        try {
            const field = form.addField({
                id: "custpage_q5_result",
                label: "q5 result",
                type: serverWidget.FieldType.INLINEHTML,
            });
            field.defaultValue =
                '<pre id="q5result">' +
                JSON.stringify(result).replace(/</g, "&lt;") +
                "</pre>";
        } catch (e) {
            log.error("q5 result field", e.name + ": " + e.message);
        }
    };
    return { beforeLoad };
});
```

## Results

Probe:

```json
{
  "FieldType keys": [
    "CHECKBOX",
    "CURRENCY",
    "DATE",
    "DATETIME",
    "DATETIMETZ",
    "EMAIL",
    "FILE",
    "FLOAT",
    "HELP",
    "IMAGE",
    "INLINEHTML",
    "INTEGER",
    "LABEL",
    "LONGTEXT",
    "MULTISELECT",
    "PASSWORD",
    "PERCENT",
    "PHONE",
    "RADIO",
    "RICHTEXT",
    "SELECT",
    "TEXT",
    "TEXTAREA",
    "TIMEOFDAY",
    "URL"
  ],
  "FieldType.DATETIME": {
    "typeof": "string",
    "value": "DATETIME"
  },
  "FieldType.DATETIMETZ": "DATETIMETZ",
  "List.addColumn 'datetime'": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: datetime",
  "List.addColumn CHECKBOX": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: CHECKBOX",
  "List.addColumn DATETIMETZ": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: DATETIMETZ",
  "List.addColumn FieldType.DATETIME": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: DATETIME",
  "List.addColumn SELECT": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: SELECT",
  "List.addColumn TEXT (control)": true,
  "Sublist.addField CHECKBOX": true,
  "addButton with id": true,
  "addButton without id": "THROWS: SSS_MISSING_REQD_ARGUMENT: Form.addButton: Missing a required argument: id",
  "addField FieldType.DATETIME": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: DATETIME",
  "addField FieldType.DATETIMETZ": true,
  "addField type 'datetime'": "THROWS: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: datetime",
  "addSecretKeyField with restrictToScriptIds": true,
  "addSecretKeyField without restrictToScriptIds": "THROWS: SSS_MISSING_REQD_ARGUMENT: Form.addSecretKeyField: Missing a required argument: options.restrictToScriptIds",
  "createForm: addButton id without custpage": true,
  "createForm: addField id without custpage": true,
  "engine": {
    "graal": "undefined",
    "guess": "2.1",
    "promise": "function",
    "toSource": "undefined"
  },
  "typeof FieldType.DATETIME": "string"
}
```

The second probe:

```json
{
  "Form.addButton with id": "object",
  "Form.addButton without id": "THROWS: SSS_MISSING_REQD_ARGUMENT: Form.addButton: Missing a required argument: id",
  "List.addButton with id": "object",
  "List.addButton without id": "THROWS: SSS_MISSING_REQD_ARGUMENT: List.addButton: Missing a required argument: options.id",
  "Sublist INLINEEDITOR.addButton with id": "object",
  "Sublist INLINEEDITOR.addButton without id": "THROWS: SSS_MISSING_REQD_ARGUMENT: Sublist.addButton: Missing a required argument: id",
  "Sublist LIST.addButton with id": "object",
  "Sublist LIST.addButton without id": "THROWS: SSS_MISSING_REQD_ARGUMENT: Sublist.addButton: Missing a required argument: id"
}
```

User event form in create. View and edit gave the same result:

```json
{
  "mode": "create",
  "noId": {
    "ok": false,
    "name": "SSS_MISSING_REQD_ARGUMENT",
    "message": "Form.addButton: Missing a required argument: id",
    "type": "error.SuiteScriptError"
  },
  "withId": {
    "ok": true,
    "value": "{\"label\":\"B2\"}"
  }
}
```

## Explanation

| Call | Result |
| --- | --- |
| `Form.addButton` without `id`, on a `createForm` form or a user event form | throws `SSS_MISSING_REQD_ARGUMENT` for `id` |
| `List.addButton` without `id` | throws `SSS_MISSING_REQD_ARGUMENT` for `options.id` |
| `Sublist.addButton` without `id`, on a `LIST` or `INLINEEDITOR` sublist | throws `SSS_MISSING_REQD_ARGUMENT` for `id` |
| `Form.addSecretKeyField` without `restrictToScriptIds` | throws `SSS_MISSING_REQD_ARGUMENT` for `options.restrictToScriptIds` |
| `Form.addField` or `List.addColumn` with `FieldType.DATETIME` | throws `SSS_INVALID_TYPE_ARG` |
| `Form.addField` with `FieldType.DATETIMETZ` | works |

With `id` and `restrictToScriptIds`, these calls work. `FieldType.DATETIME` exists, with the value `"DATETIME"`, but both methods tried with it reject it.

## Decision

For [issue 494](https://github.com/headintheclouddev/typings-suitescript-2.1/issues/494): `AddButtonOptions.id` and `AddSecretKeyFieldOptions.restrictToScriptIds` become required, and are listed under breaking changes. `FieldType.DATETIME` stays out of the typings, the same call as `HashAlg.MD5` in [crypto-hashalg](crypto-hashalg.md), and a doc comment on the enum says why.
