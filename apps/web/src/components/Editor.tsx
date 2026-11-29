import { LIMITS, type Quiz, type QuestionKind, TRUE_FALSE_OPTIONS, validateQuiz } from '@quiz/engine';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api';
import { navigate } from '../router';
import { storage } from '../storage';
import { ANSWER_STYLES, Shape } from './answers';
import { hostQuiz } from './Home';
import { Button, ErrorList, Page } from './ui';

interface DraftQuestion {
  key: number;
  kind: QuestionKind;
  text: string;
  options: string[];
  correct: number;
  seconds: number;
}

interface Draft {
  title: string;
  questions: DraftQuestion[];
}

const SECONDS = [5, 10, 15, 20, 30, 45, 60];
let nextKey = 1;
/** Saving a new quiz moves to /edit/<id>, which remounts the editor; this keeps the edit-link notice across that. */
let justCreatedId: string | null = null;

const blankQuestion = (): DraftQuestion => ({ key: nextKey++, kind: 'choice', text: '', options: ['', '', '', ''], correct: 0, seconds: LIMITS.defaultSeconds });

const toDraft = (quiz: Quiz): Draft => ({ title: quiz.title, questions: quiz.questions.map((q) => ({ ...q, options: [...q.options], key: nextKey++ })) });

const toQuiz = (draft: Draft): unknown => ({
  title: draft.title,
  questions: draft.questions.map(({ key: _key, ...q }) => q),
});

