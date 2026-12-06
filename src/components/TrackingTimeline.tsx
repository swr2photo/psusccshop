/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { apiFetch } from '@/lib/api-client';
import React from 'react';
import {
  Box,
  Typography,
  CircularProgress,
  Chip,
  IconButton,
  Collapse,
} from '@mui/material';
import { Truck as ShippingIcon, CheckCircle2 as CheckCircle, Clock as Schedule, AlertCircle as ErrorIcon, Package as Inventory, Bike as DeliveryDining, Home, RotateCcw as Refresh, ChevronDown as ExpandMore, ChevronUp as ExpandLess, ExternalLink as OpenInNew } from 'lucide-react';
import { 
  TrackingInfo, 
  TrackingStatus, 
  TrackingEvent,
  TRACKING_STATUS_THAI,
  SHIPPING_PROVIDERS,
  ShippingProvider,
} from '@/lib/shipping';
import { useTranslation } from '@/hooks/useTranslation';

interface TrackingTimelineProps {
  trackingNumber: string;
  shippingProvider: ShippingProvider;
  /** Pre-loaded tracking info (optional) */
  initialData?: TrackingInfo | null;
  /** Compact mode for inline display */
  compact?: boolean;
}

const STATUS_ICONS: Record<TrackingStatus, React.ReactNode> = {
  pending: <Schedule size={24} color="#ff9f0a" />,
  picked_up: <Inventory size={24} color="#0071e3" />,
  in_transit: <ShippingIcon size={24} color="#0071e3" />,
  out_for_delivery: <DeliveryDining size={24} color="#0077ED" />,
  delivered: <Home size={24} color="#34c759" />,
  returned: <ErrorIcon size={24} color="#ff453a" />,
  failed: <ErrorIcon size={24} color="#ff453a" />,
  unknown: <Schedule size={24} color="#6b7280" />,
};

const STATUS_COLORS: Record<TrackingStatus, string> = {
  pending: '#ff9f0a',
  picked_up: '#0071e3',
  in_transit: '#0071e3',
  out_for_delivery: '#0077ED',
  delivered: '#34c759',
  returned: '#ff453a',
  failed: '#ff453a',
  unknown: '#6b7280',
};

