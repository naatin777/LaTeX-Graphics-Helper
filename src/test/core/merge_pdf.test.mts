import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { PDFDocument } from 'pdf-lib';

import { mergePdf } from '../../core/merge_pdf.js';

async function writePdfWithWidths(filePath: string, widths: number[]): Promise<void> {
    const document = await PDFDocument.create();
    for (const width of widths) {
        document.addPage([width, 100]);
    }
    await writeFile(filePath, await document.save());
}

describe('mergePdf', () => {
    let dir: string;

    beforeEach(async () => {
        dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-merge-'));
    });

    afterEach(async () => {
        await rm(dir, { recursive: true, force: true });
    });

    it('複数の PDF を入力順のまま結合し、存在しない出力ディレクトリも作成する', async () => {
        const firstPath = path.join(dir, 'first.pdf');
        const secondPath = path.join(dir, 'second.pdf');
        const outputPath = path.join(dir, 'nested', 'merged.pdf');
        await writePdfWithWidths(firstPath, [100, 120]);
        await writePdfWithWidths(secondPath, [200]);

        await mergePdf([firstPath, secondPath], outputPath);

        const merged = await PDFDocument.load(await readFile(outputPath));
        expect(merged.getPages().map((page) => page.getWidth())).to.deep.equal([100, 120, 200]);
    });
});
