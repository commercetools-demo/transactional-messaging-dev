# Templates, mappings and translations

What merchandisers manage in the Merchant Center application: the templates each notification sends, which template is used for which notification and channel, the translated texts, and the variables a template can use.

## Templates and mappings

Templates are managed in Merchant Center → **Templates** and stored as Custom Objects in your Project:

- **Email:** written as MJML with a live preview, sample data and a variable picker. The Merchant Center compiles the MJML and stores the HTML with it, in the `notification-templates` container. The connector fills in the variables and sends the HTML through the chosen provider.
- **SMS:** a plain-text Handlebars template in the same container. The editor shows the length and the number of segments.
- **Part:** a reusable block of MJML, such as a header, a footer or an order summary, bound to one notification so it can use that notification's variables. An email template or another part includes it with `<mj-include path="<key>.mjml" />`; the **Insert a part** list in the editor writes the tag and offers the parts of the same notification. Parts are stored in the `notification-template-parts` container and have no subject.

The Merchant Center copies each part into the template when it compiles the MJML. **Saving a part saves again every template that uses it**, directly or through another part, and reports any template it could not update. A part cannot be deleted while a template or another part includes it.

Each notification and channel has at most one **mapping**, stored as a Custom Object with the key `<notification>-<channel>`, for example `order-confirmation-sms`. In Merchant Center → **Mappings** you pick the template from a list filtered by type, and switch the mapping on or off. A disabled mapping sends nothing for that channel, and **a notification without a mapping sends nothing on that channel**. A template cannot be deleted while a mapping uses it.

The connector reads the mapping and the template on every message, so a change in the Merchant Center applies to the next message, without a deployment. The preview uses the same renderer as the connector.

## Translations

Translated texts are managed in Merchant Center → **Localizations**. The connector reads one **translation set**, the one with the key `transactional-emails` (Custom Object `localizations` / `transactional-emails`). Without it, the built-in texts are used. Other sets are listed but not used.

A set has one group of texts per **message type**, the commercetools message that triggers a notification:

| Message type | Notification |
|---|---|
| `CustomerCreated` | Customer registration |
| `CustomerPasswordTokenCreated` | Password reset |
| `OrderCreated` | Order confirmation |
| `OrderStateChanged` | Order status update |
| `OrderShipmentStateChanged` | Shipping update |
| `ReturnInfoAdded` | Return / refund |

Each text has a **variable name** and a translation per language. A text named `trackingIntro` in the `OrderCreated` group is available to order confirmation templates as `{{messages.trackingIntro}}`, and appears in the editor's variable list. The connector picks the customer's or order's language and falls back to the other project languages. Changes apply to the next message, without a deployment. Renaming or deleting a text does not change templates that use it; the variable then renders empty.

## Variables

Every template receives the variables below, plus its translations as `{{messages.<name>}}`.

| Notification | Variables |
|---|---|
| All order notifications | `orderNumber`, `customerEmail`, `customerFirstName`, `customerLastName`, `orderCreationDate`, `orderCreationTime`, `orderTotalPrice`, `orderTaxedPrice` |
| Order confirmation | the above, plus `orderLineItems` (each: `productName`, `productQuantity`, `productSku`, `productImage`, `productSubTotal`) and `shippingAddress` (`firstName`, `lastName`, `company`, `streetName`, `streetNumber`, `additionalStreetInfo`, `postalCode`, `city`, `state`, `country`) |
| Order status update | the common fields, plus `orderState`, `oldOrderState` |
| Shipping update | the common fields, plus `shipmentState`, `oldShipmentState` |
| Return / refund | the common fields, plus `orderState`, `orderShipmentState`, `orderLineItems` (returned items only) |
| Customer registration | `customerEmail`, `customerNumber`, `customerFirstName`, `customerLastName`, `customerCreationDate`, `customerCreationTime`, and when the email is not verified yet, `customerEmailToken`, `customerEmailTokenValidityDate`, `customerEmailTokenValidityTime` |
| Password reset | `customerEmail`, `customerNumber`, `customerFirstName`, `customerLastName`, `customerCreationDate`, `customerCreationTime`, `customerPasswordToken`, `customerPasswordTokenValidityDate`, `customerPasswordTokenValidityTime` |

## SMS consent

Transactional SMS still needs a lawful basis in many countries. Set `SMS_CONSENT_CUSTOM_FIELD` to the name of a boolean Custom Field on Customer. The connector sends an SMS only when the customer's field is `true`. For guest orders it checks the order's field.

If you leave `SMS_CONSENT_CUSTOM_FIELD` unset, the connector does not check consent. **In that case you are responsible for having consent before enabling an SMS template.**
