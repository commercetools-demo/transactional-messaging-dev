# Phase 6: migration, documentation and release

**Branch:** `docs/rules-release` · **Depends on:** phase 5 · **Size:** 2–3 days

## Goal

Existing deployments upgrade without changing behaviour, merchants have documentation for rules, and version
3.0.0 is tested end to end on a development Project before anything is synced to the public repository.

## Step 1: upgrade path (verify, do not assume)

On a development Project that runs **2.0.x** with mappings and templates:

1. Deploy the dev version (Step 5). Check:
   - [ ] `transactional-messaging-settings/listening` was created with the 2.x message types.
   - [ ] The Subscription's messages are unchanged.
   - [ ] No `routing` object exists, so the connector is in mappings mode.
   - [ ] Placing an order sends exactly what 2.x sent.
2. In the Merchant Center, **Convert mappings to rules**. Place an order and trigger a shipment state change.
   - [ ] The same notifications are sent.
3. **Switch back to mappings** and repeat. Then switch to rules again.

Write the results into the pull request.

## Step 2: documentation

| File | Change |
|---|---|
| `docs/rules.md` (new) | What a rule is; first match per channel; the field catalog (generate the table from `FIELDS` with a small script so it cannot drift); the operators and the "missing value" table from phase 1; SMS consent is always checked; five worked examples (below); troubleshooting by skip reason (`no-rule`, `template-not-for-message`, `no-recipient`, `no-consent`) |
| `docs/templates.md` | Data profiles, the two generic profiles, which templates a rule can use |
| `docs/operations.md` | New log lines (`Rules evaluated`), new skip reasons, how to read which rule matched |
| `docs/deployment.md` | The Merchant Center application's new scopes; the settings Custom Objects; listening is managed in the Merchant Center after the first deploy |
| `docs/upgrading.md` | "From 2.0.x": nothing changes on deploy; how to convert; how to switch back |
| `README.md` | "What it sends" now says "by default"; add a Rules row to the documentation table; update the Mermaid chart (Rules, Listening, settings) |
| `FEATURES.md` | Update "the one thing to understand", the data model and "before production" for rules |
| App READMEs | New folders and shared copies |

Worked examples for `docs/rules.md`:

1. SMS for orders with a mobile number and consent; email for orders with an email address (two rules).
2. VIP: orders over 500.00 get template *VIP confirmation*, others the default (priority order).
3. Transition from `picking` to `shipped` sends *Shipped* by email and SMS.
4. Shipment state changed to `Delayed` sends *Delay notice*, only for store `de-store`.
5. A generic `OrderPaymentStateChanged` rule with an *Any order message* template, for `to = Failed`.

## Step 3: remove what is no longer needed

- `notification-sender/src/notifications/registry.ts`: keep it only if mappings mode still uses it; otherwise
  re-export from the engine.
- Keep the Mappings page and mappings mode in 3.0 (deprecated in the docs). Removing them is a 4.0 change.

## Step 4: versions

- Root `package.json`, both app `package.json` files and both packages: bump to `3.0.0` / `0.x` as appropriate.
- Changelog section in the pull request description: added, changed, deprecated, upgrade notes.

## Step 5: end-to-end test on Connect (dev)

The public connector in Connect points at `commercetools/transactional-messaging`. To test the dev fork:

1. Tag the dev fork: `git tag -a v3.0.0-dev.1 -m "rules" && git push origin v3.0.0-dev.1`.
2. Create a **separate** staged connector from `https://github.com/commercetools-demo/transactional-messaging-dev`
   with key `transactional-messaging-dev`, and publish it privately to the development Project. Run
   `npm run preflight` first: Connect's validation takes about ten minutes, and its security scan fails on any
   critical advisory, including in development dependencies (`npm run audit` checks the same threshold). If a
   validation step fails, the reason is in the connector's reports in the Merchant Center (Connect → your
   staged connector), not in the CLI output.
3. Deploy it to a development Project that does **not** also run the public connector (both would send every
   message: they share the Subscription key).
4. Run the acceptance criteria of phases 0–5 against it, with real SendGrid or Resend and Twilio test
   credentials, and a View-only Merchant Center user.

## Step 6: sync to the public repository

Follow [Syncing to the public repository](./README.md#syncing-to-the-public-repository) exactly: one new commit on
top of the public `main` with the dev tree minus `docs/plans/` (never a branch of the dev history), run the labs
publish gate, and open a pull request against `commercetools/transactional-messaging` with `behnamt` as reviewer. After it is merged there, tag `v3.0.0` on the public repository and update and
publish the public connector.

## Acceptance criteria

- [ ] Upgrade path verified (Step 1) and written up.
- [ ] Every doc in the table updated; `docs/rules.md` field table generated from `FIELDS`.
- [ ] End-to-end test on Connect passed (Step 5).
- [ ] Public pull request opened without `docs/plans/`.
