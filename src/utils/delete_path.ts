import * as vscode from 'vscode';

export type DeleteOptions = { recursive?: boolean; useTrash?: boolean };

export type DeleteFn = (uri: vscode.Uri, options: DeleteOptions) => Thenable<void>;

export async function deleteWithFallback(
    deleteFn: DeleteFn,
    uri: vscode.Uri,
    options: DeleteOptions = {},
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

export async function deletePath(uri: vscode.Uri, options: DeleteOptions = {}): Promise<void> {
    await deleteWithFallback(
        (target, deleteOptions) => vscode.workspace.fs.delete(target, deleteOptions),
        uri,
        options,
    );
}
