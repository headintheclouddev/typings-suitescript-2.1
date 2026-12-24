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
