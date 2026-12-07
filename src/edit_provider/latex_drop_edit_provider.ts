import * as path from 'node:path';

import * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { localeMap } from '../locale_map';
import { createMultipleFigureSnippet, createSingleFigureSnippet } from './figure_snippet';

export class LatexDropEditProvider implements vscode.DocumentDropEditProvider {
    async provideDocumentDropEdits(
        document: vscode.TextDocument,
        position: vscode.Position,
        dataTransfer: vscode.DataTransfer,
        token: vscode.CancellationToken,
        appConfig: AppConfig = getAppConfig(),
    ): Promise<vscode.DocumentDropEdit[] | vscode.DocumentDropEdit | undefined> {
        const dataTransferItem = dataTransfer.get('text/uri-list');
        if (!dataTransferItem) {
            return undefined;
        }

        const uris = (await dataTransferItem.asString())
            .split(/\r?\n/)
            .filter((value) => value)
            .map((value) => vscode.Uri.parse(value, true));

        const documentDirname = path.dirname(document.uri.fsPath);
        const { fileNames, relativeFilePaths } = uris.reduce<{
            fileNames: string[];
            relativeFilePaths: string[];
        }>(
            (acc, uri) => {
                acc.fileNames.push(path.basename(uri.fsPath, path.extname(uri.fsPath)));
                acc.relativeFilePaths.push(path.relative(documentDirname, uri.fsPath));
                return acc;
            },
            { fileNames: [], relativeFilePaths: [] },
        );

        if (uris.length === 1) {
            const snippet = createSingleFigureSnippet(
                appConfig,
                fileNames[0],
                relativeFilePaths[0],
            );
            return new vscode.DocumentDropEdit(snippet, localeMap('insertLatex'));
        } else if (uris.length > 1) {
            const snippet = createMultipleFigureSnippet(appConfig, fileNames, relativeFilePaths);
            return new vscode.DocumentDropEdit(snippet, localeMap('insertLatex'));
        } else {
            return undefined;
        }
    }
}
