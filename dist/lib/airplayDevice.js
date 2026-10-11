import { delay } from './promises.js';
import * as child from 'child_process';
import * as path from 'path';
import { setTimeout as timeout } from 'timers/promises';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
const execAsync = promisify(child.exec);
const __filename = fileURLToPath(import.meta.url);
/**
 * AirPlay device
 */
export class AirPlayDevice {
    homepodId;
    logger;
    verboseMode;
    streamerName;
    streamMetadataUrl;
    streamArtworkUrl;
    warmPlayer;
    spawnProcess;
    STREAMING_RESTART_TIMEOUT = 500;
    HEARTBEAT_TIMEOUT = 5000;
    LAST_SEEN_THRESHOLD_MS = 10000;
    PROCESS_STOP_TIMEOUT_MS = 5000;
    DEFAULT_ARTWORK_URL = 'https://www.apple.com/v/apple-music/q/images/shared/og__ckjrh2mu8b2a_image.png';
    streaming;
    warmPlaying = false;
    lastSeen;
    heartbeat;
    streamingRetries = 0;
    filePlaybackSequence = 0;
    filePlaybackQueue = Promise.resolve();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    debug;
    pluginPath;
    constructor(homepodId, logger, verboseMode, streamerName, streamMetadataUrl, streamArtworkUrl, warmPlayer, spawnProcess = child.spawn) {
        this.homepodId = homepodId;
        this.logger = logger;
        this.verboseMode = verboseMode;
        this.streamerName = streamerName;
        this.streamMetadataUrl = streamMetadataUrl;
        this.streamArtworkUrl = streamArtworkUrl;
        this.warmPlayer = warmPlayer;
        this.spawnProcess = spawnProcess;
        this.debug = this.verboseMode ? this.logger.info.bind(this.logger) : this.logger.debug.bind(this.logger);
        this.pluginPath = path.resolve(path.dirname(__filename), '..', '..');
    }
    async getPlaybackTitle() {
        const currentTitleCmd = `atvremote --id ${this.homepodId} title`;
        const result = await execAsync(currentTitleCmd);
        return result.stdout.replace(/\r?\n|\r/g, ' ');
    }
    async setVolume(volume) {
        const scriptPath = path.resolve(path.dirname(__filename), '..', 'stream.py');
        const setVolumeCmd = `python3 ${scriptPath} --id ${this.homepodId} --volume ${volume}`;
        await execAsync(setVolumeCmd);
    }
    playFile(filePath, volume) {
        const requestId = ++this.filePlaybackSequence;
        const run = () => this.playFileNow(filePath, volume, requestId);
        const next = this.filePlaybackQueue.then(run, run);
        this.filePlaybackQueue = next.then(() => undefined, () => undefined);
        return next;
    }
    async playFileNow(filePath, volume, requestId) {
        // Prefer the shared warm worker (held pyatv connection) when available,
        // falling back to the per-press spawn path below if it is down or fails.
        if (this.warmPlayer && this.warmPlayer.isReady()) {
            this.warmPlaying = true;
            this.logger.info(`[${this.streamerName}] Started file streaming ${filePath} (warm)`);
            try {
                const ok = await this.warmPlayer.playFile(filePath, volume, this.streamerName);
                this.warmPlaying = false;
                if (ok) {
                    this.debug(`[${this.streamerName}] Finished file streaming ${filePath} (warm)`);
                    return true;
                }
                this.logger.warn(`[${this.streamerName}] Warm play failed, falling back to spawn`);
            }
            catch (err) {
                this.warmPlaying = false;
                this.logger.warn(`[${this.streamerName}] Warm play error, falling back to spawn: ${err}`);
            }
        }
        if (this.streaming) {
            this.logger.info(`[${this.streamerName}] File request ${requestId} stopping previous process ${this.streaming.pid}`);
            await this.endStreaming();
        }
        // create pipe for the command:
        const scriptPath = path.resolve(path.dirname(__filename), '..', 'stream.py');
        const streamParams = [
            scriptPath,
            '--id',
            this.homepodId,
            '--title',
            this.streamerName,
            '--album',
            this.streamerName,
            '--file',
            filePath,
            '--verbose',
            '--volume',
            '' + volume,
        ];
        this.debug(`[${this.streamerName}] Child: python3 ${streamParams.join(' ')}`);
        const streaming = this.spawnProcess('python3', streamParams, {
            cwd: this.pluginPath,
            env: { ...process.env },
        });
        this.streaming = streaming;
        streaming.stdout.on('data', (data) => {
            this.debug(`[${this.streamerName}] Streaming data: ${data}`);
        });
        streaming.on('exit', async (code, signal) => {
            this.logger.info(`[${this.streamerName}] File request ${requestId} process ${streaming.pid} exited: ` +
                `code ${code} signal ${signal}`);
            await this.endStreaming(true, streaming);
        });
        streaming.on('error', async (err) => {
            this.logger.error(`[${this.streamerName}] File request ${requestId} process ${streaming.pid} failed: ${err}`);
            await this.endStreaming(true, streaming);
        });
        streaming.stderr.on('data', (data) => {
            this.debug(`[${this.streamerName}] Streaming data: ${data}`);
        });
        this.debug(`[${this.streamerName}] Started hearbeat ${this.heartbeat}`);
        this.debug(`[${this.streamerName}] Spawn streaming: ${streaming.pid}`);
        this.logger.info(`[${this.streamerName}] File request ${requestId} started ${filePath} (process ${streaming.pid})`);
        return true;
    }
    async playStream(streamUrl, streamName, volume) {
        this.streamingRetries = 0;
        const heartbeat = this.handleHearbeat.bind(this);
        const heartbeatFailed = async () => {
            //identify reason and restart streaming...
            const title = await this.getPlaybackTitle();
            this.debug(`[${this.streamerName}] Received from device: ${this.homepodId}; Title: ${title}`);
            const restartStreaming = false;
            if (restartStreaming) {
                //need to restart streaming, after some delay
                await delay(this.STREAMING_RESTART_TIMEOUT * this.streamingRetries, 0);
                await this.startStreaming(streamUrl, streamName, volume, heartbeat, heartbeatFailed);
            }
            else {
                //device is used to play something else, need to change state to "STOPPED"
                await this.endStreaming();
                this.logger.info(`[${this.streamerName}] Streaming finished - restart canceled`);
            }
        };
        if (this.isPlaying()) {
            await this.endStreaming();
            this.logger.info(`[${this.streamerName}] Previous streaming finished`);
            return await this.startStreaming(streamUrl, streamName, volume, heartbeat, heartbeatFailed);
        }
        else {
            return await this.startStreaming(streamUrl, streamName, volume, heartbeat, heartbeatFailed);
        }
    }
    /**
     * Streaming crash monitoring/prevention
     */
    async handleHearbeat(heatbeatType, heartbeatFailed) {
        this.debug(`[${this.streamerName}] Playback heartbeat, source: ${heatbeatType}`);
        if (!this.isPlaying()) {
            this.logger.info(`[${this.streamerName}] Playback heartbeat ignored (${heatbeatType}) - streaming stopped`);
            this.logger.info(`[${this.streamerName}] Cleared hearbeat ${this.heartbeat} - streaming stopped`);
            clearInterval(this.heartbeat);
            this.heartbeat = undefined;
            return;
        }
        if (heatbeatType !== 'heartbeat') {
            this.lastSeen = Date.now();
            this.streamingRetries = 0;
        }
        else {
            const diffMs = Date.now() - this.lastSeen;
            this.debug(`[${this.streamerName}] Playback heartbeat, diff: ${diffMs}ms`);
            if (diffMs > this.LAST_SEEN_THRESHOLD_MS) {
                this.debug(`[${this.streamerName}] Playback heartbeat failed`);
                await heartbeatFailed();
            }
        }
    }
    async startStreaming(streamUrl, streamName, volume, heartbeat, heartbeatFailed) {
        // create pipe for the command:
        const scriptPath = path.resolve(path.dirname(__filename), '..', 'stream.py');
        const streamParams = [
            scriptPath,
            '--id',
            this.homepodId,
            '--title',
            streamName,
            '--album',
            this.streamerName,
            '--stream_url',
            streamUrl,
            '--stream_timeout',
            '30',
            '--stream_metadata',
            this.streamMetadataUrl ? this.streamMetadataUrl : '-1',
            '--stream_artwork',
            this.streamArtworkUrl ? this.streamArtworkUrl : this.DEFAULT_ARTWORK_URL,
            '--volume',
            '' + volume,
            '--verbose',
        ];
        this.logger.debug(`[${this.streamerName}] Child: python3 ${streamParams.join(' ')}`);
        const streaming = child.spawn('python3', streamParams, { cwd: this.pluginPath, env: { ...process.env } });
        this.streaming = streaming;
        streaming.stdout.on('data', (data) => {
            this.debug(`[${this.streamerName}] Streaming data: ${data}`);
            heartbeat('streaming', heartbeatFailed);
        });
        streaming.on('exit', async (code, signal) => {
            this.debug(`[${this.streamerName}] Streaming exit: code ${code} signal ${signal}`);
            await this.endStreaming(true, streaming);
        });
        streaming.stderr.on('data', (data) => {
            this.debug(`[${this.streamerName}] Streaming data: ${data}`);
            heartbeat('streaming', heartbeatFailed);
        });
        if (this.heartbeat !== undefined) {
            this.debug(`[${this.streamerName}] Cleared hearbeat ${this.heartbeat} - previous timer`);
            clearInterval(this.heartbeat);
            this.heartbeat = undefined;
        }
        this.heartbeat = setInterval(() => {
            heartbeat('heartbeat', heartbeatFailed);
        }, this.HEARTBEAT_TIMEOUT);
        this.debug(`[${this.streamerName}] Started hearbeat ${this.heartbeat}`);
        this.debug(`[${this.streamerName}] Spawn streaming: ${streaming.pid}`);
        this.logger.info(`[${this.streamerName}] Started streaming ${streamUrl}`);
        return true;
    }
    async endStreaming(streamExited = false, target = this.streaming) {
        try {
            this.warmPlaying = false;
            if (target === undefined) {
                this.debug(`[${this.streamerName}] End streaming: streaming: ${target}`);
                return Promise.resolve(true);
            }
            if (this.streaming !== target) {
                this.debug(`[${this.streamerName}] Ignoring stale process event: ${target.pid}`);
                return Promise.resolve(true);
            }
            this.debug(`[${this.streamerName}] Killing process: streaming: ${target.pid}`);
            this.debug(`[${this.streamerName}] Cleared hearbeat ${this.heartbeat} - stop requested`);
            clearInterval(this.heartbeat);
            this.heartbeat = undefined;
            if (!streamExited) {
                await this.stopProcess(target);
            }
            if (this.streaming === target) {
                this.streaming = undefined;
            }
        }
        catch (err) {
            this.logger.error(`[${this.streamerName}] Error while trying to stop: ${err}`);
            throw err;
        }
        return true;
    }
    async stopProcess(process) {
        if (process.exitCode !== null || process.signalCode !== null) {
            return;
        }
        const exited = new Promise((resolve, reject) => {
            process.once('exit', () => resolve());
            process.once('error', reject);
        });
        if (!process.kill('SIGKILL') && process.exitCode === null && process.signalCode === null) {
            throw new Error(`failed to signal process ${process.pid}`);
        }
        await Promise.race([
            exited,
            timeout(this.PROCESS_STOP_TIMEOUT_MS, undefined, { ref: false }).then(() => {
                throw new Error(`process ${process.pid} did not exit after SIGKILL`);
            }),
        ]);
    }
    async stop() {
        if (!this.isPlaying()) {
            this.debug(`[${this.streamerName}] Trying to stop stopped process!`);
            return true;
        }
        await this.endStreaming();
        this.logger.info(`[${this.streamerName}] Streaming finished - stop requested`);
        return true;
    }
    isPlaying() {
        return !!this.streaming || this.warmPlaying;
    }
}
//# sourceMappingURL=airplayDevice.js.map