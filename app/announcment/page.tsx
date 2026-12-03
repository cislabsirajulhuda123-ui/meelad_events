
import AuthForm from '../admin/auth-form';
import {portalRole} from '@/lib/admin';
import {redirect} from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AnnouncementLogin() {
  const role = await portalRole();

  if (role === 'announcement') {
    redirect('/announcment/manage');
  }

  return (
    <main className="container page">
      <section className="card">
        <h1>Announcements Portal</h1>
        <p>Enter your announcements portal password to continue.</p>
        <AuthForm role="announcement"/>
      </section>
    </main>
  );
}

