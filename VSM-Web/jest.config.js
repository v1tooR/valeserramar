module.exports = {
  preset: "jest-expo",
  resolver: "react-native-reanimated/jest/resolver",
  testMatch: ["**/tests/**/*.test.ts"],
  testPathIgnorePatterns: ["/node_modules/"],
};
