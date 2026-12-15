import { expect } from 'chai';
import type { SinonStub } from 'sinon';
import { restore, stub } from 'sinon';

import { localeMap } from '../../locale_map.js';
import { processUrisWithProgress } from '../../utils/process_uris_with_progress.js';
import vscode from '../vscode_api.js';

describe('processUrisWithProgress', () => {
    let getWorkspaceFolderStub: SinonStub;
    let progressReportStub: SinonStub;
    let taskStub: SinonStub;
    let progress: vscode.Progress<{ message?: string; increment?: number }>;

    const workspaceFolder: vscode.WorkspaceFolder = {
        uri: vscode.Uri.file('/test/workspace'),
        name: 'test-workspace',
        index: 0,
    };

    beforeEach(() => {
        getWorkspaceFolderStub = stub(vscode.workspace, 'getWorkspaceFolder');
        progressReportStub = stub();
        taskStub = stub();
        progress = { report: progressReportStub };
    });

    afterEach(() => {
        restore();
    });

    context('すべての URI が正常に処理できるとき', () => {
        it('各 URI にタスクを実行して進捗を報告し、エラーを返さない', async () => {
            const uris = [
                vscode.Uri.file('/test/workspace/file1.txt'),
                vscode.Uri.file('/test/workspace/file2.txt'),
            ];
            getWorkspaceFolderStub.returns(workspaceFolder);
            taskStub.resolves();

            const errors = await processUrisWithProgress(progress, uris, taskStub);

            expect(errors).to.have.lengthOf(0);
            expect(taskStub.callCount).to.equal(2);
            expect(progressReportStub.callCount).to.equal(2);
            expect(progressReportStub.firstCall.args[0]).to.deep.equal({
                increment: 50,
                message: '1/2: file1.txt',
            });
            expect(progressReportStub.secondCall.args[0]).to.deep.equal({
                increment: 50,
                message: '2/2: file2.txt',
            });
        });

        it('URI リストが空のときはタスク実行も進捗報告も行わない', async () => {
            const uris: vscode.Uri[] = [];

            const errors = await processUrisWithProgress(progress, uris, taskStub);

            expect(errors).to.have.lengthOf(0);
            expect(taskStub.notCalled).to.equal(true);
            expect(progressReportStub.notCalled).to.equal(true);
        });
    });

    context('処理中にエラーが発生するとき', () => {
        it('一部のタスクが失敗しても全 URI を処理し、失敗した URI と理由を返す', async () => {
            const error = new Error('Task failed');
            const uris = [
                vscode.Uri.file('/test/workspace/file1.txt'),
                vscode.Uri.file('/test/workspace/file2.txt'),
            ];
            getWorkspaceFolderStub.returns(workspaceFolder);
            taskStub.onFirstCall().resolves();
            taskStub.onSecondCall().rejects(error);

            const errors = await processUrisWithProgress(progress, uris, taskStub);

            expect(errors).to.deep.equal([{ uri: uris[1], reason: error }]);
            expect(taskStub.callCount).to.equal(2);
            expect(progressReportStub.callCount).to.equal(2);
        });

        it('ワークスペースフォルダーが見つからないときはタスクを実行せずエラーを返す', async () => {
            const uris = [vscode.Uri.file('/test/workspace/file1.txt')];
            getWorkspaceFolderStub.returns(undefined);

            const errors = await processUrisWithProgress(progress, uris, taskStub);

            expect(errors).to.have.lengthOf(1);
            expect(errors[0].reason.message).to.equal(localeMap('workspaceFolderNotFound'));
            expect(taskStub.notCalled).to.equal(true);
            expect(progressReportStub.callCount).to.equal(1);
        });

        it('Error 以外の値が投げられても Error として捕捉して返す', async () => {
            const uris = [vscode.Uri.file('/test/workspace/file1.txt')];
            getWorkspaceFolderStub.returns(workspaceFolder);
            taskStub.callsFake(async () => {
                // oxlint-disable-next-line no-throw-literal
                throw 'unexpected failure';
            });

            const errors = await processUrisWithProgress(progress, uris, taskStub);

            expect(errors).to.have.lengthOf(1);
            expect(errors[0].uri).to.equal(uris[0]);
            expect(errors[0].reason).to.be.an.instanceOf(Error);
            expect(errors[0].reason.message).to.equal('unexpected failure');
        });
    });
});
