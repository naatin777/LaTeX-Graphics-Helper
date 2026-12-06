import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { cropPdf } from '../core/crop_pdf';
import { localeMap } from '../locale_map';
import { runUriCommand } from './run_uri_command';

export function runCropPdfCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('cropPdfProcess'),
        async (fileUri, workspaceFolder) => {
            await cropPdf(appConfig, fileUri.fsPath, appConfig.outputPathCropPdf, workspaceFolder);
        },
    );
}
