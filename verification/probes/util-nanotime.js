/**
 * Does `util.nanoTime` work in a deployed server script that loads `N/util`?
 * The typings declare it, Oracle has no help page for it, and an earlier sandbox
 * run (the global `util`, SuiteScript 2.1) found it throws on the server and is
 * missing on the client.
 *
 * Supports issue #483. This runs under SuiteScript 2.1; the 2.0 check is a hand
 * run in the script debugger, recorded in its results page.
 *
 * @NApiVersion 2.1
 * @scriptType Restlet
 */
define(["N/util"], (util) => ({
  run() {
    const result = {};
    const t = (key, fn) => {
      try {
        result[key] = fn();
      } catch (e) {
        result[key] = `THROWS: ${e.name}: ${e.message}`;
      }
    };
    t("typeof util.nanoTime", () => typeof util.nanoTime);
    t("typeof util.nanoTime()", () => typeof util.nanoTime());
    return result;
  },
}));
