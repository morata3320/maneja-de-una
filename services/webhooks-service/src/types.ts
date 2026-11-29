export type WebhookSubscription={id:string;url:string;events:Array<'CAR_ORDER_CONFIRMED'|'CAR_ORDER_CANCELLED'|'DEPOT_UPDATE'>;secret?:string};
export type WebhookPayload={eventId:string;eventType:string;timestamp:string;resourceId:string;data?:Record<string,unknown>};
export type SubscriptionRow={id:string;url:string;events:WebhookSubscription['events']};
