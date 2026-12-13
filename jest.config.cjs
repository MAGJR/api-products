/** @type {import('jest').Config} */
module.exports = {
    clearMocks: true,
    testEnvironment: 'node',
    roots: ['<rootDir>/tests'],
    testMatch: ['**/*.spec.ts'],
    transform: {
        '^.+\\.tsx?$': ['@swc/jest']
    },
    moduleFileExtensions: ['ts', 'js', 'json']
}
