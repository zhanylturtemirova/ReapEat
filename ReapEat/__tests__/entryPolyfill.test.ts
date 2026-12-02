/**
 * Regression for the Save failure seen on the simulator (2026-11-24): uuid v4 threw
 * "crypto.getRandomValues() not supported" under Hermes.
 *
 * Limits of Jest: Node has its own crypto, so these tests cannot show that Hermes now
 * has getRandomValues. They only guard the wiring: index.js loads the polyfill first,
 * and createNew works when a global crypto comes only from that polyfill module.
 * The real proof is a run in the simulator or on a device.
 */
// @types/node is not installed, so Node modules are loaded with require.
const fs = require('fs');
const path = require('path');

describe('index.js entry point', () => {
  it('imports react-native-get-random-values before anything else', () => {
    const source = fs.readFileSync(
      path.join(__dirname, '..', 'index.js'),
      'utf8',
    );
    const imports = source
      .split('\n')
      .map((line: string) => line.trim())
      .filter((line: string) => line.startsWith('import '));
    expect(imports[0]).toBe("import 'react-native-get-random-values';");
  });
});

describe('InventoryService.createNew with the polyfill', () => {
  const g = globalThis as unknown as { crypto?: unknown };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

  afterEach(() => {
    if (original) {
      Object.defineProperty(globalThis, 'crypto', original);
    } else {
      delete g.crypto;
    }
    jest.resetModules();
  });

  it('creates a uuid when the mocked polyfill provides crypto.getRandomValues', () => {
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const install = jest.fn(() => {
      Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        writable: true,
        value: {
          getRandomValues: (a: Uint8Array) => {
            for (let i = 0; i < a.length; i++) {
              a[i] = (i * 37 + 11) % 256;
            }
            return a;
          },
        },
      });
    });
    jest.doMock('react-native-get-random-values', () => install());
    jest.doMock('react-native-sqlite-storage', () => ({
      __esModule: true,
      default: { enablePromise: jest.fn(), openDatabase: jest.fn() },
    }));
    jest.isolateModules(() => {
      require('react-native-get-random-values');
      const { InventoryService } = require('../src/storage/InventoryService');
      const item = InventoryService.createNew({
        name: 'Milk',
        quantity: 1,
        unit: 'l',
        expiryDate: null,
        manufactureDate: null,
        dateType: 'unknown',
        isSample: false,
      });
      expect(install).toHaveBeenCalledTimes(1);
      expect(item.id).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});

export {};
