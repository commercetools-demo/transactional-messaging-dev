# Implementation plans: rules managed in the Merchant Center

> **Dev-only folder.** These plans live in `commercetools-demo/transactional-messaging-dev`. Delete
> `docs/plans/` before syncing to the public `commercetools/transactional-messaging` repository (see
> [Syncing to the public repository](#syncing-to-the-public-repository)).
>
> The dev fork is itself **public**: GitHub forks of public repositories are always public. Do not put
> customer names, credentials or internal hostnames in these plans, in branches or in pull requests.

## Why

Today every change to *when* a notification is sent needs a code change and a redeploy:

- The connector listens to a fixed list of message types (`SUBSCRIPTION_MESSAGES` in
  `notification-sender/src/connector/subscription.ts`). The list is written to the Subscription on every deploy.
- Each message type is wired to one notification in code (`NOTIFICATION_BY_MESSAGE_TYPE` in
  `notification-sender/src/notifications/registry.ts`, and the `switch` in
  `notification-sender/src/controllers/event.controller.ts`).
- A mapping can only say "this notification, on this channel, uses this template, on or off"
  (`notification-sender/src/mappings/notification-mapping.ts`). It cannot say "only if…".

The goal is that a merchant can, in the Merchant Center and without a redeploy:

1. choose which commercetools message types the connector listens to, and have the Subscription updated;
2. write **rules**: *when* message type X arrives *and* a condition holds (for example "the order has a valid
   mobile number and the shipping country is DE", or "the order moved from state `picking` to `shipped`"),
   *then* send template T on channel C.

## The one thing to understand

**The connector stops deciding *what* to send and only evaluates what the merchant stored.** Everything
the merchant controls is a Custom Object: which messages to listen to, the rules, the templates and the
translations. The connector reads them on every message. The Merchant Center app writes them, and it
runs the *same* condition evaluator as the connector, so its "test this rule" result is what the
connector will do.

What still needs code and a redeploy, by design:

| Change | Why it needs a redeploy |
|---|---|
| A new resource type (for example Payment or Quote messages) | The connector's API client needs a new scope in `connect.yaml`, and the connector needs code to fetch that resource |
| A new data profile (new template variables) | The variables are computed in code (`notifications/template-data.ts`) |
| A new channel (for example push) | A new provider |

Everything else (listening, conditions, which template, on or off, priority) is data.

## Target architecture

```mermaid
flowchart LR
  subgraph mc["Merchant Center app (notification-manager)"]
    listening["Listening page<br/>pick message types"]
    rulesUi["Rules pages<br/>condition builder, actions, test"]
  end
  subgraph shared["Shared code (packages/)"]
    engine["@…/notification-rules<br/>catalog, rule schema, evaluator"]
    builder["@…/rule-builder<br/>React condition builder (Nimbus)"]
  end
  subgraph project["commercetools Project"]
    settings["Custom Object<br/>transactional-messaging-settings/listening"]
    rules["Custom Objects<br/>notification-rules/*"]
    templates["notification-templates/*"]
    subscription["Subscription<br/>transactional-messaging-subscription"]
  end
  sender["Connect event app<br/>notification-sender"]

  builder --> rulesUi
  engine --> rulesUi
  engine --> sender
  listening -- "writes" --> settings
  listening -- "setMessages only" --> subscription
  rulesUi -- "writes" --> rules
  subscription -- "messages" --> sender
  sender -- "postDeploy reads" --> settings
  sender -- "reads per message" --> rules & templates
```

## Phases

One branch and one pull request per phase. Phases on the same row can run in parallel.

| # | Plan | Depends on | Ships |
|---|---|---|---|
| 0 | [Guest orders without an email](./00-guest-order-recipients.md) | — | Bug fix: SMS still goes out when the order has no email |
| 1 | [Shared catalog and rules engine](./01-rules-engine.md) | — | `packages/notification-rules`: message catalog, data profiles, rule schema, condition evaluator |
| 2 | [Listening and the Subscription](./02-listening.md) | 1 | Listening settings object, postDeploy reads it, Merchant Center Listening page |
| 3 | [Connector evaluates rules](./03-sender-rules.md) | 1 | Routing mode (mappings or rules), generic message handling, rule evaluation |
| 4 | [React rule builder package](./04-rule-builder-package.md) | 1 | `packages/rule-builder`: the condition builder UI component |
| 5 | [Merchant Center rules pages](./05-merchant-center-rules.md) | 2, 3, 4 | Rules list, editor, test panel, "convert mappings to rules" |
| 6 | [Migration, docs and release](./06-migration-docs-release.md) | 5 | Upgrade guide, docs, version 3.0.0 |

Phases 2, 3 and 4 can start as soon as phase 1 is merged. Phase 0 is independent and should ship first.

## Decisions needed before phase 1

These are open. Each plan says which default it assumes; change the plan if you decide otherwise.

| # | Decision | Default the plans assume | Why it matters |
|---|---|---|---|
| D1 | **npm scope** for the two packages, and whether to publish at all | Not published yet: the packages are vendored into the apps by `tools/sync-shared.mjs`. Publishing is an optional step in plans 1 and 4. Pick a scope you control on npm; the package names in the plans use `@commercetools-labs` as a placeholder | Connect builds each app on its own from its own folder, so a workspace or `file:` dependency does not resolve. A package must either come from a registry or be copied into the app |
| D2 | **Which rules fire** when several match | *First match per channel*: rules are evaluated by priority; the first matching rule that has an email action sends the email, the first matching rule that has an SMS action sends the SMS | Decides whether a merchant can write "VIP customers get template A, everyone else gets template B" (first match) or gets both (all match) |
| D3 | **Supported resource types** in the first release | `order`, `customer`, `customer-password-token`. These need only the scopes the connector already has (`view_orders`, `manage_customers`). `customer-email-token` is left out until we decide whether templates may receive the token value | Every other resource type needs a new scope and fetch code (a redeploy) |
| D4 | **Condition storage format** | Our own small JSON tree (plan 1). Not JSONLogic, not a third-party format | Our format has exactly the operators we support, so the evaluator, the validator and the builder agree. Plan 4 lists the trade-off against adopting a third-party builder |

## Conventions for every phase

- **Branch** from the latest `origin/main` of the dev fork:
  ```bash
  git fetch origin && git switch -c <branch-name> origin/main
  ```
- **Pull requests go to the dev fork.** `gh pr create` in a fork targets the *parent* repository unless told
  otherwise. Always pass the repository:
  ```bash
  gh pr create --repo commercetools-demo/transactional-messaging-dev --base main
  ```
  (This clone already has `gh repo set-default commercetools-demo/transactional-messaging-dev`; a fresh clone does not.)
- **Before every push**, from the repository root:
  ```bash
  npm run check:shared && npm run typecheck && npm test && npm run lint
  ```
  `npm run preflight` also runs the audit and a simulated Connect build. The simulated build can fail
  behind a corporate TLS proxy (`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`); that is the network, not the code.
- **Shared files** are edited only at their source and copied with `npm run sync:shared`. Never edit a file
  that starts with `// GENERATED by tools/sync-shared.mjs`.
- **Merchant Center texts** go in a `messages.ts` next to the component; run `npm run extract-intl` in
  `notification-manager` afterwards and commit `src/i18n/data/core.json`.
- **Never log customer data.** Log message ids, rule ids, template keys, channels and outcomes only, as
  `notification-sender/src/controllers/event.controller.ts` does today.
- **Tests first** where the plan lists them. Every plan ends with acceptance criteria; a phase is done when
  each one is checked.

## Syncing to the public repository

The public repository is the `public` remote in this clone, with pushes disabled
(`git remote set-url --push public DISABLED`).

**Do not branch from the dev fork's `main`.** Its history contains every commit that touched `docs/plans/`, and a
pull request carries that history into the public repository, where the plans would stay readable even after the
folder is deleted. Build **one new commit on top of the public `main`** instead:

```bash
git fetch public && git fetch origin
git switch -c sync/vX.Y.Z public/main
git checkout origin/main -- . ':!docs/plans'     # the dev tree, without the plans
git status --short                              # review: only intended changes, no docs/plans
git commit -m "vX.Y.Z: <summary>"
```

Then:

1. Check that nothing under `docs/plans/` is in the commit: `git show --stat HEAD | grep docs/plans` prints nothing.
2. Files deleted in the dev fork are not deleted by `git checkout`. Compare with
   `git diff --name-status public/main origin/main -- . ':!docs/plans'` and `git rm` what the dev fork removed.
3. Run the labs publish gate on this branch. It scans the commit and its ancestors for secrets, customer names and
   internal infrastructure; fix findings by amending this one commit before pushing.
4. Push the branch somewhere you can open pull requests from, and open the pull request with
   `gh pr create --repo commercetools/transactional-messaging --base main`, with `behnamt` as reviewer. Never push
   to the public `main` directly.

## Glossary

| Term | Meaning |
|---|---|
| Message type | A commercetools Message `type`, for example `OrderCreated` |
| Resource type | The Message's `resource.typeId`, for example `order`. The Subscription groups message types by it |
| Data profile | The set of template variables a message produces. Today's six notification keys (`order-confirmation`, …) become data profiles, plus one generic profile per resource type |
| Rule | When (trigger message types) + if (condition) → then (actions). Stored as a Custom Object |
| Action | Send template T on channel C |
| Listening settings | The message types the Subscription should deliver, stored as a Custom Object so a redeploy does not overwrite them |
