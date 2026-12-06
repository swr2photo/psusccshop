'use client';

import { useState, useMemo, useEffect, type ReactNode } from 'react';
import {
  AppBar,
  Badge,
  Box,
  Button,
  IconButton,
  Toolbar,
  Typography,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  Home,
  Store as StoreIcon,
  Clock,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import Image from 'next/image';
import { useRouter, usePathname } from 'next/navigation';
import { useTranslation } from '@/hooks/useTranslation';
import { useSession } from 'next-auth/react';
import { useCartStore } from '@/store/cartStore';
import { getPublicConfig } from '@/lib/api-client';
import ThemeToggle from '@/components/ThemeToggle';
import LanguageToggle from '@/components/LanguageToggle';

export type StorefrontNavbarProps = {
  hidden?: boolean;
  activeTab?: string;
  pendingOrderCount?: number;
  cartCount?: number;
  wishlistCount?: number;
  searchActive?: boolean;
  filterCount?: number;
  isLiveActive?: boolean;
  isAuthenticated?: boolean;
  avatarUrl?: string;
  serverStatusBanner?: ReactNode;
  utilityLeft?: string;
  utilityCenter?: ReactNode;
  searchPanel?: ReactNode;
  languageToggle?: ReactNode;
  themeToggle?: ReactNode;
  onTabChange?: (tab: string) => void;
  onSearchToggle?: () => void;
  onOpenSidebar?: () => void;
  onOpenWishlist?: () => void;
  onOpenLive?: () => void;
  onShopClick?: () => void;
  onFlagshipClick?: () => void;
  showFlagship?: boolean;
};

function NavBadge({
  label,
  color,
}: {
  label: string;
  color: string;
}) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        position: 'absolute',
        top: 0,
        right: 0,
        transform: 'translate(55%, -65%)',
        px: 0.5,
        py: 0.08,
        borderRadius: '4px',
        bgcolor: color,
        color: '#fff',
        fontSize: '0.55rem',
        fontWeight: 800,
        letterSpacing: '0.04em',
        lineHeight: 1.25,
        pointerEvents: 'none',
        boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
        whiteSpace: 'nowrap',
        zIndex: 1,
      }}
    >
      {label}
    </Box>
  );
}

function NavLabel({
  children,
  badge,
}: {
  children: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <Box
      component="span"
      sx={{
        position: 'relative',
        display: 'inline-block',
        lineHeight: 1.2,
        pr: badge ? 0.85 : 0,
      }}
    >
      {children}
      {badge}
    </Box>
  );
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: compact ? 0.85 : 1.1,
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          width: compact ? 30 : 36,
          height: compact ? 30 : 36,
          position: 'relative',
          borderRadius: '10px',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <Image
          src="/logo.png"
          alt="SCC Shop"
          fill
          sizes="40px"
          className="theme-logo"
          style={{ objectFit: 'contain' }}
          priority
        />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', lineHeight: 1, minWidth: 0 }}>
        <Typography
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: compact ? '0.78rem' : '0.92rem',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--foreground)',
          }}
        >
          SCC
        </Typography>
        <Box
          component="span"
          sx={{
            mt: 0.25,
            alignSelf: 'flex-start',
            px: 0.7,
            py: 0.15,
            borderRadius: '4px',
            bgcolor: 'var(--primary)',
            color: '#fff',
            fontWeight: 800,
            fontSize: compact ? '0.58rem' : '0.65rem',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
          }}
        >
          Shop
        </Box>
      </Box>
    </Box>
  );
}

