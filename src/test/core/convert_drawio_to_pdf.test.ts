import * as assert from 'node:assert';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { PDFDocument } from 'pdf-lib';
import { restore, stub } from 'sinon';
import * as vscode from 'vscode';

import type { AppConfig } from '../../configuration';
import { convertDrawioToPdf } from '../../core/convert_drawio_to_pdf';
import type { DrawioPath, ExecutablePath, PdfTemplatePath } from '../../type';
import type { ExecFileInWorkspaceOptions } from '../../utils/exec_file_in_workspace';
import * as execFileUtils from '../../utils/exec_file_in_workspace';

type StubPhase = 'xml' | 'pdf' | 'crop';

interface FakeExecOptions {
    editableImageXml?: string;
    pageCount?: number;
    pageCountBySource?: Map<string, number>;
    failPhase?: { phase: StubPhase; error: Error };
    afterPdfExport?: (info: { sourcePath: string; outputPath: string }) => Promise<void>;
}

interface ExecCall {
    command: string;
    args: string[];
    options?: ExecFileInWorkspaceOptions;
}

function createDrawioXml(tabNames: string[]): string {
    const diagrams = tabNames
        .map(
            (name, index) =>
                `<diagram id="diagram-${index}" name="${name}"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram>`,
        )
        .join('');
    return `<?xml version="1.0" encoding="UTF-8"?><mxfile host="test">${diagrams}</mxfile>`;
}

async function createPdfBytes(pageCount: number, label: string): Promise<Uint8Array> {
    const document = await PDFDocument.create();
    for (let index = 0; index < pageCount; index++) {
        const page = document.addPage([200, 100]);
        page.drawText(`${label} ${index + 1}`, { x: 10, y: 45, size: 12 });
    }
    return document.save();
}

async function readPdfPageCount(filePath: string): Promise<number> {
    const document = await PDFDocument.load(await readFile(filePath));
    return document.getPageCount();
}

async function listFiles(root: string): Promise<string[]> {
    const entries = await readdir(root, { recursive: true, withFileTypes: true });
    return entries
        .filter((entry) => !entry.isDirectory())
        .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)));
}

function stubExecFile(options: FakeExecOptions): ExecCall[] {
    const sourceByExtractedPath = new Map<string, string>();
    const calls: ExecCall[] = [];

    const throwIfFailed = (phase: StubPhase) => {
        if (options.failPhase?.phase === phase) {
            throw options.failPhase.error;
        }
    };

    stub(execFileUtils, 'execFileInWorkspace').callsFake(
        async (command, args, _workspaceFolder, execOptions) => {
            calls.push({ command, args, options: execOptions });

            if (command === 'pdfcrop') {
                throwIfFailed('crop');
                return '';
            }

            const outputIndex = args.indexOf('-o');
            expect(outputIndex, `Expected an -o argument in: ${args.join(' ')}`).to.be.at.least(0);
            const outputPath = args[outputIndex + 1];

            // XML 抽出は `-x -f xml ...`、PDF 書き出しは `<入力> -o <出力> -x -f pdf ...`
            if (args[0] === '-x' && args.includes('xml')) {
                throwIfFailed('xml');
                sourceByExtractedPath.set(outputPath, args[args.length - 1]);
                await writeFile(outputPath, options.editableImageXml ?? createDrawioXml(['tab']));
                return '';
            }

            const sourcePath = sourceByExtractedPath.get(args[0]) ?? args[0];
            const pageCount = options.pageCountBySource?.get(sourcePath) ?? options.pageCount ?? 1;
            await writeFile(outputPath, await createPdfBytes(pageCount, path.basename(sourcePath)));
            await options.afterPdfExport?.({ sourcePath, outputPath });
            throwIfFailed('pdf');
            return '';
        },
    );

    return calls;
}

function createPdfExportBarrier(expectedCount: number): () => Promise<void> {
    let release!: () => void;
    const reached = new Promise<void>((resolve) => {
        release = resolve;
    });
    let written = 0;

    return async () => {
        written++;
        if (written === expectedCount) {
            release();
        }
        await reached;
    };
}

