import { Logger } from 'homebridge';
import { WarmPlayer } from './warmPlayer.js';
import * as child from 'child_process';
/**
 * AirPlay device
 */
export declare class AirPlayDevice {
    private readonly homepodId;
    private readonly logger;
    private readonly verboseMode;
    private readonly streamerName;
    private readonly streamMetadataUrl?;
    private readonly streamArtworkUrl?;
    private readonly warmPlayer?;
    private readonly spawnProcess;
    private readonly STREAMING_RESTART_TIMEOUT;
    private readonly HEARTBEAT_TIMEOUT;
    private readonly LAST_SEEN_THRESHOLD_MS;
    private readonly PROCESS_STOP_TIMEOUT_MS;
    private readonly DEFAULT_ARTWORK_URL;
    private streaming;
    private warmPlaying;
    private lastSeen;
    private heartbeat;
    private streamingRetries;
    private filePlaybackSequence;
    private filePlaybackQueue;
    private readonly debug;
    private readonly pluginPath;
    constructor(homepodId: string, logger: Logger, verboseMode: boolean, streamerName: string, streamMetadataUrl?: string | undefined, streamArtworkUrl?: string | undefined, warmPlayer?: WarmPlayer | undefined, spawnProcess?: typeof child.spawn);
    getPlaybackTitle(): Promise<string>;
    setVolume(volume: number): Promise<void>;
    playFile(filePath: string, volume: number): Promise<boolean>;
    private playFileNow;
    playStream(streamUrl: string, streamName: string, volume: number): Promise<boolean>;
    /**
     * Streaming crash monitoring/prevention
     */
    private handleHearbeat;
    private startStreaming;
    private endStreaming;
    private stopProcess;
    stop(): Promise<boolean>;
    isPlaying(): boolean;
}