export default function TrackingTimeline({
  trackingNumber,
  shippingProvider,
  initialData,
  compact = false,
}: TrackingTimelineProps) {
  const { t, lang } = useTranslation();
  const [trackingInfo, setTrackingInfo] = React.useState<TrackingInfo | null>(initialData || null);
  const [loading, setLoading] = React.useState(!initialData);
  const [error, setError] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState(!compact);
  const [refreshing, setRefreshing] = React.useState(false);

  const fetchTracking = React.useCallback(async (showRefresh = false) => {
    if (!trackingNumber || shippingProvider === 'pickup') return;
    
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await apiFetch('/api/shipping/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingNumber,
          provider: shippingProvider,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || t.shipping.cannotFetchTracking);
      }

      const result = await res.json();
      
      // API returns { success: true, data: trackingInfo }
      if (result.success && result.data) {
        setTrackingInfo(result.data);
      } else if (result.error) {
        throw new Error(result.error);
      } else {
        // Fallback for direct response format
        setTrackingInfo(result);
      }
    } catch (err) {
      console.error('Fetch tracking error:', err);
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` only shapes error text; re-fetching on language change is not wanted
  }, [trackingNumber, shippingProvider]);

  React.useEffect(() => {
    if (!initialData && trackingNumber && shippingProvider !== 'pickup') {
      fetchTracking();
    }
  }, [initialData, trackingNumber, shippingProvider, fetchTracking]);

  const providerInfo = SHIPPING_PROVIDERS[shippingProvider];

  // Pickup mode - no tracking
  if (shippingProvider === 'pickup') {
    return (
      <Box sx={{ p: 2, bgcolor: 'rgba(16, 185, 129, 0.1)', borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircle size={24} color="#34c759" />
          <Typography sx={{ color: '#34c759', fontWeight: 600 }}>
            {t.shipping.pickup}
          </Typography>
        </Box>
      </Box>
    );
  }

  // Loading state
  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2 }}>
        <CircularProgress size={24} sx={{ color: 'var(--primary)' }} />
        <Typography sx={{ color: 'var(--text-muted)', fontSize: 14 }}>
          {t.shipping.loadingTracking}
        </Typography>
      </Box>
    );
  }

  // Error state
  if (error) {
    const trackingUrl = SHIPPING_PROVIDERS[shippingProvider]?.trackingUrlTemplate?.replace('{tracking}', trackingNumber) || '';
    return (
      <Box sx={{ p: 2, bgcolor: 'rgba(239, 68, 68, 0.1)', borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ErrorIcon size={20} color="#ff453a" />
            <Typography sx={{ color: '#ff453a', fontSize: 14 }}>
              {error}
            </Typography>
          </Box>
          <IconButton 
            size="small" 
            onClick={() => fetchTracking(true)}
            sx={{ color: 'var(--text-muted)' }}
          >
            <Refresh size={20} />
          </IconButton>
        </Box>
        <Typography sx={{ color: 'var(--text-muted)', fontSize: 12, mt: 1 }}>
          {t.shipping.trackingNumber}: {trackingNumber}
        </Typography>
        
        {/* Fallback link to courier website */}
        {trackingUrl && (
          <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid var(--glass-border)' }}>
            <Typography sx={{ color: 'var(--text-muted)', fontSize: 12, mb: 1 }}>
              {t.shipping.cannotLoadTracking}
            </Typography>
            <Box
              component="a"
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 2,
                py: 1,
                borderRadius: '10px',
                bgcolor: 'rgba(0,113,227, 0.15)',
                border: '1px solid rgba(0,113,227, 0.3)',
                color: '#64d2ff',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                '&:hover': {
                  bgcolor: 'rgba(0,113,227, 0.25)',
                  borderColor: 'rgba(0,113,227, 0.5)',
                },
              }}
            >
              <ShippingIcon size={18} />
              {t.shipping.checkAtCarrier} {lang === 'th' ? (SHIPPING_PROVIDERS[shippingProvider]?.nameThai || t.shipping.carrier) : (SHIPPING_PROVIDERS[shippingProvider]?.name || 'Carrier')}
              <OpenInNew size={14} />
            </Box>
          </Box>
        )}
      </Box>
    );
  }

  // No tracking info yet
  if (!trackingInfo) {
    return (
      <Box sx={{ p: 2, bgcolor: 'rgba(107, 114, 128, 0.1)', borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Schedule size={24} color="#6b7280" />
          <Typography sx={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {t.shipping.awaitingCarrier}
          </Typography>
        </Box>
        <Typography sx={{ color: 'var(--text-muted)', fontSize: 12, mt: 1 }}>
          {t.shipping.trackingNumber}: {trackingNumber}
        </Typography>
      </Box>
    );
  }

  const currentStatus = trackingInfo.status;
  const events = trackingInfo.events || [];

  return (
    <Box sx={{ 
      bgcolor: 'var(--surface-2)', 
      borderRadius: 2,
      overflow: 'hidden',
    }}>
      {/* Header */}
      <Box 
        sx={{ 
          p: 2, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          cursor: compact ? 'pointer' : 'default',
          '&:hover': compact ? { bgcolor: 'var(--glass-bg)' } : {},
        }}
        onClick={() => compact && setExpanded(!expanded)}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
          {STATUS_ICONS[currentStatus]}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography sx={{ 
                color: STATUS_COLORS[currentStatus], 
                fontWeight: 600,
                fontSize: 15,
              }}>
                {TRACKING_STATUS_THAI[currentStatus]}
              </Typography>
              <Chip
                label={providerInfo?.nameThai || shippingProvider}
                size="small"
                sx={{
                  bgcolor: 'rgba(0,113,227, 0.1)',
                  color: '#0071e3',
                  fontSize: 11,
                  height: 20,
                }}
              />
            </Box>
            <Typography sx={{ 
              color: 'var(--text-muted)', 
              fontSize: 12,
              mt: 0.5,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
              {trackingNumber}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {refreshing ? (
            <CircularProgress size={18} sx={{ color: 'var(--text-muted)' }} />
          ) : (
            <IconButton 
              size="small" 
              onClick={(e) => { e.stopPropagation(); fetchTracking(true); }}
              sx={{ color: 'var(--text-muted)' }}
            >
              <Refresh size={20} />
            </IconButton>
          )}
          {compact && (
            <IconButton size="small" sx={{ color: 'var(--text-muted)' }}>
              {expanded ? <ExpandLess size={24} /> : <ExpandMore size={24} />}
            </IconButton>
          )}
        </Box>
      </Box>

      {/* Timeline */}
      <Collapse in={expanded}>
        {events.length > 0 ? (
          <Box sx={{ px: 2, pb: 2 }}>
            {/* Progress Steps */}
            <Box sx={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              mb: 3,
              position: 'relative',
            }}>
              {/* Progress Line */}
              <Box sx={{
                position: 'absolute',
                top: 12,
                left: '10%',
                right: '10%',
                height: 2,
                bgcolor: 'var(--glass-border)',
                zIndex: 0,
              }}>
                <Box sx={{
                  width: getProgressWidth(currentStatus),
                  height: '100%',
                  bgcolor: STATUS_COLORS[currentStatus],
                  transition: 'width 0.3s ease',
                }} />
              </Box>
              
              {/* Steps */}
              {[
                { status: 'picked_up' as TrackingStatus, label: t.shipping.received },
                { status: 'in_transit' as TrackingStatus, label: t.shipping.inTransit },
                { status: 'out_for_delivery' as TrackingStatus, label: t.shipping.outForDelivery },
                { status: 'delivered' as TrackingStatus, label: t.shipping.delivered },
              ].map((step, idx) => {
                const isCompleted = isStatusCompleted(currentStatus, step.status);
                const isCurrent = currentStatus === step.status;
                return (
                  <Box 
                    key={step.status} 
                    sx={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      alignItems: 'center',
                      zIndex: 1,
                    }}
                  >
                    <Box sx={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      bgcolor: isCompleted || isCurrent 
                        ? STATUS_COLORS[currentStatus] 
                        : 'var(--glass-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: isCurrent ? `2px solid ${STATUS_COLORS[currentStatus]}` : 'none',
                      boxShadow: isCurrent ? `0 0 8px ${STATUS_COLORS[currentStatus]}50` : 'none',
                    }}>
                      {isCompleted && (
                        <CheckCircle size={16} color="var(--surface)" />
                      )}
                    </Box>
                    <Typography sx={{
                      fontSize: 10,
                      color: isCompleted || isCurrent 
                        ? STATUS_COLORS[currentStatus] 
                        : 'var(--text-muted)',
                      mt: 0.5,
                      fontWeight: isCurrent ? 600 : 400,
                    }}>
                      {step.label}
                    </Typography>
                  </Box>
                );
              })}
            </Box>

            {/* Event List */}
            <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
              {events.slice(0, 10).map((event, idx) => (
                <EventItem key={idx} event={event} isLatest={idx === 0} t={t} lang={lang} />
              ))}
              {events.length > 10 && (
                <Typography sx={{ 
                  color: 'var(--text-muted)', 
                  fontSize: 11, 
                  textAlign: 'center',
                  mt: 1,
                }}>
                  +{events.length - 10} {t.shipping.previousItems}
                </Typography>
              )}
            </Box>
          </Box>
        ) : (
          <Box sx={{ px: 2, pb: 2 }}>
            <Typography sx={{ color: 'var(--text-muted)', fontSize: 13 }}>
              {t.shipping.noMovementData}
            </Typography>
          </Box>
        )}
        
        {/* Last Update */}
        {trackingInfo.lastUpdate && (
          <Box sx={{ 
            px: 2, 
            py: 1, 
            bgcolor: 'var(--surface)',
            borderTop: '1px solid var(--glass-border)',
          }}>
            <Typography sx={{ color: 'var(--text-muted)', fontSize: 11 }}>
              {t.shipping.lastUpdate}: {formatDate(trackingInfo.lastUpdate, t, lang)}
            </Typography>
          </Box>
        )}
      </Collapse>
    </Box>
  );
}

// Helper Components
function EventItem({ event, isLatest, t, lang }: { event: TrackingEvent; isLatest: boolean; t: any; lang: string }) {
  return (
    <Box sx={{ 
      display: 'flex', 
      gap: 2, 
      py: 1,
      borderBottom: '1px solid var(--glass-border)',
      '&:last-child': { borderBottom: 'none' },
    }}>
      <Box sx={{ 
        width: 8, 
        height: 8, 
        borderRadius: '50%', 
        bgcolor: isLatest ? STATUS_COLORS[event.status] : 'var(--text-muted)',
        mt: 0.5,
        flexShrink: 0,
      }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ 
          color: isLatest ? 'var(--foreground)' : 'var(--text-muted)', 
          fontSize: 13,
          fontWeight: isLatest ? 500 : 400,
          lineHeight: 1.4,
        }}>
          {event.descriptionThai || event.description}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, mt: 0.5 }}>
          <Typography sx={{ color: 'var(--text-muted)', fontSize: 11 }}>
            {formatDate(event.timestamp, t, lang)}
          </Typography>
          {event.location && (
            <Typography sx={{ color: 'var(--text-muted)', fontSize: 11 }}>
              {event.location}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}

// Helper functions
function getProgressWidth(status: TrackingStatus): string {
  switch (status) {
    case 'pending': return '0%';
    case 'picked_up': return '25%';
    case 'in_transit': return '50%';
    case 'out_for_delivery': return '75%';
    case 'delivered': return '100%';
    case 'returned':
    case 'failed':
      return '100%';
    default: return '0%';
  }
}

function isStatusCompleted(current: TrackingStatus, target: TrackingStatus): boolean {
  const order: TrackingStatus[] = ['pending', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered'];
  const currentIdx = order.indexOf(current);
  const targetIdx = order.indexOf(target);
  if (currentIdx === -1 || targetIdx === -1) return false;
  return currentIdx > targetIdx;
}

function formatDate(dateStr: string, t?: any, lang?: string): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    const minAgo = t?.supportChat?.minutesAgo ?? 'minutes ago';
    const hrAgo = t?.supportChat?.hoursAgo ?? 'hours ago';
    const dayAgo = t?.supportChat?.daysAgo ?? 'days ago';
    const locale = lang === 'en' ? 'en-US' : 'th-TH';

    if (diffMins < 60) return `${diffMins} ${minAgo}`;
    if (diffHours < 24) return `${diffHours} ${hrAgo}`;
    if (diffDays < 7) return `${diffDays} ${dayAgo}`;
    
    return date.toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}
