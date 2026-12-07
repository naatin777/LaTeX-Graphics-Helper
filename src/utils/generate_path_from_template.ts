import * as path from 'node:path';

import type * as vscode from 'vscode';

const TEMPLATE_PLACEHOLDER =
    /\$\{(workspaceFolder|workspaceFolderBasename|file|relativeFile|relativeFileDirname|fileBasename|fileBasenameNoExtension|fileDirname|fileExtname|page|dateNow)\}/g;

export function generatePathFromTemplate(
    templatePath: string,
    sourcePath: string,
    workspaceFolder: vscode.WorkspaceFolder,
    page: string = '',
): string {
    const relativeFile = path.relative(workspaceFolder.uri.fsPath, sourcePath);
    const replacements: Record<string, string> = {
        workspaceFolder: workspaceFolder.uri.fsPath,
        workspaceFolderBasename: workspaceFolder.name,
        file: sourcePath,
        relativeFile,
        relativeFileDirname: path.dirname(relativeFile),
        fileBasename: path.basename(sourcePath),
        fileBasenameNoExtension: path.basename(sourcePath, path.extname(sourcePath)),
        fileDirname: path.dirname(sourcePath),
        fileExtname: path.extname(sourcePath),
        page,
        dateNow: Date.now().toString(),
    };

    return templatePath.replace(TEMPLATE_PLACEHOLDER, (_match, key: string) => replacements[key]);
}
