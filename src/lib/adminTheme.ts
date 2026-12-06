/** Shared admin theme tokens — use CSS variables so light/dark themes work correctly. */

export const ADMIN_THEME = {
  bg: 'var(--background)',
  bgCard: 'var(--glass-bg)',
  bgSidebar: 'var(--surface)',
  bgHeader: 'var(--glass-strong)',
  surface: 'var(--surface)',
  surface2: 'var(--surface-2)',

  text: 'var(--foreground)',
  textSecondary: 'var(--text-muted)',
  textMuted: 'var(--text-muted)',
  muted: 'var(--text-muted)',

  border: 'var(--glass-border)',
  borderActive: 'color-mix(in srgb, var(--primary) 50%, transparent)',

  glass: 'var(--glass-bg)',
  glassSoft: 'var(--surface-2)',
  glassHover: 'var(--glass-strong)',
  cardHover: 'var(--surface-2)',

  // One base: "gradients" are now the flat shared colors (kept as keys for older callers)
  gradient: 'var(--primary)',
  gradientAlt: 'var(--success)',
  gradientWarm: 'var(--warning)',
  gradientCool: 'var(--primary)',

  primary: 'var(--primary)',
  primaryLight: 'color-mix(in srgb, var(--primary) 55%, white)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  error: 'var(--error)',
  info: 'var(--primary)',
  accent: 'var(--primary)',
};

/** Fixed palette for dark dialogs — never use CSS vars (admin may be light theme). */
export const DIALOG_THEME = {
  bg: '#1a1a2e',
  text: '#f1f5f9',
  title: '#f8fafc',
  label: '#cbd5e1',
  muted: '#94a3b8',
  inputBg: 'rgba(255,255,255,0.06)',
  section: '#64b5ff',
  border: 'rgba(255,255,255,0.12)',
};

export const STATUS_THEME: Record<string, { bg: string; text: string; border: string }> = {
  WAITING_PAYMENT: { bg: 'rgba(245,158,11,0.15)', text: '#fbbf24', border: 'transparent' },
  PENDING_PAYMENT: { bg: 'rgba(245,158,11,0.15)', text: '#fbbf24', border: 'transparent' },
  AWAITING_PAYMENT: { bg: 'rgba(245,158,11,0.15)', text: '#fbbf24', border: 'transparent' },
  PENDING: { bg: 'rgba(251,146,60,0.15)', text: '#fb923c', border: 'transparent' },
  PAID: { bg: 'rgba(59,130,246,0.15)', text: '#60a5fa', border: 'transparent' },
  READY: { bg: 'rgba(16,185,129,0.15)', text: '#34d399', border: 'transparent' },
  SHIPPED: { bg: 'rgba(6,182,212,0.15)', text: '#22d3ee', border: 'transparent' },
  COMPLETED: { bg: 'rgba(34,197,94,0.15)', text: '#4ade80', border: 'transparent' },
  CANCELLED: { bg: 'rgba(239,68,68,0.15)', text: '#f87171', border: 'transparent' },
  REFUND_REQUESTED: { bg: 'rgba(124,58,237,0.15)', text: '#a78bfa', border: 'transparent' },
  REFUNDED: { bg: 'rgba(168,85,247,0.15)', text: '#c084fc', border: 'transparent' },
};

export const adminGlassCardSx = {
  // Flat card: solid surface, neutral hairline, no blur (blur repaints on every scroll)
  background: ADMIN_THEME.surface,
  border: `1px solid ${ADMIN_THEME.border}`,
  borderRadius: '16px',
  boxShadow: 'none',
  color: ADMIN_THEME.text,
  // Keep overflow visible so MUI Select menus / datetime-local pickers are not clipped
};

export const adminCardSx = {
  bgcolor: ADMIN_THEME.glass,
  border: `1px solid ${ADMIN_THEME.border}`,
  borderRadius: '12px',
  color: ADMIN_THEME.text,
};

