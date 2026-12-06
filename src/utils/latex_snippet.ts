import path from 'node:path';

import * as vscode from 'vscode';

import type { AppConfig } from '../configuration';

export class LatexSnippet {
    appConfig: AppConfig;
    snippet: vscode.SnippetString;
    indent: number;
    number: number;

    constructor(appConfig: AppConfig) {
        this.appConfig = appConfig;
        this.snippet = new vscode.SnippetString();
        this.indent = 0;
        this.number = 1;
    }

    appendText(text: string) {
        this.snippet.appendText(text);
        return this;
    }

    appendPlaceholder(text: string) {
        this.snippet.appendPlaceholder(text, this.number++);
        return this;
    }

    private appendOptions(options: string[]) {
        if (options.length > 1) {
            this.snippet.appendChoice(options, this.number++);
        } else {
            this.snippet.appendText(options[0] ?? '');
        }
        return this;
    }

    appendFigurePlacement() {
        return this.appendOptions(this.appConfig.figurePlacementOptions);
    }

    appendFigureAlignment() {
        return this.appendOptions(this.appConfig.figureAlignmentOptions);
    }

    appendGraphicsOptions() {
        return this.appendOptions(this.appConfig.figureGraphicsOptions);
    }

    appendSubfigureVerticalAlignment() {
        return this.appendOptions(this.appConfig.subfigureVerticalAlignmentOptions);
    }

    appendSubfigureWidth() {
        return this.appendOptions(this.appConfig.subfigureWidthOptions);
    }

    appendSubfigureSpacing() {
        return this.appendOptions(this.appConfig.subfigureSpacingOptions);
    }

    appendCommand(name: string, option: (() => void) | undefined, arg: (() => void) | undefined) {
        this.snippet.appendText(`\\${name}`);
        option?.();
        if (arg) {
            this.snippet.appendText('{');
            arg();
            this.snippet.appendText('}');
        }
        return this;
    }

    wrapEnvironment(environment: string, callback: () => void) {
        this.snippet.appendText(`${'\t'.repeat(this.indent)}\\begin{${environment}}`);
        this.indent++;
        callback();
        this.indent--;
        this.snippet.appendText(`${'\t'.repeat(this.indent)}\\end{${environment}}`);
    }

    lineBreak() {
        this.snippet.appendText(`\n${'\t'.repeat(this.indent)}`);
    }

    lineEnd() {
        this.snippet.appendText('\n');
    }

    convertToLatexPath(filePath: string): string {
        return path.normalize(filePath).split(/[\\/]/g).join(path.posix.sep);
    }
}