/** Read an edit key passed as #key=… (never sent to the server in the URL), store it and clean the address bar. */
function takeKeyFromHash(id: string): void {
  const match = location.hash.match(/^#key=([0-9a-f]{64})$/);
  if (!match) return;
  storage.saveQuiz({ id, title: '', editKey: match[1]!, updatedAt: 0 });
  history.replaceState(null, '', location.pathname);
}

export function Editor({ id }: { id: string | null }) {
  const [draft, setDraft] = useState<Draft>(() => ({ title: '', questions: [blankQuestion()] }));
  const [loading, setLoading] = useState(id !== null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState<'save' | 'host' | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [justCreated] = useState(() => id !== null && id === justCreatedId);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id) return;
    takeKeyFromHash(id);
    setEditKey(storage.editKey(id));
    setLoading(true);
    api
      .getQuiz(id)
      .then((res) => {
        setDraft(toDraft(res.quiz));
        setSavedAt(res.updatedAt);
        setDirty(false);
        const key = storage.editKey(id);
        if (key) storage.saveQuiz({ id, title: res.quiz.title, editKey: key, updatedAt: res.updatedAt });
      })
      .catch((err: unknown) => setErrors([err instanceof ApiError ? err.message : 'Could not load the quiz.']))
      .finally(() => setLoading(false));
  }, [id]);

  const readOnly = id !== null && !editKey;

  const update = (fn: (d: Draft) => Draft) => {
    setDraft(fn);
    setDirty(true);
  };
  const updateQuestion = (key: number, fn: (q: DraftQuestion) => DraftQuestion) =>
    update((d) => ({ ...d, questions: d.questions.map((q) => (q.key === key ? fn(q) : q)) }));

  /** Validate and save; returns the quiz ID, or null if it could not be saved. */
  const save = async (): Promise<string | null> => {
    const result = validateQuiz(toQuiz(draft));
    if (!result.ok) {
      setErrors(result.errors);
      return null;
    }
    try {
      if (id && editKey) {
        const res = await api.updateQuiz(id, result.quiz, editKey);
        storage.saveQuiz({ id, title: result.quiz.title, editKey, updatedAt: res.updatedAt });
        setSavedAt(res.updatedAt);
        setDirty(false);
        setErrors([]);
        return id;
      }
      const res = await api.createQuiz(result.quiz);
      storage.saveQuiz({ id: res.id, title: result.quiz.title, editKey: res.editKey, updatedAt: res.updatedAt });
      setErrors([]);
      setDirty(false);
      justCreatedId = res.id;
      navigate(`/edit/${res.id}`, true);
      return res.id;
    } catch (err) {
      setErrors(err instanceof ApiError ? [err.message, ...err.details] : ['Could not save the quiz.']);
      return null;
    }
  };

  const onSave = async () => {
    setBusy('save');
    await save();
    setBusy(null);
  };

  const onHost = async () => {
    setBusy('host');
    try {
      const quizId = readOnly ? id : dirty || !id ? await save() : id;
      if (quizId) await hostQuiz({ quizId });
    } catch (err) {
      setErrors([err instanceof ApiError ? err.message : 'Could not open a room.']);
    }
    setBusy(null);
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const result = validateQuiz(JSON.parse(await file.text()));
      if (!result.ok) setErrors(['That file is not a valid quiz:', ...result.errors]);
      else {
        update(() => toDraft(result.quiz));
        setErrors([]);
      }
    } catch {
      setErrors(['That file is not valid JSON.']);
    }
  };

  const onExport = () => {
    const blob = new Blob([JSON.stringify(toQuiz(draft), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${draft.title.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'quiz'}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (loading) {
    return (
      <Page>
        <p className="mt-16 text-center text-slate-400">Loading quiz…</p>
      </Page>
    );
  }

  const editLink = id && editKey ? `${location.origin}/edit/${id}#key=${editKey}` : null;

  return (
    <Page wide>
      <div className="mx-auto max-w-3xl">
        <div className="sticky top-0 z-10 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 bg-ink/90 px-4 py-3 backdrop-blur">
          <h1 className="text-2xl font-black text-white">{id ? (readOnly ? 'View quiz' : 'Edit quiz') : 'New quiz'}</h1>
          <div className="flex flex-wrap items-center gap-2">
            {savedAt && !dirty && <span className="text-sm text-slate-400">Saved</span>}
            {!readOnly && (
              <Button variant="secondary" onClick={onSave} disabled={busy !== null}>
                {busy === 'save' ? 'Saving…' : 'Save'}
              </Button>
            )}
            <Button onClick={onHost} disabled={busy !== null}>
              {busy === 'host' ? 'Opening room…' : 'Host now'}
            </Button>
          </div>
        </div>

        {readOnly && (
          <p className="mb-6 rounded-xl bg-panel p-4 text-sm text-slate-300 ring-1 ring-line">
            You can host this quiz, but editing needs its edit link. Open the edit link on this device to make changes.
          </p>
        )}

        {justCreated && editLink && (
          <div className="mb-6 rounded-xl bg-emerald-950/60 p-4 text-sm text-emerald-100 ring-1 ring-emerald-800">
            <p className="font-semibold">Saved. Keep this edit link to change the quiz from another device:</p>
            <div className="mt-2 flex gap-2">
              <input readOnly value={editLink} className="min-w-0 flex-1 rounded-lg bg-black/30 px-3 py-2 font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(editLink)}>
                Copy
              </Button>
            </div>
            <p className="mt-2 text-emerald-200/80">Anyone with this link can edit or delete the quiz.</p>
          </div>
        )}

        <div className="mb-6">
          <ErrorList errors={errors} />
        </div>

        <fieldset disabled={readOnly} className="space-y-6">
          <label className="block">
            <span className="mb-2 block text-sm text-slate-300">Quiz title</span>
            <input
              value={draft.title}
              maxLength={LIMITS.title}
              onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
              placeholder="e.g. Friday team trivia"
              className="w-full rounded-xl bg-panel px-4 py-3 text-xl font-bold text-white ring-1 ring-line outline-none focus:ring-2 focus:ring-violet-400"
            />
          </label>

          {draft.questions.map((q, i) => (
            <QuestionCard
              key={q.key}
              q={q}
              index={i}
              count={draft.questions.length}
              onChange={(fn) => updateQuestion(q.key, fn)}
              onMove={(delta) =>
                update((d) => {
                  const qs = [...d.questions];
                  const [item] = qs.splice(i, 1);
                  qs.splice(i + delta, 0, item!);
                  return { ...d, questions: qs };
                })
              }
              onRemove={() => update((d) => ({ ...d, questions: d.questions.filter((x) => x.key !== q.key) }))}
            />
          ))}

          {!readOnly && (
            <Button
              variant="secondary"
              className="w-full py-4"
              disabled={draft.questions.length >= LIMITS.maxQuestions}
              onClick={() => update((d) => ({ ...d, questions: [...d.questions, blankQuestion()] }))}
            >
              + Add question
            </Button>
          )}
        </fieldset>

        <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-6">
          {!readOnly && (
            <>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onImport} />
              <Button variant="ghost" onClick={() => fileRef.current?.click()}>
                Import JSON
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={onExport}>
            Export JSON
          </Button>
        </div>
      </div>
    </Page>
  );
}

function QuestionCard({
  q,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  q: DraftQuestion;
  index: number;
  count: number;
  onChange: (fn: (q: DraftQuestion) => DraftQuestion) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const setKind = (kind: QuestionKind) =>
    onChange((x) => ({
      ...x,
      kind,
      options: kind === 'truefalse' ? [...TRUE_FALSE_OPTIONS] : x.kind === 'truefalse' ? ['', '', '', ''] : x.options,
      correct: kind === 'truefalse' ? Math.min(x.correct, 1) : x.correct,
    }));

  return (
    <section className="rounded-2xl bg-panel p-5 ring-1 ring-line" aria-label={`Question ${index + 1}`}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-bold uppercase tracking-wider text-slate-400">Question {index + 1}</span>
        <select
          value={q.kind}
          onChange={(e) => setKind(e.target.value as QuestionKind)}
          className="rounded-lg bg-ink px-3 py-2 text-sm text-white ring-1 ring-line"
          aria-label="Question type"
        >
          <option value="choice">Multiple choice</option>
          <option value="truefalse">True or false</option>
        </select>
        <select
          value={q.seconds}
          onChange={(e) => onChange((x) => ({ ...x, seconds: Number(e.target.value) }))}
          className="rounded-lg bg-ink px-3 py-2 text-sm text-white ring-1 ring-line"
          aria-label="Time limit"
        >
          {SECONDS.map((s) => (
            <option key={s} value={s}>
              {s} seconds
            </option>
          ))}
        </select>
        <Button variant="ghost" className="px-2.5" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move up">
          ↑
        </Button>
        <Button variant="ghost" className="px-2.5" onClick={() => onMove(1)} disabled={index === count - 1} aria-label="Move down">
          ↓
        </Button>
        <Button variant="ghost" className="px-2.5 hover:text-rose-300" onClick={onRemove} disabled={count === 1} aria-label="Delete question">
          Delete
        </Button>
      </div>

      <textarea
        value={q.text}
        maxLength={LIMITS.questionText}
        onChange={(e) => onChange((x) => ({ ...x, text: e.target.value }))}
        placeholder="Type your question"
        rows={2}
        className="w-full resize-y rounded-xl bg-ink px-4 py-3 text-lg text-white ring-1 ring-line outline-none focus:ring-2 focus:ring-violet-400"
        aria-label="Question text"
      />

      <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Answers; choose the correct one">
        {q.options.map((opt, i) => {
          const style = ANSWER_STYLES[i]!;
          const isCorrect = q.correct === i;
          return (
            <div key={i} className={`flex items-center gap-2 rounded-xl bg-ink p-2 ring-1 ${isCorrect ? 'ring-emerald-500' : 'ring-line'}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${style.bg} ${style.text}`}>
                <Shape index={i} className="h-5 w-5" />
              </span>
              <input
                value={opt}
                readOnly={q.kind === 'truefalse'}
                maxLength={LIMITS.option}
                onChange={(e) => onChange((x) => ({ ...x, options: x.options.map((o, j) => (j === i ? e.target.value : o)) }))}
                placeholder={`Answer ${style.letter}`}
                className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-white outline-none"
                aria-label={`Answer ${style.letter}`}
              />
              <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-panel">
                <input
                  type="radio"
                  name={`correct-${q.key}`}
                  checked={isCorrect}
                  onChange={() => onChange((x) => ({ ...x, correct: i }))}
                  className="accent-emerald-500"
                />
                Correct
              </label>
              {q.kind === 'choice' && q.options.length > LIMITS.minOptions && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((x) => ({
                      ...x,
                      options: x.options.filter((_, j) => j !== i),
                      correct: x.correct === i ? 0 : x.correct > i ? x.correct - 1 : x.correct,
                    }))
                  }
                  className="shrink-0 rounded-lg px-2 py-1 text-slate-500 hover:bg-panel hover:text-rose-300"
                  aria-label={`Remove answer ${style.letter}`}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
      {q.kind === 'choice' && q.options.length < LIMITS.maxOptions && (
        <Button variant="ghost" className="mt-2 text-sm" onClick={() => onChange((x) => ({ ...x, options: [...x.options, ''] }))}>
          + Add answer
        </Button>
      )}
    </section>
  );
}
