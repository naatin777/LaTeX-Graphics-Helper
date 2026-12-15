import { expect } from 'chai';

import type { DeleteFn, DeleteOptions } from '../../utils/delete_path.js';
import { deleteWithFallback } from '../../utils/delete_path.js';
import vscode from '../vscode_api.js';

describe('deleteWithFallback', () => {
    const uri = vscode.Uri.file('/tmp/target.pdf');

    context('useTrash が true のとき', () => {
        it('ゴミ箱への移動を試みる', async () => {
            const calls: DeleteOptions[] = [];
            const deleteFn: DeleteFn = async (_uri, options) => {
                calls.push(options);
            };

            await deleteWithFallback(deleteFn, uri, { useTrash: true });

            expect(calls).to.deep.equal([{ recursive: undefined, useTrash: true }]);
        });

        it('ゴミ箱へ移動できない場合は完全削除にフォールバックする', async () => {
            const calls: DeleteOptions[] = [];
            const deleteFn: DeleteFn = async (_uri, options) => {
                calls.push(options);
                if (calls.length === 1) {
                    throw new Error('trash unavailable');
                }
            };

            await deleteWithFallback(deleteFn, uri, { useTrash: true, recursive: true });

            expect(calls).to.deep.equal([
                { recursive: true, useTrash: true },
                { recursive: true, useTrash: false },
            ]);
        });
    });

    context('useTrash が false または未指定のとき', () => {
        it('完全削除する', async () => {
            const calls: DeleteOptions[] = [];
            const deleteFn: DeleteFn = async (_uri, options) => {
                calls.push(options);
            };

            await deleteWithFallback(deleteFn, uri);

            expect(calls).to.deep.equal([{ recursive: undefined, useTrash: false }]);
        });
    });
});
