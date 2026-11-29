import { randomUUID } from 'node:crypto';

export type EventEnvelope<T> = {
  event_id: string;
  event_type: string;
  occurred_at: string;
  producer: string;
  correlation_id: string | null;
  causation_id: string | null;
  schema_version: number;
  data: T;
};

export function eventEnvelope<T>(input: Omit<EventEnvelope<T>, 'event_id' | 'occurred_at'> & Partial<Pick<EventEnvelope<T>, 'event_id' | 'occurred_at'>>): EventEnvelope<T> {
  return { event_id: input.event_id ?? randomUUID(), occurred_at: input.occurred_at ?? new Date().toISOString(), ...input };
}
