import { Logger } from 'homebridge';
/**
 * Supervises a single resident `warm-worker.py` process that holds one warm
 * pyatv connection to the HomePod and replays audio files on it. Shared by all
 * audio-button accessories for a given homepodId.
 *
 * The worker is spawned once and kept alive; if it crashes it is restarted with
 * exponential backoff. Each play is a newline-delimited JSON request/response on
 * the worker's stdin/stdout (logs come back on stderr). When the worker is not
 * ready, `playFile()` resolves `false` so the caller can fall back to the
 * original per-press spawn path — behavior degrades gracefully.
 */
export declare class WarmPlayer {
    private readonly homepodId;
    private readonly logger;
    private readonly verboseMode;
    private worker;
    private rl;
    private ready;
    private stopped;
    private restartDisabled;
    private restartDelay;
    private readonly MAX_RESTART_DELAY;
    private startAttempts;
    private readonly MAX_START_ATTEMPTS;
    private readonly INITIAL_ACK_TIMEOUT_MS;
    private readonly PLAY_TIMEOUT_PADDING_MS;
    private readonly UNKNOWN_DURATION_TIMEOUT_MS;
    private nextId;
    private readonly pending;
    private readonly scriptPath;
    private readonly debug;
    constructor(homepodId: string, logger: Logger, verboseMode: boolean);
    start(): void;
    private logWorkerStderr;
    private handleLine;
    /**
     * Re-arm a pending play's watchdog once the worker reports how long the audio
     * actually is. A fixed timeout would cut off — and then double-play via the
     * spawn fallback — any track longer than the old 60s limit, so we size the
     * timeout to the real duration plus headroom. When the length is unknown we
     * fall back to a generous cap rather than a too-short fixed value.
     */
    private applyPlayTimeout;
    private firePlayTimeout;
    private scheduleRestart;
    private failAllPending;
    isReady(): boolean;
    /**
     * Ask the warm worker to play a file. Resolves `true` on success, or `false`
     * if the worker is unavailable or the play failed, so the caller can fall
     * back to spawning stream.py.
     */
    playFile(filePath: string, volume: number, title: string): Promise<boolean>;
    stop(): void;
}
