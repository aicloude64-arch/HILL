import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const securityRulesPlugin = require('@firebase/eslint-plugin-security-rules');

export default [securityRulesPlugin.flatRecommended];
