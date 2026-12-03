import { Editor } from './components/Editor';
import { Home, JoinForm } from './components/Home';
import { HostScreen } from './components/HostScreen';
import { MyQuizzes } from './components/MyQuizzes';
import { PlayerScreen } from './components/PlayerScreen';
import { Practice } from './components/Practice';
import { Link, Page } from './components/ui';
import { PACKS } from './packs';
import { parseRoute, usePathname } from './router';

export function App() {
  const route = parseRoute(usePathname());
  const practicePack = route.name === 'practice' ? PACKS.find((p) => p.id === route.packId) : undefined;
  if (practicePack) return <Practice key={practicePack.id} pack={practicePack} />;
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'join':
      return route.pin ? (
        <PlayerScreen key={route.pin} pin={route.pin} />
      ) : (
        <Page>
          <h1 className="mt-10 mb-6 text-center text-3xl font-black text-white">Join a game</h1>
          <JoinForm />
        </Page>
      );
    case 'host':
      return <HostScreen key={route.pin} pin={route.pin} />;
    case 'create':
      return <Editor key="new" id={null} />;
    case 'edit':
      return <Editor key={route.id} id={route.id} />;
    case 'quizzes':
      return <MyQuizzes />;
    default:
      return (
        <Page>
          <h1 className="mt-16 text-center text-3xl font-black text-white">Page not found</h1>
          <p className="mt-4 text-center">
            <Link to="/" className="text-violet-300 underline">
              Back to home
            </Link>
          </p>
        </Page>
      );
  }
}
