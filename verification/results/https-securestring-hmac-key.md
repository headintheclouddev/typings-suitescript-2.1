# SecureString.hmac key and keyEncoding

- **NetSuite version:** 2026.2
- **Account type:** sandbox
- **Date:** 2026-12-16
- **Method:** deployed RESTlet (the suitescript-verify runner, SuiteScript 2.1)
- **Probes:** in the biome-plugin-suitescript repository, [https-securestring-hash](https://github.com/nemchik/biome-plugin-suitescript/blob/7931746d096f2a617ec7968f6bcf12109e4cb663/verification/probes/https-securestring-hash.js) (no real secret) and [crypto-api-secret](https://github.com/nemchik/biome-plugin-suitescript/blob/7931746d096f2a617ec7968f6bcf12109e4cb663/verification/probes/crypto-api-secret.js) (a throwaway API secret)

Oracle's [SecureString.hmac(options)](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_459579406737.html) takes a `crypto.SecretKey` or an `https.SecureString` as `options.key`. Does a `SecureString` key work, and does it need anything else?

## Test

Both probes also cover other questions, so this page has only their `SecureString.hmac` cases. This is that part of https-securestring-hash. `steps` returns an error as text with the step it was thrown at, and `shape` returns only the type and length of a value:

```js
// SecureString.hmac: algorithm first, or key first? No key here is real.
const sampleGuid = "284CFB2D225B1D76FB94D150207E49DF";
const keys = {
  "a SecretKey from Oracle's sample GUID": () =>
    https.createSecretKey({ guid: sampleGuid }),
  "a SecureString key": () =>
    https.createSecureString({ input: "probe-key" }),
  "a string key": () => "probe-string-key",
  "no key": () => undefined,
};
// A SecureString key needs `keyEncoding`: without it hmac threw
// SSS_MISSING_REQD_ARGUMENT options.keyEncoding at 2026.2 (#228). Oracle's
// page and the type definitions do not name the option.
const hmac = (algorithm, makeKey, extra = {}) =>
  steps((at) => {
    at.step = "createSecureString";
    const s = https.createSecureString({ input: "probe" });
    at.step = "key";
    const key = makeKey();
    at.step = "hmac";
    return shape(
      s.hmac(
        key === undefined
          ? { algorithm, ...extra }
          : { algorithm, key, ...extra },
      ),
    );
  });
const keyEncoding = { keyEncoding: https.Encoding.UTF_8 };
for (const name of ["MD5", "SHA1", "SHA256"]) {
  for (const [keyName, makeKey] of Object.entries(keys)) {
    t(
      `hmac with the string '${name}' and ${keyName}`,
      hmac(
        name,
        makeKey,
        keyName === "a SecureString key" ? keyEncoding : {},
      ),
    );
  }
}
t(
  "hmac with the string 'SHA256' and a SecureString key, no keyEncoding",
  hmac("SHA256", keys["a SecureString key"]),
);
```

crypto-api-secret makes the same `hmac` calls with keys made from a real API secret, and adds `keyEncoding: https.Encoding.HEX`.

## Results

Only the SHA256 cases are shown. The full output is in the original results pages: [https-securestring-hash](https://github.com/nemchik/biome-plugin-suitescript/blob/7931746d096f2a617ec7968f6bcf12109e4cb663/docs/verification/results/https-securestring-hash.md) and [crypto-api-secret](https://github.com/nemchik/biome-plugin-suitescript/blob/7931746d096f2a617ec7968f6bcf12109e4cb663/docs/verification/results/crypto-api-secret.md).

https-securestring-hash:

```json
{
  "hmac with the string 'SHA256' and a SecretKey from Oracle's sample GUID": "THROWS at hmac: AN_ERROR_OCCURRED_WHILE_DECRYPT_PASSWORDGUID: An error occurred while decrypting a credential.",
  "hmac with the string 'SHA256' and a SecureString key": "returned object, String() length 18",
  "hmac with the string 'SHA256' and a SecureString key, no keyEncoding": "THROWS at hmac: SSS_MISSING_REQD_ARGUMENT: https.SecureString.hmac: Missing a required argument: options.keyEncoding",
  "hmac with the string 'SHA256' and a string key": "THROWS at hmac: SSS_INVALID_TYPE_ARG: You have entered an invalid type argument: options.key",
  "hmac with the string 'SHA256' and no key": "THROWS at hmac: SSS_MISSING_REQD_ARGUMENT: https.SecureString.hmac: Missing a required argument: options.key"
}
```

crypto-api-secret:

```json
{
  "hmac with the string 'SHA256' and a SecureString of the secret": "returned object, String() length 18",
  "hmac with the string 'SHA256' and a SecureString of the secret, keyEncoding HEX": "returned object, String() length 18",
  "hmac with the string 'SHA256' and a SecureString of the secret, no keyEncoding": "THROWS at hmac: SSS_MISSING_REQD_ARGUMENT: https.SecureString.hmac: Missing a required argument: options.keyEncoding",
  "hmac with the string 'SHA256' and crypto.createSecretKey with the secret": "returned object, String() length 18",
  "hmac with the string 'SHA256' and https.createSecretKey with the secret": "returned object, String() length 18"
}
```

## Explanation

| `key` | `keyEncoding` | `hmac` |
| --- | --- | --- |
| `SecretKey` from a real API secret | none | returns an object |
| `SecureString` | `UTF_8` or `HEX` | returns an object |
| `SecureString` | none | throws `SSS_MISSING_REQD_ARGUMENT` for `options.keyEncoding` |
| string | none | throws `SSS_INVALID_TYPE_ARG` for `options.key` |

A `SecureString` key works, as Oracle documents, but only with `keyEncoding`, which Oracle's page doesn't mention. The `SecretKey` from Oracle's sample GUID throws because that GUID isn't a real credential.

Not tested: whether the hash is correct, since a script can't read a `SecureString`'s value, and `keyEncoding` values other than `UTF_8` and `HEX`.

## Decision

For [issue 485](https://github.com/headintheclouddev/typings-suitescript-2.1/issues/485): `key` in `HmacOptions` also accepts a `SecureString`, and `keyEncoding` is required with it, so the call that throws doesn't compile. A `SecretKey` key compiles as before.
