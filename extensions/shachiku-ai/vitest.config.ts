import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    // Test directory
    include: ['tests/**/*.test.ts'],

    // Don't fail on empty test suite
    passWithNoTests: true,

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.d.ts',
        // 以下のファイルは VS Code ランタイムを必要とし、単体テスト不可。
        // カバレッジは integration test (@vscode/test-electron) で計測する。
        'src/extension.ts',
        'src/panel.ts',
        'src/statusProvider.ts',
      ],
      // Target: 70% line coverage (per SC-109)
      // 単体テスト可能なコアロジックに限定
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
      },
    },

    // Environment for VS Code extension tests
    environment: 'node',

    // Timeout for integration tests (extension host startup can be slow)
    testTimeout: 30000,
  },

  // Resolve paths relative to the extension directory
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      vscode: resolve(__dirname, 'tests/__mocks__/vscode'),
    },
  },
});
