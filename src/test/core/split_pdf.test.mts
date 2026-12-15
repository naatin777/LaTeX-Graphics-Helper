import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { PDFDocument } from 'pdf-lib';

import { splitPdf } from '../../core/split_pdf.js';
import vscode from '../vscode_api.js';

async function writeSamplePdf(filePath: string, pageCount: number): Promise<void> {
    const document = await PDFDocument.create();
    for (let i = 0; i < pageCount; i++) {
        const page = document.addPage([100 + i * 50, 100]);
        page.drawText(`Page ${i + 1}`, { x: 10, y: 40, size: 12 });
    }
    await writeFile(filePath, await document.save());
}

async function readPageWidths(filePath: string): Promise<number[]> {
    const document = await PDFDocument.load(await readFile(filePath));
    return document.getPages().map((page) => page.getWidth());
}

describe('splitPdf', () => {
    let dir: string;
    let workspaceFolder: vscode.WorkspaceFolder;

    beforeEach(async () => {
        dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-split-'));
        workspaceFolder = { uri: vscode.Uri.file(dir), name: 'workspace', index: 0 };
    });

    afterEach(async () => {
        await rm(dir, { recursive: true, force: true });
    });

    it('ページ番号を既定名として1ページずつの PDF へ分割する', async () => {
        const inputPath = path.join(dir, 'doc.pdf');
        await writeSamplePdf(inputPath, 3);

        const outputs = await splitPdf(
            inputPath,
            '${fileDirname}/out/${fileBasenameNoExtension}-${page}.pdf',
            workspaceFolder,
        );

        expect(outputs).to.deep.equal([
            path.join(dir, 'out', 'doc-1.pdf'),
            path.join(dir, 'out', 'doc-2.pdf'),
            path.join(dir, 'out', 'doc-3.pdf'),
        ]);
        expect(await readPageWidths(outputs[0])).to.deep.equal([100]);
        expect(await readPageWidths(outputs[1])).to.deep.equal([150]);
        expect(await readPageWidths(outputs[2])).to.deep.equal([200]);
    });

    it('カスタムページ名と templateSourcePath を指定して出力名を決定できる', async () => {
        const tempInputPath = path.join(dir, '.tmp-random.pdf');
        const logicalSourcePath = path.join(dir, 'architecture.pdf');
        await writeSamplePdf(tempInputPath, 2);

        const outputs = await splitPdf(
            tempInputPath,
            '${fileDirname}/${fileBasenameNoExtension}/${page}.pdf',
            workspaceFolder,
            ['overview', 'detail'],
            logicalSourcePath,
        );

        expect(outputs).to.deep.equal([
            path.join(dir, 'architecture', 'overview.pdf'),
            path.join(dir, 'architecture', 'detail.pdf'),
        ]);
        expect(await readPageWidths(outputs[0])).to.deep.equal([100]);
        expect(await readPageWidths(outputs[1])).to.deep.equal([150]);
    });
});
