export function satelliteShortcutLabel(satData) {
    return satData?.satellite_name || satData?.name || `NORAD ${satData?.norad_id || 'unknown'}`;
}

export function starlinkShortcutState(satData) {
    if (!satData) {
        return {
            disabled: false, text: 'Starlink',
            title: 'Find Starlink in the orbital catalog',
            ariaLabel: 'Select Starlink'
        };
    }

    const norad = satData.norad_id?.toString() || 'unknown';
    return {
        disabled: false,
        text: `Starlink (${norad})`,
        title: `Starlink shortcut: ${satelliteShortcutLabel(satData)} | NORAD ${norad}`,
        ariaLabel: `Select Starlink satellite NORAD ${norad}`
    };
}

export function issShortcutState(satData) {
    if (!satData) {
        return {
            disabled: false, text: 'ISS',
            title: 'Find the International Space Station in the orbital catalog',
            ariaLabel: 'Select ISS'
        };
    }

    const norad = satData.norad_id?.toString() || 'unknown';
    return {
        disabled: false,
        text: 'ISS',
        title: `ISS shortcut: ${satelliteShortcutLabel(satData)} | NORAD ${norad}`,
        ariaLabel: `Select ISS ${satelliteShortcutLabel(satData)} NORAD ${norad}`
    };
}
