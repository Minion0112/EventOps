let button: HTMLButtonElement | null = null;

/** Cover the top of the page with a button that lets the browser play sound. */
export function showTapToListen(startAudio: () => Promise<void>): void {
  if (button) return;

  button = document.createElement("button");
  button.textContent = "Tap here to hear voice";
  button.className = "tap-to-listen";
  button.onclick = () => {
    // It is hidden by the playback event once sound is allowed.
    startAudio().catch((err) => console.warn("Sound is still blocked:", err));
  };
  document.body.appendChild(button);
}

export function hideTapToListen(): void {
  button?.remove();
  button = null;
}
