/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
    testEnvironment: 'node',
    transform: {
        '^.+.tsx?$': ['ts-jest', {}],
    },
    testPathIgnorePatterns: [
        './default-ruleset',
    ],
    collectCoverageFrom: ['src/**/*.ts'],
    coverageReporters: ['json', 'lcov', 'text-summary'],

};