import { readdir } from 'node:fs/promises';

import { expect } from 'chai';
import { restore, stub } from 'sinon';

import type { AppConfig } from '../../configuration.js';
import { LatexPasteEditProvider } from '../../edit_provider/latex_paste_edit_provider.js';
import { localeMap } from '../../locale_map.js';
import vscode from '../vscode_api.js';
import { createTestDirectory, deleteDirectory, readPdfPageCount } from './helpers.js';

const ONE_PIXEL_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l0ud5AAAAABJRU5ErkJggg==',
    'base64',
);

const testAppConfig = {
    outputPathClipboardImage: '${fileDirname}/pasted_fig',
    figurePlacementOptions: ['[H]'],
    figureAlignmentOptions: ['\\centering'],
    figureGraphicsOptions: ['[width=0.8\\linewidth]'],
    subfigureVerticalAlignmentOptions: ['[t]'],
    subfigureWidthOptions: ['{0.45\\linewidth}'],
    subfigureSpacingOptions: ['\\hfill'],
} as AppConfig;

function createPngDataTransfer(bytes: Uint8Array): vscode.DataTransfer {
    const dataTransfer = new vscode.DataTransfer();
    const file: vscode.DataTransferFile = {
        name: 'clipboard.png',
        uri: undefined,
        data: async () => bytes,
    };
    const item = new vscode.DataTransferItem(file);
    stub(item, 'asFile').returns(file);
    dataTransfer.set('image/png', item);
    return dataTransfer;
}

async function providePasteEdits(
    document: vscode.TextDocument,
    dataTransfer: vscode.DataTransfer,
): Promise<vscode.DocumentPasteEdit[] | undefined> {
    const provider = new LatexPasteEditProvider();
    const tokenSource = new vscode.CancellationTokenSource();
    const context: vscode.DocumentPasteEditContext = {
        only: undefined,
        triggerKind: vscode.DocumentPasteTriggerKind.Automatic,
    };
    try {
        return await provider.provideDocumentPasteEdits(
            document,
            [new vscode.Range(0, 0, 0, 0)],
            dataTransfer,
            context,
            tokenSource.token,
            testAppConfig,
        );
    } finally {
        tokenSource.dispose();
    }
}

describe('LaTeX ペースト編集プロバイダー', () => {
    let directory: vscode.Uri;

    before(async () => {
        await vscode.extensions.getExtension('naatin777.latex-graphics-helper')!.activate();
    });

    afterEach(async () => {
        restore();
        if (directory) {
            await deleteDirectory(directory);
        }
    });

    context('PNG 画像をペーストしたとき', () => {
        it('PDF として貼り付けを選ぶと PDF を生成し、一時 PNG を削除してスニペットを返す', async () => {
            directory = await createTestDirectory('paste-as-pdf');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            const document = await vscode.workspace.openTextDocument(documentUri);
            stub(vscode.window, 'showQuickPick').resolves({
                label: localeMap('pasteAsPdfLabel'),
                detail: localeMap('pasteAsPdfDetail'),
                description: `(${localeMap('builtIn')})`,
            } as vscode.QuickPickItem);

            const edits = await providePasteEdits(document, createPngDataTransfer(ONE_PIXEL_PNG));

            expect(edits).to.have.lengthOf(1);
            const snippet = (edits![0].insertText as vscode.SnippetString).value;
            expect(snippet).to.include(
                '\\\\includegraphics[width=0.8\\\\linewidth]{pasted_fig.pdf\\}',
            );
            expect(snippet).to.include('\\\\caption{${1:pasted\\\\_fig}\\}');
            expect(snippet).to.include('\\\\label{fig:${2:pasted_fig}\\}');

            const pdfUri = vscode.Uri.joinPath(directory, 'pasted_fig.pdf');
            expect(await readPdfPageCount(pdfUri)).to.equal(1);
            expect(await readdir(directory.fsPath)).to.have.members(['main.tex', 'pasted_fig.pdf']);
        });

        it('画像として貼り付けを選ぶと PNG を保存してスニペットを返す', async () => {
            directory = await createTestDirectory('paste-as-image');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            const document = await vscode.workspace.openTextDocument(documentUri);
            stub(vscode.window, 'showQuickPick').resolves({
                label: localeMap('pasteAsImageLabel'),
                detail: localeMap('pasteAsImageDetail'),
                description: `(${localeMap('builtIn')})`,
            } as vscode.QuickPickItem);

            const edits = await providePasteEdits(document, createPngDataTransfer(ONE_PIXEL_PNG));

            expect(edits).to.have.lengthOf(1);
            const snippet = (edits![0].insertText as vscode.SnippetString).value;
            expect(snippet).to.include(
                '\\\\includegraphics[width=0.8\\\\linewidth]{pasted_fig.png\\}',
            );
            expect(snippet).to.include('\\\\label{fig:${2:pasted_fig}\\}');

            const savedBytes = await vscode.workspace.fs.readFile(
                vscode.Uri.joinPath(directory, 'pasted_fig.png'),
            );
            expect(Buffer.from(savedBytes)).to.deep.equal(ONE_PIXEL_PNG);
            expect(await readdir(directory.fsPath)).to.have.members(['main.tex', 'pasted_fig.png']);
        });

        it('QuickPick をキャンセルするとファイルを生成せず undefined を返す', async () => {
            directory = await createTestDirectory('paste-cancelled');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            const document = await vscode.workspace.openTextDocument(documentUri);
            stub(vscode.window, 'showQuickPick').resolves(undefined);

            const edits = await providePasteEdits(document, createPngDataTransfer(ONE_PIXEL_PNG));

            expect(edits).to.equal(undefined);
            expect(await readdir(directory.fsPath)).to.have.members(['main.tex']);
        });
    });

    context('対象外データをペーストしたとき', () => {
        it('画像 MIME を含まない場合は QuickPick を出さず undefined を返す', async () => {
            directory = await createTestDirectory('paste-plain-text');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            const document = await vscode.workspace.openTextDocument(documentUri);
            const showQuickPickStub = stub(vscode.window, 'showQuickPick');
            const dataTransfer = new vscode.DataTransfer();
            dataTransfer.set('text/plain', new vscode.DataTransferItem('hello'));

            const edits = await providePasteEdits(document, dataTransfer);

            expect(edits).to.equal(undefined);
            expect(showQuickPickStub.notCalled).to.equal(true);
        });
    });
});
