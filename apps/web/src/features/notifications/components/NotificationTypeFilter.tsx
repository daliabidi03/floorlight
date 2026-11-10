import type { NotificationResponseType } from "@/shared/lib/api/generated/core-api";
import { SelectField } from "@/shared/ui/SelectField";

import {
  isNotificationType,
  NOTIFICATION_TYPE_LABELS,
  NOTIFICATION_TYPES,
} from "../utils/notification-types";

interface NotificationTypeFilterProps {
  value: NotificationResponseType | null;
  onChange: (type: NotificationResponseType | null) => void;
}

const OPTIONS = [
  { value: "", label: "Tous les types" },
  ...NOTIFICATION_TYPES.map((type) => ({ value: type, label: NOTIFICATION_TYPE_LABELS[type] })),
];

/** Le filtre par type, du panneau comme de la page (EXT-53). */
export function NotificationTypeFilter({ value, onChange }: NotificationTypeFilterProps) {
  return (
    <SelectField
      label="Type"
      options={OPTIONS}
      value={value ?? ""}
      onChange={(event) => {
        onChange(isNotificationType(event.target.value) ? event.target.value : null);
      }}
    />
  );
}
