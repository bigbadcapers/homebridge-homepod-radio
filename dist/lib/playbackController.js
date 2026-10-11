export class PlaybackController {
    streamers;
    constructor() {
        this.streamers = [];
    }
    addStreamer(streamer) {
        this.streamers.push(streamer);
    }
    async requestStop(source) {
        await Promise.all(this.streamers
            .filter((streamer) => streamer !== source)
            .map((streamer) => streamer.stopRequested(source)));
    }
    async shutdown() {
        await Promise.all(this.streamers.map((streamer) => streamer.shutdownRequested()));
    }
    async platformReady() {
        await Promise.all(this.streamers.map((streamer) => streamer.platformLaunched()));
    }
    async updateVolume(homepodId, value) {
        await Promise.all(this.streamers.map((streamer) => streamer.volumeUpdated(homepodId, value)));
    }
}
//# sourceMappingURL=playbackController.js.map