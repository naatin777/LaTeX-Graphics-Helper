import { mkdtemp, rm, stat } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { restore, stub } from 'sinon';

import type { AppConfig } from '../../configuration.js';
import { cropPdf } from '../../core/crop_pdf.js';
import execFileUtils from '../../utils/exec_file_in_workspace.js';
import vscode from '../vscode_api.js';

describe('cropPdf', () => {
    let dir: string;
    let workspaceFolder: vscode.WorkspaceFolder;
    const appConfig = { execPathPdfcrop: 'pdfcrop' } as AppConfig;

    beforeEach(async () => {
        dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-crop-'));
        workspaceFolder = { uri: vscode.Uri.file(dir), name: 'workspace', index: 0 };
    });

    afterEach(async () => {
        restore();
        await rm(dir, { recursive: true, force: true });
    });

    it('出力先ディレクトリを作成し、展開したパスで pdfcrop を実行する', async () => {
        const inputPath = path.join(dir, 'diagram.pdf');
        const execStub = stub(execFileUtils, 'execFileInWorkspace').resolves('');

        const outputPath = await cropPdf(
            appConfig,
            inputPath,
            '${fileDirname}/cropped/${fileBasenameNoExtension}-crop.pdf',
            workspaceFolder,
        );

        const expectedOutput = path.join(dir, 'cropped', 'diagram-crop.pdf');
        expect(outputPath).to.equal(expectedOutput);
        expect((await stat(path.dirname(expectedOutput))).isDirectory()).to.equal(true);
        expect(execStub.calledOnce).to.equal(true);
        expect(execStub.firstCall.args).to.deep.equal([
            'pdfcrop',
            [
                process.platform === 'win32' ? inputPath.replaceAll('\\', '/') : inputPath,
                process.platform === 'win32'
                    ? expectedOutput.replaceAll('\\', '/')
                    : expectedOutput,
            ],
            workspaceFolder,
        ]);
    });
});
