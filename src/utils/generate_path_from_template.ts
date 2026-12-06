import * as path from 'node:path';

import type * as vscode from 'vscode';

export function generatePathFromTemplate(
    templatePath: string,
    sourcePath: string,
    workspaceFolder: vscode.WorkspaceFolder,
    page: string = '',
): string {
    return templatePath
        .replace(/\${workspaceFolder}/g, workspaceFolder.uri.fsPath)
        .replace(/\${workspaceFolderBasename}/g, workspaceFolder.name)
        .replace(/\${file}/g, sourcePath)
        .replace(/\${relativeFile}/g, path.relative(workspaceFolder.uri.fsPath, sourcePath))
        .replace(
            /\${relativeFileDirname}/g,
            path.dirname(path.relative(workspaceFolder.uri.fsPath, sourcePath)),
        )
        .replace(/\${fileBasename}/g, path.basename(sourcePath))
        .replace(
            /\${fileBasenameNoExtension}/g,
            path.basename(sourcePath, path.extname(sourcePath)),
        )
        .replace(/\${fileDirname}/g, path.dirname(sourcePath))
        .replace(/\${fileExtname}/g, path.extname(sourcePath))
        .replace(/\${page}/g, page)
        .replace(/\${dateNow}/g, Date.now().toString());
}
