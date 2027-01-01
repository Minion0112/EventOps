/**
 * Browser version of the parts of `@livekit/react-native` this app uses. See
 * `metro.config.js`. Browsers choose the speaker or headset themselves.
 */
export const AndroidAudioTypePresets = { communication: undefined };

export const AudioSession = {
  configureAudio: async () => {},
  stopAudioSession: async () => {},
  setDefaultRemoteAudioTrackVolume: async () => {},

  /**
   * Ask for the microphone while joining. Otherwise the browser would ask during
   * the first push-to-talk, and that message would be lost.
   */
  startAudioSession: async () => {
    if (!navigator.mediaDevices) {
      throw new Error("Voice needs a secure (https) address in this browser.");
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      throw new Error(
        (err as DOMException).name === "NotFoundError"
          ? "No microphone was found."
          : "Microphone access is required. Allow it for this site in your browser, then try again.",
      );
    }
    stream.getTracks().forEach((track) => track.stop());
  },
};
