/**
 * `livekit-client` with the extra steps a browser needs to play voice. See
 * `metro.config.js`.
 */
import {
  RemoteAudioTrack,
  Room as BaseRoom,
  RoomEvent,
  type RoomOptions,
} from "livekit-client";

import { hideTapToListen, showTapToListen } from "./tapToListen";

export * from "livekit-client";

export class Room extends BaseRoom {
  constructor(options?: RoomOptions) {
    super(options);

    this.on(RoomEvent.TrackSubscribed, (track) => {
      if (!(track instanceof RemoteAudioTrack)) return;

      track.attach();
      // iPhones ignore volume set by a page, but do respect muting.
      track.setVolume = (volume) => {
        track.attachedElements.forEach((element) => {
          element.muted = volume === 0;
        });
      };
    })
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((element) => element.remove());
      })
      // Browsers can block sound until the page is tapped.
      .on(RoomEvent.AudioPlaybackStatusChanged, () => {
        if (this.canPlaybackAudio) hideTapToListen();
        else showTapToListen(() => this.startAudio());
      })
      .on(RoomEvent.Disconnected, hideTapToListen);
  }
}
