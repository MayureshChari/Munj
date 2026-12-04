import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useMatches } from '../context/Matches';
import { formatDate } from '../lib/download';
import { ArrowLeft, CalendarIcon, CameraIcon, PhotoIcon, PinIcon, PlayIcon } from './Icons';
import PopModal from './PopModal';

/** Event details that pop open on the same page (no navigation). */
export default function EventSheet({ event: initial, origin, onClose }) {
  const [event, setEvent] = useState(initial);
  const { byEvent } = useMatches();

  useEffect(() => {
    let alive = true;
    api.getEvent(initial.id).then((e) => alive && setEvent(e)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [initial.id]);

  const ready = event.status === 'ready';
  const previous = byEvent[event.id];

  return (
    <PopModal origin={origin} onClose={onClose} widthClass="max-w-3xl">
      {({ close }) => (
        <div className="overflow-hidden bg-white shadow-soft sm:rounded-[2rem]">
          <div className="flex items-center gap-2 px-3 py-3 sm:px-5">
            <button onClick={close} className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-skin-100" aria-label="Back">
              <ArrowLeft className="h-6 w-6" />
            </button>
          </div>
          <div className="px-3 pb-6 sm:px-5">
            <div className="overflow-hidden rounded-3xl bg-skin-100">
              <img src={event.coverUrl} alt="" className="h-56 w-full object-cover sm:h-72" />
            </div>
            <div className="mt-5 text-center">
              <p className="text-sm font-medium uppercase tracking-wider text-peach-600">{event.title}</p>
              <h2 className="mt-1 font-display text-3xl font-semibold">{event.celebrant}</h2>
              {event.family && <p className="text-ink-500">{event.family}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-ink-700">
                <span className="flex items-center gap-1.5"><CalendarIcon className="h-4 w-4 text-peach-500" />{formatDate(event.date)}</span>
                <span className="flex items-center gap-1.5"><PinIcon className="h-4 w-4 text-peach-500" />{event.venue}</span>
              </div>
              {event.description && <p className="mx-auto mt-4 max-w-xl text-ink-700">{event.description}</p>}
              <div className="mt-4 flex justify-center gap-3 text-sm">
                <span className="flex items-center gap-1.5 rounded-full bg-peach-50 px-4 py-2"><PhotoIcon className="h-4 w-4 text-peach-500" />{event.photoCount?.toLocaleString('en-IN')} photos</span>
                <span className="flex items-center gap-1.5 rounded-full bg-peach-50 px-4 py-2"><PlayIcon className="h-4 w-4 text-peach-500" />{event.videoCount ?? 0} videos</span>
              </div>
              {event.ceremonies?.length > 0 && (
                <ul className="mt-4 flex flex-wrap justify-center gap-2">
                  {event.ceremonies.map((c) => <li key={c} className="rounded-full bg-skin-100 px-3 py-1 text-xs text-ink-700">{c}</li>)}
                </ul>
              )}
            </div>
            <div className="mx-auto mt-6 max-w-sm">
              {ready ? (
                <>
                  <Link to={`/event/${event.id}/scan`} className="btn-primary w-full py-3.5"><CameraIcon className="h-5 w-5" /> Find me with my face</Link>
                  {previous && <Link to={`/event/${event.id}/photos`} className="btn-soft mt-3 w-full py-3">View my {previous.matches.length} photos again</Link>}
                </>
              ) : (
                <>
                  {event.indexingProgress != null && (
                    <div className="mb-3">
                      <div className="h-2.5 overflow-hidden rounded-full bg-peach-100"><div className="h-full rounded-full bg-peach-500" style={{ width: `${event.indexingProgress}%` }} /></div>
                      <p className="mt-1 text-center text-xs text-ink-500">{event.indexingProgress}% ready</p>
                    </div>
                  )}
                  <button disabled className="btn-primary w-full py-3.5"><CameraIcon className="h-5 w-5" /> Opening soon</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </PopModal>
  );
}
