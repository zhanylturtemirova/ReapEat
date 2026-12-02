/**
 * The developer sample-photo button (it uses Mac file paths) shows only in a development build
 * that runs in the iOS Simulator. Jest mocks the native `isSimulator` answer here; the real
 * constant is compiled into the Swift module (`#if targetEnvironment(simulator)`) and is not read
 * by this test.
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import DevSamplePicker from '../DevSamplePicker';
import { ThemeProvider } from '../../theme/ThemeContext';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockIsSimulator = jest.fn<boolean, []>();
jest.mock('../../integrations/recognition/TextRecognizer', () => ({
  ...jest.requireActual('../../integrations/recognition/TextRecognizer'),
  isRunningOnSimulator: () => mockIsSimulator(),
}));

const g = globalThis as unknown as { __DEV__: boolean };

function show() {
  render(
    <ThemeProvider>
      <DevSamplePicker onPick={() => {}} />
    </ThemeProvider>,
  );
}

describe('DevSamplePicker visibility', () => {
  const devBefore = g.__DEV__;
  afterEach(() => {
    g.__DEV__ = devBefore;
    mockIsSimulator.mockReset();
  });

  it('is shown when __DEV__ is true and the app runs in the simulator', () => {
    g.__DEV__ = true;
    mockIsSimulator.mockReturnValue(true);
    show();
    expect(screen.getByTestId('dev-sample-box')).toBeTruthy();
    expect(
      screen.getByText('Developer: use a sample photo from this Mac'),
    ).toBeTruthy();
  });

  it('is hidden on a physical iPhone (isSimulator false) even when __DEV__ is true', () => {
    g.__DEV__ = true;
    mockIsSimulator.mockReturnValue(false);
    show();
    expect(screen.queryByTestId('dev-sample-box')).toBeNull();
    expect(screen.queryByTestId('dev-sample-toggle')).toBeNull();
    expect(screen.queryByText(/sample photo/i)).toBeNull();
  });

  it('is hidden when __DEV__ is false even in the simulator', () => {
    g.__DEV__ = false;
    mockIsSimulator.mockReturnValue(true);
    show();
    expect(screen.queryByTestId('dev-sample-box')).toBeNull();
    expect(screen.queryByText(/sample photo/i)).toBeNull();
  });

  it('is hidden when both are false', () => {
    g.__DEV__ = false;
    mockIsSimulator.mockReturnValue(false);
    show();
    expect(screen.queryByTestId('dev-sample-box')).toBeNull();
  });
});
