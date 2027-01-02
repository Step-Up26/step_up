import { colors } from '../theme/tokens';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(amount: string | number): string {
  const num = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return inrFormatter.format(0);
  return inrFormatter.format(num);
}

export function formatDate(date: string | Date): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  return parsed.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatOrderStatus(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getOrderStatusPalette(status: string): { bg: string; text: string } {
  switch (status) {
    case 'delivered':
      return { bg: colors.successBg, text: colors.success };
    case 'cancelled':
    case 'delivery_failed':
      return { bg: colors.errorContainer, text: colors.error };
    case 'return_to_origin':
    case 'returned':
    case 'pending':
      return { bg: colors.warningBg, text: colors.warning };
    case 'confirmed':
    case 'processing':
    case 'shipped':
    case 'out_for_delivery':
      return { bg: colors.primaryFixed, text: colors.onPrimaryFixed };
    default:
      return { bg: colors.surfaceHigh, text: colors.onSurfaceVariant };
  }
}

export function isStrongPassword(password: string): boolean {
  return (
    password.length >= 10 &&
    password.length <= 72 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password) &&
    !/\s/.test(password)
  );
}