export const adminInputSx = {
  '& .MuiOutlinedInput-root': {
    backgroundColor: ADMIN_THEME.glassSoft,
    borderRadius: '12px',
    color: ADMIN_THEME.text,
    '& fieldset': { borderColor: ADMIN_THEME.border },
    '&:hover fieldset': { borderColor: 'color-mix(in srgb, var(--foreground) 25%, transparent)' },
    '&.Mui-focused fieldset': { borderColor: ADMIN_THEME.primary, boxShadow: '0 0 0 3px color-mix(in srgb, var(--primary) 15%, transparent)' },
  },
  '& .MuiInputLabel-root': { color: ADMIN_THEME.textSecondary },
  '& .MuiInputLabel-root.Mui-focused': { color: ADMIN_THEME.primary },
  '& .MuiInputBase-input': { color: ADMIN_THEME.text },
  '& .MuiFormHelperText-root': { color: ADMIN_THEME.muted },
  '& .MuiSelect-icon': { color: ADMIN_THEME.textSecondary },
};

export const adminInputSxCompact = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    bgcolor: ADMIN_THEME.glassSoft,
    color: ADMIN_THEME.text,
    '&:hover': { bgcolor: ADMIN_THEME.cardHover },
    '& fieldset': { borderColor: ADMIN_THEME.border },
    '&:hover fieldset': { borderColor: 'color-mix(in srgb, var(--foreground) 25%, transparent)' },
    '&.Mui-focused fieldset': { borderColor: ADMIN_THEME.primary },
  },
  '& .MuiInputLabel-root': {
    color: ADMIN_THEME.textSecondary,
    '&.Mui-focused': { color: ADMIN_THEME.primary },
  },
  '& .MuiInputBase-input': { color: ADMIN_THEME.text },
  '& .MuiSelect-icon': { color: ADMIN_THEME.textSecondary },
};

export const adminSelectSx = {
  borderRadius: '12px',
  backgroundColor: ADMIN_THEME.glassSoft,
  color: ADMIN_THEME.text,
  '& fieldset': { borderColor: ADMIN_THEME.border },
  '&:hover fieldset': { borderColor: 'color-mix(in srgb, var(--foreground) 25%, transparent)' },
  '&.Mui-focused fieldset': { borderColor: ADMIN_THEME.primary },
};

export const adminGradientButtonSx = {
  background: ADMIN_THEME.gradient,
  color: '#fff',
  borderRadius: '12px',
  fontWeight: 700,
  textTransform: 'none',
  px: 3,
  py: 1.2,
  boxShadow: '0 4px 14px color-mix(in srgb, var(--primary) 30%, transparent)',
  '&:hover': {
    background: 'color-mix(in srgb, var(--primary) 88%, black)',
    boxShadow: '0 6px 20px color-mix(in srgb, var(--primary) 40%, transparent)',
    transform: 'translateY(-1px)',
  },
  transition: 'all 0.2s ease',
};

export const adminSecondaryButtonSx = {
  bgcolor: ADMIN_THEME.glass,
  color: ADMIN_THEME.textSecondary,
  borderRadius: '12px',
  border: `1px solid ${ADMIN_THEME.border}`,
  fontWeight: 600,
  textTransform: 'none',
  px: 2.5,
  py: 1,
  '&:hover': {
    bgcolor: ADMIN_THEME.cardHover,
    borderColor: ADMIN_THEME.border,
  },
};

export const adminTableSx = {
  '& th, & td': { borderColor: ADMIN_THEME.border, color: ADMIN_THEME.text },
  '& thead th': { backgroundColor: ADMIN_THEME.glass, color: ADMIN_THEME.text },
};

export const dialogPaperSx = {
  bgcolor: DIALOG_THEME.bg,
  color: DIALOG_THEME.text,
  borderRadius: '16px',
  border: `1px solid ${DIALOG_THEME.border}`,
};

export const dialogInputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '10px',
    bgcolor: DIALOG_THEME.inputBg,
    color: DIALOG_THEME.text,
    '& fieldset': { borderColor: DIALOG_THEME.border },
    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.22)' },
    '&.Mui-focused fieldset': { borderColor: ADMIN_THEME.accent },
  },
  '& .MuiInputLabel-root': { color: DIALOG_THEME.label },
  '& .MuiInputLabel-root.Mui-focused': { color: '#64b5ff' },
  '& .MuiInputBase-input': { color: DIALOG_THEME.text, fontSize: '0.9rem' },
  '& .MuiFormHelperText-root': { color: DIALOG_THEME.muted },
};

/** Theme-aware dialog (follows light/dark — use for most admin dialogs). */
export const adminDialogPaperSx = {
  bgcolor: ADMIN_THEME.surface,
  color: ADMIN_THEME.text,
  borderRadius: '16px',
  border: `1px solid ${ADMIN_THEME.border}`,
};
