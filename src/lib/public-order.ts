import { supabase } from '@/integrations/supabase/client';

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue | undefined };
export type PublicOrderInput = { [key: string]: JsonValue | undefined };

export interface PublicOrderResult {
  orderId: string;
  trackingCode: string;
}

export async function createPublicOrder(
  order: PublicOrderInput,
  items: PublicOrderInput[],
  email: string,
): Promise<PublicOrderResult> {
  const { data, error } = await supabase.rpc('create_public_order_with_items', {
    _order: order,
    _items: items,
    _email: email,
  });

  if (error) throw error;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The order could not be saved. Please try again.');
  }

  const result = data as { order_id?: unknown; tracking_code?: unknown };
  if (typeof result.order_id !== 'string' || typeof result.tracking_code !== 'string') {
    throw new Error('The order could not be saved. Please try again.');
  }

  return { orderId: result.order_id, trackingCode: result.tracking_code };
}