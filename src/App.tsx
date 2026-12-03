import { Home } from './components/Home';
import { Practice } from './components/Practice';
import { Line, VimWindow } from './components/VimWindow';
import { Link, Page } from './components/ui';
import { PACKS } from './packs';
import { parseRoute, usePathname } from './router';

export function App() {
  const route = parseRoute(usePathname());
  if (route.name === 'home') return <Home />;
  const pack = route.name === 'practice' && PACKS.find((p) => p.id === route.packId);
  return pack ? <Practice key={pack.id} pack={pack} /> : <NotFound />;
}

function NotFound() {
  return (
    <Page>
      <VimWindow file="[No Name]" position="0,0-1">
        <Line>
          <h1 className="error-msg">Page not found</h1>
        </Line>
        <Line />
        <Line>
          <Link to="/">See all quizzes</Link>
        </Line>
      </VimWindow>
    </Page>
  );
}
