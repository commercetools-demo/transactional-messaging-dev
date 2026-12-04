# rule-builder

A visual condition builder for transactional-messaging rules, built with [Nimbus](https://nimbus-documentation.vercel.app).
It edits the `ConditionGroup` of the rules engine (`packages/notification-rules`) and nothing else: no loading, no
saving, no API calls, no `react-intl`.

The package is copied into the Merchant Center app by `tools/sync-shared.mjs` (to `notification-manager/src/shared/rule-builder`),
the same way as the engine. Inside the package, only `src/engine.ts` imports the engine; the sync rewrites that one file.

## Usage

```tsx
import { ConditionBuilder, ConditionSummary } from './shared/rule-builder';
import { emptyCondition, fieldsFor, validateCondition, evaluateCondition } from './shared/rules-engine';

const trigger = { resourceTypeId: 'order', messageTypes: ['OrderCreated'] } as const;
const fields = fieldsFor(trigger);

const Editor = () => {
  const [condition, setCondition] = useState(emptyCondition(crypto.randomUUID()));
  return (
    <ConditionBuilder
      value={condition}
      onChange={setCondition}
      fields={fields}
      errors={validateCondition(condition, fields)}
      enumOptions={{ orderStates: states.map((s) => ({ value: s.key, label: s.name })) }}
    />
  );
};
```

## Props

| Prop | Type | Notes |
|---|---|---|
| `value` | `ConditionGroup` | Controlled. The component keeps no copy. |
| `onChange` | `(next: ConditionGroup) => void` | Always a new tree. |
| `fields` | `FieldDefinition[]` | Usually `fieldsFor(trigger)`. |
| `enumOptions` | `{ [enumSource]: { value, label }[] }` | For fields with an `enumSource`. Without options the value is a text input. |
| `errors` | `ConditionError[]` | From `validateCondition`; shown with the row or group that has the id. |
| `trace` | `ComparisonTrace[]` | From `evaluateCondition`; shows matched / not matched per row. |
| `isReadOnly` | `boolean` | Disables every control. |
| `labels` | `Partial<RuleBuilderLabels>` | Every visible string. Nested tables (operators, errors, …) merge with the English defaults. |
| `newId` | `() => string` | Defaults to `crypto.randomUUID`. |

`ConditionSummary` renders `describeCondition(value, fields, labels)`, for example
`Phone is set and (Shipping country is one of DE or AT)`.

## Notes and limits

- Amounts in cents (`unit: 'cents'`) are typed as decimals with two fraction digits and stored as integer cents.
  Currencies with another number of fraction digits are not supported yet.
- Numbers are typed into a text field and parsed, so a half-typed value such as `10.` is not lost.
- Custom fields (`order.custom.<name>`, `customer.custom.<name>`) are added through the "Custom field" entry of the field picker; the author types the name and picks a type.
- Field picker and operator select use Nimbus `Select` with option groups, not `ComboBox`; there are no more than ~40 fields.

## Develop

```bash
npm install
npm test
npm run typecheck
```

Tests run in jsdom. Nimbus needs `matchMedia` and `ResizeObserver` stubs, which `tests/setup.ts` provides.
