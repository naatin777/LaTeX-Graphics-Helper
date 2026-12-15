import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { PDFDocument } from 'pdf-lib';

import { convertBitmapToPdf } from '../../core/convert_bitmap_to_pdf.js';
import vscode from '../vscode_api.js';

const ONE_PIXEL_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l0ud5AAAAABJRU5ErkJggg==',
    'base64',
);

describe('convertBitmapToPdf', () => {
    let dir: string;
    let workspaceFolder: vscode.WorkspaceFolder;

    beforeEach(async () => {
        dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-bitmap-'));
        workspaceFolder = { uri: vscode.Uri.file(dir), name: 'workspace', index: 0 };
    });

    afterEach(async () => {
        await rm(dir, { recursive: true, force: true });
    });

    context('出力先に存在しないサブディレクトリが含まれるとき', () => {
        it('ディレクトリを自動作成して PNG から PDF を生成する', async () => {
            const inputPath = path.join(dir, 'pixel.png');
            await writeFile(inputPath, ONE_PIXEL_PNG);

            const outputPath = await convertBitmapToPdf(
                inputPath,
                '${fileDirname}/nested/out/${fileBasenameNoExtension}.pdf',
                workspaceFolder,
                'png',
            );

            expect(outputPath).to.equal(path.join(dir, 'nested', 'out', 'pixel.pdf'));
            const pdf = await PDFDocument.load(await readFile(outputPath));
            expect(pdf.getPageCount()).to.equal(1);
        });
    });
});
