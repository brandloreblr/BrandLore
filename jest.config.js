const nextJest = require('next/jest')

const createJestConfig = nextJest({
  // Points to your Next.js app root (where next.config.js lives)
  dir: './',
})

const customJestConfig = {
  // Run this file before each test suite
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // Use jsdom so React components can render (simulates a browser)
  testEnvironment: 'jest-environment-jsdom',

  // So you can use @/ imports in tests (matches your tsconfig paths)
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },

  // Where Jest looks for test files
  testMatch: [
    '**/__tests__/**/*.[jt]s?(x)',
    '**/?(*.)+(spec|test).[jt]s?(x)',
  ],

  // What to ignore
  testPathIgnorePatterns: [
    '<rootDir>/.next/',
    '<rootDir>/node_modules/',
    '<rootDir>/e2e/',       // keeps Playwright tests separate
  ],

  // Coverage report (run with: npm run test:coverage)
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/layout.tsx',   // Next.js layouts rarely need tests
    '!src/lib/supabase/**', // covered separately with mocks
    '!src/components/ui/**' // skip shadcn/ui primitives
  ],
}

// createJestConfig wraps your config with Next.js defaults (SWC transforms, etc.)
module.exports = createJestConfig(customJestConfig) 