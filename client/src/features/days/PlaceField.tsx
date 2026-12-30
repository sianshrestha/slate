/**
 * Search field for the place whose sun times and weather are looked up.
 *
 * @packageDocumentation
 */
import type { Place, WeatherPoint } from '@slate/shared';
import { useEffect, useId, useState, type KeyboardEvent, type Ref } from 'react';
import { CONTROL, describe, Field } from '../../components/ui/field';
import { cn } from '../../lib/cn';
import { useDebounced } from '../../lib/useDebounced';
import { usePlaces } from './useDays';

/** Properties of {@link PlaceField}. */
export interface PlaceFieldProps {
  /** The chosen place. */
  value: WeatherPoint | undefined;
  /** Called with the chosen place, or `undefined` as soon as the text no longer belongs to it. */
  onChange: (place: WeatherPoint | undefined) => void;
  /** What is wrong with the value. */
  error: string | undefined;
  /** The input, so that a form can move the focus to it. */
  ref?: Ref<HTMLInputElement>;
}

/**
 * Writes a place so that it cannot be confused with another one of the same name.
 *
 * @param place - The place.
 * @returns For example "Cologne, North Rhine-Westphalia, Germany".
 */
function nameOf(place: Place): string {
  return [place.name, place.region, place.country].filter(Boolean).join(', ');
}

/**
 * Suggests places while the user types. Only a place from the list counts, because a typed name has
 * no coordinates.
 *
 * @param props - Chosen place, error and what to do on a choice.
 * @returns The field with its list.
 */
export function PlaceField(props: PlaceFieldProps) {
  const { value, onChange, error, ref } = props;
  const id = useId();
  const [text, setText] = useState(value?.name ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = text.trim();
  const query = useDebounced(typed, 300);
  const search = usePlaces(open ? query : '');
  const places = (query === typed ? search.data : undefined) ?? [];
  const listed = open && places.length > 0;

  useEffect(() => {
    // The browser scrolls to what has the focus, but that stays in the input.
    if (listed) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [listed, active, id]);

  const choose = (place: Place) => {
    const { latitude, longitude, timezone } = place;
    setText(nameOf(place));
    setOpen(false);
    onChange({ name: nameOf(place), latitude, longitude, timezone });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!listed) return;
    const place = places[active];
    if (event.key === 'ArrowDown') setActive((active + 1) % places.length);
    else if (event.key === 'ArrowUp') setActive((active + places.length - 1) % places.length);
    else if (event.key === 'Enter' && place) choose(place);
    else if (event.key === 'Escape') setOpen(false);
    else return;
    // Otherwise Enter would also send the form, and Escape close the dialog.
    event.preventDefault();
  };

  let status = '';
  if (open && typed.length >= 2) {
    if (query !== typed || search.isPending) status = 'Searching …';
    else if (search.isError) status = search.error.message;
    else if (places.length === 0) status = 'No place found. Try the nearest town.';
  }

  return (
    <Field
      id={id}
      label="Place for sun and weather"
      hint="Type a town and choose it from the list"
      error={error}
    >
      <input
        ref={ref}
        {...describe(id, error, 'hint')}
        role="combobox"
        aria-expanded={listed}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={listed ? `${id}-${active}` : undefined}
        autoComplete="off"
        className={CONTROL}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(0);
          if (value) onChange(undefined);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setOpen(false);
        }}
      />
      <p role="status" className="text-body-sm text-text-secondary empty:hidden">
        {status}
      </p>
      {/* In the flow of the page, because a list that floats would be cut off by the dialog. */}
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label="Places"
        hidden={!listed}
        className="max-h-56 overflow-y-auto rounded-sm border"
      >
        {places.map((place, index) => (
          // The keyboard is handled by the input, which keeps the focus.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events
          <li
            key={`${place.latitude} ${place.longitude}`}
            id={`${id}-${index}`}
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            className={cn(
              'flex min-h-11 cursor-pointer items-center px-3 py-1 hover:bg-surface-sunken',
              index === active && 'bg-accent-soft hover:bg-accent-soft',
            )}
            // Keeps the focus in the input, so that the list is still there for the click.
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={() => {
              choose(place);
            }}
          >
            {nameOf(place)}
          </li>
        ))}
      </ul>
    </Field>
  );
}
