/**
 * SEC-02B: the one rule for links handed to the system browser.
 */
import { safeHttpsURL } from '../externalLink';
import { isWebURL } from '../recipeDetailText';

describe('safeHttpsURL', () => {
  it.each([
    ['https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni', 'https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni'],
    ['https://www.youtube.com/watch?v=p3u8eiy3yHI', 'https://www.youtube.com/watch?v=p3u8eiy3yHI'],
    ['https://en.wikibooks.org/wiki/Cookbook:F%C3%A5rik%C3%A5l_(Norwegian_Lamb_and_Cabbage_Stew)', 'https://en.wikibooks.org/wiki/Cookbook:F%C3%A5rik%C3%A5l_(Norwegian_Lamb_and_Cabbage_Stew)'],
    ['https://example.com', 'https://example.com'],
    ['https://example.com/', 'https://example.com/'],
    ['https://example.com#top', 'https://example.com#top'],
    ['https://example.com?a=1', 'https://example.com?a=1'],
    ['https://shop.example.co.uk:8443/x', 'https://shop.example.co.uk:8443/x'],
    ['https://xn--bcher-kva.example/rezept', 'https://xn--bcher-kva.example/rezept'],
    ['  https://example.com/a  ', 'https://example.com/a'],
    ['HTTPS://Example.COM/Path', 'https://Example.COM/Path'],
  ])('accepts %s', (input, out) => {
    expect(safeHttpsURL(input)).toBe(out);
  });

  it.each([
    ['http', 'http://www.bbcgoodfood.com/recipes/1'],
    ['http upper case', 'HTTP://example.com/'],
    ['empty', ''],
    ['blank', '   '],
    ['no host', 'https://'],
    ['no host, path', 'https:///path'],
    ['single-label host', 'https://localhost/x'],
    ['IPv4 host', 'https://192.168.0.1/x'],
    ['IPv6 host', 'https://[::1]/x'],
    ['credentials', 'https://user:pass@example.com/x'],
    ['credentials without password', 'https://user@example.com/x'],
    ['space inside', 'https://example.com/a b'],
    ['tab inside', 'https://example.com/a\tb'],
    ['newline inside', 'https://example.com/a\nb'],
    ['control character', 'https://example.com/\u0000'],
    ['hyphen at label start', 'https://-bad.example.com/'],
    ['hyphen at label end', 'https://bad-.example.com/'],
    ['numeric top-level part', 'https://example.123/'],
    ['port 0', 'https://example.com:0/'],
    ['port too big', 'https://example.com:65536/'],
    // eslint-disable-next-line no-script-url -- a hostile input the check must refuse
    ['javascript', 'javascript:alert(1)'],
    ['data', 'data:text/html,hi'],
    ['ftp', 'ftp://example.org/recipe'],
    ['file', 'file:///etc/hosts'],
    ['protocol-relative', '//example.com/x'],
    ['bare host', 'example.com/recipe'],
    ['not a url', 'not a url'],
    ['missing slashes', 'https:example.com'],
    ['too long', `https://example.com/${'a'.repeat(2100)}`],
    ['unicode host (not punycode)', 'https://bücher.example/'],
  ])('refuses %s', (_why, input) => {
    expect(safeHttpsURL(input)).toBeNull();
  });

  it('refuses values that are not strings', () => {
    for (const v of [null, undefined, 42, {}, [], true]) {
      expect(safeHttpsURL(v)).toBeNull();
    }
  });

  it('isWebURL is the same rule (no second, looser check)', () => {
    expect(isWebURL('https://example.com/x')).toBe(true);
    expect(isWebURL('http://example.com/x')).toBe(false);
    expect(isWebURL('')).toBe(false);
    expect(isWebURL(null)).toBe(false);
  });
});
