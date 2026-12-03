import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn() },
}));

import { supabase } from '@/integrations/supabase/client';
import { createPublicOrder } from '@/lib/public-order';

describe('public checkout access', () => {
  beforeEach(() => {
    vi.mocked(supabase.rpc).mockReset();
  });

  it('creates the order, line items, contact, and tracking through one validated RPC', async () => {
    const order = { customer_name: 'Test Customer', total_amount: 1200, payment_method: 'pesapal' };
    const items = [{ product_name: 'School shirt', size: 'M', quantity: 1, price_at_purchase: 1200 }];
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: { order_id: 'order-uuid', tracking_code: 'PS-ABC123', status: 'pending' },
      error: null,
    } as never);

    const result = await createPublicOrder(order, items, 'customer@example.com');

    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(supabase.rpc).toHaveBeenCalledWith('create_public_order_with_items', {
      _order: order,
      _items: items,
      _email: 'customer@example.com',
    });
    expect(result).toEqual({ orderId: 'order-uuid', trackingCode: 'PS-ABC123' });
  });
});