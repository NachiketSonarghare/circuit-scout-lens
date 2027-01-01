import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FolderKanban, FolderOpen, Pencil, Save, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteProject,
  listProjects,
  saveProject,
  setPendingProjectId,
  type SavedProject,
} from "@/lib/projects";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [{ title: "My Projects — CircuitLens" }],
  }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftNotes, setDraftNotes] = useState("");

  async function refresh() {
    setLoading(true);
    setProjects(await listProjects());
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, []);

  function startEdit(p: SavedProject) {
    setEditingId(p.id);
    setDraftName(p.name);
    setDraftNotes(p.notes);
  }

  async function commitEdit(p: SavedProject) {
    await saveProject({
      ...p,
      name: draftName.trim() || p.name,
      notes: draftNotes,
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
    await refresh();
  }

  async function handleDelete(id: string) {
    await deleteProject(id);
    await refresh();
  }

  function handleOpen(id: string) {
    setPendingProjectId(id);
    void navigate({ to: "/" });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">My Projects</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Saved boards, component pins, trace links, BOMs, and engineering notes stored locally
              on your device.
            </p>
          </div>
          <Button onClick={() => void navigate({ to: "/" })}>
            <FolderOpen />
            Go to Scanner
          </Button>
        </div>

        {loading ? (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            Loading saved projects…
          </div>
        ) : projects.length === 0 ? (
          <section className="rounded-xl border border-dashed bg-card p-10 text-center">
            <FolderKanban className="mx-auto size-10 text-muted-foreground/50" />
            <h2 className="mt-3 font-display text-lg font-semibold">No saved projects yet</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Scan a circuit board or open the sample board in the Scanner, then click “Save
              Project” to keep your work here.
            </p>
            <Button className="mt-5" onClick={() => void navigate({ to: "/" })}>
              Open Scanner
            </Button>
          </section>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((p) => {
              const isEditing = editingId === p.id;
              return (
                <article
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border bg-card p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      {isEditing ? (
                        <Input
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          aria-label="Project name"
                        />
                      ) : (
                        <div>
                          <h2 className="font-display text-lg font-bold">{p.name}</h2>
                          {p.circuitType && (
                            <span className="mt-1 inline-block rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                              {p.circuitType}
                            </span>
                          )}
                        </div>
                      )}
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">
                        {p.components.length} parts
                      </span>
                    </div>

                    {p.board?.src && (
                      <img
                        src={p.board.src}
                        alt={p.name}
                        className="mt-3 h-36 w-full rounded-lg border bg-stage object-contain"
                      />
                    )}

                    {p.boardSummary && (
                      <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">
                        {p.boardSummary}
                      </p>
                    )}

                    {isEditing ? (
                      <Textarea
                        className="mt-3 text-sm"
                        rows={3}
                        placeholder="Add personal lab notes..."
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                      />
                    ) : (
                      p.notes && (
                        <p className="mt-3 rounded-lg border bg-background p-2.5 text-xs text-foreground">
                          {p.notes}
                        </p>
                      )
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="font-mono text-[0.6875rem] text-muted-foreground">
                      Updated {new Date(p.updatedAt).toLocaleDateString()}
                    </span>
                    <div className="flex gap-2">
                      {isEditing ? (
                        <>
                          <Button size="sm" onClick={() => void commitEdit(p)}>
                            <Save />
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" onClick={() => handleOpen(p.id)}>
                            <FolderOpen />
                            Open
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-8"
                            aria-label={`Edit ${p.name}`}
                            onClick={() => startEdit(p)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-8 hover:border-destructive/40 hover:text-destructive"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => void handleDelete(p.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
