import { readFile } from 'node:fs/promises';
import * as path from 'node:path';

import { expect } from 'chai';
import type { SinonStub } from 'sinon';
import { restore, stub } from 'sinon';
import * as vscode from 'vscode';

import type { AppConfig } from '../../configuration';
import { convertDrawioToPdfDirectly } from '../../core/convert_drawio_to_pdf';
import { localeMap } from '../../locale_map';
import type { DrawioPath, ExecutablePath, PdfTemplatePath } from '../../type';
import * as createFolderUtils from '../../utils/create_folder';
import * as execFileUtils from '../../utils/exec_file_in_workspace';
import {
    createPdf,
    createPng,
    createTestDirectory,
    deleteDirectory,
    readPdfPageCount,
} from './helpers';

const commandIds = [
    'latex-graphics-helper.cropPdf',
    'latex-graphics-helper.splitPdf',
    'latex-graphics-helper.mergePdf',
    'latex-graphics-helper.convertDrawioToPdf',
    'latex-graphics-helper.convertDrawioToPdfDirectly',
    'latex-graphics-helper.convertPdfToPng',
    'latex-graphics-helper.convertPdfToJpeg',
    'latex-graphics-helper.convertPdfToSvg',
    'latex-graphics-helper.convertPngToPdf',
    'latex-graphics-helper.convertJpegToPdf',
    'latex-graphics-helper.convertSvgToPdf',
];

interface ExplorerContextEntry {
    command?: string;
    when?: string;
}

interface DrawioDirectContext {
    workspaceFolder: vscode.WorkspaceFolder;
    appConfig: AppConfig;
    createFolderStub: SinonStub;
    execFileInWorkspaceStub: SinonStub;
}

function createDrawioDirectContext(): DrawioDirectContext {
    return {
        workspaceFolder: {
            uri: vscode.Uri.file('/workspace'),
            name: 'workspace',
            index: 0,
        },
        appConfig: { execPathDrawio: 'drawio' as ExecutablePath } as AppConfig,
        createFolderStub: stub(createFolderUtils, 'createFolder').resolves(),
        execFileInWorkspaceStub: stub(execFileUtils, 'execFileInWorkspace').resolves(''),
    };
}

