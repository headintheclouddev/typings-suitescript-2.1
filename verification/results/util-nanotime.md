# util.nanoTime

- **NetSuite version:** 2026.2
- **Account type:** sandbox
- **Date:** 2026-12-15
- **Method:** deployed RESTlet (the suitescript-verify runner, SuiteScript 2.1), and the script debugger by hand (SuiteScript 2.0)
- **Probe:** [util-nanotime](../probes/util-nanotime.js)

`N/util.d.ts` declares `util.nanoTime(): number`, but Oracle has no help page for it and leaves it out of the `N/util` members table. Does it work, and does the SuiteScript version matter?

## Test

The deployed probe, under SuiteScript 2.1:

```js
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
```

The same checks in the script debugger, with API Version set to 2.0:

```js
require(['N/util'], function (util) {
  var r = {};
  function t(k, f) { try { r[k] = f(); } catch (e) { r[k] = 'THROWS: ' + e.name + ': ' + e.message; } }
  t('typeof util.nanoTime', function () { return typeof util.nanoTime; });
  t('typeof util.nanoTime()', function () { return typeof util.nanoTime(); });
  log.debug('nanoTime 2.0', JSON.stringify(r));
});
```

## Results

Deployed RESTlet, SuiteScript 2.1:

```json
{
  "typeof util.nanoTime": "function",
  "typeof util.nanoTime()": "THROWS: TypeError: Cannot read property 'nsNanoTime' of undefined"
}
```

Script debugger, SuiteScript 2.0:

```json
{"typeof util.nanoTime":"function","typeof util.nanoTime()":"number"}
```

An earlier sandbox run on 2026.2 ([biome-plugin-suitescript, util-nanotime](https://github.com/nemchik/biome-plugin-suitescript/blob/main/docs/verification/results/util-nanotime.md), 2026-11-05) used the global `util` rather than `N/util`. In SuiteScript 2.1 server scripts, both a deployed RESTlet and the script debugger, it found the same `TypeError`. In the browser console (client), `util.nanoTime` was `undefined`.

## Explanation

| Where | `typeof util.nanoTime` | `util.nanoTime()` |
| --- | --- | --- |
| Server, SuiteScript 2.1 (deployed RESTlet, and the debugger in the earlier run) | `function` | throws `TypeError` |
| Server, SuiteScript 2.0 (script debugger) | `function` | returns a number |
| Client (browser console, earlier run) | `undefined` | not a function |

Under SuiteScript 2.1 the function exists but cannot be called. The error suggests it reads an internal `nsNanoTime` object that the 2.1 server runtime does not provide (an inference from the message only). Under SuiteScript 2.0, in the script debugger, it returns a number. In the browser console it does not exist; a client script that loads `N/util` was not tested.

Not tested: a deployed SuiteScript 2.0 script (only the debugger), and whether the 2.0 value counts nanoseconds or only increases.

## Decision

For [issue 483](https://github.com/headintheclouddev/typings-suitescript-2.1/issues/483): keep `nanoTime` in the typings, marked `@deprecated`, since it works under SuiteScript 2.0. The note says it is undocumented, throws under SuiteScript 2.1, returned a number under 2.0 in the script debugger, and is undefined in the browser console.
