"use client";

import {
  Check,
  CheckSquare2,
  FileText,
  LoaderCircle,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";

import DashboardDialog from "./DashboardDialog";
import Card from "@/components/ui/Card";

type PersonalCenterProps = {
  memberId: string;
  displayName: string;
  section?: "all" | "todos" | "notes";
};

type PersonalTodo = {
  id: string;
  member_id: string;
  task: string;
  created_at: string;
};

type PersonalNote = {
  id: string;
  member_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
};

type NoteForm = {
  title: string;
  content: string;
};

const EMPTY_NOTE_FORM: NoteForm = {
  title: "",
  content: "",
};

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("sv-SE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function PersonalCenter({
  memberId,
  displayName,
  section = "all",
}: PersonalCenterProps) {
  const [todos, setTodos] = useState<PersonalTodo[]>([]);
  const [notes, setNotes] = useState<PersonalNote[]>([]);

  const [creatingNote, setCreatingNote] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<PersonalNote | null>(null);
  const [newTask, setNewTask] = useState("");

  const [noteForm, setNoteForm] =
    useState<NoteForm>(EMPTY_NOTE_FORM);

  const [editingNoteId, setEditingNoteId] =
    useState<string | null>(null);

  const [editNoteForm, setEditNoteForm] =
    useState<NoteForm>(EMPTY_NOTE_FORM);

  const [isLoading, setIsLoading] = useState(true);

  const [isSavingTodo, setIsSavingTodo] =
    useState(false);

  const [isSavingNote, setIsSavingNote] =
    useState(false);

  const [deletingTodoId, setDeletingTodoId] =
    useState<string | null>(null);

  const [deletingNoteId, setDeletingNoteId] =
    useState<string | null>(null);

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null);

  const fetchPersonalCenter = useCallback(async () => {
    try {
      const response = await fetch(`/api/personal-center?memberId=${encodeURIComponent(memberId)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { todos: PersonalTodo[]; notes: PersonalNote[] };
      setTodos(data.todos);
      setNotes(data.notes);
      setErrorMessage(null);
    } catch (error) {
      console.error("Kunde inte hämta personligt center:", error);
      setErrorMessage(`Kunde inte hämta innehållet för ${displayName}.`);
    } finally {
      setIsLoading(false);
    }
  }, [displayName, memberId]);

  const loadPersonalCenter = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    return fetchPersonalCenter();
  }, [fetchPersonalCenter]);

  const [previousFetchPersonalCenterKey, setPreviousFetchPersonalCenterKey] =
    useState(() => [displayName, memberId]);
  if (previousFetchPersonalCenterKey[0] !== displayName || previousFetchPersonalCenterKey[1] !== memberId) {
    setPreviousFetchPersonalCenterKey([displayName, memberId]);
    setCreatingNote(false);
    setNoteToDelete(null);
    setEditingNoteId(null);
    setNoteForm(EMPTY_NOTE_FORM);
    setEditNoteForm(EMPTY_NOTE_FORM);
    setIsLoading(true);
    setErrorMessage(null);
  }

  useEffect(() => { void fetchPersonalCenter(); }, [fetchPersonalCenter]);

  async function sendPersonalRequest(method: "POST" | "PATCH" | "DELETE", body: Record<string, unknown>) {
    const response = await fetch("/api/personal-center", {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ memberId, ...body }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  async function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTask = newTask.trim();
    if (!trimmedTask || isSavingTodo) return;
    setIsSavingTodo(true);
    setErrorMessage(null);
    try {
      const data = (await sendPersonalRequest("POST", { kind: "todo", task: trimmedTask })) as PersonalTodo;
      setTodos((current) => [...current, data]);
      setNewTask("");
    } catch (error) {
      console.error("Kunde inte lägga till personlig uppgift:", error);
      setErrorMessage("Uppgiften kunde inte sparas.");
    } finally { setIsSavingTodo(false); }
  }

  async function completeTodo(id: string) {
    if (deletingTodoId !== null) return;
    setDeletingTodoId(id);
    setErrorMessage(null);
    try {
      await sendPersonalRequest("DELETE", { kind: "todo", id });
      setTodos((current) => current.filter((todo) => todo.id !== id));
    } catch (error) {
      console.error("Kunde inte ta bort personlig uppgift:", error);
      setErrorMessage("Uppgiften kunde inte tas bort.");
    } finally { setDeletingTodoId(null); }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = noteForm.title.trim();
    const content = noteForm.content.trim();
    if (!title || !content || isSavingNote) return;
    setIsSavingNote(true);
    setErrorMessage(null);
    try {
      const data = (await sendPersonalRequest("POST", { kind: "note", title, content })) as PersonalNote;
      setNotes((current) => [data, ...current]);
      setNoteForm(EMPTY_NOTE_FORM);
      setCreatingNote(false);
    } catch (error) {
      console.error("Kunde inte lägga till personlig anteckning:", error);
      setErrorMessage("Anteckningen kunde inte sparas.");
    } finally { setIsSavingNote(false); }
  }

  function closeCreateNote() {
    if (isSavingNote) return;
    setCreatingNote(false);
    setNoteForm(EMPTY_NOTE_FORM);
    setErrorMessage(null);
  }

  function startEditingNote(note: PersonalNote) {
    setEditingNoteId(note.id);
    setEditNoteForm({ title: note.title, content: note.content });
    setErrorMessage(null);
  }

  function cancelEditingNote() {
    if (isSavingNote) return;
    setEditingNoteId(null);
    setEditNoteForm(EMPTY_NOTE_FORM);
    setErrorMessage(null);
  }

  async function saveEditedNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingNoteId || isSavingNote) return;
    const title = editNoteForm.title.trim();
    const content = editNoteForm.content.trim();
    if (!title || !content) {
      setErrorMessage("Anteckningen behöver både rubrik och innehåll.");
      return;
    }
    setIsSavingNote(true);
    setErrorMessage(null);
    try {
      const data = (await sendPersonalRequest("PATCH", { kind: "note", id: editingNoteId, title, content })) as PersonalNote;
      setNotes((current) => current.map((note) => note.id === editingNoteId ? data : note)
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()));
      setEditingNoteId(null);
      setEditNoteForm(EMPTY_NOTE_FORM);
    } catch (error) {
      console.error("Kunde inte uppdatera anteckningen:", error);
      setErrorMessage("Ändringarna kunde inte sparas.");
    } finally { setIsSavingNote(false); }
  }

  async function deleteNote(id: string) {
    if (deletingNoteId !== null) return;
    setDeletingNoteId(id);
    setErrorMessage(null);
    try {
      await sendPersonalRequest("DELETE", { kind: "note", id });
      setNotes((current) => current.filter((note) => note.id !== id));
      setNoteToDelete(null);
      if (editingNoteId === id) {
        setEditingNoteId(null);
        setEditNoteForm(EMPTY_NOTE_FORM);
      }
    } catch (error) {
      console.error("Kunde inte ta bort anteckningen:", error);
      setErrorMessage("Anteckningen kunde inte tas bort.");
    } finally { setDeletingNoteId(null); }
  }

  const showTodos =
    section === "all" ||
    section === "todos";

  const showNotes =
    section === "all" ||
    section === "notes";

  if (isLoading) {
    return (
      <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-3xl border border-white/10 bg-white/[0.04] sm:min-h-60">
        <LoaderCircle
          size={32}
          className="animate-spin text-blue-300"
        />

        <p className="text-sm text-slate-400">
          Hämtar personligt innehåll…
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:gap-5">
      {errorMessage && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <p className="text-sm text-red-200">
            {errorMessage}
          </p>

          <button
            type="button"
            onClick={() =>
              void loadPersonalCenter()
            }
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300/20 bg-red-300/10 px-3 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-300/20"
          >
            <RefreshCw size={16} />
            Hämta igen
          </button>
        </div>
      )}

      {showTodos && (
        <Card
          title="Personlig att göra-lista"
          icon={<CheckSquare2 size={28} />}
        >
        <form
          onSubmit={addTodo}
          className="rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={newTask}
              onChange={(event) =>
                setNewTask(event.target.value)
              }
              placeholder={`Vad behöver ${displayName} göra?`}
              maxLength={200}
              autoComplete="off"
              className="min-h-12 w-full flex-1 rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
            />

            <button
              type="submit"
              disabled={
                !newTask.trim() ||
                isSavingTodo
              }
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 py-3 font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSavingTodo ? (
                <LoaderCircle
                  size={19}
                  className="animate-spin"
                />
              ) : (
                <Plus size={19} />
              )}

              {isSavingTodo
                ? "Sparar…"
                : "Lägg till"}
            </button>
          </div>
        </form>

        <div className="mt-4 sm:mt-5">
          {todos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-center sm:p-8">
              <CheckSquare2
                size={36}
                className="mx-auto text-blue-300"
              />

              <p className="mt-3 font-semibold text-white">
                Inga personliga uppgifter
              </p>

              <p className="mt-1 text-sm text-slate-400">
                Lägg till något som behöver göras.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {todos.map((todo) => {
                const isDeleting =
                  deletingTodoId === todo.id;

                return (
                  <li
                    key={todo.id}
                    className="rounded-2xl border border-white/10 bg-white/5 transition hover:bg-white/10"
                  >
                    <label className="flex cursor-pointer items-center gap-3 p-3.5 sm:gap-4 sm:p-4">
                      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={isDeleting}
                          disabled={
                            deletingTodoId !== null
                          }
                          onChange={() =>
                            void completeTodo(todo.id)
                          }
                          aria-label={`Markera ${todo.task} som klar`}
                          className="peer h-7 w-7 cursor-pointer appearance-none rounded-lg border-2 border-slate-500 bg-slate-950/40 transition checked:border-emerald-400 checked:bg-emerald-500 disabled:cursor-wait disabled:opacity-60"
                        />

                        {isDeleting ? (
                          <LoaderCircle
                            size={17}
                            className="pointer-events-none absolute animate-spin text-white"
                          />
                        ) : (
                          <Check
                            size={17}
                            className="pointer-events-none absolute scale-0 text-white transition peer-checked:scale-100"
                          />
                        )}
                      </span>

                      <span className="min-w-0 flex-1 break-words font-medium text-white">
                        {todo.task}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Bocka i en uppgift när den är klar. Då tas den
          bort från listan.
        </p>
        </Card>
      )}

      {showNotes && (
        <Card
          title="Personliga anteckningar"
          icon={<NotebookPen size={28} />}
        >
        <button type="button" onClick={() => { setNoteForm(EMPTY_NOTE_FORM); setErrorMessage(null); setCreatingNote(true); }} className="flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 font-semibold text-cyan-200 hover:bg-cyan-500/20"><Plus size={19}/> Skapa anteckning</button>
        {creatingNote && <DashboardDialog title="Skapa anteckning" creating busy={isSavingNote} onClose={closeCreateNote}>
        <form
          onSubmit={addNote}
          className="grid gap-3"
        >
          {errorMessage && <p role="alert" className="text-sm text-red-200">{errorMessage}</p>}
          <div className="grid gap-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Rubrik
              </span>

              <input
                type="text"
                value={noteForm.title}
                onChange={(event) =>
                  setNoteForm((currentForm) => ({
                    ...currentForm,
                    title: event.target.value,
                  }))
                }
                placeholder="Till exempel Idéer"
                maxLength={100}
                className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Anteckning
              </span>

              <textarea
                value={noteForm.content}
                onChange={(event) =>
                  setNoteForm((currentForm) => ({
                    ...currentForm,
                    content: event.target.value,
                  }))
                }
                placeholder="Skriv din anteckning här…"
                rows={5}
                maxLength={3000}
                className="w-full resize-y rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
              />
            </label>

            <button
              type="submit"
              disabled={
                !noteForm.title.trim() ||
                !noteForm.content.trim() ||
                isSavingNote
              }
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 py-3 font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-40 sm:w-fit"
            >
              {isSavingNote &&
              editingNoteId === null ? (
                <LoaderCircle
                  size={19}
                  className="animate-spin"
                />
              ) : (
                <Plus size={19} />
              )}

              Spara anteckning
            </button>
            <button type="button" disabled={isSavingNote} onClick={closeCreateNote} className="rounded-xl border border-white/10 px-4 py-2 text-slate-300 disabled:opacity-40">Avbryt</button>
          </div>
        </form>
        </DashboardDialog>}

        {editingNoteId && <DashboardDialog title="Redigera anteckning" busy={isSavingNote} onClose={cancelEditingNote}>
                    <form
                      
                      onSubmit={saveEditedNote}
                      className="grid gap-2"
                    >
                      {errorMessage && <p role="alert" className="text-sm text-red-200">{errorMessage}</p>}
                      <label className="text-sm text-slate-300" htmlFor="edit-note-title">Rubrik</label>
                      <input id="edit-note-title"
                        type="text"
                        value={editNoteForm.title}
                        onChange={(event) =>
                          setEditNoteForm(
                            (currentForm) => ({
                              ...currentForm,
                              title:
                                event.target.value,
                            })
                          )
                        }
                        maxLength={100}
                        className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 font-semibold text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
                      />

                      <label className="text-sm text-slate-300" htmlFor="edit-note-content">Anteckning</label>
                      <textarea id="edit-note-content"
                        value={editNoteForm.content}
                        onChange={(event) =>
                          setEditNoteForm(
                            (currentForm) => ({
                              ...currentForm,
                              content:
                                event.target.value,
                            })
                          )
                        }
                        rows={6}
                        maxLength={3000}
                        className="mt-3 w-full resize-y rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20"
                      />

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <button
                          type="submit"
                          disabled={
                            isSavingNote ||
                            !editNoteForm.title.trim() ||
                            !editNoteForm.content.trim()
                          }
                          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-2 font-semibold text-white transition hover:bg-blue-400 disabled:opacity-40"
                        >
                          {isSavingNote ? (
                            <LoaderCircle
                              size={18}
                              className="animate-spin"
                            />
                          ) : (
                            <Save size={18} />
                          )}

                          Spara
                        </button>

                        <button
                          type="button"
                          onClick={cancelEditingNote}
                          disabled={isSavingNote}
                          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                        >
                          <X size={18} />
                          Avbryt
                        </button>
                      </div>
                    </form>
        </DashboardDialog>}
        {noteToDelete && <DashboardDialog title="Ta bort anteckning" confirming busy={deletingNoteId !== null} onClose={() => { setNoteToDelete(null); setErrorMessage(null); }}>
          <p className="break-words text-slate-300">Vill du ta bort anteckningen <strong>{noteToDelete.title}</strong>?</p>
          {errorMessage && <p role="alert" className="mt-3 text-sm text-red-200">{errorMessage}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={deletingNoteId !== null} onClick={() => void deleteNote(noteToDelete.id)} className="rounded-xl bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-40">{deletingNoteId ? "Tar bort…" : "Ta bort"}</button>
            <button type="button" disabled={deletingNoteId !== null} onClick={() => { setNoteToDelete(null); setErrorMessage(null); }} className="rounded-xl border border-white/10 px-4 py-2 disabled:opacity-40">Avbryt</button>
          </div>
        </DashboardDialog>}
        <div className="mt-4 sm:mt-5">
          {notes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-center sm:p-8">
              <FileText
                size={36}
                className="mx-auto text-blue-300"
              />

              <p className="mt-3 font-semibold text-white">
                Inga anteckningar ännu
              </p>

              <p className="mt-1 text-sm text-slate-400">
                Skapa den första personliga anteckningen.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {notes.map((note) => {
                const isDeleting =
                  deletingNoteId === note.id;

                return (
                  <article
                    key={note.id}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:bg-white/10 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="break-words text-lg font-semibold text-white">
                          {note.title}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          Uppdaterad{" "}
                          {formatDate(
                            note.updated_at
                          )}
                        </p>
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            startEditingNote(note)
                          }
                          aria-label={`Redigera ${note.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:bg-blue-400/10 hover:text-blue-300"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            (setErrorMessage(null), setNoteToDelete(note))
                          }
                          disabled={
                            deletingNoteId !== null
                          }
                          aria-label={`Ta bort ${note.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:bg-red-400/10 hover:text-red-300 disabled:opacity-50"
                        >
                          {isDeleting ? (
                            <LoaderCircle
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300 sm:mt-4">
                      {note.content}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
        </Card>
      )}
    </div>
  );
}