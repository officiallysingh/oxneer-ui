'use client';

import {
  DatePicker,
  DateTimePicker,
  Input,
  OffsetDateTimePicker,
  OffsetTimePicker,
  TimePicker,
  YearPicker,
} from '@oxneer/ui';

import { dataTypeOf, ruleOf } from '@/lib/attributes/definition';
import { textOf } from '@/lib/attributes/form-values';
import { DAY_OPTIONS, MONTH_OPTIONS } from '@/lib/attributes/calendar';

import { ChoiceControl } from './AttrFieldChoice';
import { boxClassOf, isLocked, namingOf, numberOf, type AttrControlProps } from './AttrFieldParts';

/**
 * A point or a part of the calendar: a date, a time, both, a year, a month. Each is kept as the
 * text the backend reads it from (`2026-05-17`, `10:30`, `2026-05`, `MAY`).
 */
export function AttrFieldCalendar(props: AttrControlProps) {
  const { definition, attrs, value, onChange, id, readOnly, disabled } = props;
  const typed = textOf(value);
  const keep = (text: string) => onChange(text === '' ? undefined : text);
  const picker = {
    id,
    value: typed || undefined,
    onChange: keep,
    placeholder: attrs['html:placeholder'],
    disabled: isLocked(props),
  };

  switch (dataTypeOf(definition)) {
    case 'LOCAL_DATE':
      return <DatePicker {...picker} />;
    case 'LOCAL_TIME':
      return <TimePicker {...picker} />;
    case 'LOCAL_DATE_TIME':
      return <DateTimePicker {...picker} />;
    case 'OFFSET_DATE_TIME':
      return <OffsetDateTimePicker {...picker} />;
    case 'OFFSET_TIME':
      return <OffsetTimePicker {...picker} />;
    case 'YEAR':
      return (
        <YearPicker
          {...picker}
          minYear={numberOf(attrs['html:min'] ?? ruleOf(definition, 'MIN')?.min)}
          maxYear={numberOf(attrs['html:max'] ?? ruleOf(definition, 'MAX')?.max)}
        />
      );
    case 'YEAR_MONTH':
      return (
        <Input
          id={id}
          type="month"
          value={typed}
          min={attrs['html:min']}
          max={attrs['html:max']}
          readOnly={readOnly}
          disabled={disabled}
          onChange={(event) => keep(event.target.value)}
          className={boxClassOf(attrs)}
          {...namingOf(props)}
        />
      );
    case 'MONTH':
    case 'DAY_OF_WEEK': {
      const options = dataTypeOf(definition) === 'MONTH' ? MONTH_OPTIONS : DAY_OPTIONS;
      return (
        <ChoiceControl
          {...props}
          options={options}
          mode="select"
          selected={typed ? [typed] : []}
          onSelect={([picked]) => onChange(picked)}
          placeholder={attrs['html:placeholder'] ?? 'Select…'}
        />
      );
    }
    default:
      return null;
  }
}
