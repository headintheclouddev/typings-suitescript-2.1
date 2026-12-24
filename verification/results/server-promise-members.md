# Module-level promise functions on the server

- **NetSuite version:** 2026.2
- **Account type:** sandbox
- **Date:** 2026-12-24 (RESTlet), 2026-12-17 (Suitelet and Scheduled script)
- **Method:** deployed RESTlet and deployed Suitelet (the suitescript-verify runner), and a Scheduled script by hand
- **Probe:** [server-promise-members](../probes/server-promise-members.js)

The typings declare a `.promise` form on 60 module-level functions. Does each exist in a SuiteScript 2.1 server script? This page is about whether the function exists; [server-promise-apis](server-promise-apis.md) covers what some of them do when called.

The probe first ran on 2026-12-17 in the biome-plugin-suitescript repository. It was copied here with only its comments changed, and the RESTlet rerun gave the same result for these 60 functions. The Suitelet and Scheduled script were not rerun. The full output of the 2026-12-17 RESTlet and Suitelet runs, and the Scheduled script's main results, are there: [RESTlet](https://github.com/nemchik/biome-plugin-suitescript/blob/423a68b0e0ce8761f6c91af9a9d7a5512a22c385/docs/verification/results/server-promise-members.md), [Suitelet](https://github.com/nemchik/biome-plugin-suitescript/blob/423a68b0e0ce8761f6c91af9a9d7a5512a22c385/docs/verification/results/server-promise-members-suitelet.md) and [Scheduled script](https://github.com/nemchik/biome-plugin-suitescript/blob/423a68b0e0ce8761f6c91af9a9d7a5512a22c385/docs/verification/results/server-promise-members-scheduled.md).

## Test

The test is the [probe](../probes/server-promise-members.js). It loads each module and reads `typeof module[name].promise` for each function in its `TYPINGS` list. The Suitelet and the Scheduled script ran the same check.

## Results

The `typings` part of the RESTlet's output. The Suitelet's is identical:

```json
{
  "N/action": {
    "execute": "function",
    "find": "function",
    "get": "function"
  },
  "N/currentRecord": {
    "get": "function"
  },
  "N/dataset": {
    "describe": "function",
    "load": "function"
  },
  "N/documentCapture": {
    "documentToStructure": "function",
    "documentToText": "function",
    "getRemainingConcurrency": "function",
    "getRemainingFreeUsage": "function"
  },
  "N/email": {
    "send": "function",
    "sendBulk": "function",
    "sendCampaignEvent": "function"
  },
  "N/http": {
    "delete": "function",
    "get": "function",
    "post": "function",
    "put": "function",
    "request": "function"
  },
  "N/https": {
    "createSecretKey": "undefined",
    "createSecureString": "undefined",
    "delete": "function",
    "get": "function",
    "post": "function",
    "put": "function",
    "request": "function",
    "requestRestlet": "function",
    "requestSuitelet": "function"
  },
  "N/llm": {
    "chat": "function",
    "chatStreamed": "function",
    "embed": "function",
    "evaluatePrompt": "function",
    "evaluatePromptStreamed": "function",
    "executePrompt": "function",
    "executePromptStreamed": "function",
    "generateText": "function",
    "generateTextStreamed": "function",
    "getRemainingFreeEmbedUsage": "function",
    "getRemainingFreeUsage": "function",
    "getRemainingUsage": "function",
    "reRank": "function"
  },
  "N/machineTranslation": {
    "translate": "function"
  },
  "N/query": {
    "delete": "function",
    "load": "function",
    "runSuiteQL": "function",
    "runSuiteQLPaged": "function"
  },
  "N/record": {
    "attach": "function",
    "copy": "function",
    "create": "function",
    "delete": "function",
    "detach": "function",
    "load": "function",
    "submitFields": "function",
    "transform": "function"
  },
  "N/search": {
    "create": "function",
    "delete": "function",
    "duplicates": "function",
    "global": "function",
    "load": "function",
    "lookupFields": "function"
  },
  "N/transaction": {
    "void": "function"
  }
}
```

## Explanation

58 of the 60 exist. The two that don't are `https.createSecretKey.promise` and `https.createSecureString.promise`: each is `undefined` in the RESTlet, the Suitelet and the Scheduled script, so calling one throws a `TypeError`.

Client scripts were not run. Oracle documents [https.createSecretKey(options)](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_4418247967.html) and [https.createSecureString(options)](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_4418247678.html) for server scripts only, and its `N/https` members table has no promise form of either.

## Decision

For [issue 495](https://github.com/headintheclouddev/typings-suitescript-2.1/issues/495): the two `.promise` declarations are removed, and listed under breaking changes. With no other member left on them, `createSecretKey` and `createSecureString` become plain function declarations.
