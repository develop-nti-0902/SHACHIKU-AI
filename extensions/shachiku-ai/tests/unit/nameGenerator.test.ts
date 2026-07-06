/**
 * NameGenerator の単体テスト
 *
 * Tests:
 * - generateName() が名字＋名前の形式で文字列を返すこと
 * - isValidCustomName() が 1〜20 文字の入力を正しく検証すること
 */

import { describe, it, expect } from 'vitest';
import { generateName, getFamilyNames, getGivenNames, isValidCustomName } from '../../src/nameGenerator';

describe('NameGenerator', () => {
  describe('generateName()', () => {
    it('名字＋名前の形式（スペース区切り）で文字列を返す', () => {
      const name = generateName();
      expect(typeof name).toBe('string');
      expect(name).toContain(' ');

      const parts = name.split(' ');
      expect(parts).toHaveLength(2);

      const [family, given] = parts;
      expect(family.length).toBeGreaterThan(0);
      expect(given.length).toBeGreaterThan(0);
    });

    it('名字が FAMILY_NAMES リストに含まれる', () => {
      const familyNames = getFamilyNames();
      // 複数回テストして確率的に検証
      for (let i = 0; i < 20; i++) {
        const name = generateName();
        const family = name.split(' ')[0];
        expect(familyNames).toContain(family);
      }
    });

    it('名前が GIVEN_NAMES リストに含まれる', () => {
      const givenNames = getGivenNames();
      for (let i = 0; i < 20; i++) {
        const name = generateName();
        const given = name.split(' ')[1];
        expect(givenNames).toContain(given);
      }
    });

    it('毎回異なる名前が生成される可能性がある', () => {
      const names = new Set<string>();
      for (let i = 0; i < 50; i++) {
        names.add(generateName());
      }
      // 50 回中、少なくとも 2 種類以上生成されること（確率的）
      expect(names.size).toBeGreaterThan(1);
    });
  });

  describe('getFamilyNames()', () => {
    it('配列を返す', () => {
      const names = getFamilyNames();
      expect(Array.isArray(names)).toBe(true);
      expect(names.length).toBeGreaterThan(0);
    });

    it('元のリストを変更できない（コピーを返す）', () => {
      const names1 = getFamilyNames();
      const names2 = getFamilyNames();
      names1[0] = 'TEST_NAME';
      expect(names2[0]).not.toBe('TEST_NAME');
    });
  });

  describe('getGivenNames()', () => {
    it('配列を返す', () => {
      const names = getGivenNames();
      expect(Array.isArray(names)).toBe(true);
      expect(names.length).toBeGreaterThan(0);
    });

    it('元のリストを変更できない（コピーを返す）', () => {
      const names1 = getGivenNames();
      const names2 = getGivenNames();
      names1[0] = 'TEST_NAME';
      expect(names2[0]).not.toBe('TEST_NAME');
    });
  });

  describe('isValidCustomName()', () => {
    it('1 文字の名前は有効', () => {
      expect(isValidCustomName('A')).toBe(true);
    });

    it('20 文字の名前は有効', () => {
      expect(isValidCustomName('A'.repeat(20))).toBe(true);
    });

    it('空文字列は無効', () => {
      expect(isValidCustomName('')).toBe(false);
    });

    it('21 文字の名前は無効', () => {
      expect(isValidCustomName('A'.repeat(21))).toBe(false);
    });

    it('日本語の名前（5 文字）は有効', () => {
      expect(isValidCustomName('佐藤太郎')).toBe(true);
    });

    it('通常の長さの名前は有効', () => {
      expect(isValidCustomName('田中 太郎')).toBe(true);
      expect(isValidCustomName('John Smith')).toBe(true);
    });
  });
});
