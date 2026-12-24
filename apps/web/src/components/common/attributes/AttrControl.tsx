'use client';

import { AddressField } from '@/components/common/admin/AddressField';
import { CoordinatesMapField } from '@/components/common/admin/CoordinatesMapField';
import { choicesOf } from '@/lib/attributes/choices';
import { kindOf } from '@/lib/attributes/definition';

import { AttrFieldCalendar } from './AttrFieldCalendar';
import { AttrFieldChoice } from './AttrFieldChoice';
import { AttrFieldFile } from './AttrFieldFile';
import { AttrFieldNumber } from './AttrFieldNumber';
import { isLocked, type AttrControlProps } from './AttrFieldParts';
import { AttrFieldText } from './AttrFieldText';
import { AttrFieldTimeSpan } from './AttrFieldTimeSpan';
import { AttrFieldYesNo } from './AttrFieldYesNo';

/** The control of one value: by its options if it has any, else by the kind of its data type. */
export function AttrControl(props: AttrControlProps) {
  const choices = choicesOf(props.definition, props.attrs);
  if (choices) return <AttrFieldChoice {...props} choices={choices} />;

  switch (kindOf(props.definition)) {
    case 'TEXT':
      return <AttrFieldText {...props} />;
    case 'WHOLE_NUMBER':
    case 'DECIMAL':
      return <AttrFieldNumber {...props} />;
    case 'YES_NO':
      return <AttrFieldYesNo {...props} />;
    case 'CALENDAR':
      return <AttrFieldCalendar {...props} />;
    case 'TIME_SPAN':
      return <AttrFieldTimeSpan {...props} />;
    case 'FILE':
      return <AttrFieldFile {...props} />;
    case 'ADDRESS':
      return (
        <AddressField
          id={props.id}
          labelledBy={props.labelId}
          describedBy={props.describedBy}
          value={props.value}
          onChange={props.onChange}
          disabled={isLocked(props)}
        />
      );
    case 'COORDINATES':
      return (
        <CoordinatesMapField
          value={props.value}
          onChange={props.onChange}
          disabled={isLocked(props)}
        />
      );
    // A group and a list are sections with fields of their own (AttrField), never one control.
    case 'GROUP':
    case 'LIST':
      return null;
  }
}
