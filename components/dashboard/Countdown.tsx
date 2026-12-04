"use client";

import {
  CalendarDays,
  CalendarPlus,
  Clock3,
  LoaderCircle,
  PartyPopper,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import DashboardDialog from "./DashboardDialog";
import Card from "@/components/ui/Card";


type CountdownDatabaseRow = {
  id: string;
  title: string;
  event_date: string;
  created_at: string;
};

function getTodayDateString(): string {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseLocalDate(dateString: string): Date {
  const [year, month, day] = dateString
    .split("-")
    .map(Number);

  return new Date(year, month - 1, day);
}

function getDaysRemaining(dateString: string): number {
  const now = new Date();

  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const targetDate = parseLocalDate(dateString);
  const millisecondsPerDay = 1000 * 60 * 60 * 24;

  return Math.round(
    (targetDate.getTime() - today.getTime()) /
      millisecondsPerDay
  );
}

function formatCountdown(
  title: string,
  daysRemaining: number
): string {
  if (daysRemaining === 0) {
    return `${title} är idag`;
  }

  if (daysRemaining === 1) {
    return `${title} är imorgon`;
  }

  if (daysRemaining > 1) {
    return `${title} är om ${daysRemaining} dagar`;
  }

  if (daysRemaining === -1) {
    return `${title} var igår`;
  }

  return `${title} var för ${Math.abs(
    daysRemaining
  )} dagar sedan`;
}

function formatDate(dateString: string): string {
  return parseLocalDate(dateString).toLocaleDateString(
    "sv-SE",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );
}

export default function Countdown() {
  const [events, setEvents] = useState<
    CountdownDatabaseRow[]
  >([]);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CountdownDatabaseRow | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<
    string | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<
    string | null
  >(null);

  const fetchEvents = useCallback(async () => {
    try {
      const response = await fetch("/api/countdowns", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { events: CountdownDatabaseRow[] };
      setEvents(data.events ?? []);
    } catch (error) {
      console.error("Kunde inte hämta nedräkningar:", error);
      setErrorMessage("Kunde inte hämta nedräkningarna från databasen.");
    } finally { setIsLoading(false); }
  }, []);

  const loadEvents = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    return fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const sortedEvents = useMemo(() => {
    return [...events].sort((firstEvent, secondEvent) => {
      return (
        parseLocalDate(
          firstEvent.event_date
        ).getTime() -
        parseLocalDate(
          secondEvent.event_date
        ).getTime()
      );
    });
  }, [events]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const trimmedTitle = title.trim();

    if (!trimmedTitle || !date || isSaving) {
      return;
    }

    setIsSaving(true);
    setDialogError(null);

    let data: CountdownDatabaseRow;
    try {
      const response = await fetch("/api/countdowns", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmedTitle, event_date: date }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = ((await response.json()) as { event: CountdownDatabaseRow }).event;
    } catch (error) {
      console.error("Kunde inte lägga till nedräkning:", error);
      setDialogError("Nedräkningen kunde inte sparas.");
      setIsSaving(false);
      return;
    }

    setEvents((currentEvents) => [
      ...currentEvents,
      data,
    ]);

    setTitle("");
    setDate("");
    setCreating(false);
    setIsSaving(false);
  }

  async function removeEvent(id: string) {
    if (deletingId) {
      return;
    }

    setDeletingId(id);
    setDialogError(null);

    try {
      const response = await fetch(`/api/countdowns?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      console.error("Kunde inte ta bort nedräkning:", error);
      setDialogError("Nedräkningen kunde inte tas bort.");
      setDeletingId(null);
      return;
    }

    setEvents((currentEvents) =>
      currentEvents.filter(
        (countdownEvent) =>
          countdownEvent.id !== id
      )
    );

    setPendingDelete(null);
    setDeletingId(null);
  }

  return (
    <Card
      title="Nedräkningar"
      icon={<Clock3 size={28} />}
    >
      <button type="button" onClick={() => { setTitle(""); setDate(""); setDialogError(null); setCreating(true); }} className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-950/60 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-900/60">
        <CalendarPlus size={19} /> Skapa nedräkning
      </button>
      {creating && (
        <DashboardDialog title="Skapa nedräkning" creating busy={isSaving} onClose={() => setCreating(false)}>
      <form
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div className="grid gap-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              Händelse
            </span>

            <input
              type="text"
              value={title}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              placeholder="Till exempel Semester"
              maxLength={60}
              className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
            />
          </label>

          <div className="grid gap-4 ">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Datum
              </span>

              <input
                type="date"
                value={date}
                min={getTodayDateString()}
                onChange={(event) =>
                  setDate(event.target.value)
                }
                className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
              />
            </label>

            <button
              type="submit"
              disabled={
                !title.trim() ||
                !date ||
                isSaving
              }
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cyan-700 px-5 py-3 font-semibold text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSaving ? (
                <LoaderCircle
                  size={19}
                  className="animate-spin"
                />
              ) : (
                <CalendarPlus size={19} />
              )}

              {isSaving ? "Sparar…" : "Spara nedräkning"}
            </button>
          </div>
        </div>
        {dialogError && <p role="alert" className="text-sm text-red-300">{dialogError}</p>}
        <button type="button" disabled={isSaving} onClick={() => setCreating(false)} className="rounded-xl border border-white/15 px-4 py-2 hover:bg-white/10 disabled:opacity-40">Avbryt</button>
      </form>
        </DashboardDialog>
      )}
      {pendingDelete && (
        <DashboardDialog title="Ta bort nedräkning" confirming busy={deletingId !== null} onClose={() => setPendingDelete(null)}>
          <p className="text-sm text-slate-300">Vill du ta bort nedräkningen <strong>{pendingDelete.title}</strong>?</p>
          {dialogError && <p role="alert" className="mt-3 text-sm text-red-300">{dialogError}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={deletingId !== null} onClick={() => void removeEvent(pendingDelete.id)} className="rounded-xl bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-600 disabled:opacity-40">{deletingId ? "Tar bort…" : "Ta bort"}</button>
            <button type="button" disabled={deletingId !== null} onClick={() => setPendingDelete(null)} className="rounded-xl border border-white/15 px-4 py-2 hover:bg-white/10 disabled:opacity-40">Avbryt</button>
          </div>
        </DashboardDialog>
      )}

      {errorMessage && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-200">
            {errorMessage}
          </p>

          <button
            type="button"
            onClick={() => void loadEvents()}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300/20 bg-red-300/10 px-3 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-300/20"
          >
            <RefreshCw size={16} />
            Försök igen
          </button>
        </div>
      )}

      <div className="mt-5">
        {isLoading ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
            <LoaderCircle
              size={30}
              className="animate-spin text-blue-300"
            />

            <p className="text-sm text-slate-400">
              Hämtar nedräkningarna…
            </p>
          </div>
        ) : sortedEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-8 text-center">
            <PartyPopper
              size={34}
              className="mx-auto text-blue-300"
            />

            <p className="mt-3 font-semibold text-white">
              Inga nedräkningar ännu
            </p>

            <p className="mt-1 text-sm text-slate-400">
              Lägg till exempelvis semester,
              födelsedagar eller utflykter.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {sortedEvents.map(
              (countdownEvent) => {
                const daysRemaining =
                  getDaysRemaining(
                    countdownEvent.event_date
                  );

                const isToday =
                  daysRemaining === 0;
                const hasPassed =
                  daysRemaining < 0;
                const isDeleting =
                  deletingId ===
                  countdownEvent.id;

                return (
                  <article
                    key={countdownEvent.id}
                    className={[
                      "relative overflow-hidden rounded-2xl border p-5",
                      "transition duration-300 hover:-translate-y-0.5",
                      isToday
                        ? "border-amber-300/30 bg-amber-400/10"
                        : hasPassed
                          ? "border-white/10 bg-white/[0.03] opacity-70"
                          : "border-white/10 bg-white/5 hover:bg-white/10",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p
                          className={[
                            "text-xl font-bold",
                            isToday
                              ? "text-amber-300"
                              : hasPassed
                                ? "text-slate-400"
                                : "text-blue-300",
                          ].join(" ")}
                        >
                          {formatCountdown(
                            countdownEvent.title,
                            daysRemaining
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => { setDialogError(null); setPendingDelete(countdownEvent); }}
                        disabled={
                          deletingId !== null
                        }
                        aria-label={`Ta bort ${countdownEvent.title}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-300 disabled:cursor-wait disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <LoaderCircle
                            size={18}
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 size={18} />
                        )}
                      </button>
                    </div>

                    <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
                      <CalendarDays size={16} />

                      <span className="capitalize">
                        {formatDate(
                          countdownEvent.event_date
                        )}
                      </span>
                    </div>
                  </article>
                );
              }
            )}
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Nedräkningarna sparas i familjens
        molndatabas och synkas mellan enheter.
      </p>
    </Card>
  );
}