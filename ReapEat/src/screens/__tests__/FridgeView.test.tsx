import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import FridgeView, { FridgeViewProps } from '../FridgeView';
import { ThemeProvider } from '../../theme/ThemeContext';
import { createSampleFridge } from '../../data/sampleFridge';
import { Ingredient } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const NOW = new Date(2026, 10, 19, 12, 0, 0);

function renderView(over: Partial<FridgeViewProps> = {}) {
  const props: FridgeViewProps = {
    mode: 'real',
    status: 'ready',
    error: null,
    items: [],
    now: NOW,
    onTrySample: jest.fn(),
    onBackToReal: jest.fn(),
    onRetry: jest.fn(),
    onCook: jest.fn(),
    onAdd: jest.fn(),
    ...over,
  };
  render(
    <ThemeProvider>
      <FridgeView {...props} />
    </ThemeProvider>,
  );
  return props;
}

const realItem = (name: string, days: number | null): Ingredient => ({
  id: name,
  name,
  quantity: 250,
  unit: 'g',
  expiryDate: days === null ? null : new Date(2026, 10, 19 + days),
  dateType: days === null ? 'unknown' : 'useby',
  manufactureDate: null,
  isSample: false,
});

describe('Fridge view: empty real fridge', () => {
  it('explains that the fridge is empty and offers hand or photo entry', () => {
    renderView();
    expect(screen.getByText('My little fridge')).toBeTruthy();
    expect(screen.getByText('Your fridge is empty')).toBeTruthy();
    // scanning exists now, so the false "not available yet" sentence is gone
    expect(screen.queryByText(/not available yet/)).toBeNull();
    expect(screen.getByTestId('fridge-empty-ghost').props.source).toBe(
      require('../../assets/reference').ghostNormal,
    );
    expect(screen.getByText(/by hand or with a photo/)).toBeTruthy();
    expect(screen.queryByTestId('cook-cta')).toBeNull();
  });

  it('offers the sample fridge and a working add action', () => {
    const props = renderView();
    fireEvent.press(screen.getByText('Try a sample fridge'));
    expect(props.onTrySample).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByTestId('empty-add'));
    expect(props.onAdd).toHaveBeenCalledTimes(1);
    const plus = screen.getByTestId('add-button');
    expect(plus.props.accessibilityState?.disabled).toBeFalsy();
    fireEvent.press(plus);
    expect(props.onAdd).toHaveBeenCalledTimes(2);
  });
});

describe('Fridge view: sample fridge', () => {
  const items = createSampleFridge(NOW);

  it('is labelled as sample data everywhere', () => {
    renderView({ mode: 'sample', items });
    expect(screen.getByText('Sample fridge')).toBeTruthy();
    expect(screen.getByText('Example food, not yours')).toBeTruthy();
    expect(screen.getAllByText('Sample').length).toBe(4);
  });

  it('shows name, quantity, date type and date on each card', () => {
    renderView({ mode: 'sample', items });
    expect(screen.getByText('Spinach')).toBeTruthy();
    expect(screen.getByText('100 g')).toBeTruthy();
    expect(screen.getByText('Use by 20 Nov')).toBeTruthy();
    expect(screen.getByText('3 pieces')).toBeTruthy();
    expect(screen.getByText('Best before 21 Nov')).toBeTruthy();
    expect(screen.getByText('Best before 28 Nov')).toBeTruthy();
    expect(screen.getByText('Date not set')).toBeTruthy();
  });

  it('puts a costumed ghost only above the two near-date cards', () => {
    renderView({ mode: 'sample', items });
    expect(screen.getAllByTestId('ghost-reaper').length).toBe(2);
  });

  it('describes near-date cards to VoiceOver without any safety claim', () => {
    renderView({ mode: 'sample', items });
    const spinach = screen.getByTestId('card-sample-spinach');
    expect(spinach.props.accessibilityLabel).toBe(
      'Spinach, 100 g, Use by 20 Nov, use soon, sample item',
    );
    const bread = screen.getByTestId('card-sample-bread');
    expect(bread.props.accessibilityLabel).toBe(
      'Bread, 4 slices, Date not set, sample item',
    );
    expect(spinach.props.accessibilityLabel).not.toMatch(/safe|spoil|fresh/i);
  });

  it('does not add from the sample fridge and explains why', () => {
    const props = renderView({ mode: 'sample', items });
    expect(screen.queryByTestId('sample-add-note')).toBeNull();
    fireEvent.press(screen.getByTestId('add-button'));
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(screen.getByTestId('sample-add-note')).toBeTruthy();
    expect(screen.getByText(/saved to your real fridge/)).toBeTruthy();
    fireEvent.press(screen.getByText('Back to my fridge'));
    expect(props.onBackToReal).toHaveBeenCalledTimes(1);
  });

  it('goes back to the real fridge and opens the Cook tab', () => {
    const props = renderView({ mode: 'sample', items });
    fireEvent.press(screen.getByText('Back to my fridge'));
    expect(props.onBackToReal).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('cook-cta'));
    expect(props.onCook).toHaveBeenCalledTimes(1);
  });
});

describe('Fridge view: real items', () => {
  it('shows real cards without sample labels', () => {
    renderView({
      items: [realItem('Milk', 1), realItem('Rice', null)],
    });
    expect(screen.queryByText('Sample')).toBeNull();
    expect(screen.queryByTestId('sample-banner')).toBeNull();
    expect(screen.getByText('Milk')).toBeTruthy();
    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getAllByTestId('ghost-reaper').length).toBe(1);
  });

  it('keeps an odd last card in its column', () => {
    renderView({
      items: [realItem('A', 5), realItem('B', 6), realItem('C', 7)],
    });
    expect(screen.getByText('C')).toBeTruthy();
  });
});

describe('Fridge view: a date that has passed', () => {
  it('says so in visible text, keeps the ghost, and makes no safety claim', () => {
    renderView({ items: [realItem('Old milk', -1)] });
    expect(screen.getByText('Use by 18 Nov')).toBeTruthy();
    expect(screen.getByText('Date has passed')).toBeTruthy();
    expect(screen.getAllByTestId('ghost-reaper').length).toBe(1);
    const card = screen.getByTestId('card-Old milk');
    expect(card.props.accessibilityLabel).toContain('date has passed');
    expect(card.props.accessibilityLabel).not.toMatch(/safe|spoil|bad|rotten/i);
  });

  it('shows no such text for today, the future, or an unknown date', () => {
    renderView({
      items: [
        realItem('Today', 0),
        realItem('Later', 5),
        realItem('Undated', null),
      ],
    });
    expect(screen.queryByText('Date has passed')).toBeNull();
  });
});

describe('Fridge view: loading and error', () => {
  it('shows a loading state, not an empty fridge', () => {
    renderView({ status: 'loading' });
    expect(screen.getByText('Opening your fridge…')).toBeTruthy();
    expect(screen.queryByText('Your fridge is empty')).toBeNull();
  });

  it('shows an error with retry and never an empty-fridge success', () => {
    const props = renderView({ status: 'error', error: 'disk full' });
    expect(screen.getByText('Your fridge did not open')).toBeTruthy();
    expect(screen.getByText(/disk full/)).toBeTruthy();
    expect(screen.queryByText('Your fridge is empty')).toBeNull();
    fireEvent.press(screen.getByText('Try again'));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
  });
});
