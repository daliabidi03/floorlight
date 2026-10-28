import { Link } from "react-router";

import { ServiceStatusCard } from "@/features/admin/components/ServiceStatusCard";
import { useServicesHealth } from "@/features/admin/hooks/useServicesHealth";
import { Card } from "@/shared/ui/Card";

/** État de chaque service (ADM-12), vérifié à travers le gateway, pour l'administrateur. */
export function ServicesHealthWidget() {
  const { services } = useServicesHealth();
  return (
    <Card
      title="État des services"
      description="Chaque service et sa base de données répondent-ils ?"
      actions={
        <Link to="/admin/supervision" className="text-sm font-medium text-accent-text underline">
          Supervision
        </Link>
      }
    >
      <ul aria-label="Services" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {services.map((service) => (
          <li key={service.name}>
            <ServiceStatusCard service={service} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
