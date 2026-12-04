export const ORDER_STATUSES = [
  "created", "payment_initiated", "confirmed", "processing", "partially_shipped", "shipped", "partially_delivered", "delivered", "cancelled", "refunded",
] as const;
export const ORDER_STATUS_GROUPS: Record<string, string[]> = {
  fulfilment: ["confirmed", "processing"],
  transit: ["partially_shipped", "shipped", "partially_delivered"],
  closed: ["cancelled", "refunded"],
};
