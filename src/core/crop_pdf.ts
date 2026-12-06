import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { createFolder } from '../utils/create_folder';
import { execFileInWorkspace } from '../utils/exec_file_in_workspace';
import { generatePathFromTemplate } from '../utils/generate_path_from_template';

function toPdfcropPath(filePath: string): string {
    return process.platform === 'win32' ? filePath.replaceAll('\\', '/') : filePath;
}

export async function cropPdf(
    appConfig: AppConfig,
    inputPath: string,
    outputTemplatePath: string,
    workspaceFolder: vscode.WorkspaceFolder,
): Promise<string> {
    const outputPath = generatePathFromTemplate(outputTemplatePath, inputPath, workspaceFolder);
    await createFolder(outputPath);
    await execFileInWorkspace(
        appConfig.execPathPdfcrop,
        [toPdfcropPath(inputPath), toPdfcropPath(outputPath)],
        workspaceFolder,
    );
    return outputPath;
}
