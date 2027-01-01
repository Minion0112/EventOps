let card: HTMLElement | null = null;

/**
 * Show a message about alerts above the app. With `turnOn`, it has a button for
 * it, which returns a message if that fails.
 */
export function showAlertsPrompt(
  message: string,
  turnOn?: () => Promise<string | null>,
): void {
  hideAlertsPrompt();

  const current = document.createElement("section");
  current.className = "alerts-prompt";
  const text = document.createElement("p");
  text.textContent = message;
  text.setAttribute("role", "status");
  const row = document.createElement("div");
  current.append(text, row);

  const dismiss = document.createElement("button");
  dismiss.textContent = turnOn ? "Not now" : "OK";
  dismiss.onclick = () => current.remove();
  row.append(dismiss);

  if (turnOn) {
    const button = document.createElement("button");
    button.textContent = "Turn on alerts";
    button.className = "primary";
    button.onclick = async () => {
      button.disabled = true;
      const problem = await turnOn();
      if (!problem) {
        current.remove();
        return;
      }
      text.textContent = problem;
      button.disabled = false;
      // Once refused, the browser won't ask again.
      if (Notification.permission === "denied") {
        button.remove();
        dismiss.textContent = "OK";
      }
    };
    row.append(button);
  }

  document.body.prepend(current);
  card = current;
}

export function hideAlertsPrompt(): void {
  card?.remove();
  card = null;
}
