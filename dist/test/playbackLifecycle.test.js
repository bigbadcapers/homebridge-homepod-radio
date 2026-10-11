import { strict as assert } from 'node:assert';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { AirPlayDevice } from '../lib/airplayDevice.js';
import { PlaybackController } from '../lib/playbackController.js';
function fakeProcess(pid) {
    const process = new EventEmitter();
    Object.defineProperties(process, {
        pid: { value: pid },
        exitCode: { value: null },
        signalCode: { value: null },
    });
    process.stdout = new PassThrough();
    process.stderr = new PassThrough();
    process.killedWith = [];
    process.kill = (signal = 'SIGTERM') => {
        process.killedWith.push(signal);
        queueMicrotask(() => process.emit('exit', null, signal));
        return true;
    };
    return process;
}
function logger() {
    const write = () => undefined;
    return { info: write, warn: write, error: write, debug: write };
}
test('rapid file requests stop and reap the previous process before spawning the next', async () => {
    const first = fakeProcess(101);
    const second = fakeProcess(102);
    const pending = [first, second];
    const spawn = (() => pending.shift());
    const device = new AirPlayDevice('homepod', logger(), false, 'web', undefined, undefined, undefined, spawn);
    await device.playFile('/tmp/first.wav', 50);
    await device.playFile('/tmp/second.wav', 50);
    assert.deepEqual(first.killedWith, ['SIGKILL']);
    assert.equal(device.isPlaying(), true);
    first.emit('exit', 0, null);
    assert.equal(device.isPlaying(), true, 'a stale exit must not clear the newer process');
    await device.stop();
    assert.deepEqual(second.killedWith, ['SIGKILL']);
    assert.equal(device.isPlaying(), false);
});
test('requestStop waits for every other streamer and skips the source', async () => {
    const controller = new PlaybackController();
    const completed = [];
    const makeStreamer = (name) => ({
        stopRequested: async () => {
            await new Promise((resolve) => setImmediate(resolve));
            completed.push(name);
        },
        shutdownRequested: async () => undefined,
        platformLaunched: async () => undefined,
        volumeUpdated: async () => undefined,
        streamerName: () => name,
        isPlaying: () => false,
        startPlaying: async () => undefined,
        stopPlaying: async () => undefined,
    });
    const source = makeStreamer('source');
    controller.addStreamer(source);
    controller.addStreamer(makeStreamer('one'));
    controller.addStreamer(makeStreamer('two'));
    await controller.requestStop(source);
    assert.deepEqual(completed.sort(), ['one', 'two']);
});
//# sourceMappingURL=playbackLifecycle.test.js.map