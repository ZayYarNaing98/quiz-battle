import { LIMITS, type Question, type Quiz, type QuestionKind, TRUE_FALSE_OPTIONS, validateQuiz } from '@quiz/engine';
import { type ChangeEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api';
import { PACKS, PACK_GROUPS } from '../packs';
import { navigate } from '../router';
import { storage } from '../storage';
import { ANSWER_STYLES, Shape } from './answers';
import { hostQuiz } from './Home';
import { RichText } from './RichText';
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

const isBlank = (q: DraftQuestion) => !q.text.trim() && q.options.every((o) => !o.trim());

/** Add questions to the end, replacing the empty one a new quiz starts with. */
const withQuestions = (d: Draft, added: Question[]): Draft => {
  const kept = d.questions.length === 1 && isBlank(d.questions[0]!) ? [] : d.questions;
  const fresh = added.map((q) => ({ ...q, options: [...q.options], key: nextKey++ }));
  return { ...d, questions: [...kept, ...fresh].slice(0, LIMITS.maxQuestions) };
};

/** Indexes of the questions that validation messages ("Question 3: …") are about. */
const questionErrors = (errors: string[]): Set<number> =>
  new Set(errors.flatMap((e) => (/^Question (\d+):/.test(e) ? [Number(e.match(/\d+/)![0]) - 1] : [])));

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
  const [otherErrors, setErrors] = useState<string[]>([]);
  /** After a save fails validation, keep checking so each problem disappears as it is fixed. */
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState<'save' | 'host' | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [justCreated] = useState(() => id !== null && id === justCreatedId);
  const fileRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLDialogElement>(null);
  const [selectedKey, setSelectedKey] = useState<number | null>(null);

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
      setErrors([]);
      setChecking(true);
      const first = questionErrors(result.errors).values().next().value;
      if (first !== undefined) setSelectedKey(draft.questions[first]?.key ?? null);
      return null;
    }
    setChecking(false);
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
  const { questions } = draft;
  const index = Math.max(questions.findIndex((q) => q.key === selectedKey), 0);
  const current = questions[index]!;
  const validation = checking ? validateQuiz(toQuiz(draft)) : null;
  const draftErrors = validation && !validation.ok ? validation.errors : [];
  const errors = [...new Set([...otherErrors, ...draftErrors])];
  const invalid = questionErrors(draftErrors);
  const full = questions.length >= LIMITS.maxQuestions;

  const addBlank = () => {
    const q = blankQuestion();
    update((d) => ({ ...d, questions: [...d.questions, q] }));
    setSelectedKey(q.key);
  };
  const addFromLibrary = (added: Question[]) => {
    const next = withQuestions(draft, added);
    update(() => next);
    setSelectedKey(next.questions[next.questions.length - added.length]?.key ?? null);
  };
  const move = (delta: number) =>
    update((d) => {
      const qs = [...d.questions];
      const [item] = qs.splice(index, 1);
      qs.splice(index + delta, 0, item!);
      return { ...d, questions: qs };
    });
  const remove = () => {
    setSelectedKey((questions[index + 1] ?? questions[index - 1])?.key ?? null);
    update((d) => ({ ...d, questions: d.questions.filter((q) => q.key !== current.key) }));
  };

  return (
    <Page wide>
      <h1 className="sr-only">{id ? (readOnly ? 'View quiz' : 'Edit quiz') : 'New quiz'}</h1>
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <input
          value={draft.title}
          readOnly={readOnly}
          maxLength={LIMITS.title}
          onChange={(e) => {
            const title = e.target.value;
            update((d) => ({ ...d, title }));
          }}
          placeholder="Name your quiz"
          aria-label="Quiz title"
          className="min-w-0 flex-1 basis-72 border-b-2 border-line bg-transparent py-2 text-3xl font-black text-white outline-none placeholder:text-violet-200/60 hover:border-violet-400 focus:border-violet-300"
        />
        <div className="flex items-center gap-3">
          <span role="status" className="text-sm text-slate-300 empty:hidden">
            {dirty ? 'Not saved' : savedAt ? 'Saved' : ''}
          </span>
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
        <p className="slab mb-6 p-4 text-sm text-slate-200">
          You can host this quiz, but editing needs its edit link. Open the edit link on this device to make changes.
        </p>
      )}

      {justCreated && editLink && (
        <div className="mb-6 rounded-xl bg-emerald-950/60 p-4 text-sm text-emerald-100 ring-1 ring-emerald-800">
          <p className="font-semibold">Saved. Keep this edit link to change the quiz from another device:</p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={editLink} aria-label="Edit link" className="min-w-0 flex-1 rounded-lg bg-black/30 px-3 py-2 font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(editLink)}>
              Copy
            </Button>
          </div>
          <p className="mt-2 text-emerald-200/80">Anyone with this link can edit or delete the quiz.</p>
        </div>
      )}

      {errors.length > 0 && (
        <div className="mb-6">
          <ErrorList errors={errors} />
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Questions" className="flex min-w-0 flex-col gap-3">
          <ol className="-m-1 flex gap-3 overflow-x-auto p-1 pb-3 md:max-h-[27rem] md:flex-col md:overflow-x-hidden md:overflow-y-auto">
            {questions.map((q, i) => (
              <li key={q.key} className="w-40 shrink-0 md:w-auto">
                <Thumbnail q={q} index={i} selected={i === index} invalid={invalid.has(i)} onSelect={() => setSelectedKey(q.key)} />
              </li>
            ))}
          </ol>
          {!readOnly && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
              <Button variant="secondary" disabled={full} onClick={addBlank}>
                Add question
              </Button>
              <Button variant="secondary" disabled={full} onClick={() => libraryRef.current?.showModal()}>
                Open library
              </Button>
            </div>
          )}
        </nav>

        <div className="min-w-0">
          <fieldset disabled={readOnly} className="min-w-0">
            <QuestionStage key={current.key} q={current} index={index} onChange={(fn) => updateQuestion(current.key, fn)} />
          </fieldset>
          <div className="mt-5 flex flex-wrap items-center gap-1 text-sm">
            {!readOnly && (
              <>
                <Button variant="ghost" onClick={() => move(-1)} disabled={index === 0}>
                  Move earlier
                </Button>
                <Button variant="ghost" onClick={() => move(1)} disabled={index === questions.length - 1}>
                  Move later
                </Button>
                <Button variant="ghost" className="hover:text-rose-300" onClick={remove} disabled={questions.length === 1}>
                  Delete question
                </Button>
              </>
            )}
            <span className="flex-1" />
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
      </div>

      <QuestionLibrary ref={libraryRef} questions={questions} onAdd={addFromLibrary} />
    </Page>
  );
}

