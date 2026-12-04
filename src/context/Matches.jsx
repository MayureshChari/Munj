import { createContext, useContext, useState } from 'react';

// Face-match results live in memory only (never persisted): the visitor's
// selfie and matches disappear when they close the tab.
const Ctx = createContext(null);

export function MatchesProvider({ children }) {
  const [result, setResult] = useState(null);
  const save = (data) => setResult({ ...data, at: Date.now() });
  const clear = () => setResult(null);
  return <Ctx.Provider value={{ result, save, clear }}>{children}</Ctx.Provider>;
}

export const useMatches = () => useContext(Ctx);
