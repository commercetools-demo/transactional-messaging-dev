# Phase 4: the React rule builder package

**Branch:** `feat/rule-builder-package` · **Depends on:** phase 1 · **Size:** 4–5 days

## Goal

A React package, `packages/rule-builder`, with the visual condition builder: groups of "all of / any of",
rows of *field — operator — value*, nested up to three levels, built with Nimbus so it looks like the rest of
the Merchant Center. It edits the `ConditionGroup` from phase 1 and nothing else, so any app (this one, the
visualizer, a future one) can use it.

Out of scope: loading or saving rules, choosing triggers or templates, routing. Those are the Merchant Center
app's job (phase 5). The package has **no** commercetools API calls and **no** `react-intl` dependency.

## Build it or adopt a library?

Decision D4 (README) assumes our own condition format. For the *UI*, there are two options:

| | Own components on Nimbus (default) | Adopt a third-party query builder |
|---|---|---|
| Look and feel | Nimbus, consistent with the app | Needs every control replaced with Nimbus to look right |
| Operators and value types | Exactly ours (`OPERATORS_BY_TYPE`) | Its own model; needs a two-way converter to `ConditionGroup` |
| Size of our code | About 600–900 lines plus tests | Smaller UI code, plus converter and custom controls |
| Risk | Ours to maintain | Licence, maintenance, advisories and React 19 support must be checked |

**Timebox:** before starting, spend at most two hours evaluating one well-known open-source React query
builder. Check its licence, last release date, open security advisories (`npm audit` on a scratch install),
React 19 support, and whether every control can be replaced. Write the findings into the pull request
description. If it is not clearly better, build our own as described below. Do not state any of those facts
from memory; check them.

## Files to create

```text
packages/rule-builder/
  package.json
  tsconfig.json
  jest.config.cjs
  README.md
  src/
    index.ts
    engine.ts                 the only file that imports the rules engine (see "Copying")
    labels.ts                 every UI string, English defaults
    tree-ops.ts               pure functions that edit the tree
    describe.ts               condition → readable sentence
    condition-builder.tsx     public component
    group-editor.tsx
    comparison-row.tsx
    field-picker.tsx
    operator-select.tsx
    value-input.tsx
    condition-summary.tsx     public component
  tests/
    tree-ops.spec.ts
    describe.spec.ts
    condition-builder.spec.tsx
    value-input.spec.tsx
```

## Step 1: the package skeleton

1. `package.json`:
   ```json
   {
     "name": "@commercetools-labs/rule-builder",
     "version": "0.1.0",
     "private": true,
     "license": "MIT",
     "main": "src/index.ts",
     "peerDependencies": {
       "@commercetools/nimbus": "^3.8.0",
       "@commercetools/nimbus-icons": "^3.8.0",
       "react": "^19.0.0",
       "react-dom": "^19.0.0"
     },
     "devDependencies": { "…": "the same versions notification-manager uses, plus @testing-library/react, @testing-library/user-event, jest-environment-jsdom" }
   }
   ```
   Copy every version from `notification-manager/package.json` so the vendored code compiles there unchanged.
2. `jest.config.cjs` with `testEnvironment: 'jsdom'` and a Babel or ts-jest transform that handles TSX.
   Look at `notification-manager/jest.test.config.js` for what the Merchant Center uses.
3. Add the package to the root `install:apps`, `typecheck` and `test` scripts.

## Step 2: copying into the app

Like the engine (phase 1, Step 9), the builder is copied into the Merchant Center until decision D1 says
publish. The builder needs the engine's types and functions, and the engine sits at a different relative path
in the package than in the app. Solve that with **one indirection file**:

- `packages/rule-builder/src/engine.ts` contains only:
  ```ts
  export * from '../../notification-rules/src';
  ```
- Every other builder file imports engine things from `'./engine'`, never from the engine path directly.
- In `tools/sync-shared.mjs`, add a directory entry with an override for that one file:
  ```js
  {
    dir: 'packages/rule-builder/src',
    targets: ['notification-manager/src/shared/rule-builder'],
    override: { 'engine.ts': "export * from '../rules-engine';\n" },
  }
  ```
  so the copy at `notification-manager/src/shared/rule-builder/engine.ts` points at
  `notification-manager/src/shared/rules-engine` (copied in phase 1).
- Add a test for `sync-shared` (or a `--check` case) that the override is applied.

## Step 3: labels

All visible text lives in `labels.ts`, so the Merchant Center can pass translations without the package
depending on `react-intl`:

