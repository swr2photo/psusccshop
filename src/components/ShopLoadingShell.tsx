'use client';

import { useTranslation } from '@/hooks/useTranslation';

/**
 * First-paint shell for the storefront home.
 *
 * Mirrors the real page (navbar → club line → hero 5/7 grid → numbered strip →
 * section header → cards) and shows the parts that never change as real text,
 * so when data arrives the content simply fills in — no layout jump, no
 * spinner, no "preparing products" banner that makes the wait feel longer.
 */
export default function ShopLoadingShell({ message }: { message?: string }) {
  const { t, lang } = useTranslation();
  const en = lang === 'en';
  const statusMessage = message ?? t.common.preparingProducts;

  return (
    <div className="store-type flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]" aria-busy="true">
      <span className="sr-only" role="status">{statusMessage}</span>

      {/* Navbar — real logo + brand, placeholder actions */}
      <header className="border-b border-[var(--border)] bg-[var(--background)]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-[52px] max-w-6xl items-center gap-3 px-3.5 md:h-[60px] md:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="theme-logo size-8 shrink-0 object-contain md:size-9" />
          <span className="text-[0.95rem] font-bold tracking-tight">SCC Shop</span>
          <div className="ml-auto flex items-center gap-2">
            <div className="skeleton size-8 rounded-md" />
            <div className="skeleton size-8 rounded-md" />
          </div>
        </div>
      </header>

      <main className="w-full flex-1 pb-24 md:pb-8">
        {/* Hero */}
        <section className="border-b border-[var(--border)]">
          <div className="mx-auto max-w-[1200px] px-4 pb-6 pt-4 sm:px-6 md:px-8 md:pb-10 md:pt-8">
            <div className="store-mono mb-4 flex justify-between gap-4 border-b border-[var(--foreground)] pb-2.5 text-[0.7rem] uppercase md:mb-8">
              <span>SCC Shop — {en ? 'PSU Science Computer Club' : 'ชุมนุมคอมพิวเตอร์ คณะวิทยาศาสตร์ ม.อ.'}</span>
              <span className="hidden text-[var(--text-muted)] sm:inline">{en ? 'Merch / 2026' : 'ของชุมนุม / 2026'}</span>
            </div>
            <div className="grid items-end gap-5 md:grid-cols-[5fr_7fr] md:gap-12">
              <div className="order-2 space-y-3 md:order-1">
                <div className="skeleton h-3 w-40 rounded" />
                <div className="skeleton h-9 w-[85%] rounded md:h-12" />
                <div className="skeleton h-4 w-[70%] rounded" />
                <div className="mt-4 space-y-2 border-y border-[var(--border)] py-3">
                  <div className="skeleton h-4 w-32 rounded" />
                  <div className="skeleton h-4 w-44 rounded" />
                </div>
                <div className="skeleton mt-4 h-10 w-36 rounded-md" />
              </div>
              <div className="order-1 md:order-2">
                <div className="skeleton aspect-[4/3] w-full rounded border border-[var(--border)] sm:aspect-[16/10] md:aspect-[7/5]" />
                <div className="skeleton mt-2 h-2.5 w-40 rounded" />
              </div>
            </div>
          </div>
        </section>

        {/* Numbered strip — static copy, shown as-is */}
        <ol className="store-mono mx-auto grid max-w-[1200px] list-none grid-cols-2 gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[0.7rem] text-[var(--text-muted)] sm:px-6 md:grid-cols-4 md:px-8">
          {/* Same default copy as HomeTrustStrip */}
          {[
            en ? 'Pick a size, add your name' : 'เลือกไซส์ ใส่ชื่อได้',
            `${en ? 'Pay with' : 'จ่ายด้วย'} ${t.home.trustPayment}`,
            t.home.trustPickup,
            t.home.trustOrders,
          ].map((label, i) => (
            <li key={label} className="flex gap-2">
              <span className="text-[var(--foreground)]">{String(i + 1).padStart(2, '0')}</span>
              {label}
            </li>
          ))}
        </ol>

        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          {/* Section header on a rule */}
          <div className="mb-5 border-t border-[var(--foreground)] pt-3">
            <div className="skeleton h-7 w-56 max-w-[60%] rounded" />
          </div>
          <div className="mb-3 flex items-baseline gap-3 border-b border-[var(--border)] pb-2">
            <span className="store-mono text-[0.75rem] text-[var(--text-muted)]">01</span>
            <div className="skeleton h-4 w-24 rounded" />
          </div>

          {/* Cards — horizontal on phones, grid from sm */}
          <div className="flex gap-3 overflow-hidden sm:grid sm:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} className={i >= 2 ? 'hidden sm:block' : undefined} />
            ))}
          </div>
        </div>
      </main>

      {/* Mobile bottom nav shell */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--background)] md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-hidden
      >
        <div className="flex h-14 items-center justify-around px-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton size-5 rounded-md" />
          ))}
        </div>
      </nav>
    </div>
  );
}

function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={[
        'w-[68vw] max-w-[280px] shrink-0 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] sm:w-auto sm:max-w-none',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="skeleton aspect-square w-full rounded-none" />
      <div className="space-y-2 p-3">
        <div className="skeleton h-2.5 w-14 rounded" />
        <div className="skeleton h-4 w-[75%] rounded" />
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="skeleton h-5 w-14 rounded" />
          <div className="skeleton h-8 w-20 rounded-md" />
        </div>
      </div>
    </div>
  );
}
