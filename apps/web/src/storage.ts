/** Everything this device remembers, behind one small API. */

const PREFIX = 'quiz:';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode): the app still works for this session.
  }
}

export interface SavedQuiz {
  id: string;
  title: string;
  editKey: string;
  updatedAt: number;
}

export const storage = {
  hostToken: (pin: string) => read<string | null>(`host:${pin}`, null),
  setHostToken: (pin: string, token: string) => write(`host:${pin}`, token),

  seatToken: (pin: string) => read<string | null>(`seat:${pin}`, null),
  setSeatToken: (pin: string, token: string | null) => write(`seat:${pin}`, token),

  nickname: () => read<string>('nickname', ''),
  setNickname: (name: string) => write('nickname', name),

  quizzes: () => read<SavedQuiz[]>('quizzes', []),
  editKey: (id: string) => storage.quizzes().find((q) => q.id === id)?.editKey ?? null,
  saveQuiz: (entry: SavedQuiz) => {
    const rest = storage.quizzes().filter((q) => q.id !== entry.id);
    write('quizzes', [entry, ...rest]);
  },
  forgetQuiz: (id: string) => write('quizzes', storage.quizzes().filter((q) => q.id !== id)),
};
