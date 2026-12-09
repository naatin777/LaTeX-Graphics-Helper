import * as vscode from 'vscode';

export type DeleteOptions = { recursive?: boolean; useTrash?: boolean };

export type DeleteFn = (uri: vscode.Uri, options: DeleteOptions) => Thenable<void>;

const defaultDeleteFn: DeleteFn = (uri, options) => vscode.workspace.fs.delete(uri, options);

export async function deletePath(
    uri: vscode.Uri,
    options: DeleteOptions = {},
    deleteFn: DeleteFn = defaultDeleteFn,
): Promise<void> {
    if (options.useTrash) {
        try {
            await deleteFn(uri, { recursive: options.recursive, useTrash: true });
            return;
        } catch {
            // Fall back to permanent deletion when moving to trash is not possible.
        }
    }
    await deleteFn(uri, { recursive: options.recursive, useTrash: false });
}
