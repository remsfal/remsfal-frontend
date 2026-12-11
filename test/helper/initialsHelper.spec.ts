import { describe, test, expect } from 'vitest';
import { getInitials } from '@/helper/initialsHelper';

describe('getInitials', () => {
  test.each([
    ['Max Mustermann', 'MM'],
    ['max von mustermann', 'MM'],
    ['Cher', 'C'],
    ['  Jan   Özdemir  ', 'JÖ'],
    ['', ''],
    ['   ', ''],
    [null, ''],
    [undefined, ''],
  ])('%s → "%s"', (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });

  test('keeps characters outside the BMP intact', () => {
    expect(getInitials('𝒜da Lovelace')).toBe('𝒜L');
  });
});
