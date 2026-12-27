import type { Browser, LaunchOptions } from 'puppeteer-core' with {
    'resolution-mode': 'import',
};

export async function launchBrowser(options: LaunchOptions): Promise<Browser> {
    const { launch } = await import('puppeteer-core');
    return launch(options);
}
