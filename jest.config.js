// force timezone to UTC to allow tests to work regardless of local timezone
// generally used by snapshots, but can affect specific tests
process.env.TZ = 'UTC';

module.exports = {
  // Jest configuration provided by Grafana scaffolding
  ...require('./.config/jest.config'),
  // Unit tests live outside src, in tests/unit (grouped by page); tests/e2e belongs to Playwright
  testMatch: ['<rootDir>/tests/unit/**/*.{spec,test}.{js,jsx,ts,tsx}'],
};
