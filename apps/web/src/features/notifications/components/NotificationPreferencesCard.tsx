import type { PreferenceChangeChannel } from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useNotificationPreferences } from "../hooks/useNotificationPreferences";

const CHANNEL_LABELS: Record<PreferenceChangeChannel, string> = {
  APP: "Dans l'application",
  EMAIL: "Application et e-mail",
  OFF: "Désactivé",
};

function isChannel(value: string): value is PreferenceChangeChannel {
  return value in CHANNEL_LABELS;
}

/**
 * Comment arrive chaque type de notification (EXT-54) : dans l'application, aussi par e-mail, ou
 * pas du tout. L'e-mail d'une alerte de sécurité part toujours (ADR-052 D3).
 */
export function NotificationPreferencesCard() {
  const { preferences, isLoading, isError, retry, change, isSaving } = useNotificationPreferences();
  return (
    <Card
      title="Notifications"
      description="Pour chaque type : dans l'application, aussi par e-mail, ou désactivé. Les alertes de sécurité partent toujours par e-mail."
    >
      {isLoading && <Skeleton className="h-40 w-full" />}
      {isError && (
        <ErrorState message="Vos préférences n'ont pas pu être chargées." onRetry={retry} />
      )}
      {preferences !== null && (
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {preferences.map((preference) => (
            <SelectField
              key={preference.type}
              label={preference.label}
              value={preference.channel}
              disabled={isSaving}
              options={preference.allowedChannels.map((channel) => ({
                value: channel,
                label: CHANNEL_LABELS[channel],
              }))}
              onChange={(event) => {
                if (isChannel(event.target.value)) {
                  change(preference.type, event.target.value);
                }
              }}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
