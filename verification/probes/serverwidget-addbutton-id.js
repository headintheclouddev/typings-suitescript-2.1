/**
 * Do `List.addButton` and `Sublist.addButton` need `id`, as Oracle documents and
 * as `Form.addButton` does (serverwidget-options)? The three share
 * `AddButtonOptions` in the typings. The page is built and never written.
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
        result[key] = typeof fn();
      } catch (e) {
        result[key] = `THROWS: ${e.name}: ${e.message}`;
      }
    };
    const form = ui.createForm({ title: "probe" });
    const targets = { Form: form, List: ui.createList({ title: "probe" }) };
    for (const type of ["INLINEEDITOR", "LIST"]) {
      targets[`Sublist ${type}`] = form.addSublist({
        id: `custpage_${type.toLowerCase()}`,
        label: "probe",
        type: ui.SublistType[type],
      });
    }
    for (const [name, target] of Object.entries(targets)) {
      t(`${name}.addButton with id`, () =>
        target.addButton({ id: "custpage_a", label: "A" }),
      );
      t(`${name}.addButton without id`, () => target.addButton({ label: "B" }));
    }
    return result;
  },
}));
