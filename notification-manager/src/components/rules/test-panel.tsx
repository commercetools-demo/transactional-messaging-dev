import { useMemo, useState, type FC } from 'react';
import { useIntl } from 'react-intl';
import { Box, Checkbox, Stack, Text, TextInput } from '@commercetools/nimbus';
import type { NotificationRule, StoredRule } from '../../shared/rules-engine';
import messages from './messages';
import { runTest, type ChannelOutcome, type TestResult } from './test-helpers';

type Props = {
  /** The rule being edited, under its key; the other rules come from the store. */
  draft: StoredRule;
  others: readonly StoredRule[];
  onResult: (result: TestResult | undefined) => void;
};

const TRANSITIONS = [
  'OrderStateChanged',
  'OrderShipmentStateChanged',
  'OrderPaymentStateChanged',
  'OrderStateTransition',
];

export const TestPanel: FC<Props> = ({ draft, others, onResult }) => {
  const intl = useIntl();
  const rule: NotificationRule = draft.rule;
  const [messageType, setMessageType] = useState<string>();
  const [hasEmail, setHasEmail] = useState(true);
  const [hasPhone, setHasPhone] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const type =
    messageType && rule.trigger.messageTypes.includes(messageType)
      ? messageType
      : rule.trigger.messageTypes[0];
  const result = useMemo(
    () =>
      type
        ? runTest([draft, ...others.filter((o) => o.key !== draft.key)], {
            messageType: type,
            resourceTypeId: rule.trigger.resourceTypeId,
            hasEmail,
            hasPhone,
            smsConsent,
            from: from || undefined,
            to: to || undefined,
          })
        : undefined,
    [
      draft,
      others,
      type,
      hasEmail,
      hasPhone,
      smsConsent,
      from,
      to,
      rule.trigger.resourceTypeId,
    ]
  );
  // Let the builder show matched / not matched per row.
  useMemo(() => onResult(result), [result]); // eslint-disable-line

  const line = (o: ChannelOutcome) => {
    const email = o.channel === 'email';
    if (o.status === 'selected') {
      return intl.formatMessage(
        email ? messages.testResultEmail : messages.testResultSms,
        {
          template: o.templateKey,
          rule: o.ruleKey === draft.key ? rule.name || '…' : o.ruleKey,
        }
      );
    }
    if (o.status === 'no-rule')
      return intl.formatMessage(
        email ? messages.testNothingEmail : messages.testNothingSms
      );
    if (o.status === 'no-consent')
      return intl.formatMessage(messages.testNoConsentSms);
    return intl.formatMessage(
      email ? messages.testNoRecipientEmail : messages.testNoRecipientSms
    );
  };

  const showFromTo = type !== undefined && TRANSITIONS.includes(type);
  const resultName = (r: string) =>
    r === 'matched'
      ? messages.testRuleMatched
      : r === 'not-matched'
      ? messages.testRuleNotMatched
      : r === 'disabled'
      ? messages.testRuleDisabled
      : messages.testRuleNotTriggered;

  return (
    <Stack direction="column" gap="300">
      <Text fontWeight="bold">{intl.formatMessage(messages.testTitle)}</Text>
      <Text fontSize="sm">{intl.formatMessage(messages.testIntro)}</Text>
      <Stack direction="row" gap="200" flexWrap="wrap">
        {rule.trigger.messageTypes.map((t) => (
          <Box
            key={t}
            as="button"
            onClick={() => setMessageType(t)}
            aria-pressed={t === type}
            fontWeight={t === type ? 'bold' : 'normal'}
          >
            {t}
          </Box>
        ))}
      </Stack>
      <Checkbox isSelected={hasEmail} onChange={setHasEmail}>
        {intl.formatMessage(messages.testHasEmail)}
      </Checkbox>
      <Checkbox isSelected={hasPhone} onChange={setHasPhone}>
        {intl.formatMessage(messages.testHasPhone)}
      </Checkbox>
      <Checkbox isSelected={smsConsent} onChange={setSmsConsent}>
        {intl.formatMessage(messages.testConsent)}
      </Checkbox>
      {showFromTo && (
        <Stack direction="row" gap="300">
          <TextInput
            aria-label={intl.formatMessage(messages.testFrom)}
            placeholder={intl.formatMessage(messages.testFrom)}
            value={from}
            onChange={setFrom}
          />
          <TextInput
            aria-label={intl.formatMessage(messages.testTo)}
            placeholder={intl.formatMessage(messages.testTo)}
            value={to}
            onChange={setTo}
          />
        </Stack>
      )}
      {result && (
        <Stack direction="column" gap="100" role="status">
          {result.outcomes.map((o) => (
            <Text key={o.channel}>{line(o)}</Text>
          ))}
          {result.evaluations.map((e) => (
            <Text key={e.key} fontSize="sm">
              {intl.formatMessage(messages.testRuleLine, {
                name: e.key === draft.key ? rule.name || '…' : e.key,
                result: intl.formatMessage(resultName(e.result)),
              })}
            </Text>
          ))}
        </Stack>
      )}
    </Stack>
  );
};
