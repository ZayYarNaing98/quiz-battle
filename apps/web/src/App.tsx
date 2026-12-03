import { Editor } from './components/Editor';
import { Home } from './components/Home';
import { MyQuizzes } from './components/MyQuizzes';
import { Practice, SavedQuizPractice } from './components/Practice';
import { Link, Page } from './components/ui';
import { PACKS } from './packs';
import { parseRoute, usePathname } from './router';

export function App() {
  const route = parseRoute(usePathname());
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'practice': {
      const pack = PACKS.find((p) => p.id === route.packId);
      return pack ? <Practice key={pack.id} quiz={pack.quiz} /> : <NotFound />;
    }
    case 'quiz':
      return <SavedQuizPractice key={route.id} id={route.id} />;
    case 'create':
      return <Editor key="new" id={null} />;
    case 'edit':
      return <Editor key={route.id} id={route.id} />;
    case 'quizzes':
      return <MyQuizzes />;
    default:
      return <NotFound />;
  }
}

function NotFound() {
  return (
    <Page>
      <h1 className="mt-16 text-center text-3xl font-black text-white">Page not found</h1>
      <p className="mt-4 text-center">
        <Link to="/" className="text-violet-300 underline">
          See all quizzes
        </Link>
      </p>
    </Page>
  );
}
