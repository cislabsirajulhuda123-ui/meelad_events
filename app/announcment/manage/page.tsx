
"use client";

import { useEffect, useState } from "react";

type EventItem = {
  id: string;
  name: string;
  zone: string;
  resultNumber?: string;
  announcementStatus: string;
  announcementResults: {
    team: string;
    [key: string]: unknown;
  }[];
};

export default function AnnouncementManage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  async function loadEvents() {
    try {
      const res = await fetch("/api/festival?admin=1", {
        cache: "no-store",
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Could not load announcements");
      }

      setEvents(json.data.events || []);
      setRevision(json.revision);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Loading failed"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, []);

  async function markAnnounced(eventId: string) {
    if (busy) return;

    setBusy(eventId);
    setMessage("");

    try {
      const res = await fetch("/api/festival", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "announce",
          eventId,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Could not announce result");
      }

      setMessage("Result successfully announced!");
      await loadEvents();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong"
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="container page">
      <section className="card">
        <h1>Announcements Portal</h1>
        <p>Manage results waiting for announcement.</p>

        {message && <p>{message}</p>}

        {loading ? (
          <p>Loading announcements...</p>
        ) : events.length === 0 ? (
          <p>No results are waiting for announcement.</p>
        ) : (
          <div className="table-box">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.name}</td>
                    <td>{event.zone}</td>
                    <td>
                      {event.announcementStatus === "pending"
                        ? "Waiting"
                        : "Directly published"}
                    </td>
                    <td>
                      <button
                        className="btn small"
                        disabled={busy !== ""}
                        onClick={() => markAnnounced(event.id)}
                      >
                        {busy === event.id
                          ? "Please wait..."
                          : "Mark Announced"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
