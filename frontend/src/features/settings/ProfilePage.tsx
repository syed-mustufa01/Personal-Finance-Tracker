import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { Button } from '@/components/ui/button';
import { useFormat, useUser } from '@/hooks/useAuth';
import { CURRENCIES } from '@/lib/money';
import { AvatarForm, ProfileForm } from './ProfileForms';
import { Sessions } from './Sessions';

export default function ProfilePage() {
  const user = useUser();
  const { date } = useFormat();
  const facts = [
    ['Member since', date(user.createdAt)],
    ['Currency', `${user.settings.currency}, ${CURRENCIES[user.settings.currency]}`],
    ['Time zone', user.settings.timezone.replaceAll('_', ' ')],
  ] as const;
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader title="Profile" description="How you appear in Mizan, and where you are signed in.">
        <Button asChild variant="outline">
          <Link to="/settings">All settings</Link>
        </Button>
      </PageHeader>
      <Panel>
        <div className="grid gap-6">
          <AvatarForm />
          <ProfileForm />
        </div>
      </Panel>
      <Panel title="Account">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd className="mt-0.5 text-sm font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Sessions />
    </div>
  );
}
