import type { AlertButton } from "react-native";

/** Messages waiting for the one on screen to be answered. */
let queue: Promise<void> = Promise.resolve();

/** `Alert.alert` for browsers, where React Native's own version does nothing. */
export function showAlert(
  title: string,
  message?: string,
  buttons: AlertButton[] = [{ text: "OK" }],
): void {
  queue = queue.then(() => show(title, message, buttons));
}

function show(
  title: string,
  message: string | undefined,
  buttons: AlertButton[],
): Promise<void> {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "alert";

    const heading = document.createElement("h2");
    heading.textContent = title;
    dialog.append(heading);

    if (message) {
      const text = document.createElement("p");
      text.textContent = message;
      dialog.append(text);
    }

    const close = (chosen?: AlertButton) => {
      dialog.remove();
      resolve();
      chosen?.onPress?.();
    };

    const row = document.createElement("div");
    for (const item of buttons) {
      const button = document.createElement("button");
      button.textContent = item.text ?? "OK";
      button.className = item.style ?? "default";
      button.onclick = () => close(item);
      row.append(button);
    }
    dialog.append(row);

    // Escape counts as cancelling.
    dialog.oncancel = (event) => {
      event.preventDefault();
      close(buttons.find((item) => item.style === "cancel"));
    };

    document.body.append(dialog);
    dialog.showModal();
  });
}
