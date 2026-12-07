import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { splitPdf } from '../core/split_pdf';
import { localeMap } from '../locale_map';
import { runUriCommand } from './run_uri_command';

export function runSplitPdfCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('splitPdfProcess'),
        async (fileUri, workspaceFolder) => {
            await splitPdf(fileUri.fsPath, appConfig.outputPathSplitPdf, workspaceFolder);
        },
    );
}
