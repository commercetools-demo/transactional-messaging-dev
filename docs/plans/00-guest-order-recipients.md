# Phase 0: guest orders without an email still get their SMS

**Branch:** `fix/guest-order-without-email` · **Depends on:** nothing · **Size:** half a day

## Goal

When an order has no customer account and no `customerEmail`, but has a phone number on an address, the
SMS must still be sent. The email channel must be skipped with reason `no-recipient`, logged at `info`, not
reported as an error.

Out of scope: anything about rules. This is a fix to today's code and ships on its own.

## What happens today

1. Every order handler calls `getCustomerFromOrder(order)`:
   - `notification-sender/src/handlers/order-confirmation.handler.ts`
   - `notification-sender/src/handlers/order-state-change.handler.ts`
   - `notification-sender/src/handlers/order-state-transitioned.handler.ts`
   - `notification-sender/src/handlers/shipment-state-change.handler.ts`
   - `notification-sender/src/handlers/order-refund.handler.ts`
2. `getCustomerFromOrder` in `notification-sender/src/utils/order.utils.ts` **throws** a `CustomError(400,
   'Unable to either get customer or email from order')` when the order has no `customerId` and no
   `customerEmail`.
3. The throw escapes the handler, so `dispatchNotification` never runs. The controller
   (`notification-sender/src/controllers/event.controller.ts`, the `catch` at the end of `post`) logs
   `Notification failed` at `error` level and acknowledges with 200. Neither channel is tried.

The dispatcher already handles a missing recipient correctly: `sendEmail` returns
`{ status: 'skipped', reason: 'no-recipient' }` when `context.recipients.email` is empty, and `sendSms` does
the same for the phone. The throw is the only problem.

## Steps

1. **Write the failing test first.** In `notification-sender/tests/controllers/event.controller.spec.ts`,
   add a test next to the existing `OrderCreated` tests:
   - Arrange: `getOrderById` resolves an order with **no** `customerId`, **no** `customerEmail`, and
     `shippingAddress: { country: 'DE', mobile: '+491761234567' }`. Mappings: an enabled email mapping and an
     enabled SMS mapping for `order-confirmation` (copy the shape of `EMAIL_MAPPING` in that file and make an
     SMS one). `loadTemplate` resolves an SMS template for the SMS key and an email template for the email
     key. `getProviders` returns both providers (`emailSend`, `smsSend`).
   - Act: `await post(baseMessage({ type: 'OrderCreated', resource: { typeId: 'order', id: 'order-1' } }))`.
     Check `tests/helpers.ts` for the exact `baseMessage` signature.
   - Assert:
     - response status `204`;
     - `smsSend` called once, with `to: '+491761234567'`;
     - `emailSend` not called;
     - `logger.error` not called;
     - `logger.info` called with `'Notification outcome'` and an object containing
       `{ channel: 'email', status: 'skipped', reason: 'no-recipient' }`.
   Run it and see it fail:
   ```bash
   cd notification-sender && npx jest tests/controllers/event.controller.spec.ts -t "no email"
   ```
2. **Fix `getCustomerFromOrder`.** In `notification-sender/src/utils/order.utils.ts`, return `undefined`
   instead of throwing. The new function:
   ```ts
   import type { Customer, Order } from '@commercetools/platform-sdk';
   import { getCustomerById } from '../ctp/customer';

   /**
    * The order's customer account, if it has one. Guest orders return undefined; a missing email is not an
    * error here, because the dispatcher skips each channel that has no recipient.
    */
   export const getCustomerFromOrder = async (order: Order): Promise<Customer | undefined> =>
     order.customerId ? getCustomerById(order.customerId) : undefined;
   ```
   Remove the now-unused `CustomError` and `HTTP_STATUS_BAD_REQUEST` imports.
3. **Check every handler still compiles.** They already treat `customer` as optional
   (`buildOrder…Data({ customer })` accepts `undefined`). Run:
   ```bash
   npm run typecheck && npx jest
   ```
4. **Look for the same pattern elsewhere.** Search for other throws that stop dispatch because a recipient is
   missing:
   ```bash
   grep -rn "throw new CustomError" notification-sender/src/handlers
   ```
   The remaining throws are for a missing *order* or *state* (the resource itself is gone). Those are
   correct: there is nothing to send. Leave them.
5. **Add a second test** for the opposite case: order with `customerEmail` and no phone, both mappings
   enabled. Expect `emailSend` called once, `smsSend` not called, SMS outcome `skipped` / `no-recipient`,
   status `204`.
6. **Add a third test**: order with neither email nor phone. Expect both channels skipped with
   `no-recipient`, status `204`, `logger.error` not called.
7. **Docs.** In `docs/operations.md`, in the table or list of skip reasons, make sure `no-recipient` says:
   "The order or customer has no email address (email) or no valid mobile or phone number (SMS). The other
   channel still runs." Add the sentence if it is missing.
8. Commit, push and open the pull request:
   ```bash
   git add notification-sender/src/utils/order.utils.ts notification-sender/tests/controllers/event.controller.spec.ts docs/operations.md
   git commit -m "fix(sender): send SMS for guest orders without an email address"
   git push -u origin fix/guest-order-without-email
   gh pr create --repo commercetools-demo/transactional-messaging-dev --base main
   ```

## Acceptance criteria

- [ ] A guest order with a mobile number and no email sends the SMS and logs the email channel as
      `skipped` / `no-recipient` at `info`.
- [ ] No `Notification failed` error log for orders that only lack an email or a phone.
- [ ] The three new tests pass, and all existing tests pass.
- [ ] `npm run typecheck` and `npm run lint` pass at the root.

## Rollback

Revert the commit. Behaviour returns to the error log, with no data changes to undo.
