import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defineConfig } from '@vscode/test-cli';

const workspaceFolder = path.join(os.tmpdir(), 'latex-graphics-helper-vscode-test-workspace');
fs.mkdirSync(workspaceFolder, { recursive: true });

export default defineConfig({
	files: ['out/test/**/*.test.js', 'out/test/**/*.test.mjs'],
	version: '1.107.0',
	workspaceFolder,
	mocha: {
		ui: 'bdd',
		timeout: 20000,
	},
});
