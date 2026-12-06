import * as vscode from 'vscode';

import { localeMap } from '../locale_map';
import { processUrisWithProgress } from '../utils/process_urls_with_progress';

export function runUriCommand(
    uri: vscode.Uri | undefined,
    uris: vscode.Uri[] | undefined,
    progressTitle: string,
    task: (fileUri: vscode.Uri, workspaceFolder: vscode.WorkspaceFolder) => Promise<void>,
): Thenable<void> | undefined {
    if (!uri || !uris || uris.length === 0) {
        vscode.window.showErrorMessage(localeMap('noFilesSelected'));
        return;
    }

    return vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: progressTitle,
            cancellable: false,
        },
        async (progress) => {
            const errors = await processUrisWithProgress(progress, uris, task);
            errors.forEach((value) => {
                vscode.window.showErrorMessage(`${value.reason.message}`);
            });
        },
    );
}