```ts
export type RuleBuilderLabels = {
  all: string;               // "All of the following"
  any: string;               // "Any of the following"
  none: string;              // "None of the following" (negate + any)
  addCondition: string;      // "Add condition"
  addGroup: string;          // "Add group"
  remove: string;            // "Remove"
  field: string; operator: string; value: string;
  operators: Record<Operator, string>;   // equals → "is", notEquals → "is not", in → "is one of", isSet → "is set", …
  emptyGroup: string;        // "Always (no conditions)"
  matched: string; notMatched: string;   // for the test trace
  errors: Record<ConditionError['code'], string>;
  fieldGroups: Record<FieldDefinition['group'], string>;
  customFieldName: string; customFieldType: string;
};
export const DEFAULT_LABELS: RuleBuilderLabels = { /* English */ };
```

Field labels come from `FieldDefinition.label`; the app may pass translated `fields` instead.

## Step 4: tree operations (pure, test first)

`tree-ops.ts`. Every function returns a **new** tree (never mutate):

```ts
export const addComparison = (root: ConditionGroup, groupId: string, comparison: Comparison): ConditionGroup;
export const addGroup = (root: ConditionGroup, parentId: string, group: ConditionGroup): ConditionGroup;
export const updateNode = (root: ConditionGroup, id: string, patch: Partial<Comparison> | Partial<ConditionGroup>): ConditionGroup;
export const removeNode = (root: ConditionGroup, id: string): ConditionGroup;  // the root cannot be removed
export const depthOf = (root: ConditionGroup, id: string): number;
export const canAddGroup = (root: ConditionGroup, groupId: string): boolean;   // depth < LIMITS.maxDepth
export const countComparisons = (root: ConditionGroup): number;
/** A fresh comparison for a field: first operator of its type, empty value. */
export const newComparison = (field: FieldDefinition, id: string): Comparison;
/**
 * When the operator changes: keep the value if the value kind (none/single/list) is the same,
 * convert single → list ([value]) and list → single (first item), drop it for 'none'.
 */
export const changeOperator = (comparison: Comparison, operator: Operator): Comparison;
/** When the field changes: reset operator and value if the type differs, keep them otherwise. */
export const changeField = (comparison: Comparison, field: FieldDefinition): Comparison;
```

`describe.ts`: `describeCondition(group, fields, labels): string`, for example
`Phone is set and (Shipping country is one of DE, AT or Order total ≥ 100.00)`. Used in the rules list and as
the accessible description of the builder.

## Step 5: the components

### Public API

```tsx
export type ConditionBuilderProps = {
  value: ConditionGroup;
  onChange: (next: ConditionGroup) => void;
  /** Usually fieldsFor(trigger) from the engine. */
  fields: readonly FieldDefinition[];
  /** Options for fields with enumSource, for example the Project's order States. */
  enumOptions?: Partial<Record<NonNullable<FieldDefinition['enumSource']>, ReadonlyArray<{ value: string; label: string }>>>;
  /** From validateCondition; shown next to the row or group with that id. */
  errors?: readonly ConditionError[];
  /** From evaluateCondition; shows a matched / not matched badge per row after a test run. */
  trace?: readonly ComparisonTrace[];
  isReadOnly?: boolean;
  labels?: Partial<RuleBuilderLabels>;
  /** Id generator; defaults to crypto.randomUUID. Tests pass a counter. */
  newId?: () => string;
};
export const ConditionBuilder: FC<ConditionBuilderProps>;

export const ConditionSummary: FC<{ value: ConditionGroup; fields: readonly FieldDefinition[]; labels?: Partial<RuleBuilderLabels> }>;
```

The component is **controlled**: it never keeps its own copy of the tree.

### Layout

```text
┌ [All ▾] of the following ─────────────────────────────── [Remove group] ┐
│  [Field: Phone ▾]           [is set ▾]                          [✕]      │
│  [Field: Shipping country ▾][is one of ▾] [DE ✕][AT ✕][type…]  [✕]      │
│  ┌ [Any ▾] of the following ────────────────────── [Remove group] ┐     │
│  │  [Field: Order total ▾]   [≥ ▾]   [100.00]                [✕]  │     │
│  │  [+ Add condition]                                              │     │
│  └─────────────────────────────────────────────────────────────────┘     │
│  [+ Add condition]  [+ Add group]                                        │
└──────────────────────────────────────────────────────────────────────────┘
```

### Components and the Nimbus parts to use

