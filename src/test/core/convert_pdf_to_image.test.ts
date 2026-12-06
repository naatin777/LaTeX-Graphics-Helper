import * as assert from 'node:assert';
import { chmod, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { PDFDocument } from 'pdf-lib';
import { restore, stub } from 'sinon';
import * as vscode from 'vscode';

import type { AppConfig } from '../../configuration';
import {
    convertPdfToJpeg,
    convertPdfToPng,
    convertPdfToSvg,
} from '../../core/convert_pdf_to_image';
import type { JpegTemplatePath, PdfPath, PngTemplatePath, SvgTemplatePath } from '../../type';
import * as execFileUtils from '../../utils/exec_file_in_workspace';

describe('PDF 画像変換の安全性', () => {
    let dir: string;
    let input: PdfPath;
    let workspace: vscode.WorkspaceFolder;
    const config = { execPathPdftocairo: 'pdftocairo' } as AppConfig;

    beforeEach(async () => {
        dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-image-'));
        workspace = { uri: vscode.Uri.file(dir), name: 'workspace', index: 0 };
        input = path.join(dir, '日本語 source.pdf') as PdfPath;
        const pdf = await PDFDocument.create();
        pdf.addPage();
        await writeFile(input, await pdf.save());
    });

    afterEach(async () => {
        restore();
        await rm(dir, { recursive: true, force: true });
    });

    context('ソースディレクトリが読み取り専用のとき', () => {
        it('書き込み可能な出力ディレクトリへ SVG を生成し、allowStderr を渡す', async function () {
            if (process.platform === 'win32' || (process.getuid && process.getuid() === 0)) {
                this.skip();
            }

            const sourceDir = path.join(dir, 'source');
            const outputDir = path.join(dir, 'output');
            await mkdir(sourceDir);
            await mkdir(outputDir);
            const source = path.join(sourceDir, 'source.pdf') as PdfPath;
            await rename(input, source);
            const output = path.join(outputDir, 'image.svg') as SvgTemplatePath;
            const execStub = stub(execFileUtils, 'execFileInWorkspace').callsFake(
                async (_command, args) => {
                    await writeFile(args[1], '<svg/>');
                    return '';
                },
            );
            await chmod(sourceDir, 0o555);

            try {
                const outputs = await convertPdfToSvg(config, source, output, workspace);

                expect(outputs).to.deep.equal([output]);
                expect(await readFile(output, 'utf8')).to.equal('<svg/>');
                expect(execStub.firstCall.args[3]).to.deep.equal({ allowStderr: true });
            } finally {
                await chmod(sourceDir, 0o755);
            }
        });
    });

    context('変換途中で外部コマンドが失敗するとき', () => {
        for (const format of ['png', 'jpeg', 'svg'] as const) {
            it(`${format}: 既存の中間ファイルと入力 PDF を変更せず、一時ファイルだけを削除する`, async () => {
                const output = path.join(dir, `image.${format}`);
                const intermediate = `${output}.pdf`;
                await writeFile(intermediate, 'preserve');
                const before = await readFile(input);
                stub(execFileUtils, 'execFileInWorkspace').callsFake(async (_command, args) => {
                    await writeFile(
                        args[1] + (format === 'png' ? '.png' : format === 'jpeg' ? '.jpg' : ''),
                        'partial',
                    );
                    throw new Error('conversion failed');
                });

                const conversion =
                    format === 'png'
                        ? convertPdfToPng(config, input, output as PngTemplatePath, workspace)
                        : format === 'jpeg'
                          ? convertPdfToJpeg(config, input, output as JpegTemplatePath, workspace)
                          : convertPdfToSvg(config, input, output as SvgTemplatePath, workspace);
                await assert.rejects(conversion, /conversion failed/);
                expect(await readFile(intermediate, 'utf8')).to.equal('preserve');
                expect(await readFile(input)).to.deep.equal(before);
                expect(await readdir(dir)).to.have.members([
                    '日本語 source.pdf',
                    `image.${format}.pdf`,
                ]);
            });
        }
    });
});
