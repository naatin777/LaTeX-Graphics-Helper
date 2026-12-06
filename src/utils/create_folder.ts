import * as vscode from 'vscode';
import { Utils } from 'vscode-uri';

export async function createFolder(file: string): Promise<void> {
    const uri = vscode.Uri.file(file);
    const folder = Utils.dirname(uri);
    await vscode.workspace.fs.createDirectory(folder);
}