/** A question in the side list, drawn as a small version of its game screen. */
function Thumbnail({ q, index, selected, invalid, onSelect }: { q: DraftQuestion; index: number; selected: boolean; invalid: boolean; onSelect: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={`key w-full rounded-xl p-3 text-left [--side:#0d0a22] focus-visible:outline-2 focus-visible:outline-white ${selected ? 'bg-line outline-2 outline-violet-300' : 'bg-panel hover:bg-line'}`}
    >
      <span className="flex items-baseline gap-2 text-sm">
        <span className="font-bold text-violet-200">{index + 1}</span>
        <span className={`truncate ${q.text.trim() ? 'text-white' : 'text-slate-300'}`}><RichText text={q.text.trim() || 'New question'} /></span>
      </span>
      <span className="mt-2 grid grid-cols-2 gap-1" aria-hidden>
        {q.options.map((_, i) => (
          <span key={i} className={`h-2.5 rounded-sm ${ANSWER_STYLES[i]!.bg} ${i === q.correct ? '' : 'opacity-40'}`} />
        ))}
      </span>
      {invalid && <span className="mt-2 block text-xs font-semibold text-rose-300">Needs fixing</span>}
    </button>
  );
}

/** A row of choices where exactly one is pressed in. */
function Segmented<T extends string | number>({ label, name, value, options, onChange }: { label: string; name: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap rounded-xl bg-ink/60 p-1">
      {options.map((o) => (
        <label
          key={o.value}
          className="cursor-pointer rounded-lg px-2 py-1.5 text-sm font-semibold text-slate-200 sm:px-3 hover:text-white has-checked:bg-violet-600 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-white"
        >
          <input type="radio" name={name} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** Edit one question on the same tiles the players will see. */
function QuestionStage({ q, index, onChange }: { q: DraftQuestion; index: number; onChange: (fn: (q: DraftQuestion) => DraftQuestion) => void }) {
  const setKind = (kind: QuestionKind) =>
    onChange((x) => ({
      ...x,
      kind,
      options: kind === 'truefalse' ? [...TRUE_FALSE_OPTIONS] : x.kind === 'truefalse' ? ['', '', '', ''] : x.options,
      correct: kind === 'truefalse' ? Math.min(x.correct, 1) : x.correct,
    }));
  // An imported quiz may use a time that isn't one of the usual choices.
  const times = [...new Set([...SECONDS, q.seconds])].sort((a, b) => a - b);

  return (
    <section aria-label={`Question ${index + 1}`}>
      <div className="slab p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Question type"
            name={`kind-${q.key}`}
            value={q.kind}
            onChange={setKind}
            options={[
              { value: 'choice', label: 'Multiple choice' },
              { value: 'truefalse', label: 'True or false' },
            ]}
          />
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-200">Seconds</span>
            <Segmented
              label="Time limit in seconds"
              name={`seconds-${q.key}`}
              value={q.seconds}
              onChange={(seconds) => onChange((x) => ({ ...x, seconds }))}
              options={times.map((s) => ({ value: s, label: s }))}
            />
          </div>
        </div>
        <textarea
          value={q.text}
          maxLength={LIMITS.questionText}
          onChange={(e) => {
            const text = e.target.value;
            onChange((x) => ({ ...x, text }));
          }}
          placeholder="Type your question"
          rows={2}
          aria-label="Question text"
          className="mt-5 block min-h-28 w-full resize-none rounded-xl bg-transparent p-2 text-center text-2xl font-black leading-tight text-white outline-none field-sizing-content placeholder:text-violet-200/60 hover:bg-white/5 focus:bg-white/5 focus:ring-2 focus:ring-violet-300 md:text-4xl"
        />
      </div>

      <p className="mt-5 mb-3 text-sm text-slate-200">{q.kind === 'truefalse' ? 'Tick the correct answer.' : 'Type the answers and tick the correct one.'} Put commands between backticks, like `dd`, to show them as code.</p>
      <div className="grid gap-4 sm:grid-cols-2" role="group" aria-label="Answers">
        {q.options.map((option, i) => {
          const style = ANSWER_STYLES[i]!;
          const correct = q.correct === i;
          return (
            <div
              key={i}
              className={`key relative flex min-h-24 items-center gap-3 rounded-2xl px-4 py-3 [--depth:8px] ${style.bg} ${style.text} ${correct ? 'outline-4 outline-white' : 'focus-within:outline-2 focus-within:outline-white/60'}`}
            >
              <Shape index={i} className="h-7 w-7 shrink-0" />
              <textarea
                value={option}
                readOnly={q.kind === 'truefalse'}
                maxLength={LIMITS.option}
                rows={1}
                onChange={(e) => {
                  const text = e.target.value.replace(/\n/g, ' ');
                  onChange((x) => ({ ...x, options: x.options.map((o, j) => (j === i ? text : o)) }));
                }}
                placeholder={`Answer ${style.letter}`}
                aria-label={`Answer ${style.letter}`}
                className="min-w-0 flex-1 resize-none bg-transparent py-1 text-xl font-bold outline-none field-sizing-content placeholder:text-current placeholder:opacity-75"
              />
              <label
                title="Correct answer"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border-3 border-current has-checked:border-white has-checked:bg-white has-checked:text-emerald-700 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white"
              >
                <input
                  type="radio"
                  name={`correct-${q.key}`}
                  className="sr-only"
                  checked={correct}
                  onChange={() => onChange((x) => ({ ...x, correct: i }))}
                  aria-label={`Answer ${style.letter} is correct`}
                />
                {correct && (
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={4} aria-hidden>
                    <path d="m5 12 5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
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
                  className="absolute -top-2.5 -right-2.5 grid h-7 w-7 place-items-center rounded-full bg-ink text-slate-200 ring-2 ring-line hover:bg-rose-600 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                  aria-label={`Remove answer ${style.letter}`}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        {q.kind === 'choice' && q.options.length < LIMITS.maxOptions && (
          <button
            type="button"
            onClick={() => onChange((x) => ({ ...x, options: [...x.options, ''] }))}
            className="mb-2 min-h-24 rounded-2xl border-2 border-dashed border-line font-semibold text-slate-200 hover:border-violet-300 hover:text-white"
          >
            Add answer
          </button>
        )}
      </div>
    </section>
  );
}

/** Pick questions from the built-in quizzes. */
function QuestionLibrary({ ref, questions, onAdd }: { ref: RefObject<HTMLDialogElement | null>; questions: DraftQuestion[]; onAdd: (added: Question[]) => void }) {
  const [packId, setPackId] = useState(PACKS[0]!.id);
  const pack = PACKS.find((p) => p.id === packId)!;
  const used = new Set(questions.map((q) => q.text.trim()));
  const unused = pack.quiz.questions.filter((q) => !used.has(q.text));
  const space = LIMITS.maxQuestions - (questions.length === 1 && isBlank(questions[0]!) ? 0 : questions.length);

  return (
    <dialog
      ref={ref}
      aria-labelledby="library-title"
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="slab m-auto h-[min(44rem,90dvh)] w-[min(46rem,calc(100vw-2rem))] overflow-hidden text-slate-200 backdrop:bg-ink/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <div className="p-5 pb-4">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="library-title" className="text-2xl font-black text-white">
              Question library
            </h2>
            <Button onClick={() => ref.current?.close()}>Done</Button>
          </div>
          <select
            value={packId}
            onChange={(e) => setPackId(e.target.value)}
            aria-label="Topic"
            className="w-full rounded-xl border-2 border-line bg-ink px-3 py-3 text-lg font-semibold text-white outline-none focus:border-violet-300"
          >
            {PACK_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {PACKS.filter((p) => p.group === group).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.quiz.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <ul key={packId} className="min-h-0 flex-1 divide-y divide-line overflow-y-auto border-y border-line px-5">
          {pack.quiz.questions.map((q) => (
            <li key={q.text} className="flex items-center gap-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white"><RichText text={q.text} /></p>
                <p className="mt-1 flex items-center gap-2 text-sm">
                  <span className={`grid h-5 w-5 place-items-center rounded ${ANSWER_STYLES[q.correct]!.bg} ${ANSWER_STYLES[q.correct]!.text}`}>
                    <Shape index={q.correct} className="h-3 w-3" />
                  </span>
                  <RichText text={q.options[q.correct]!} />
                </p>
              </div>
              {used.has(q.text) ? (
                <span className="px-4 py-2.5 text-sm font-semibold text-emerald-300">Added</span>
              ) : (
                <Button variant="secondary" onClick={() => onAdd([q])} disabled={space < 1} aria-label={`Add: ${q.text}`}>
                  Add
                </Button>
              )}
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-4 p-5 pt-4">
          <span className="text-sm">
            {LIMITS.maxQuestions - space} of {LIMITS.maxQuestions} questions used
          </span>
          <Button variant="secondary" onClick={() => onAdd(unused)} disabled={unused.length === 0 || space < unused.length}>
            {unused.length === 0 ? 'All added' : `Add all ${unused.length}`}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
