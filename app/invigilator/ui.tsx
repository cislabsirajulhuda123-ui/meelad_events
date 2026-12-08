
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Candidate = {
  id: string;
  name: string;
  chest: string;
  className: string;
  team: string;
  attended: boolean;
};

type EventItem = {
  id: string;
  name: string;
  zone: string;
  category: string;
  participationOpen: boolean;
  candidates: Candidate[];
};

export default function Invigilator() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadEvents = useCallback(async () => {
    setError("");

    try {
      const response = await fetch("/api/attendance", {
        cache: "no-store",
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Could not load candidates");
      }

      setEvents(json.events || []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load candidates"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const visibleEvents = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return events;

    return events.map((event) => ({
      ...event,
      candidates: event.candidates.filter((candidate) =>
        [
          candidate.name,
          candidate.chest,
          candidate.team,
          candidate.className,
          event.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term)
      ),
    }));
  }, [events, search]);

  async function changeAttendance(
    event: EventItem,
    candidate: Candidate
  ) {
    if (busy) return;

    const key = event.id + ":" + candidate.id;

    setBusy(key);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/attendance", {
        method: candidate.attended ? "DELETE" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          eventId: event.id,
          chest: candidate.chest,
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.error || "Attendance update failed"
        );
      }

      setMessage(
        candidate.attended
          ? candidate.name + "'s attendance was undone."
          : candidate.name + "'s attendance was marked."
      );

      await loadEvents();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Attendance update failed"
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="container page">
      <div className="split">
        <h1>Invigilator</h1>

        <form action="/api/admin/logout" method="post">
          <button className="btn outline">
            Sign out
          </button>
        </form>
      </div>

      <p>
        All competitions and their registered candidates are
        listed below. You can mark or undo attendance while
        participation is open.
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}

      <section className="card">
        <label>
          Search candidate, chest number, team or competition

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search..."
          />
        </label>

        <div className="button-row">
          <button
            className="btn outline"
            type="button"
            onClick={() => void loadEvents()}
          >
            Refresh list
          </button>
        </div>
      </section>

      {loading ? (
        <section className="card">
          <p>Loading competitions and candidates...</p>
        </section>
      ) : visibleEvents.length === 0 ? (
        <section className="card">
          <p>No competitions found.</p>
        </section>
      ) : (
        visibleEvents.map((event) => {
          const attendedCount = event.candidates.filter(
            (candidate) => candidate.attended
          ).length;

          return (
            <section className="card" key={event.id}>
              <div className="split">
                <div>
                  <h2>{event.name}</h2>
                  <p>
                    {event.zone} · {event.category}
                  </p>
                </div>

                <span
                  className={
                    event.participationOpen
                      ? "badge success"
                      : "badge"
                  }
                >
                  {event.participationOpen
                    ? "Participation Open"
                    : "Closed"}
                </span>
              </div>

              <p>
                Candidates: {event.candidates.length}
                {" · "}
                Attendance: {attendedCount}/
                {event.candidates.length}
              </p>

              {event.candidates.length === 0 ? (
                <p>
                  No registered candidates for this competition.
                </p>
              ) : (
                <div className="table-box">
                  <table>
                    <thead>
                      <tr>
                        <th>Candidate</th>
                        <th>Chest No.</th>
                        <th>Class</th>
                        <th>Team</th>
                        <th>Attendance</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {event.candidates.map((candidate) => {
                        const key =
                          event.id + ":" + candidate.id;

                        return (
                          <tr key={candidate.id}>
                            <td>{candidate.name}</td>
                            <td>{candidate.chest || "-"}</td>
                            <td>
                              {candidate.className || "-"}
                            </td>
                            <td>{candidate.team}</td>
                            <td>
                              {candidate.attended
                                ? "Present"
                                : "Not marked"}
                            </td>
                            <td>
                              <button
                                type="button"
                                className={
                                  candidate.attended
                                    ? "btn outline small"
                                    : "btn small"
                                }
                                disabled={
                                  !event.participationOpen ||
                                  busy !== ""
                                }
                                onClick={() =>
                                  void changeAttendance(
                                    event,
                                    candidate
                                  )
                                }
                              >
                                {busy === key
                                  ? "Please wait..."
                                  : candidate.attended
                                    ? "Undo"
                                    : "Mark Present"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })
      )}
    </main>
  );
}
