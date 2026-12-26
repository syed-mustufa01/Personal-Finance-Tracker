import { type ReactNode, useEffect } from 'react';
import { useLocation } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataPanel } from './DataPanel';
import { DisplayPreferences, NotificationPreferences } from './PreferencesForm';
import { AvatarForm, PasswordForm, ProfileForm } from './ProfileForms';

const SECTIONS: { id: string; title: string; description: string; content: ReactNode }[] = [
  {
    id: 'profile',
    title: 'Profile',
    description: 'Your name, email and picture.',
    content: (
      <div className="grid gap-6">
        <AvatarForm />
        <ProfileForm />
      </div>
    ),
  },
  { id: 'display', title: 'Display', description: 'How amounts, dates and the app look.', content: <DisplayPreferences /> },
  { id: 'notifications', title: 'Notifications', description: 'What Mizan tells you about.', content: <NotificationPreferences /> },
  { id: 'password', title: 'Password', description: 'Changing it signs out your other devices.', content: <PasswordForm /> },
  { id: 'data', title: 'Your data', description: 'Take it with you, or remove it.', content: <DataPanel /> },
];

export default function SettingsPage() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title="Settings" description="Preferences save as soon as you change them." />
      <div className="mt-6 divide-y border-t">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="grid scroll-mt-20 gap-x-10 gap-y-4 py-8 md:grid-cols-[14rem_minmax(0,1fr)]">
            <div>
              <h2 id={`${s.id}-title`} className="font-bold">
                {s.title}
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">{s.description}</p>
            </div>
            <div className="bg-card min-w-0 rounded-lg border p-5">{s.content}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
