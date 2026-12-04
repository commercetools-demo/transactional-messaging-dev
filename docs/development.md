# Development

How to run, test and change the connector on your own machine. Each application has its own guide for the details.

| Application | Folder | Guide |
|---|---|---|
| Connect event application | `notification-sender/` | [notification-sender/README.md](../notification-sender/README.md) |
| Merchant Center custom application | `notification-manager/` | [notification-manager/README.md](../notification-manager/README.md) |

From the repository root:

```bash
npm run install:apps   # install all applications
npm run typecheck
npm test
npm run preflight      # typecheck, tests, audit and the Connect build
```

Run `commercetools connect validate` before a release. It needs Docker.

## Shared code

Some files are used by both applications: the email and SMS renderers, the notification keys, and the template and mapping schemas. The rules engine (`packages/notification-rules`) and the condition builder (`packages/rule-builder`) are packages that are copied into the apps the same way. Run `npm run gen:docs` after changing the field catalog or operators; `npm run check:docs` fails when the tables in `docs/rules.md` are stale. The renderers and schemas are edited in `notification-sender/src` only and copied into `notification-manager/src/shared` by `npm run sync:shared`; `npm run check:shared` fails when a copy is out of date.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the coding rules and the checks a pull request must pass.
