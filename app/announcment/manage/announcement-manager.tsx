"use client";

import { useCallback, useEffect, useState } from "react";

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
  type: string;
  resultNumber?: string;
  announcementStatus: string;
  announcementResults: ResultItem[];
};

export default function AnnouncementManager() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);

    try {
      const res = await fetch("/api/festival?admin=1", {
        cache: "no-store",
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(
          json.error || "Could not load announcements"
        );
      }

      const allEvents: EventItem[] = json.data?.events || [];

      // Show only results waiting for announcement.
      setEvents(
        allEvents.filter(
          (event) => event.announcementStatus === "pending"
        )
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Loading announcements failed"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  async function markAnnounced(eventId: string) {
    if (busy) return;

    const confirmed = window.confirm(
      "Are you sure you want to announce this result?"
    );

    if (!confirmed) return;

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
        throw new Error(
          json.error || "Could not announce result"
        );
      }

      setMessage("Result successfully announced!");

      await loadEvents();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong"
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="container page">
      <section className="card">
        <h1>Announcements Portal</h1>

        <p>
          Review competition results before announcing them.
        </p>

        {message && (
          <p role="status">
            {message}
          </p>
        )}

        {loading ? (
          <p>Loading announcements...</p>
        ) : events.length === 0 ? (
          <div className="card">
            <h2>No Pending Results</h2>
            <p>
              There are no results waiting for announcement.
            </p>

            <button
              className="btn"
              onClick={() => void loadEvents()}
            >
              Refresh
            </button>
          </div>
        ) : (
          <div>
            {events.map((event) => (
              <section
                className="card"
                key={event.id}
              >
                <h2>{event.name}</h2>

                <p>
                  <strong>Category:</strong>{" "}
                  {event.category}
                </p>

                <p>
                  <strong>Zone:</strong>{" "}
                  {event.zone}
                </p>

                <p>
                  <strong>Type:</strong>{" "}
                  {event.type}
                </p>

                {event.resultNumber && (
                  <p>
                    <strong>Result Number:</strong>{" "}
                    {event.resultNumber}
                  </p>
                )}

                <p>
                  <strong>Status:</strong>{" "}
                  <span className="badge">
                    Waiting for announcement
                  </span>
                </p>

                <h3>Competition Result Details</h3>

                {!event.announcementResults ||
                event.announcementResults.length === 0 ? (
                  <p>
                    No result details available.
                  </p>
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
                          .sort(
                            (a, b) => a.rank - b.rank
                          )
                          .map((result) => (
                            <tr key={result.id}>
                              <td>
                                {result.rank || "-"}
                              </td>

                              <td>{result.name}</td>

                              <td>{result.team}</td>

                              <td>
                                {result.chest || "-"}
                              </td>

                              <td>
                                {result.grade || "-"}
                              </td>

                              <td>{result.points}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <button
                  className="btn small"
                  disabled={
                    busy !== "" ||
                    event.announcementResults.length === 0
                  }
                  onClick={() =>
                    void markAnnounced(event.id)
                  }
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
