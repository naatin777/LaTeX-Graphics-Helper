import * as path from 'node:path';

import * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { CLIPBOARD_IMAGE_TYPES } from '../constants';
import { convertBitmapToPdf } from '../core/convert_bitmap_to_pdf';
import { localeMap } from '../locale_map';
import type { FileData } from '../type';
import { deletePath } from '../utils/delete_path';
import { generatePathFromTemplate } from '../utils/generate_path_from_template';
import { createSingleFigureSnippet } from './figure_snippet';

export class LatexPasteEditProvider implements vscode.DocumentPasteEditProvider {
    async provideDocumentPasteEdits(
        document: vscode.TextDocument,
        ranges: readonly vscode.Range[],
        dataTransfer: vscode.DataTransfer,
        context: vscode.DocumentPasteEditContext,
        token: vscode.CancellationToken,
        appConfig: AppConfig = getAppConfig(),
    ): Promise<vscode.DocumentPasteEdit[] | undefined> {
        token.onCancellationRequested(() => {
            vscode.window.showWarningMessage(localeMap('cancelled'));
        });

        const data = await this.getDataTransferData(dataTransfer);
        if (!data) {
            return;
        }

        const pickedItem = await vscode.window.showQuickPick([
            {
                label: localeMap('pasteAsPdfLabel'),
                detail: localeMap('pasteAsPdfDetail'),
                description: `(${localeMap('builtIn')})`,
            },
            {
                label: localeMap('pasteAsImageLabel'),
                detail: localeMap('pasteAsImageDetail'),
                description: `(${localeMap('builtIn')})`,
            },
        ]);
        if (!pickedItem) {
            return;
        }

        const uri = document.uri;
        const fileDirname = path.dirname(uri.fsPath);
        const outputTemplatePath = appConfig.outputPathClipboardImage;
        const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);

        if (!workspaceFolder) {
            return;
        }

        const outputPath = generatePathFromTemplate(
            outputTemplatePath,
            uri.fsPath,
            workspaceFolder,
        );

        try {
            if (pickedItem.description === `(${localeMap('builtIn')})`) {
                if (pickedItem.label === localeMap('pasteAsPdfLabel')) {
                    const pdfPath = await this.handlePdfPaste(
                        outputPath,
                        data,
                        workspaceFolder,
                        appConfig,
                    );
                    const relativeFilePath = path.relative(fileDirname, pdfPath);
                    const basename = path.basename(relativeFilePath, '.pdf');
                    const snippet = createSingleFigureSnippet(
                        appConfig,
                        basename,
                        relativeFilePath,
                    );
                    if (snippet) {
                        const edit = new vscode.DocumentPasteEdit(
                            snippet,
                            localeMap('pasteAsPdfLabel'),
                            vscode.DocumentDropOrPasteEditKind.Empty,
                        );
                        return [edit];
                    }
                } else if (pickedItem.label === localeMap('pasteAsImageLabel')) {
                    const outputPathWithExt = await this.handleImagePaste(outputPath, data);
                    const relativeFilePath = path.relative(fileDirname, outputPathWithExt);
                    const basename = path.basename(relativeFilePath, `.${data.type.ext}`);
                    const snippet = createSingleFigureSnippet(
                        appConfig,
                        basename,
                        relativeFilePath,
                    );
                    if (snippet) {
                        const edit = new vscode.DocumentPasteEdit(
                            snippet,
                            localeMap('pasteAsImageLabel'),
                            vscode.DocumentDropOrPasteEditKind.Empty,
                        );
                        return [edit];
                    }
                }
            }
        } catch (e) {
            if (e instanceof Error) {
                vscode.window.showErrorMessage(e.message);
            }
        }

        return undefined;
    }

    private async getDataTransferData(
        dataTransfer: vscode.DataTransfer,
    ): Promise<FileData | undefined> {
        for (const type of CLIPBOARD_IMAGE_TYPES) {
            const item = dataTransfer.get(type.mime);
            if (item) {
                const file = item.asFile();
                const data = await file?.data();
                if (data) {
                    return { type, buffer: Buffer.from(data) };
                }
            }
        }
        return undefined;
    }

    private async handleImagePaste(outputPath: string, data: FileData): Promise<string> {
        const outputPathWithExt = `${outputPath}.${data.type.ext}`;
        await vscode.workspace.fs.writeFile(vscode.Uri.file(outputPathWithExt), data.buffer);
        return outputPathWithExt;
    }

    private async handlePdfPaste(
        outputPath: string,
        data: FileData,
        workspaceFolder: vscode.WorkspaceFolder,
        appConfig: AppConfig,
    ): Promise<string> {
        if (data.type.ext === 'png' || data.type.ext === 'jpeg') {
            const outputPathWithExt = `${outputPath}.${data.type.ext}`;
            await vscode.workspace.fs.writeFile(vscode.Uri.file(outputPathWithExt), data.buffer);
            const pdfPath = await convertBitmapToPdf(
                outputPathWithExt,
                `${outputPath}.pdf`,
                workspaceFolder,
                data.type.ext,
            );
            await deletePath(vscode.Uri.file(outputPathWithExt), {
                recursive: true,
                useTrash: appConfig.deleteUseTrash,
            });
            return pdfPath;
        } else {
            throw new Error(localeMap('unsupportedFileType'));
        }
    }
}
