
"use client";

import { useEffect, useState } from "react";

type Result = {
  id: string;
  name: string;
  team: string;
  chest: string;
  rank: number;
  grade: string;
  points: number;
};

type Event = {
  id: string;
  name: string;
  zone: string;
  category?: string;
  type?: string;
  venue?: string;
  resultNumber: string;
  announcementStatus: string;
  announcementResults: Result[];
};

type ApiData = {
  revision: number;
  data: { events: Event[] };
};

export default function AnnouncementManager() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/festival?admin=1", {
        cache: "no-store",
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Could not load results");
      }

      setEvents(json.data.events || []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function announce(eventId: string) {
    if (!confirm("ഈ മത്സരത്തിന്റെ Result Announce ചെയ്യണോ?")) return;

    setWorking(eventId);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/festival", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "announce",
          eventId,
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Announcement failed");
      }

      setMessage("Result successfully announced.");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking("");
    }
  }

  return (
    <main className="container page">
      <div className="split">
        <div>
          <div className="eyebrow">RESULT MANAGEMENT</div>
          <h1>
            Announcements <span className="gradient">Portal</span>
          </h1>
          <p>Review competition results and announce them.</p>
        </div>

        <button
          className="btn outline"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}

      {loading ? (
        <div className="empty">Loading results...</div>
      ) : events.length === 0 ? (
        <div className="empty">
          No results are waiting for announcement.
        </div>
      ) : (
        <div className="events">
          {events.map((event) => (
            <section className="card" key={event.id}>
              <div className="split">
                <div>
                  <div className="eyebrow">
                    {event.category || "Competition"} · {event.zone}
                  </div>
                  <h2>{event.name}</h2>
                  <p>
                    {event.type || ""}
                    {event.venue ? ` · ${event.venue}` : ""}
                  </p>
                  {event.resultNumber && (
                    <div className="result-number-badge">
                      RESULT #{event.resultNumber}
                    </div>
                  )}
                </div>

                <span className="badge pending">
                  {event.announcementStatus === "pending"
                    ? "WAITING FOR ANNOUNCEMENT"
                    : "DIRECT PUBLICATION"}
                </span>
              </div>

              <h3>Competition Results</h3>

              {event.announcementResults.length === 0 ? (
                <p className="empty">No result details available.</p>
              ) : (
                <div className="table-box">
                  <table>
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Participant</th>
                        <th>Chest No.</th>
                        <th>Team</th>
                        <th>Grade</th>
                        <th>Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...event.announcementResults]
                        .sort(
                          (a, b) =>
                            (a.rank || 999) - (b.rank || 999)
                        )
                        .map((result) => (
                          <tr key={result.id}>
                            <td>{result.rank || "—"}</td>
                            <td>{result.name}</td>
                            <td>{result.chest || "—"}</td>
                            <td>{result.team}</td>
                            <td>{result.grade || "—"}</td>
                            <td>{result.points}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="split" style={{ marginTop: 20 }}>
                <span>
                  {event.announcementResults.length} participants
                </span>

                <button
                  className="btn"
                  disabled={
                    working === event.id ||
                    event.announcementResults.length === 0
                  }
                  onClick={() => void announce(event.id)}
                >
                  {working === event.id
                    ? "Announcing..."
                    : "Mark Announced"}
                </button>
              </div>
            </section>
          ))}
        </div>
      )}

      <div style={{ marginTop: 30 }}>
        <a href="/admin" className="text-link">
          ← Back to Admin
        </a>
      </div>
    </main>
  );
}
