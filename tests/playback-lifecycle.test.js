import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { AirPlayDevice } from '../dist/lib/airplayDevice.js';
import { HomepodRadioPlatformConfig } from '../dist/platformConfig.js';

function fakeProcess(pid) {
    const proc = new EventEmitter();
    let exitCode = null;
    let signalCode = null;
    Object.defineProperties(proc, {
        pid: { value: pid },
        exitCode: { get: () => exitCode },
        signalCode: { get: () => signalCode },
    });
    proc.stdout = new PassThrough();
    proc.stderr = new PassThrough();
    proc.killedWith = [];
    proc.kill = (signal = 'SIGTERM') => {
        proc.killedWith.push(signal);
        queueMicrotask(() => {
            signalCode = signal;
            proc.emit('exit', null, signal);
        });
        return true;
    };
    return proc;
}

const silent = () => undefined;
const logger = { info: silent, warn: silent, error: silent, debug: silent };

test('rapid file requests stop and reap the previous process before spawning the next', async () => {
    const first = fakeProcess(101);
    const second = fakeProcess(102);
    const pending = [first, second];
    const spawned = [];
    const spawn = (command, args) => {
        spawned.push([command, args[args.indexOf('--file') + 1]]);
        return pending.shift();
    };
    const device = new AirPlayDevice('homepod', logger, false, 'web', undefined, undefined, undefined, spawn);

    await Promise.all([device.playFile('/tmp/first.wav', 50), device.playFile('/tmp/second.wav', 50)]);

    assert.deepEqual(spawned, [['python3', '/tmp/first.wav'], ['python3', '/tmp/second.wav']]);
    assert.deepEqual(first.killedWith, ['SIGKILL']);
    assert.equal(device.isPlaying(), true);

    first.emit('exit', 0, null);
    assert.equal(device.isPlaying(), true, 'a stale exit must not clear the newer process');

    await device.stop();
    assert.deepEqual(second.killedWith, ['SIGKILL']);
    assert.equal(device.isPlaying(), false);
});

test('a file process that exits on its own clears playback', async () => {
    const only = fakeProcess(201);
    const device = new AirPlayDevice('homepod', logger, false, 'web', undefined, undefined, undefined, () => only);
    await device.playFile('/tmp/clip.wav', 30);
    assert.equal(device.isPlaying(), true);
    only.emit('exit', 1, null);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(device.isPlaying(), false);
    assert.deepEqual(only.killedWith, []);
});

test('verbose logging and volume control are configured independently', () => {
    const base = { platform: 'HomepodRadioPlatform', homepodId: 'A' };
    const verbose = new HomepodRadioPlatformConfig({ ...base, verboseMode: true, enableVolumeControl: false });
    const volume = new HomepodRadioPlatformConfig({ ...base, verboseMode: false, enableVolumeControl: true });
    const defaults = new HomepodRadioPlatformConfig(base);
    assert.deepEqual([verbose.verboseMode, verbose.enableVolumeControl], [true, false]);
    assert.deepEqual([volume.verboseMode, volume.enableVolumeControl], [false, true]);
    assert.deepEqual([defaults.verboseMode, defaults.enableVolumeControl], [false, false]);
});
