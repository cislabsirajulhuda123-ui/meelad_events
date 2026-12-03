
import {redirect} from 'next/navigation';
import {portalRole} from '@/lib/admin';
import {db} from '@/lib/festival';
import type {Festival} from '@/lib/model';

export const dynamic = 'force-dynamic';

export default async function AnnouncementManage() {
  const role = await portalRole();

  if (role !== 'announcement' && role !== 'admin') {
    redirect('/announcment');
  }

  const row = await db().prepare(
    'SELECT data, revision FROM festival WHERE id = ?'
  ).bind('main').first<{data:string,revision:number}>();

  if (!row) {
    return <main className="container page"><h1>Festival data unavailable</h1></main>;
  }

  const data = JSON.parse(row.data) as Festival;

  const pending = data.events.filter(
    e => e.announcementStatus === 'pending' ||
         e.announcementStatus === 'direct'
  );

  return (
    <main className="container page">
      <h1>Announcements Portal</h1>
      <p>Manage pending festival results.</p>

      {pending.length === 0 && (
        <p>No results waiting for announcement.</p>
      )}

      {pending.map(event => (
        <section className="card" key={event.id}>
          <h2>{event.name}</h2>
          <p>Category: {event.category}</p>
          <p>Status: {event.announcementStatus}</p>
          <a
            href={'/results/' + event.id}
            target="_blank"
            rel="noreferrer"
          >
            View results
          </a>
        </section>
      ))}

      <form action="/api/admin/logout" method="post">
        <button className="btn outline">Sign out</button>
      </form>
    </main>
  );
}
