import * as assert from 'node:assert';

import { expect } from 'chai';

import { execFileInWorkspace } from '../../utils/exec_file_in_workspace.js';
import vscode from '../vscode_api.js';

describe('execFileInWorkspace', () => {
    const workspaceFolder: vscode.WorkspaceFolder = {
        uri: vscode.Uri.file('/'),
        name: 'test-workspace',
        index: 0,
    };

    context('正常終了するとき', () => {
        it('標準出力を文字列として返す', async () => {
            const args = ['-e', 'console.log("file1 file2")'];

            const stdout = await execFileInWorkspace('node', args, workspaceFolder);

            expect(stdout.trim()).to.equal('file1 file2');
        });

        it('allowStderr が有効なら標準エラーに警告が出ても標準出力を返す', async () => {
            const args = ['-e', 'console.error("harmless warning"); console.log("ok")'];

            const stdout = await execFileInWorkspace('node', args, workspaceFolder, {
                allowStderr: true,
            });

            expect(stdout.trim()).to.equal('ok');
        });
    });

    context('エラーが発生するとき', () => {
        it('allowStderr 未指定で標準エラー出力がある場合は例外を投げる', async () => {
            const args = ['-e', 'console.error("command not found")'];

            await assert.rejects(
                execFileInWorkspace('node', args, workspaceFolder),
                /command not found/,
            );
        });

        it('allowStderr が有効でもプロセスが異常終了した場合は例外を投げる', async () => {
            const args = ['-e', 'console.error("fatal"); process.exit(1)'];

            await assert.rejects(
                execFileInWorkspace('node', args, workspaceFolder, { allowStderr: true }),
                Error,
            );
        });

        it('存在しないコマンドを指定した場合は ENOENT を投げる', async () => {
            const command = 'a_non_existent_command_that_will_fail';

            await assert.rejects(execFileInWorkspace(command, [], workspaceFolder), {
                code: 'ENOENT',
            });
        });
    });
});
