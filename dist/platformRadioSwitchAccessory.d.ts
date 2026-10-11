import { AccessoryPlugin, Service, PlatformAccessory } from 'homebridge';
import { HomepodRadioPlatform } from './platform.js';
import { PlaybackStreamer } from './lib/playbackController.js';
export declare class HomepodRadioSwitchAccessory implements AccessoryPlugin {
    private readonly platform;
    private readonly accessory;
    private readonly streamer;
    private readonly service;
    private readonly informationService;
    constructor(platform: HomepodRadioPlatform, accessory: PlatformAccessory, streamer: PlaybackStreamer);
    getServices(): Service[];
}
