export function callbackify(task) {
    return (...args) => {
        const onlyArgs = [];
        let callback;
        for (const arg of args) {
            if (typeof arg === 'function') {
                callback = arg;
                break;
            }
            onlyArgs.push(arg);
        }
        if (typeof callback === 'undefined') {
            throw new Error('Missing callback parameter!');
        }
        task(...onlyArgs)
            .then((data) => callback(undefined, data))
            .catch((err) => callback(err));
    };
}
//# sourceMappingURL=homebridgeCallbacks.js.map