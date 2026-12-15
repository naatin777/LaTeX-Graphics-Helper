import * as vscodeModule from 'vscode';

// .mts test files hang the test extension host on `import 'vscode'`;
// route the API object through this CommonJS module instead.
export = vscodeModule;