describe('convertDrawioToPdf', () => {
    let directory: string;
    let workspaceFolder: vscode.WorkspaceFolder;
    let appConfig: AppConfig;

    const filePath = (...segments: string[]) => path.join(directory, ...segments);
    const convert = (inputPath: string, outputTemplatePath: PdfTemplatePath) =>
        convertDrawioToPdf(appConfig, inputPath as DrawioPath, outputTemplatePath, workspaceFolder);

    const writeDrawio = async (name: string, tabs: string[]) => {
        const target = filePath(name);
        await writeFile(target, createDrawioXml(tabs));
        return target;
    };

    const writeEditableImage = async (name: string) => {
        const target = filePath(name);
        await writeFile(target, 'not-a-real-png');
        return target;
    };

    const writeExistingPdf = async (name: string, pageCount: number) => {
        const target = filePath(name);
        const bytes = await createPdfBytes(pageCount, 'existing');
        await writeFile(target, bytes);
        return { path: target, bytes: Buffer.from(bytes) };
    };

    beforeEach(async () => {
        directory = await mkdtemp(path.join(os.tmpdir(), 'latex-graphics-helper-drawio-'));
        workspaceFolder = {
            uri: vscode.Uri.file(directory),
            name: 'drawio-test-workspace',
            index: 0,
        };
        appConfig = {
            execPathDrawio: 'drawio' as ExecutablePath,
            execPathPdfcrop: 'pdfcrop' as ExecutablePath,
        } as AppConfig;
    });

    afterEach(async () => {
        restore();
        await rm(directory, { recursive: true, force: true });
    });

    context('基本的な変換', () => {
        it('複数タブの Draw.io ファイルをタブごとの PDF に分割し、一時ファイルを残さない', async () => {
            const inputPath = await writeDrawio('diagram.drawio', ['tab-a', 'tab-b']);
            const execCalls = stubExecFile({ pageCount: 2 });

            const outputPaths = await convert(
                inputPath,
                '${fileDirname}/${fileBasenameNoExtension}/${page}.pdf' as PdfTemplatePath,
            );

            expect(outputPaths).to.deep.equal([
                filePath('diagram', 'tab-a.pdf'),
                filePath('diagram', 'tab-b.pdf'),
            ]);
            expect(await readPdfPageCount(outputPaths[0])).to.equal(1);
            expect(await readPdfPageCount(outputPaths[1])).to.equal(1);

            const drawioCalls = execCalls.filter((call) => call.command === 'drawio');
            expect(drawioCalls.length).to.equal(1);
            const exportArgs = drawioCalls[0].args;
            expect(exportArgs[0]).to.equal(inputPath);
            expect(exportArgs[1]).to.equal('-o');
            expect(path.dirname(exportArgs[2])).to.equal(directory);
            expect(exportArgs.slice(3)).to.deep.equal(['-x', '-f', 'pdf', '-t', '-a', '--crop']);

            expect(await listFiles(directory)).to.have.members([
                'diagram.drawio',
                path.join('diagram', 'tab-a.pdf'),
                path.join('diagram', 'tab-b.pdf'),
            ]);
        });

        it('編集可能な Draw.io PNG から XML を抽出して PDF へ変換し、一時ファイルをすべて削除する', async () => {
            const inputPath = await writeEditableImage('diagram.drawio.png');
            const execCalls = stubExecFile({
                editableImageXml: createDrawioXml(['first', 'second']),
                pageCount: 2,
            });

            const outputPaths = await convert(
                inputPath,
                '${fileDirname}/${fileBasenameNoExtension}-${page}.pdf' as PdfTemplatePath,
            );

            expect(outputPaths).to.deep.equal([
                filePath('diagram-first.pdf'),
                filePath('diagram-second.pdf'),
            ]);
            expect(await readPdfPageCount(outputPaths[0])).to.equal(1);
            expect(await readPdfPageCount(outputPaths[1])).to.equal(1);

            const drawioCalls = execCalls.filter((call) => call.command === 'drawio');
            expect(drawioCalls.length).to.equal(2);

            const xmlArgs = drawioCalls[0].args;
            expect(xmlArgs.slice(0, 4)).to.deep.equal(['-x', '-f', 'xml', '-o']);
            expect(path.dirname(xmlArgs[4])).to.equal(directory);
            expect(path.extname(xmlArgs[4])).to.equal('.drawio');
            expect(xmlArgs[5]).to.equal(inputPath);
            expect(drawioCalls[0].options).to.deep.equal({ allowStderr: true });

            const pdfArgs = drawioCalls[1].args;
            expect(pdfArgs[0]).to.equal(xmlArgs[4]);
            expect(pdfArgs[1]).to.equal('-o');
            expect(path.dirname(pdfArgs[2])).to.equal(directory);
            expect(path.extname(pdfArgs[2])).to.equal('.pdf');
            expect(pdfArgs.slice(3)).to.deep.equal(['-x', '-f', 'pdf', '-t', '-a', '--crop']);
            expect(drawioCalls[1].options).to.deep.equal({ allowStderr: true });

            expect(await listFiles(directory)).to.have.members([
                'diagram.drawio.png',
                'diagram-first.pdf',
                'diagram-second.pdf',
            ]);
        });
    });

    context('既存ファイルの保護', () => {
        it('同じベース名の既存 PDF がある状態で別出力先へ変換しても既存 PDF を保持する', async () => {
            const inputPath = await writeDrawio('diagram.drawio', ['tab']);
            const existingPdf = await writeExistingPdf('diagram.pdf', 3);
            stubExecFile({ pageCount: 1 });

            const outputPaths = await convert(
                inputPath,
                '${fileDirname}/converted-${page}.pdf' as PdfTemplatePath,
            );

            expect(outputPaths).to.deep.equal([filePath('converted-tab.pdf')]);
            expect(await readPdfPageCount(outputPaths[0])).to.equal(1);
            expect(await readFile(existingPdf.path)).to.deep.equal(existingPdf.bytes);
            expect(await listFiles(directory)).to.have.members([
                'diagram.drawio',
                'diagram.pdf',
                'converted-tab.pdf',
            ]);
        });

        it('編集可能画像と同じ固定名の抽出 XML と既存 PDF があっても内容ごと保持する', async () => {
            const inputPath = await writeEditableImage('diagram.drawio.png');
            const existingXmlPath = `${inputPath}.drawio`;
            const existingXml = createDrawioXml(['user-tab']);
            await writeFile(existingXmlPath, existingXml);
            const existingPdf = await writeExistingPdf('diagram.pdf', 2);
            stubExecFile({ editableImageXml: createDrawioXml(['tab']), pageCount: 1 });

            const outputPaths = await convert(
                inputPath,
                '${fileDirname}/image-${page}.pdf' as PdfTemplatePath,
            );

            expect(outputPaths).to.deep.equal([filePath('image-tab.pdf')]);
            expect(await readPdfPageCount(outputPaths[0])).to.equal(1);
            expect(await readFile(existingXmlPath, 'utf8')).to.equal(existingXml);
            expect(await readFile(existingPdf.path)).to.deep.equal(existingPdf.bytes);
            expect(await listFiles(directory)).to.have.members([
                'diagram.drawio.png',
                'diagram.drawio.png.drawio',
                'diagram.pdf',
                'image-tab.pdf',
            ]);
        });
    });

    context('外部コマンド失敗時のクリーンアップ', () => {
        it('PDF エクスポートに失敗したとき、既存 PDF を保持して一時ファイルだけを削除する', async () => {
            const inputPath = await writeDrawio('diagram.drawio', ['tab']);
            const existingPdf = await writeExistingPdf('diagram.pdf', 4);
            const failure = new Error('drawio export failed');
            stubExecFile({ pageCount: 1, failPhase: { phase: 'pdf', error: failure } });

            await assert.rejects(
                convert(inputPath, '${fileDirname}/out-${page}.pdf' as PdfTemplatePath),
                failure,
            );
            expect(await readFile(existingPdf.path)).to.deep.equal(existingPdf.bytes);
            expect(await listFiles(directory)).to.have.members(['diagram.drawio', 'diagram.pdf']);
        });

        it('編集可能画像の PDF エクスポートに失敗したとき、抽出 XML と一時 PDF を削除する', async () => {
            const inputPath = await writeEditableImage('diagram.drawio.png');
            const failure = new Error('pdf export failed');
            stubExecFile({
                editableImageXml: createDrawioXml(['tab']),
                pageCount: 1,
                failPhase: { phase: 'pdf', error: failure },
            });

            await assert.rejects(
                convert(inputPath, '${fileDirname}/out-${page}.pdf' as PdfTemplatePath),
                failure,
            );
            expect(await listFiles(directory)).to.have.members(['diagram.drawio.png']);
        });

        it('pdfcrop に失敗したとき、既存 PDF を保持して一時ファイルだけを削除する', async () => {
            const inputPath = await writeEditableImage('diagram.drawio.png');
            const existingPdf = await writeExistingPdf('diagram.pdf', 2);
            const failure = new Error('pdfcrop failed');
            stubExecFile({
                editableImageXml: createDrawioXml(['tab']),
                pageCount: 1,
                failPhase: { phase: 'crop', error: failure },
            });

            await assert.rejects(
                convert(inputPath, '${fileDirname}/out-${page}.pdf' as PdfTemplatePath),
                failure,
            );
            expect(await readFile(existingPdf.path)).to.deep.equal(existingPdf.bytes);
            expect(await listFiles(directory)).to.have.members([
                'diagram.drawio.png',
                'diagram.pdf',
            ]);
        });
    });

    context('同時実行の分離', () => {
        it('異なるベース名の2ファイルを同時に変換してもそれぞれ期待通りに出力される', async () => {
            const firstInputPath = await writeDrawio('alpha.drawio', ['a1', 'a2']);
            const secondInputPath = await writeDrawio('beta.drawio', ['b1']);
            stubExecFile({
                pageCountBySource: new Map([
                    [firstInputPath, 2],
                    [secondInputPath, 1],
                ]),
            });
            const template =
                '${fileDirname}/${fileBasenameNoExtension}-${page}.pdf' as PdfTemplatePath;

            const [firstOutputs, secondOutputs] = await Promise.all([
                convert(firstInputPath, template),
                convert(secondInputPath, template),
            ]);

            expect(firstOutputs).to.deep.equal([
                filePath('alpha-a1.pdf'),
                filePath('alpha-a2.pdf'),
            ]);
            expect(secondOutputs).to.deep.equal([filePath('beta-b1.pdf')]);
            expect(await listFiles(directory)).to.have.members([
                'alpha.drawio',
                'alpha-a1.pdf',
                'alpha-a2.pdf',
                'beta.drawio',
                'beta-b1.pdf',
            ]);
        });

        it('同じベース名の Draw.io と編集可能画像を同時に変換しても互いに干渉しない', async () => {
            const drawioInputPath = await writeDrawio('diagram.drawio', ['source-a', 'source-b']);
            const imageInputPath = await writeEditableImage('diagram.drawio.png');
            stubExecFile({
                editableImageXml: createDrawioXml(['image-tab']),
                pageCountBySource: new Map([
                    [drawioInputPath, 2],
                    [imageInputPath, 1],
                ]),
                afterPdfExport: createPdfExportBarrier(2),
            });

            const [drawioOutputs, imageOutputs] = await Promise.all([
                convert(
                    drawioInputPath,
                    '${fileDirname}/from-drawio-${page}.pdf' as PdfTemplatePath,
                ),
                convert(imageInputPath, '${fileDirname}/from-image-${page}.pdf' as PdfTemplatePath),
            ]);

            expect(drawioOutputs).to.deep.equal([
                filePath('from-drawio-source-a.pdf'),
                filePath('from-drawio-source-b.pdf'),
            ]);
            expect(imageOutputs).to.deep.equal([filePath('from-image-image-tab.pdf')]);
            expect(await listFiles(directory)).to.have.members([
                'diagram.drawio',
                'diagram.drawio.png',
                'from-drawio-source-a.pdf',
                'from-drawio-source-b.pdf',
                'from-image-image-tab.pdf',
            ]);
        });
    });
});