export default function StorefrontNavbar({
  hidden = false,
  activeTab,
  pendingOrderCount = 0,
  cartCount = 0,
  wishlistCount = 0,
  searchActive = false,
  filterCount = 0,
  isLiveActive = false,
  isAuthenticated,
  avatarUrl,
  serverStatusBanner,
  utilityLeft,
  utilityCenter,
  searchPanel,
  languageToggle,
  themeToggle,
  onTabChange,
  onSearchToggle,
  onOpenSidebar,
  onOpenWishlist,
  onOpenLive,
  onShopClick,
  onFlagshipClick,
  showFlagship: showFlagshipProp,
}: StorefrontNavbarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const storeCart = useCartStore((s) => s.cart);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [remoteFlagshipEnabled, setRemoteFlagshipEnabled] = useState(true);
  const [remoteFlagshipSlug, setRemoteFlagshipSlug] = useState('scc-jersey-2026');

  useEffect(() => {
    if (showFlagshipProp !== undefined) return;
    let active = true;
    void getPublicConfig().then((res) => {
      if (!active || res.status !== 'success') return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cfg = (res.data as any) ?? (res as any).config;
      const enabled = cfg?.flagshipConfig?.enabled ?? cfg?.flagshipConfigs?.['scc-jersey-2026']?.enabled ?? true;
      setRemoteFlagshipEnabled(enabled !== false);
      if (cfg?.flagshipConfig?.slug) {
        setRemoteFlagshipSlug(String(cfg.flagshipConfig.slug));
      }
    }).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [showFlagshipProp]);

  const showFlagship = showFlagshipProp !== undefined ? showFlagshipProp : remoteFlagshipEnabled;

  // Auto-detect auth status & avatar
  const isAuth = isAuthenticated !== undefined ? isAuthenticated : !!session?.user;
  const userAvatar = avatarUrl || session?.user?.image || undefined;

  // Auto-detect active tab from pathname
  const currentTab = useMemo(() => {
    if (activeTab && activeTab !== 'home') return activeTab;
    if (!pathname) return 'home';
    if (pathname === '/') return 'home';
    if (pathname.startsWith('/cart')) return 'cart';
    if (pathname.startsWith('/orders') || pathname.startsWith('/payment')) return 'history';
    if (pathname.startsWith('/shop')) return 'shop';
    return activeTab || 'home';
  }, [activeTab, pathname]);

  // Warm up the main destinations once the browser is idle, so switching
  // pages from the navbar / bottom nav feels instant (router.push never prefetches).
  useEffect(() => {
    const routes = ['/', '/shop', '/cart', '/orders', '/forms'];
    const run = () => routes.forEach((r) => { if (r !== pathname) router.prefetch(r); });
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(run, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(run, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prefetch once per page
  }, [pathname]);

  // Auto-calculate cart count if not provided
  const effectiveCartCount = useMemo(() => {
    if (cartCount > 0) return cartCount;
    return storeCart.reduce((sum, item) => sum + (Number(item.qty || (item as { quantity?: number }).quantity) || 1), 0);
  }, [cartCount, storeCart]);

  const handleTab = (tab: string) => {
    setMobileDrawerOpen(false);
    if (onTabChange) {
      onTabChange(tab);
    } else {
      if (tab === 'home') router.push('/');
      else if (tab === 'cart') router.push('/cart');
      else if (tab === 'history') router.push('/orders');
      else if (tab === 'profile') router.push('/orders');
      else if (tab === 'support') router.push('/support');
    }
  };

  const handleShop = () => {
    setMobileDrawerOpen(false);
    if (onShopClick) onShopClick();
    else router.push('/#product-grid');
  };

  const handleFlagship = () => {
    setMobileDrawerOpen(false);
    if (onFlagshipClick) onFlagshipClick();
    else router.push(`/flagship/${remoteFlagshipSlug}`);
  };

  const handleMenuClick = () => {
    if (onOpenSidebar) {
      onOpenSidebar();
    } else {
      setMobileDrawerOpen(true);
    }
  };

  const handleProfileClick = () => {
    if (isAuth) {
      handleTab('profile');
    } else if (onOpenSidebar) {
      onOpenSidebar();
    } else {
      router.push('/orders');
    }
  };

  const iconBtnSx = {
    color: 'var(--foreground)',
    width: 40,
    height: 40,
    borderRadius: '10px',
    '&:hover': { bgcolor: 'var(--surface-2)' },
  } as const;

  const desktopLinkSx = (active: boolean) => ({
    position: 'relative' as const,
    color: active ? 'var(--primary)' : 'var(--foreground)',
    bgcolor: 'transparent',
    boxShadow: 'none',
    textTransform: 'uppercase' as const,
    fontWeight: active ? 800 : 650,
    fontSize: '0.72rem',
    letterSpacing: '0.08em',
    borderRadius: 0,
    px: 1.5,
    pt: 1.45,
    pb: 1.15,
    minHeight: 48,
    overflow: 'visible',
    borderBottom: active ? '2px solid var(--primary)' : '2px solid transparent',
    transition: 'color 0.18s ease, border-color 0.18s ease',
    '&:hover': {
      bgcolor: 'transparent',
      color: 'var(--primary)',
    },
  });

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          bgcolor: 'var(--background)',
          backgroundImage: 'none',
          boxShadow: 'none',
          border: 'none',
          borderBottom: '1px solid var(--glass-border)',
          color: 'var(--foreground)',
          transform: hidden ? 'translateY(-110%)' : 'translateY(0)',
          opacity: hidden ? 0 : 1,
          transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease',
          top: 0,
          zIndex: 1200,
          overflow: 'visible',
          pt: { xs: 'env(safe-area-inset-top)', md: 0 },
        }}
      >
        {serverStatusBanner}

        {/* Utility strip — desktop */}
        <Box
          sx={{
            display: { xs: 'none', md: 'flex' },
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            px: { md: 3, lg: 4 },
            py: 0.7,
            bgcolor: 'var(--surface-2)',
            borderBottom: '1px solid var(--glass-border)',
            fontSize: '0.75rem',
          }}
        >
          <Typography
            sx={{
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              fontWeight: 500,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1,
            }}
          >
            {utilityLeft || t.nav.shopTitle}
          </Typography>

          <Box
            sx={{
              flex: 1.4,
              textAlign: 'center',
              color: 'var(--foreground)',
              fontWeight: 600,
              fontSize: '0.74rem',
            }}
          >
            {utilityCenter}
          </Box>

          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.75 }}>
            {languageToggle || <LanguageToggle size="small" />}
            {themeToggle || <ThemeToggle compact size="small" />}
          </Box>
        </Box>

        {/* Mobile header */}
        <Toolbar
          sx={{
            display: { xs: 'flex', md: 'none' },
            minHeight: 56,
            px: 0.75,
            gap: 0.25,
            bgcolor: 'var(--background)',
          }}
        >
          <IconButton
            aria-label={t.nav.menu}
            onClick={handleMenuClick}
            sx={{ ...iconBtnSx, width: 44, height: 44 }}
          >
            <Menu size={22} strokeWidth={1.75} />
          </IconButton>

          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', minWidth: 0 }}>
            <Box
              component="button"
              type="button"
              onClick={() => handleTab('home')}
              sx={{
                border: 'none',
                background: 'none',
                p: 0,
                cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <BrandLockup compact />
            </Box>
          </Box>

          <IconButton
            aria-label={t.nav.search}
            onClick={onSearchToggle}
            sx={{
              ...iconBtnSx,
              width: 44,
              height: 44,
              color: searchActive ? 'var(--primary)' : 'var(--foreground)',
            }}
          >
            <Badge badgeContent={filterCount || undefined} color="warning" invisible={filterCount === 0}>
              <Search size={20} strokeWidth={1.75} />
            </Badge>
          </IconButton>

          <IconButton
            aria-label={t.nav.cart}
            onClick={() => handleTab('cart')}
            sx={{ ...iconBtnSx, width: 44, height: 44 }}
          >
            <Badge badgeContent={effectiveCartCount} color="error" max={99}>
              <ShoppingBag size={20} strokeWidth={1.75} />
            </Badge>
          </IconButton>
        </Toolbar>

        {/* Desktop header */}
        <Toolbar
          sx={{
            display: { xs: 'none', md: 'flex' },
            minHeight: 64,
            px: { md: 2.5, lg: 3.5 },
            gap: 1,
            overflow: 'visible',
          }}
        >
          <Box
            component="button"
            type="button"
            onClick={() => handleTab('home')}
            sx={{
              border: 'none',
              background: 'none',
              p: 0,
              cursor: 'pointer',
              mr: 1,
            }}
          >
            <BrandLockup />
          </Box>

          <Box
            sx={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.5,
              minWidth: 0,
              overflow: 'visible',
              flexWrap: 'nowrap',
            }}
          >
            <Button
              variant="text"
              onClick={() => handleTab('home')}
              sx={desktopLinkSx(currentTab === 'home')}
            >
              {t.nav.home}
            </Button>

            <Button variant="text" onClick={handleShop} sx={desktopLinkSx(currentTab === 'shop')}>
              {t.nav.shop}
            </Button>

            {showFlagship && (
              <Button variant="text" onClick={handleFlagship} sx={desktopLinkSx(false)}>
                <NavLabel badge={<NavBadge label={t.nav.badgeNew} color="#06b6d4" />}>
                  {t.nav.flagship}
                </NavLabel>
              </Button>
            )}

            <Button
              variant="text"
              onClick={() => handleTab('history')}
              sx={desktopLinkSx(currentTab === 'history')}
            >
              <NavLabel
                badge={
                  pendingOrderCount > 0 ? (
                    <NavBadge label={String(Math.min(pendingOrderCount, 99))} color="#f59e0b" />
                  ) : undefined
                }
              >
                {t.nav.history}
              </NavLabel>
            </Button>

            {isLiveActive && (
              <Button
                variant="text"
                onClick={onOpenLive}
                sx={{ ...desktopLinkSx(false), color: '#ff3b30' }}
              >
                <NavLabel badge={<NavBadge label="LIVE" color="#ff3b30" />}>
                  {t.nav.live}
                </NavLabel>
              </Button>
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35, flexShrink: 0 }}>
            <IconButton
              aria-label={t.nav.search}
              onClick={onSearchToggle}
              sx={{
                ...iconBtnSx,
                color: searchActive ? 'var(--primary)' : 'var(--foreground)',
              }}
            >
              <Badge badgeContent={filterCount || undefined} color="warning" invisible={filterCount === 0}>
                <Search size={20} />
              </Badge>
            </IconButton>

            <IconButton
              aria-label={t.nav.profile}
              onClick={handleProfileClick}
              sx={iconBtnSx}
            >
              {isAuth && userAvatar ? (
                <Box
                  component="img"
                  src={userAvatar}
                  alt=""
                  sx={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <User size={20} />
              )}
            </IconButton>

            <IconButton
              aria-label={t.wishlist.title}
              onClick={onOpenWishlist}
              sx={iconBtnSx}
            >
              <Badge badgeContent={wishlistCount} color="error" max={99} invisible={wishlistCount === 0}>
                <Heart size={20} />
              </Badge>
            </IconButton>

            <IconButton
              aria-label={t.nav.cart}
              onClick={() => handleTab('cart')}
              sx={iconBtnSx}
            >
              <Badge badgeContent={effectiveCartCount} color="error" max={99}>
                <ShoppingBag size={20} />
              </Badge>
            </IconButton>

            {isAuth && (
              <IconButton
                aria-label={t.nav.menu}
                onClick={handleMenuClick}
                sx={{ ...iconBtnSx, ml: 0.25 }}
              >
                <Menu size={20} />
              </IconButton>
            )}
          </Box>
        </Toolbar>

        {searchPanel}
      </AppBar>

      {/* Fallback Mobile Navigation Drawer */}
      <Drawer
        anchor="left"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        PaperProps={{
          sx: {
            width: 280,
            bgcolor: 'var(--background)',
            color: 'var(--foreground)',
            p: 2,
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, pb: 1, borderBottom: '1px solid var(--glass-border)' }}>
          <BrandLockup compact />
          <IconButton onClick={() => setMobileDrawerOpen(false)} sx={{ color: 'var(--foreground)' }}>
            <X size={20} />
          </IconButton>
        </Box>

        <List sx={{ pt: 0 }}>
          <ListItem disablePadding>
            <ListItemButton onClick={() => handleTab('home')} selected={currentTab === 'home'}>
              <ListItemIcon sx={{ minWidth: 36, color: 'var(--primary)' }}><Home size={20} /></ListItemIcon>
              <ListItemText primary={t.nav.home} primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          </ListItem>

          <ListItem disablePadding>
            <ListItemButton onClick={handleShop} selected={currentTab === 'shop'}>
              <ListItemIcon sx={{ minWidth: 36, color: 'var(--primary)' }}><StoreIcon size={20} /></ListItemIcon>
              <ListItemText primary={t.nav.shop} primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          </ListItem>

          {showFlagship && (
            <ListItem disablePadding>
              <ListItemButton onClick={handleFlagship}>
                <ListItemIcon sx={{ minWidth: 36, color: '#06b6d4' }}><Sparkles size={20} /></ListItemIcon>
                <ListItemText primary={t.nav.flagship} primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
            </ListItem>
          )}

          <ListItem disablePadding>
            <ListItemButton onClick={() => handleTab('cart')} selected={currentTab === 'cart'}>
              <ListItemIcon sx={{ minWidth: 36, color: 'var(--primary)' }}>
                <Badge badgeContent={effectiveCartCount} color="error" max={99}>
                  <ShoppingBag size={20} />
                </Badge>
              </ListItemIcon>
              <ListItemText primary={t.nav.cart} primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          </ListItem>

          <ListItem disablePadding>
            <ListItemButton onClick={() => handleTab('history')} selected={currentTab === 'history'}>
              <ListItemIcon sx={{ minWidth: 36, color: 'var(--primary)' }}><Clock size={20} /></ListItemIcon>
              <ListItemText primary={t.nav.history} primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          </ListItem>

          <ListItem disablePadding>
            <ListItemButton onClick={() => handleTab('support')}>
              <ListItemIcon sx={{ minWidth: 36, color: 'var(--primary)' }}><HelpCircle size={20} /></ListItemIcon>
              <ListItemText primary="ศูนย์ช่วยเหลือ" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          </ListItem>
        </List>

        <Divider sx={{ my: 2 }} />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--text-muted)' }}>
            ตั้งค่า / Settings
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <LanguageToggle size="small" />
            <ThemeToggle compact size="small" />
          </Box>
        </Box>
      </Drawer>
    </>
  );
}
