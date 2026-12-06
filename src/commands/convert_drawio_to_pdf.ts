import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { convertDrawioToPdf, convertDrawioToPdfDirectly } from '../core/convert_drawio_to_pdf';
import { localeMap } from '../locale_map';
import { runUriCommand } from './run_uri_command';

export function runConvertDrawioToPdfCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertDrawioToPdfProcess'),
        async (fileUri, workspaceFolder) => {
            await convertDrawioToPdf(
                appConfig,
                fileUri.fsPath,
                appConfig.outputPathConvertDrawioToPdf,
                workspaceFolder,
            );
        },
    );
}

export function runConvertDrawioToPdfDirectlyCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertDrawioToPdfDirectlyProcess'),
        async (fileUri, workspaceFolder) => {
            await convertDrawioToPdfDirectly(
                appConfig,
                fileUri.fsPath,
                appConfig.outputPathConvertDrawioToPdfDirectly,
                workspaceFolder,
            );
        },
    );
}
