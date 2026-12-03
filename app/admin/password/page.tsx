
import {isAdmin} from '@/lib/admin';
import {redirect} from 'next/navigation';
import AuthForm from '../auth-form';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (!await isAdmin()) redirect('/admin/login');

  return (
    <main className="container page">
      <h1>Portal passwords</h1>

      <p>
        Anyone with the portal link and its password can use that portal.
        Set different passwords of at least 12 characters.
      </p>

      <div className="grid2">

        <section className="card">
          <h2>Main Admin</h2>
          <p>Full website management.</p>
          <a href="/admin/login">/admin/login</a>
          <AuthForm setup role="admin"/>
        </section>

        <section className="card">
          <h2>Sub-admin</h2>
          <p>Participant registration only.</p>
          <a href="/sub-admin/login">/sub-admin/login</a>
          <AuthForm setup role="registrar"/>
        </section>

        <section className="card">
          <h2>Media Team</h2>
          <p>Add gallery photos and videos only.</p>
          <a href="/media-team">/media-team</a>
          <AuthForm setup role="media"/>
        </section>

        <section className="card">
          <h2>Result Controller</h2>
          <p>Enter result drafts only.</p>
          <a href="/result-controller">/result-controller</a>
          <AuthForm setup role="result"/>
        </section>

        <section className="card">
          <h2>Main Invigilator</h2>
          <p>Open and close participation for competitions.</p>
          <a href="/main-invigilator">/main-invigilator</a>
          <AuthForm setup role="maininvigilator"/>
        </section>

        <section className="card">
          <h2>Invigilator</h2>
          <p>Mark candidate participation using chest number.</p>
          <a href="/invigilator">/invigilator</a>
          <AuthForm setup role="invigilator"/>
        </section>

        <section className="card">
          <h2>Announcements</h2>
          <p>Separate password for the Announcements portal.</p>
          <a href="/announcment">/announcment</a>
          <AuthForm setup role="announcement"/>
        </section>

      </div>

      <a href="/admin">Back to admin</a>
    </main>
  );
}
