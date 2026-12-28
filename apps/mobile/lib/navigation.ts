import { router } from "expo-router";

/**
 * Make `href` the only screen in the stack, so Android's back button cannot
 * return to a screen from before a sign-in, sign-out or organisation switch.
 */
export function resetTo(href: "/(tabs)" | "/login" | "/organisations"): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href);
}