| Component | Nimbus | Behaviour |
|---|---|---|
| `group-editor.tsx` | `Card` or a bordered `Box`, `Select` for all / any / none, `Button`s, `IconButton` | "none" sets `combinator: 'or', negate: true`. "Add group" hidden when `canAddGroup` is false. "Add condition" disabled at `LIMITS.maxComparisons` with a tooltip |
| `field-picker.tsx` | `ComboBox` with `ComboBox.Section` per `FieldDefinition.group` | Type to filter. A last section "Custom field" lets the author type `order.custom.<name>` and pick its type (string, number, boolean) |
| `operator-select.tsx` | `Select` | Only `OPERATORS_BY_TYPE[field.type]`, labelled with `labels.operators` |
| `value-input.tsx` | `TextInput`, `NumberInput`, `Select`, `ComboBox selectionMode="multiple"` (with `allowsCustomOptions` for free text lists) | See the table below |
| `comparison-row.tsx` | `Grid` or `Stack direction="row"`, `IconButton` | Shows the error from `errors` for its id under the row (`FormField` error style), and a matched / not matched `Badge` when `trace` has its id |

Value input per field type and operator value kind:

| Field type | `single` | `list` |
|---|---|---|
| `string` | `TextInput` | `ComboBox` multiple, `allowsCustomOptions` (type and press Enter to add) |
| `enum` with `enumValues` | `Select` | `ComboBox` multiple, values only from the list |
| `enum` with `enumSource` | `Select` from `enumOptions[source]`; when the options are not loaded, a `TextInput` | `ComboBox` multiple from `enumOptions[source]` |
| `number` | `NumberInput`. With `unit: 'cents'`, show and accept a decimal amount (2 fraction digits) and store cents as an integer. Write that conversion in `value-input.tsx` with tests; mention in the help text that currencies with a different number of fraction digits are not supported in this version | — |
| `stringList` | — | `ComboBox` multiple, `allowsCustomOptions` |
| `boolean` | no value (the operator is `isTrue` / `isFalse`) | — |

Check every Nimbus component's API with the Nimbus documentation (the Nimbus MCP server or the Nimbus
Storybook) before using it: props differ from ui-kit. The ComboBox documentation shows the multi-select,
section and custom-option patterns used here.

### Accessibility

- Every input has an `aria-label` built from the labels, for example "Operator for Shipping country".
- Groups are `role="group"` with `aria-label` "All of the following" etc.
- Removing a row moves focus to the next row's field picker, or to "Add condition" if it was the last.
- Everything works with the keyboard alone; test it by hand once in the Merchant Center (phase 5).

## Step 6: tests

| File | Cases |
|---|---|
| `tree-ops.spec.ts` | Every function; immutability (the input tree is unchanged); depth and count limits; `changeOperator` value conversions; `changeField` keeps or resets |
| `describe.spec.ts` | Simple, nested, negated, empty group, list values, cents formatting |
| `value-input.spec.tsx` | Each row of the value table; cents: typing `100.5` stores `10050`; an `enumSource` field without options falls back to a text input |
| `condition-builder.spec.tsx` | Render with `NimbusProvider`. Add a condition, pick a field, pick an operator, type a value → `onChange` called with the expected tree. Add a nested group, remove it. Errors appear under the right row. Trace badges appear. `isReadOnly` disables every control. "Add group" disappears at max depth |

The Nimbus documentation's ComboBox test examples show how to open the popover and pick options in tests (the
list is rendered in a portal; query `document`).

## Step 7: copy into the app and smoke test

1. `npm run sync:shared`, then `npm run check:shared`.
2. In `notification-manager`, `npm run typecheck`. No screen uses the builder yet; phase 5 does. To see it,
   temporarily render `<ConditionBuilder>` with `fieldsFor({ resourceTypeId: 'order', messageTypes:
   ['OrderCreated'] })` on the Mappings page in a local `npm run start:dev`, try it, and **remove** the
   temporary code before committing.

## Step 8 (only if decision D1 says publish)

Same as phase 1, Step 10, plus: build with `tsc` to `dist/` with `"jsx": "react-jsx"`, keep React and Nimbus as
peer dependencies, and depend on the published engine package instead of `engine.ts` re-exporting a path.

## Acceptance criteria

- [ ] `npm --prefix packages/rule-builder test` and `typecheck` pass.
- [ ] The copied builder compiles in the Merchant Center (`npm run typecheck` there).
- [ ] The package imports nothing from the Merchant Center, `@commercetools-frontend/*` or `react-intl`.
- [ ] Every visible string can be replaced through `labels`.
- [ ] The README shows a complete usage example and the props table.

## Rollback

Revert the pull request. Nothing uses the package until phase 5.
