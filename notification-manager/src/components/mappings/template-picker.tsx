import { type FC, useMemo } from 'react';
import { useIntl } from 'react-intl';
import {
  Alert,
  FormField,
  LoadingSpinner,
  Select,
  Stack,
} from '@commercetools/nimbus';
import type { Channel } from '../../shared/notifications/keys';
import { getErrorMessage } from '../../helpers';
import { useTemplates } from '../../hooks/use-templates';
import messages from './messages';

type Props = {
  channel: Channel;
  value: string;
  onChange: (templateKey: string) => void;
  onBlur: () => void;
  isDisabled: boolean;
  /** Already translated; shown under the field. */
  error?: string;
};

/** One option per template of the mapping's type, from the templates stored in the Project. */
const TemplatePicker: FC<Props> = ({
  channel,
  value,
  onChange,
  onBlur,
  isDisabled,
  error,
}) => {
  const intl = useIntl();
  const { templates, loading, error: loadError } = useTemplates();

  const options = useMemo(
    () =>
      templates
        .filter(({ template }) => template.channel === channel)
        .sort((a, b) => a.template.name.localeCompare(b.template.name)),
    [templates, channel]
  );

  if (loadError) {
    return (
      <Alert.Root colorPalette="critical">
        <Alert.Description>{getErrorMessage(loadError)}</Alert.Description>
      </Alert.Root>
    );
  }
  if (loading) {
    return (
      <Stack alignItems="center">
        <LoadingSpinner />
      </Stack>
    );
  }

  const label = intl.formatMessage(messages.templateLabel);
  const known = options.some((option) => option.key === value);
  return (
    <FormField.Root isRequired isDisabled={isDisabled}>
      <FormField.Label>{label}</FormField.Label>
      <FormField.Input>
        <Select.Root
          aria-label={label}
          placeholder="—"
          selectedKey={value || null}
          isDisabled={isDisabled}
          onSelectionChange={(key) => {
            onChange(String(key));
            onBlur();
          }}
        >
          <Select.Options>
            {options.map((option) => (
              <Select.Option key={option.key} id={option.key}>
                {option.template.name}
              </Select.Option>
            ))}
            {value && !known && (
              <Select.Option key={value} id={value}>
                {intl.formatMessage(messages.templateNotFound, { id: value })}
              </Select.Option>
            )}
          </Select.Options>
        </Select.Root>
      </FormField.Input>
      <FormField.Description>
        {options.length === 0
          ? intl.formatMessage(messages.templatesEmpty, { channel })
          : intl.formatMessage(messages.templateHint)}
      </FormField.Description>
      {error && <FormField.Error>{error}</FormField.Error>}
    </FormField.Root>
  );
};

export default TemplatePicker;
