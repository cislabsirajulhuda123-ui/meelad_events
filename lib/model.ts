
"use client";

import { useEffect, useState } from "react";

type ResultItem = {
  id: string;
  name: string;
  team: string;
  chest: string;
  rank: number;
  grade: string;
  points: number;
};

type EventItem = {
  id: string;
  name: string;
  zone: string;
  category: string;
  resultNumber?: string;
  published: boolean;
  announcementStatus: string;
  announcementResults: ResultItem[];
};

export default function AnnouncementManage() {
  const [events, setEvents] = useState<EventItem[]>([]);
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

      setEvents(
        (json.data.events || []).filter(
          (e: EventItem) =>
            e.announcementStatus === "pending" ||
            (e.announcementStatus === "direct" && e.published)
        )
      );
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
        <p>Review competition results before announcing them.</p>

        {message && <p>{message}</p>}

        {loading ? (
          <p>Loading announcements...</p>
        ) : events.length === 0 ? (
          <p>No results are waiting for announcement.</p>
        ) : (
          <div>
            {events.map((event) => (
              <section className="card" key={event.id}>
                <h2>{event.name}</h2>

                <p>
                  Category: {event.zone}
                </p>
                <p>
                  Type: {event.category}
                </p>
                {event.resultNumber && (
                  <p>Result Number: {event.resultNumber}</p>
                )}

                <p>
                  Status:{" "}
                  {event.announcementStatus === "pending"
                    ? "Waiting for announcement"
                    : "Directly published"}
                </p>

                <h3>Result Details</h3>

                {event.announcementResults.length === 0 ? (
                  <p>No result details available.</p>
                ) : (
                  <div className="table-box">
                    <table>
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Participant</th>
                          <th>Team</th>
                          <th>Chest No.</th>
                          <th>Grade</th>
                          <th>Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...event.announcementResults]
                          .sort((a, b) => a.rank - b.rank)
                          .map((result) => (
                            <tr key={result.id}>
                              <td>{result.rank || "-"}</td>
                              <td>{result.name}</td>
                              <td>{result.team}</td>
                              <td>{result.chest || "-"}</td>
                              <td>{result.grade || "-"}</td>
                              <td>{result.points}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <button
                  className="btn small"
                  disabled={busy !== ""}
                  onClick={() => markAnnounced(event.id)}
                >
                  {busy === event.id
                    ? "Please wait..."
                    : "Mark Announced"}
                </button>
              </section>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
