import { connect, type ChannelModel, type ConfirmChannel } from 'amqplib';

export class RabbitMqPublisher {
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;
  constructor(private readonly url: string, private readonly exchange: string) {}

  async publish(routingKey: string, message: unknown, headers: Record<string, string | undefined> = {}) {
    const channel = await this.confirmChannel();
    const id = typeof message === 'object' && message && 'event_id' in message ? String((message as { event_id: unknown }).event_id) : undefined;
    await new Promise<void>((resolve, reject) => channel.publish(this.exchange, routingKey, Buffer.from(JSON.stringify(message)), {
      contentType: 'application/json', deliveryMode: 2, persistent: true, messageId: id,
      headers: { 'x-correlation-id': headers.correlation_id, traceparent: headers.traceparent },
    }, (error) => error ? reject(error) : resolve()));
  }

  async close() { await this.channel?.close(); await this.connection?.close(); this.channel = undefined; this.connection = undefined; }

  private async confirmChannel() {
    if (this.channel) return this.channel;
    if (process.env.NODE_ENV === 'production' && !this.url.startsWith('amqps:')) throw new Error('AMQPS is required in production');
    this.connection = await connect(this.url);
    this.channel = await this.connection.createConfirmChannel();
    await this.channel.assertExchange(this.exchange, 'topic', { durable: true });
    this.connection.on('close', () => { this.connection = undefined; this.channel = undefined; });
    return this.channel;
  }
}
