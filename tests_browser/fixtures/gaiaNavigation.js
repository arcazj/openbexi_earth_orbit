export async function zoomSky(page, key, count = 1) {
    const canvas = page.locator('#gaiaViewport canvas');
    await canvas.focus();
    for (let i=0; i<count; i++) await page.keyboard.press(key === '+' ? 'Shift+Equal' : 'Minus');
}
