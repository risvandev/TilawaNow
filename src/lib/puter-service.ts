// Puter.js is browser-only, so it's loaded on the client, once, on demand.
let puterInstance: any = null;
let loading: Promise<any> | null = null;

/** Loads the Puter SDK (once) and resolves with it. */
export function loadPuter(): Promise<any> {
    if (typeof window === "undefined") return Promise.resolve(null);
    if (puterInstance) return Promise.resolve(puterInstance);
    loading ??= import("@heyputer/puter.js").then((module) => {
        puterInstance = module.default;
        return puterInstance;
    }).catch((error) => {
        loading = null; // let a later call try again
        throw error;
    });
    return loading;
}

if (typeof window !== "undefined") void loadPuter().catch(() => { /* retried when needed */ });

/** The Puter SDK if it has loaded, otherwise null. */
export const getPuter = () => {
    if (typeof window === "undefined") return null;
    return puterInstance;
};

export const isPuterLoaded = () => puterInstance !== null;

export const isPuterSignedIn = () => {
    if (typeof window === "undefined" || !puterInstance) return false;
    return puterInstance.auth.isSignedIn();
};

export default getPuter;