describe('VS Code コマンド', () => {
    before(async () => {
        await vscode.extensions.getExtension('naatin777.latex-graphics-helper')!.activate();
        const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
        await configuration.update(
            'outputPath.splitPdf',
            '${fileDirname}/${fileBasenameNoExtension}-${page}.pdf',
            vscode.ConfigurationTarget.Workspace,
        );
        await configuration.update(
            'outputPath.convertPngToPdf',
            '${fileDirname}/${fileBasenameNoExtension}.pdf',
            vscode.ConfigurationTarget.Workspace,
        );
    });

    afterEach(() => {
        restore();
    });

    context('コマンド登録とメニュー定義', () => {
        it('提供されているすべてのコマンドが登録されている', async () => {
            const registeredCommands = await vscode.commands.getCommands(true);

            for (const commandId of commandIds) {
                expect(
                    registeredCommands.includes(commandId),
                    `Expected command to be registered: ${commandId}`,
                ).to.equal(true);
            }
        });

        it('編集可能な PNG と SVG に対して Draw.io の2つの変換を表示し、通常変換から除外する', async () => {
            const extension = vscode.extensions.getExtension('naatin777.latex-graphics-helper');
            expect(extension).to.not.equal(undefined);

            const packageJson = JSON.parse(
                await readFile(path.join(extension!.extensionPath, 'package.json'), 'utf8'),
            );
            const explorerContext: ExplorerContextEntry[] =
                packageJson.contributes.menus['explorer/context'];

            const drawioEntries = explorerContext.filter(
                (entry) =>
                    entry.command === 'latex-graphics-helper.convertDrawioToPdf' ||
                    entry.command === 'latex-graphics-helper.convertDrawioToPdfDirectly',
            );
            expect(drawioEntries.length).to.equal(2);
            for (const entry of drawioEntries) {
                expect(entry.when).to.include('resourceExtname == .drawio');
                expect(entry.when).to.include('resourceExtname == .dio');
                expect(entry.when).to.include('resourceFilename =~');
                expect(entry.when).to.include('(png|svg)');
            }

            const pngToPdfEntry = explorerContext.find(
                (entry) => entry.command === 'latex-graphics-helper.convertPngToPdf',
            );
            const svgToPdfEntry = explorerContext.find(
                (entry) => entry.command === 'latex-graphics-helper.convertSvgToPdf',
            );
            expect(pngToPdfEntry!.when).to.include('!(resourceFilename =~');
            expect(svgToPdfEntry!.when).to.include('!(resourceFilename =~');
        });
    });

    context('Draw.io の直接変換', () => {
        it('Draw.io ファイルを指定した出力先へ直接変換する', async () => {
            const ctx = createDrawioDirectContext();
            const outputTemplatePath =
                '${fileDirname}/converted/${fileBasenameNoExtension}.pdf' as PdfTemplatePath;

            const outputPath = await convertDrawioToPdfDirectly(
                ctx.appConfig,
                '/workspace/diagram.drawio' as DrawioPath,
                outputTemplatePath,
                ctx.workspaceFolder,
            );

            expect(outputPath).to.equal('/workspace/converted/diagram.pdf');
            expect(ctx.createFolderStub.firstCall.args).to.deep.equal([outputPath]);
            expect(ctx.execFileInWorkspaceStub.firstCall.args).to.deep.equal([
                'drawio',
                [
                    '/workspace/diagram.drawio',
                    '-o',
                    '/workspace/converted/diagram.pdf',
                    '-x',
                    '-f',
                    'pdf',
                    '-t',
                    '-a',
                    '--crop',
                ],
                ctx.workspaceFolder,
                { allowStderr: true },
            ]);
        });

        it('編集可能な Draw.io PNG を1回の呼び出しで PDF へ直接変換する', async () => {
            const ctx = createDrawioDirectContext();
            const outputTemplatePath =
                '${fileDirname}/${fileBasenameNoExtension}.pdf' as PdfTemplatePath;

            const outputPath = await convertDrawioToPdfDirectly(
                ctx.appConfig,
                '/workspace/diagram.drawio.png' as DrawioPath,
                outputTemplatePath,
                ctx.workspaceFolder,
            );

            expect(outputPath).to.equal('/workspace/diagram.pdf');
            expect(ctx.createFolderStub.firstCall.args).to.deep.equal([outputPath]);
            expect(ctx.execFileInWorkspaceStub.callCount).to.equal(1);
            expect(ctx.execFileInWorkspaceStub.firstCall.args).to.deep.equal([
                'drawio',
                [
                    '/workspace/diagram.drawio.png',
                    '-o',
                    '/workspace/diagram.pdf',
                    '-x',
                    '-f',
                    'pdf',
                    '-t',
                    '-a',
                    '--crop',
                ],
                ctx.workspaceFolder,
                { allowStderr: true },
            ]);
        });
    });

    context('ファイル未選択時のエラー表示', () => {
        it('選択なしで実行したすべてのコマンドが未選択エラーを表示する', async () => {
            const showErrorMessageStub = stub(vscode.window, 'showErrorMessage').resolves(
                undefined,
            );

            for (const commandId of commandIds) {
                await vscode.commands.executeCommand(commandId);
            }

            expect(showErrorMessageStub.callCount).to.equal(commandIds.length);
            for (const call of showErrorMessageStub.getCalls()) {
                expect(call.args[0]).to.equal(localeMap('noFilesSelected'));
            }
        });
    });

    context('ワークスペースのファイル操作コマンド', () => {
        let directory: vscode.Uri;

        afterEach(async () => {
            if (directory) {
                await deleteDirectory(directory);
            }
        });

        it('splitPdf コマンドが2ページの PDF を1ページずつへ分割する', async () => {
            directory = await createTestDirectory('split-pdf-command');
            const inputUri = vscode.Uri.joinPath(directory, 'source.pdf');
            await createPdf(inputUri, 2);

            await vscode.commands.executeCommand('latex-graphics-helper.splitPdf', inputUri, [
                inputUri,
            ]);

            expect(await readPdfPageCount(vscode.Uri.joinPath(directory, 'source-1.pdf'))).to.equal(
                1,
            );
            expect(await readPdfPageCount(vscode.Uri.joinPath(directory, 'source-2.pdf'))).to.equal(
                1,
            );
        });

        it('mergePdf コマンドが保存先を尋ねて2つの PDF を3ページへ結合する', async () => {
            directory = await createTestDirectory('merge-pdf-command');
            const firstInputUri = vscode.Uri.joinPath(directory, 'one-page.pdf');
            const secondInputUri = vscode.Uri.joinPath(directory, 'two-pages.pdf');
            const outputUri = vscode.Uri.joinPath(directory, 'merged.pdf');
            const showSaveDialogStub = stub(vscode.window, 'showSaveDialog').resolves(outputUri);
            await createPdf(firstInputUri, 1);
            await createPdf(secondInputUri, 2);

            await vscode.commands.executeCommand('latex-graphics-helper.mergePdf', firstInputUri, [
                firstInputUri,
                secondInputUri,
            ]);

            expect(showSaveDialogStub.calledOnce).to.equal(true);
            expect(showSaveDialogStub.firstCall.args[0]).to.deep.equal({
                filters: { PDF: ['pdf'] },
            });
            expect(await readPdfPageCount(outputUri)).to.equal(3);
        });

        it('convertPngToPdf コマンドが PNG から1ページの PDF を生成する', async () => {
            directory = await createTestDirectory('convert-png-command');
            const inputUri = vscode.Uri.joinPath(directory, 'pixel.png');
            const outputUri = vscode.Uri.joinPath(directory, 'pixel.pdf');
            await createPng(inputUri);

            await vscode.commands.executeCommand(
                'latex-graphics-helper.convertPngToPdf',
                inputUri,
                [inputUri],
            );

            expect(await readPdfPageCount(outputUri)).to.equal(1);
        });
    });
});
