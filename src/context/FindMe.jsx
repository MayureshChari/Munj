import { createContext, useContext } from 'react';

/** Opens the face-search flow (or the album chooser). Provided by Layout. */
export const FindMeContext = createContext({ findMe: () => {}, busy: false });
export const useFindMe = () => useContext(FindMeContext);
