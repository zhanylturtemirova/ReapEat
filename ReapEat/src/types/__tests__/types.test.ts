import {
  DEFAULT_USER_PREFERENCES,
  InsufficientStockError,
  NetworkUnavailableError,
  RecognitionTimeoutError,
} from '../index';

describe('Default user preferences', () => {
  it('has pantryEnabled true by default', () => {
    expect(DEFAULT_USER_PREFERENCES.pantryEnabled).toBe(true);
  });
  it('has compositionPolicy markAndInclude', () => {
    expect(DEFAULT_USER_PREFERENCES.compositionPolicy).toBe('markAndInclude');
  });
  it('has thresholdN 1', () => {
    expect(DEFAULT_USER_PREFERENCES.thresholdN).toBe(1);
  });
  it('has appearance system', () => {
    expect(DEFAULT_USER_PREFERENCES.appearance).toBe('system');
  });
});

describe('Error classes', () => {
  it('InsufficientStockError carries ingredientId, requested, available', () => {
    const err = new InsufficientStockError('abc-123', 5, 2);
    expect(err.name).toBe('InsufficientStockError');
    expect(err.ingredientId).toBe('abc-123');
    expect(err.requested).toBe(5);
    expect(err.available).toBe(2);
  });

  it('RecognitionTimeoutError has correct name', () => {
    const err = new RecognitionTimeoutError();
    expect(err.name).toBe('RecognitionTimeoutError');
  });

  it('NetworkUnavailableError carries operation', () => {
    const err = new NetworkUnavailableError('recipeSearch');
    expect(err.name).toBe('NetworkUnavailableError');
    expect(err.operation).toBe('recipeSearch');
  });
});
