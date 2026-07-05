/**
 * NameGenerator: 日本企業風の社員名をランダム生成する
 *
 * Phase 0 では固定名 "社員" を使用し、関数のみ実装。
 * Phase 1 以降で本格的に使用する。
 */

// 名字リスト
const FAMILY_NAMES = [
  '田中', '佐藤', '鈴木', '高橋', '渡辺',
  '伊藤', '山本', '中村', '小林', '加藤',
  '吉田', '山田', '佐々木', '山口', '松本',
  '井上', '木村', '林', '清水', '山崎',
];

// 名前リスト
const GIVEN_NAMES = [
  '太郎', '花子', '一郎', '美香', '健太',
  '優子', '大輔', '恵子', '翔太', '麻美',
  '拓也', '奈々', '慎二', '智子', '大輔',
  '亮太', '麻衣', '浩二', '香織', '隆',
];

/**
 * ランダムな社員名を生成する
 */
export function generateName(): string {
  const family = FAMILY_NAMES[Math.floor(Math.random() * FAMILY_NAMES.length)];
  const given = GIVEN_NAMES[Math.floor(Math.random() * GIVEN_NAMES.length)];
  return family + ' ' + given;
}

/**
 * 名字リストを取得する
 */
export function getFamilyNames(): string[] {
  return [...FAMILY_NAMES];
}

/**
 * 名前リストを取得する
 */
export function getGivenNames(): string[] {
  return [...GIVEN_NAMES];
}

/**
 * カスタム名が有効かどうかを検証する
 */
export function isValidCustomName(name: string): boolean {
  return name.length >= 1 && name.length <= 20;
}
