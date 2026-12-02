// Device presets. Mobile presets send the matching mobile User-Agent so sites serve their mobile layout;
// desktop presets keep Chromium's own User-Agent.

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

export const DEVICES = {
    desktop: { label: 'Desktop 1920x1080', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false },
    laptop: { label: 'Laptop 1366x768', viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, isMobile: false },
    tablet: { label: 'Tablet (iPad) 820x1180', viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, userAgent: IPAD_UA },
    phone: { label: 'Phone (iPhone) 390x844', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, userAgent: IPHONE_UA },
    android: { label: 'Phone (Android) 412x915', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, userAgent: ANDROID_UA },
};

/** Browser context options for a preset, with an optional custom viewport size. */
export function contextOptions(device, input) {
    const preset = DEVICES[device];
    const viewport = {
        width: input.viewportWidth ?? preset.viewport.width,
        height: input.viewportHeight ?? preset.viewport.height,
    };
    const options = {
        viewport,
        deviceScaleFactor: preset.deviceScaleFactor,
        isMobile: preset.isMobile,
        hasTouch: preset.isMobile,
        colorScheme: input.darkMode ? 'dark' : 'light',
        ignoreHTTPSErrors: true,
        serviceWorkers: 'block',
        acceptDownloads: false,
    };
    if (preset.userAgent) options.userAgent = preset.userAgent;
    return options;
}
