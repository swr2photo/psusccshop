import { NextRequest, NextResponse } from 'next/server';
import { getShopConfig, getAllOrdersForAdminList } from '@/lib/filebase';
import { ShopConfig } from '@/lib/config';
import { getAdminPermissions, requireAdmin } from '@/lib/auth';
import { sanitizeConfigForAdmin, sanitizeOrdersForAdmin } from '@/lib/sanitize';
import { mergeConfigAdminEmails, resolveAdminSession } from '@/lib/admin-context';
import { secureJsonResponse } from '@/lib/payload-crypto';
import { mergeRealtimeStock } from '@/lib/redis-stock-merge';

// Ensure Node runtime (uses Supabase client) and skip static caching
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  // ตรวจสอบสิทธิ์ Admin (server-side: reads env vars at runtime)
  const authResult = await requireAdmin(req);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    // Get shop config using optimized Supabase query
    const cfg = (await getShopConfig()) || {
      isOpen: true,
      closeDate: '',
      announcement: { enabled: false, message: '', color: 'blue' },
      products: [],
      sheetId: '',
      sheetUrl: '',
      vendorSheetId: '',
      vendorSheetUrl: '',
    };
    
    const session = await resolveAdminSession(authResult.email);
    if (session.userRole === 'shopAdmin') {
      return await secureJsonResponse(
        { status: 'error', message: 'แอดมินร้านย่อยใช้ API แยกตามร้านที่ได้รับมอบหมาย' },
        { status: 403 },
      );
    }

    const stockMergedCfg = await mergeRealtimeStock(cfg as ShopConfig);
    const mergedCfg = mergeConfigAdminEmails(stockMergedCfg);

    // Get pagination params
    const url = new URL(req.url);
    const limit = parseInt(url.searchParams.get('limit') || '100');
    const offset = parseInt(url.searchParams.get('offset') || '0');
    const status = url.searchParams.get('status')?.split(',').filter(Boolean);
    const search = url.searchParams.get('search') || undefined;
    const shopIdParam = url.searchParams.get('shopId')?.trim() || undefined;
    const shopIds = shopIdParam ? [shopIdParam] : undefined;
    
    const [{ orders, total }, adminPermissions] = await Promise.all([
      getAllOrdersForAdminList({ limit, offset, status, search, shopIds }),
      session.userRole === 'admin' ? getAdminPermissions(authResult.email) : Promise.resolve(undefined),
    ]);
    
    const sanitizedConfig = sanitizeConfigForAdmin(mergedCfg as ShopConfig);
    const sanitizedOrders = sanitizeOrdersForAdmin(orders);
    
    return await secureJsonResponse(
      { 
        status: 'success', 
        data: { 
          config: sanitizedConfig, 
          orders: sanitizedOrders, 
          total,
          hasMore: offset + orders.length < total,
          logs: [],
          userRole: session.userRole,
          userEmail: session.userEmail,
          ...(session.shopAdminPermissions ? { shopAdminPermissions: session.shopAdminPermissions } : {}),
          ...(adminPermissions ? { adminPermissions } : {}),
        } 
      },
      { headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  } catch (error: any) /* eslint-disable-line @typescript-eslint/no-explicit-any */ {
    return await secureJsonResponse({ status: 'error', message: error?.message || 'load failed' }, { status: 500 });
  }
}
