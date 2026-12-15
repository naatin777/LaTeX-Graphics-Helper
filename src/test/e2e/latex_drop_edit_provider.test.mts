import { expect } from 'chai';

import { LatexDropEditProvider } from '../../edit_provider/latex_drop_edit_provider.js';
import vscode from '../vscode_api.js';
import { createPdf, createTestDirectory, deleteDirectory } from './helpers.js';

describe('LaTeX ドロップ編集プロバイダー', () => {
    let directory: vscode.Uri;

    before(async () => {
        await vscode.extensions.getExtension('naatin777.latex-graphics-helper')!.activate();

        const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
        await configuration.update(
            'figure.placementOptions',
            ['[H]'],
            vscode.ConfigurationTarget.Workspace,
        );
        await configuration.update(
            'figure.alignmentOptions',
            ['\\centering'],
            vscode.ConfigurationTarget.Workspace,
        );
        await configuration.update(
            'figure.graphicsOptions',
            ['[width=0.8\\linewidth]'],
            vscode.ConfigurationTarget.Workspace,
        );
        await configuration.update(
            'subfigure.verticalAlignmentOptions',
            ['[t]'],
            vscode.ConfigurationTarget.Workspace,
        );
        await configuration.update(
            'subfigure.widthOptions',
            ['{0.45\\linewidth}'],
            vscode.ConfigurationTarget.Workspace,
        );
        await configuration.update(
            'subfigure.spacingOptions',
            ['\\hfill'],
            vscode.ConfigurationTarget.Workspace,
        );
    });

    afterEach(async () => {
        if (directory) {
            await deleteDirectory(directory);
        }
    });

    context('PDF ファイルをドロップしたとき', () => {
        it('単一の PDF に対して figure 環境のスニペットを生成する', async () => {
            directory = await createTestDirectory('drop-single-pdf');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            const pdfUri = vscode.Uri.joinPath(directory, 'figures', 'sample.pdf');
            await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(directory, 'figures'));
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            await createPdf(pdfUri, 1);

            const document = await vscode.workspace.openTextDocument(documentUri);
            const edit = await provideDropEdit(document, [pdfUri]);
            const snippet = getSnippetValue(edit);

            expect(snippet).to.include('\\\\begin{figure\\}');
            expect(snippet).to.include(
                '\\\\includegraphics[width=0.8\\\\linewidth]{figures/sample.pdf\\}',
            );
            expect(snippet).to.include('\\\\caption{${1:sample}\\}');
            expect(snippet).to.include('\\\\label{fig:${2:sample}\\}');
        });

        it('複数の PDF に対して minipage を並べたスニペットを生成する', async () => {
            directory = await createTestDirectory('drop-multiple-pdfs');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            const firstPdfUri = vscode.Uri.joinPath(directory, 'figures', 'first.pdf');
            const secondPdfUri = vscode.Uri.joinPath(directory, 'figures', 'second.pdf');
            await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(directory, 'figures'));
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            await createPdf(firstPdfUri, 1);
            await createPdf(secondPdfUri, 1);

            const document = await vscode.workspace.openTextDocument(documentUri);
            const edit = await provideDropEdit(document, [firstPdfUri, secondPdfUri]);
            const snippet = getSnippetValue(edit);

            expect(countOccurrences(snippet, '\\\\begin{minipage\\}')).to.equal(2);
            expect(snippet).to.include(
                '\\\\includegraphics[width=0.8\\\\linewidth]{figures/first.pdf\\}',
            );
            expect(snippet).to.include(
                '\\\\includegraphics[width=0.8\\\\linewidth]{figures/second.pdf\\}',
            );
            expect(snippet).to.include('\\\\hfill');
        });

        it('単一ドロップ時に figure.alignmentOptions の設定とラベル用エスケープを反映する', async () => {
            directory = await createTestDirectory('drop-custom-alignment-and-label');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            const pdfUri = vscode.Uri.joinPath(directory, 'figures', 'fig_1#a.pdf');
            await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(directory, 'figures'));
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            await createPdf(pdfUri, 1);

            const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
            await configuration.update(
                'figure.alignmentOptions',
                ['\\raggedright'],
                vscode.ConfigurationTarget.Workspace,
            );
            try {
                const document = await vscode.workspace.openTextDocument(documentUri);
                const edit = await provideDropEdit(document, [pdfUri]);
                const snippet = getSnippetValue(edit);

                expect(snippet).to.include('\\\\raggedright');
                expect(snippet).to.not.include('\\\\centering');
                expect(snippet).to.include('\\\\caption{${1:fig\\\\_1\\\\#a}\\}');
                expect(snippet).to.include('\\\\label{fig:${2:fig_1a}\\}');
            } finally {
                await configuration.update(
                    'figure.alignmentOptions',
                    ['\\centering'],
                    vscode.ConfigurationTarget.Workspace,
                );
            }
        });

        it('複数ドロップ時のラベルにも escapeLatexLabel を適用する', async () => {
            directory = await createTestDirectory('drop-multiple-label-escape');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            const firstPdfUri = vscode.Uri.joinPath(directory, 'figures', 'a_1#x.pdf');
            const secondPdfUri = vscode.Uri.joinPath(directory, 'figures', 'b_2%y.pdf');
            await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(directory, 'figures'));
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            await createPdf(firstPdfUri, 1);
            await createPdf(secondPdfUri, 1);

            const document = await vscode.workspace.openTextDocument(documentUri);
            const edit = await provideDropEdit(document, [firstPdfUri, secondPdfUri]);
            const snippet = getSnippetValue(edit);

            expect(snippet).to.include('\\\\label{fig:${2:a_1x}\\}');
            expect(snippet).to.include('\\\\label{fig:${4:b_2y}\\}');
        });
    });

    context('URI リストを含まないデータをドロップしたとき', () => {
        it('編集を提供しない', async () => {
            directory = await createTestDirectory('drop-without-uri-list');
            const documentUri = vscode.Uri.joinPath(directory, 'main.tex');
            await vscode.workspace.fs.writeFile(documentUri, Buffer.from('', 'utf8'));
            const document = await vscode.workspace.openTextDocument(documentUri);
            const provider = new LatexDropEditProvider();
            const dataTransfer = new vscode.DataTransfer();
            dataTransfer.set('text/plain', new vscode.DataTransferItem('plain text'));
            const tokenSource = new vscode.CancellationTokenSource();

            try {
                const edit = await provider.provideDocumentDropEdits(
                    document,
                    new vscode.Position(0, 0),
                    dataTransfer,
                    tokenSource.token,
                );

                expect(edit).to.equal(undefined);
            } finally {
                tokenSource.dispose();
            }
        });
    });
});

async function provideDropEdit(
    document: vscode.TextDocument,
    uris: vscode.Uri[],
): Promise<vscode.DocumentDropEdit> {
    const provider = new LatexDropEditProvider();
    const dataTransfer = new vscode.DataTransfer();
    dataTransfer.set(
        'text/uri-list',
        new vscode.DataTransferItem(uris.map((uri) => uri.toString()).join('\r\n')),
    );

    const tokenSource = new vscode.CancellationTokenSource();
    try {
        const edit = await provider.provideDocumentDropEdits(
            document,
            new vscode.Position(0, 0),
            dataTransfer,
            tokenSource.token,
        );

        if (!edit || Array.isArray(edit)) {
            throw new Error('Expected a single document drop edit');
        }
        return edit;
    } finally {
        tokenSource.dispose();
    }
}

function getSnippetValue(edit: vscode.DocumentDropEdit): string {
    if (!(edit.insertText instanceof vscode.SnippetString)) {
        throw new Error('Expected drop edit to insert a snippet');
    }
    return edit.insertText.value;
}

function countOccurrences(value: string, search: string): number {
    return value.split(search).length - 1;
}
