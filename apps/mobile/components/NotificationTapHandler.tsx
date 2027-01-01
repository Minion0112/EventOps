import { useEffect } from "react";
import { useRouter } from "expo-router";

import { useOrganisation } from "../context/OrganisationContext";
import { showError } from "../lib/errors";
import { Notifications } from "../lib/notifications";

// Kept outside the component, which unmounts when leaving the workspace.
let handledId: string | null = null;

function TapHandler({
  notifications,
}: {
  notifications: NonNullable<typeof Notifications>;
}) {
  const router = useRouter();
  const { activeOrganisation, selectOrganisation } = useOrganisation();
  const response = notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!response) return;

    const { identifier, content } = response.notification.request;
    if (identifier === handledId) return;
    handledId = identifier;
    // Otherwise reloading the app would open the same task again.
    void notifications.clearLastNotificationResponseAsync().catch(() => {});

    const { taskId, announcementId, emergencyId, organisationId } =
      content.data ?? {};
    if (typeof organisationId !== "string") return;

    const open = async () => {
      if (organisationId !== activeOrganisation?.id) {
        await selectOrganisation(organisationId);
      }
      if (typeof taskId === "string") {
        router.push({ pathname: "/task-details", params: { taskId } });
      } else if (typeof emergencyId === "string") {
        router.push({
          pathname: "/emergency-details",
          params: { emergencyId },
        });
      } else if (typeof announcementId === "string") {
        router.navigate({
          pathname: "/(tabs)/updates",
          params: { announcementId },
        });
      }
    };

    open().catch((err) => showError("Unable to open this", err));
  }, [response, notifications, activeOrganisation, selectOrganisation, router]);

  return null;
}

/** Opens what a tapped notification is about. Render once in the workspace. */
export function NotificationTapHandler() {
  return Notifications ? <TapHandler notifications={Notifications} /> : null;
}
