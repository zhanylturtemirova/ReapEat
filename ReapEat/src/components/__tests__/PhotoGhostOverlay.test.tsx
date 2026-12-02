/**
 * PhotoGhostOverlay (task 41, requirement 26) in Jest. The overlay, IngredientCard (Fridge) and
 * CookLotCard (Cook list) must agree on the ghost for the same lot and the same `now` (R26.2,
 * R26.3). This is an example table over many dates, not a property test (`fast-check` is not
 * installed). It proves the logic and the layout props, not how the screen looks on a phone.
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react-native';
import PhotoGhostOverlay, { PHOTO_GHOST_LAYOUT } from '../PhotoGhostOverlay';
import IngredientCard from '../IngredientCard';
import CookLotCard from '../CookLotCard';
import { ThemeProvider } from '../../theme/ThemeContext';
import { DateType, Ingredient } from '../../types';
import {
  BEST_BEFORE_PASSED_NOTE,
  isNearDate,
  USE_BY_PASSED_NOTE,
} from '../../domain/nearDate';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const NOW = new Date(2026, 10, 30, 12, 0, 0);
const at = (offset: number) => new Date(2026, 10, 30 + offset, 12);

function lot(
  dateType: DateType,
  offset: number | null,
  over: Partial<Ingredient> = {},
): Ingredient {
  return {
    id: `l-${dateType}-${offset}`,
    name: 'Stored Name',
    quantity: 250,
    unit: 'g',
    expiryDate: offset === null ? null : at(offset),
    dateType,
    manufactureDate: null,
    isSample: false,
    ...over,
  };
}

const wrap = (node: React.ReactElement) =>
  render(<ThemeProvider>{node}</ThemeProvider>);

describe('PhotoGhostOverlay', () => {
  it('shows the stored name, quantity and date label with the photo, and the ghost for a near lot', () => {
    wrap(
      <PhotoGhostOverlay
        photoUri="/tmp/photo.jpg"
        lot={lot('useby', 1)}
        now={NOW}
      />,
    );
    expect(screen.getByTestId('overlay-name').props.children).toBe(
      'Stored Name',
    );
    expect(screen.getByText('250 g')).toBeTruthy();
    expect(screen.getByText('Use by 1 Dec')).toBeTruthy();
    expect(screen.getByTestId('overlay-photo').props.source).toEqual({
      uri: 'file:///tmp/photo.jpg',
    });
    expect(screen.getByTestId('overlay-ghost')).toBeTruthy();
    expect(screen.queryByText('Date has passed')).toBeNull();
    expect(screen.getByTestId('overlay-texts').props.accessibilityLabel).toBe(
      'Stored Name, 250 g, Use by 1 Dec, use soon',
    );
  });

  it('a passed date keeps the ghost and shows "Date has passed" (and the Date_Rules_Module warning)', () => {
    wrap(
      <PhotoGhostOverlay
        photoUri="/tmp/p.jpg"
        lot={lot('bestbefore', -2)}
        now={NOW}
      />,
    );
    expect(screen.getByTestId('overlay-ghost')).toBeTruthy();
    expect(screen.getByText('Date has passed')).toBeTruthy();
    expect(screen.getByTestId('overlay-passed-note').props.children).toBe(
      BEST_BEFORE_PASSED_NOTE,
    );
    expect(screen.getByTestId('overlay-texts').props.accessibilityLabel).toBe(
      'Stored Name, 250 g, Best before 28 Nov, use soon, date has passed',
    );
  });

  it('an expired Use by lot uses the Use by note', () => {
    wrap(
      <PhotoGhostOverlay
        photoUri="/tmp/p.jpg"
        lot={lot('useby', -1)}
        now={NOW}
      />,
    );
    expect(screen.getByTestId('overlay-passed-note').props.children).toBe(
      USE_BY_PASSED_NOTE,
    );
  });

  it.each([
    ['a far Use by date', lot('useby', 5)],
    ['a far Best before date', lot('bestbefore', 9)],
    ['Use by in 3 days (threshold is 2)', lot('useby', 3)],
    ['Best before in 4 days (threshold is 3)', lot('bestbefore', 4)],
    ['an unknown date type', lot('unknown', null)],
    ['a date type with no date', lot('useby', null)],
  ])('no ghost and no passed text for %s', (_name, l) => {
    wrap(<PhotoGhostOverlay photoUri="/tmp/p.jpg" lot={l} now={NOW} />);
    expect(screen.queryByTestId('overlay-ghost')).toBeNull();
    expect(screen.queryByTestId('overlay-ghost-strip')).toBeNull();
    expect(screen.queryByText('Date has passed')).toBeNull();
    expect(screen.queryByTestId('overlay-passed-note')).toBeNull();
  });

  it('a lot with no date shows "Date not set"; the label never mentions use soon', () => {
    wrap(
      <PhotoGhostOverlay
        photoUri="/tmp/p.jpg"
        lot={lot('unknown', null)}
        now={NOW}
      />,
    );
    expect(screen.getByText('Date not set')).toBeTruthy();
    expect(screen.getByTestId('overlay-texts').props.accessibilityLabel).toBe(
      'Stored Name, 250 g, Date not set',
    );
  });

  it('layout: the ghost is in a strip above the photo, ignores touches, overlaps the photo corner only, and the texts are outside the strip', () => {
    wrap(
      <PhotoGhostOverlay
        photoUri="/tmp/p.jpg"
        lot={lot('useby', 0)}
        now={NOW}
      />,
    );
    const strip = screen.getByTestId('overlay-ghost-strip');
    expect(strip.props.pointerEvents).toBe('none');
    const flat = (s: unknown) =>
      Object.assign({}, ...([] as unknown[]).concat(s ?? []));
    expect(flat(strip.props.style).height).toBe(PHOTO_GHOST_LAYOUT.stripHeight);
    expect(flat(strip.props.style).alignItems).toBe('flex-end');
    expect(PHOTO_GHOST_LAYOUT.overlapOnPhoto).toBeLessThan(
      PHOTO_GHOST_LAYOUT.ghostHeight / 2,
    );
    expect(
      PHOTO_GHOST_LAYOUT.stripHeight + PHOTO_GHOST_LAYOUT.overlapOnPhoto,
    ).toBe(PHOTO_GHOST_LAYOUT.ghostHeight);
    // the name, quantity and date are not descendants of the ghost strip
    expect(within(strip).queryAllByText(/./)).toHaveLength(0);
    // ghost is a still image: an Image, no animation props
    expect(screen.getByTestId('overlay-ghost').props.source).toBeDefined();
  });
});

describe('agreement of the Fridge card, the Cook list and the Scan_Result (R26.2, R26.3)', () => {
  const types: DateType[] = ['useby', 'bestbefore'];
  const offsets = [-10, -3, -2, -1, 0, 1, 2, 3, 4, 5, 30];
  const cases: Array<[string, Ingredient]> = [
    ['unknown type, no date', lot('unknown', null)],
    ['useby, no date', lot('useby', null)],
  ];
  for (const t of types) {
    for (const o of offsets) {
      cases.push([`${t} ${o >= 0 ? '+' : ''}${o} days`, lot(t, o)]);
    }
  }

  it.each(cases)('%s', (_name, l) => {
    const fridge = wrap(
      <IngredientCard ingredient={l} now={NOW} reserveGhostSlot />,
    );
    const onFridge = screen.queryByTestId('ghost-reaper') !== null;
    fridge.unmount();

    const cook = wrap(
      <CookLotCard lot={l} now={NOW} selected={false} selectable />,
    );
    const onCook = screen.queryByTestId(`cook-ghost-${l.id}`) !== null;
    cook.unmount();

    wrap(<PhotoGhostOverlay photoUri="/tmp/p.jpg" lot={l} now={NOW} />);
    const onResult = screen.queryByTestId('overlay-ghost') !== null;

    expect(onFridge).toBe(isNearDate(l, NOW));
    expect(onCook).toBe(onFridge);
    expect(onResult).toBe(onFridge);
  });
});
