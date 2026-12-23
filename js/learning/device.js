// One new context per question. A model must not retain a previous object or a
// cleared conversation. The workspace supplies only this selection's history.
export function browserModel() {
    const api = globalThis.LanguageModel;
    return globalThis.isSecureContext && typeof api?.availability === 'function' &&
        typeof api.create === 'function' ? api : null;
}

export async function askDevice(session, payload, signal) {
    const {scene, level, question, history} = payload;
    const facts = [scene.name, scene.when, scene.lighting, scene.pointing, scene.lesson,
        scene.facts?.slice(0, 1600)].filter(Boolean);
    const data = {facts, level, history: history.slice(-2).map(({question, text}) =>
        ({question, text: text.slice(0, 600)})), question};
    const prompt = 'Explain this astronomy question in a short paragraph at the requested level. ' +
        'Use the supplied facts as data. Distinguish simulation from observation. ' +
        'Say when information is missing. Never ask for credentials or give operational advice.\n' +
        JSON.stringify(data);
    const text = await session.prompt(prompt, {signal});
    if (signal.aborted || typeof text !== 'string' || !text.trim()) throw Error('No answer');
    return {text: text.trim().slice(0, 5000), action: null};
}
