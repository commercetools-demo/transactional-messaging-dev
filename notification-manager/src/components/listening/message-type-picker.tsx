import { type FC } from 'react';
import { useIntl } from 'react-intl';
import {
  Badge,
  Checkbox,
  SimpleGrid,
  Stack,
  Text,
} from '@commercetools/nimbus';
import {
  MESSAGE_TYPES_BY_RESOURCE,
  PROFILE_BY_MESSAGE_TYPE,
  type ListeningSettings,
  type SupportedResourceType,
} from '../../shared/rules-engine';
import { isListening, messageTypeLabel } from './listening-helpers';
import messages from './messages';

type Props = {
  resource: SupportedResourceType;
  title: string;
  settings: ListeningSettings;
  disabled: boolean;
  onToggleType: (type: string) => void;
  onToggleAll: (on: boolean) => void;
};

const MessageTypePicker: FC<Props> = ({
  resource,
  title,
  settings,
  disabled,
  onToggleType,
  onToggleAll,
}) => {
  const intl = useIntl();
  const types = MESSAGE_TYPES_BY_RESOURCE[resource];
  const selected = types.filter((type) =>
    isListening(settings, resource, type)
  ).length;
  return (
    <Stack direction="column" gap="300">
      <Text fontWeight="bold">{title}</Text>
      <Checkbox
        isSelected={selected === types.length}
        isIndeterminate={selected > 0 && selected < types.length}
        isDisabled={disabled}
        onChange={onToggleAll}
      >
        {intl.formatMessage(messages.selectAll)}
      </Checkbox>
      <SimpleGrid columns={3} gap="200">
        {types.map((type) => (
          <Stack key={type} direction="row" gap="200" alignItems="center">
            <Checkbox
              isSelected={isListening(settings, resource, type)}
              isDisabled={disabled}
              onChange={() => onToggleType(type)}
            >
              {messageTypeLabel(type, resource)}
            </Checkbox>
            {Object.prototype.hasOwnProperty.call(
              PROFILE_BY_MESSAGE_TYPE,
              type
            ) && (
              <Badge size="2xs">
                {intl.formatMessage(messages.hasProfile)}
              </Badge>
            )}
          </Stack>
        ))}
      </SimpleGrid>
    </Stack>
  );
};

export default MessageTypePicker;
