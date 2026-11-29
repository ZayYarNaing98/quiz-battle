import { useState } from 'react';
import { ApiError, api } from '../api';
import { type SavedQuiz, storage } from '../storage';
import { hostQuiz } from './Home';
import { Button, ErrorList, Link, Page } from './ui';

export function MyQuizzes() {
  const [quizzes, setQuizzes] = useState<SavedQuiz[]>(() => storage.quizzes());
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    try {
      await fn();
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    }
    setBusy(null);
  };

  const remove = (q: SavedQuiz) =>
    run(q.id, async () => {
      try {
        await api.deleteQuiz(q.id, q.editKey);
      } catch (err) {
        // Already gone on the server: just forget it here too.
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      }
      storage.forgetQuiz(q.id);
      setQuizzes(storage.quizzes());
      setConfirming(null);
    });

  return (
    <Page>
      <div className="mt-4 mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-black text-white">My quizzes</h1>
        <Link to="/create" className="rounded-xl bg-violet-500 px-4 py-2.5 font-semibold text-white hover:bg-violet-400">
          New quiz
        </Link>
      </div>
      <p className="mb-6 text-sm text-slate-400">Quizzes you created or opened with an edit link on this device.</p>
      {error && (
        <div className="mb-4">
          <ErrorList errors={[error]} />
        </div>
      )}
      {quizzes.length === 0 ? (
        <div className="rounded-2xl bg-panel p-8 text-center ring-1 ring-line">
          <p className="text-slate-300">No quizzes yet.</p>
          <Link to="/create" className="mt-3 inline-block text-violet-300 underline">
            Create your first quiz
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {quizzes.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-panel p-4 ring-1 ring-line">
              <div className="mr-auto min-w-0">
                <p className="truncate font-bold text-white">{q.title || 'Untitled quiz'}</p>
                {q.updatedAt > 0 && <p className="text-xs text-slate-400">Updated {new Date(q.updatedAt).toLocaleString()}</p>}
              </div>
              {confirming === q.id ? (
                <>
                  <span className="text-sm text-rose-200">Delete for everyone?</span>
                  <Button variant="danger" onClick={() => remove(q)} disabled={busy === q.id}>
                    Delete
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(null)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={() => run(q.id, () => hostQuiz({ quizId: q.id }))} disabled={busy === q.id}>
                    {busy === q.id ? 'Opening…' : 'Host'}
                  </Button>
                  <Link to={`/edit/${q.id}`} className="rounded-xl px-4 py-2.5 font-semibold text-slate-200 ring-1 ring-line hover:bg-line">
                    Edit
                  </Link>
                  <Button variant="ghost" onClick={() => setConfirming(q.id)} aria-label={`Delete ${q.title}`}>
                    Delete
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
