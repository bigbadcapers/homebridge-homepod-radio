import { PLUGIN_MODEL, DEFAULT_KEEP_CONNECTION_WARM } from './platformConstants.js';
export class HomepodRadioPlatformConfig {
    config;
    name;
    homepodId;
    serialNumber;
    verboseMode;
    radios;
    audioFiles;
    mediaPath;
    httpPort;
    enableVolumeControl;
    volume;
    keepConnectionWarm;
    constructor(config) {
        this.config = config;
        this.name = config.name || 'HomePod Mini Radio';
        this.radios = [];
        this.audioFiles = [];
        if (!config.homepodId) {
            throw 'Missing "homepodId" setting!';
        }
        this.homepodId = config.homepodId;
        this.serialNumber = config.serialNumber || `HPD-${this.homepodId}`;
        this.enableVolumeControl = config.enableVolumeControl ??= false;
        this.verboseMode = config.verboseMode ??= false;
        this.httpPort = this.config.httpPort || 4567;
        this.mediaPath = this.config.mediaPath || '';
        this.volume = this.config.volume || 25;
        // On by default; an explicit config value (true/false) still wins.
        this.keepConnectionWarm = this.config.keepConnectionWarm ?? DEFAULT_KEEP_CONNECTION_WARM;
        this.loadRadioConfigs();
        this.loadAudioConfigs();
    }
    loadAudioConfigs() {
        if (this.config.audioFiles) {
            this.config.audioFiles.forEach((audioConfig) => {
                const audioFile = {
                    name: audioConfig.name,
                    fileName: audioConfig.fileName,
                    volume: audioConfig.volume || 0,
                };
                this.audioFiles.push(audioFile);
            });
        }
    }
    loadRadioConfigs() {
        if (this.config.radios) {
            this.config.radios.forEach((radioConfig) => {
                const radio = {
                    name: radioConfig.name,
                    model: radioConfig.model || PLUGIN_MODEL,
                    radioUrl: radioConfig.radioUrl,
                    trackName: radioConfig.trackName || radioConfig.name,
                    serialNumber: this.serialNumber,
                    autoResume: radioConfig.autoResume || false,
                    metadataUrl: radioConfig.metadataUrl || '',
                    artworkUrl: radioConfig.artworkUrl || '',
                    onSwitch: radioConfig.onSwitch || false,
                    volume: radioConfig.volume || 0,
                };
                this.radios.push(radio);
            });
        }
    }
    getRadioNames() {
        return this.radios.map((r) => r.name);
    }
}
//# sourceMappingURL=platformConfig.js.map