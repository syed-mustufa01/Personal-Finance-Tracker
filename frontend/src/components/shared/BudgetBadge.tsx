import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { BudgetStatus } from '@/lib/types';

const STATUS = {
  ON_TRACK: { label: 'On track', variant: 'positive', icon: CircleCheck },
  WARNING: { label: 'Near limit', variant: 'warning', icon: TriangleAlert },
  EXCEEDED: { label: 'Over budget', variant: 'destructive', icon: OctagonAlert },
} as const;

export function BudgetBadge({ status }: { status: BudgetStatus }) {
  const { label, variant, icon: Icon } = STATUS[status];
  return (
    <Badge variant={variant}>
      <Icon aria-hidden /> {label}
    </Badge>
  );
}
