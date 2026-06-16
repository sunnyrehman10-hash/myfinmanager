import { useEffect, useState } from 'react';

export function useRoute() {
  const getRoute = () => {
    const hash = window.location.hash;
    return hash.startsWith('#/') ? hash.slice(2) : '';
  };

  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const handler = () => setRoute(getRoute());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  const navigate = (path: string) => {
    window.location.hash = `#/${path}`;
  };

  return { route, navigate };
}
