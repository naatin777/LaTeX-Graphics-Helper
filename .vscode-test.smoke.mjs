import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
    files: 'out/smoke/smoke/*.smoke.test.js',
    version: '1.107.0',
    workspaceFolder: process.cwd(),
    mocha: {
        ui: 'bdd',
        timeout: 60000,
    },
});
