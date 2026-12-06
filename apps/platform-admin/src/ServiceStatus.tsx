import { useEffect, useState } from 'react';
import { fetchServiceStatus, type Service, type ServiceStatus } from '@minha-escolinha/api-client';

const services: { id: Service; label: string }[] = [
  { id: 'school-core', label: 'Gestão escolar' },
  { id: 'communication', label: 'Comunicação' },
  { id: 'digital-agenda', label: 'Agenda Digital' },
  { id: 'billing', label: 'Faturamento' },
];

const statusLabels: Record<ServiceStatus, string> = {
  checking: 'Verificando…',
  available: 'Disponível',
  unavailable: 'Indisponível',
};

function ServiceRow({ id, label }: { id: Service; label: string }) {
  const [status, setStatus] = useState<ServiceStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();
    void fetchServiceStatus(id, '', controller.signal).then((result) => {
      if (!controller.signal.aborted) setStatus(result);
    });
    return () => controller.abort();
  }, [id]);

  return (
    <li>
      <span>{label}</span>
      <span className="status" data-status={status}>{statusLabels[status]}</span>
    </li>
  );
}

export function ServiceStatusPanel() {
  const [attempt, setAttempt] = useState(0);

  return (
      <section aria-labelledby="services-title">
        <div className="section-header">
          <h2 id="services-title">Serviços</h2>
          <button type="button" onClick={() => setAttempt((current) => current + 1)}>Atualizar</button>
        </div>
        <ul aria-live="polite">
          {services.map((service) => (
            <ServiceRow key={service.id + ':' + attempt} {...service} />
          ))}
        </ul>
      </section>
  );
}
