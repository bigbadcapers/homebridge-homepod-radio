export async function timeout(duration, defaultValue) {
    return await new Promise((resolve) => setTimeout(() => {
        resolve(defaultValue);
    }, duration));
}
export async function delay(duration, value) {
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve(value);
        }, duration);
    });
}
//# sourceMappingURL=promises.js.map