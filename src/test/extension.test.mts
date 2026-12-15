import { expect } from 'chai';

import vscode from './vscode_api.js';

describe('拡張機能', () => {
    const extensionId = 'naatin777.latex-graphics-helper';

    after(() => {
        vscode.window.showInformationMessage('All tests done!');
    });

    it('拡張機能がインストールされている', () => {
        const extension = vscode.extensions.getExtension(extensionId);

        expect(extension).to.not.equal(undefined);
    });

    it('拡張機能を有効化できる', async () => {
        const extension = vscode.extensions.getExtension(extensionId)!;

        await extension.activate();

        expect(extension.isActive).to.equal(true);
    });
});
