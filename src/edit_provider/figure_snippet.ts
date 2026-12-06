import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { escapeLatex, escapeLatexLabel } from '../utils/escape';
import { LatexSnippet } from '../utils/latex_snippet';

function appendFigureContent(
    latexSnippet: LatexSnippet,
    fileName: string,
    relativeFilePath: string,
): void {
    latexSnippet.appendFigureAlignment().lineBreak();
    latexSnippet
        .appendCommand(
            'includegraphics',
            () => {
                latexSnippet.appendGraphicsOptions();
            },
            () => {
                latexSnippet.appendText(latexSnippet.convertToLatexPath(relativeFilePath));
            },
        )
        .lineBreak();
    latexSnippet
        .appendCommand('caption', undefined, () => {
            latexSnippet.appendPlaceholder(escapeLatex(fileName));
        })
        .appendCommand('label', undefined, () => {
            latexSnippet.appendText('fig:').appendPlaceholder(escapeLatexLabel(fileName));
        })
        .lineEnd();
}

export function createSingleFigureSnippet(
    appConfig: AppConfig,
    fileName: string,
    relativeFilePath: string,
): vscode.SnippetString {
    const latexSnippet = new LatexSnippet(appConfig);

    latexSnippet.wrapEnvironment('figure', () => {
        latexSnippet.appendFigurePlacement().lineBreak();
        appendFigureContent(latexSnippet, fileName, relativeFilePath);
    });

    return latexSnippet.snippet;
}

export function createMultipleFigureSnippet(
    appConfig: AppConfig,
    fileNames: string[],
    relativeFilePaths: string[],
): vscode.SnippetString {
    const latexSnippet = new LatexSnippet(appConfig);

    latexSnippet.wrapEnvironment('figure', () => {
        latexSnippet.appendFigurePlacement().lineBreak();
        latexSnippet.appendFigureAlignment().lineBreak();

        for (let i = 0; i < relativeFilePaths.length; i++) {
            latexSnippet.wrapEnvironment('minipage', () => {
                latexSnippet.appendSubfigureVerticalAlignment().appendSubfigureWidth().lineBreak();
                appendFigureContent(latexSnippet, fileNames[i], relativeFilePaths[i]);
            });
            if (i < relativeFilePaths.length - 1) {
                latexSnippet.lineBreak();
                latexSnippet.appendSubfigureSpacing().lineEnd();
            } else {
                latexSnippet.lineEnd();
            }
        }
    });

    return latexSnippet.snippet;
}
