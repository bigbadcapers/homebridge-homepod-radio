import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { HomepodRadioPlatformConfig } from '../platformConfig.js';
function config(overrides = {}) {
    return {
        name: 'Radio',
        platform: 'HomepodRadioPlatform',
        homepodId: 'AA:BB:CC:DD:EE:FF',
        ...overrides,
    };
}
test('verbose logging and volume control are configured independently', () => {
    const verbose = new HomepodRadioPlatformConfig(config({ verboseMode: true, enableVolumeControl: false }));
    const volumeControl = new HomepodRadioPlatformConfig(config({ verboseMode: false, enableVolumeControl: true }));
    assert.equal(verbose.verboseMode, true);
    assert.equal(verbose.enableVolumeControl, false);
    assert.equal(volumeControl.verboseMode, false);
    assert.equal(volumeControl.enableVolumeControl, true);
});
test('verbose logging and volume control default to false', () => {
    const defaults = new HomepodRadioPlatformConfig(config());
    assert.equal(defaults.verboseMode, false);
    assert.equal(defaults.enableVolumeControl, false);
});
//# sourceMappingURL=platformConfig.test.js.map