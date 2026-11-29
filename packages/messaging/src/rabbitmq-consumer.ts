import { connect, type ChannelModel, type ConsumeMessage } from 'amqplib';

export type MessageHandler<T> = (message: T, metadata: { messageId: string; correlationId?: string; traceparent?: string }) => Promise<void>;

export async function consumeWithManualAck<T>(options: {
  url: string; exchange: string; queue: string; routingKeys: string[]; prefetch?: number; handler: MessageHandler<T>;
}) {
  if (process.env.NODE_ENV === 'production' && !options.url.startsWith('amqps:')) throw new Error('AMQPS is required in production');
  const connection: ChannelModel = await connect(options.url);
  const channel = await connection.createChannel();
  await channel.assertExchange(options.exchange, 'topic', { durable: true });
  await channel.assertQueue(options.queue, { durable: true, arguments: { 'x-dead-letter-exchange': 'maneja.dlx' } });
  for (const key of options.routingKeys) await channel.bindQueue(options.queue, options.exchange, key);
  await channel.prefetch(options.prefetch ?? 10);
  await channel.consume(options.queue, async (raw: ConsumeMessage | null) => {
    if (!raw) return;
    try {
      const data = JSON.parse(raw.content.toString('utf8')) as T;
      await options.handler(data, { messageId: raw.properties.messageId ?? '', correlationId: raw.properties.headers?.['x-correlation-id'] as string | undefined, traceparent: raw.properties.headers?.traceparent as string | undefined });
      channel.ack(raw);
    } catch {
      channel.nack(raw, false, false);
    }
  }, { noAck: false });
  return async () => { await channel.close(); await connection.close(); };
}
