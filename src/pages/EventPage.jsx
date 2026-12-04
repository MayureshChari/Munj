import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useMatches } from '../context/Matches';
import { useServerStatus } from '../context/ServerStatus';
import { formatDate } from '../lib/download';
import { ArrowLeft, CalendarIcon, CameraIcon, PhotoIcon, PinIcon, PlayIcon } from '../components/Icons';
import { Loader } from '../components/Ornaments';
import NotFound from './NotFound';

export default function EventPage() {
  const { eventId } = useParams();
  const { reportOffline } = useServerStatus();
  const { byEvent } = useMatches();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setEvent(null);
    api
      .getEvent(eventId)
      .then((e) => alive && setEvent(e))
      .catch((err) => {
        if (err.offline) reportOffline();
        else if (alive) setError(err);
      });
    return () => {
      alive = false;
    };
  }, [eventId, reportOffline]);

  if (error?.status === 404) return <NotFound />;
  if (error) return <p className="py-24 text-center text-red-600">{error.message}</p>;
  if (!event) return <Loader label="Opening the celebration…" />;

  const ready = event.status === 'ready';
  const previous = byEvent[event.id];

  return (
    <div className="mx-auto max-w-5xl animate-rise px-4 py-8">
      <Link to="/" className="btn-soft"><ArrowLeft className="h-4 w-4" /> All events</Link>

      <div className="mt-6 overflow-hidden rounded-3xl">
        <img src={event.coverUrl} alt="" className="h-64 w-full object-cover sm:h-80" />
      </div>

      <div className="mt-6 text-center">
        <p className="text-sm font-medium uppercase tracking-wider text-peach-600">{event.title}</p>
        <h1 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">{event.celebrant}</h1>
        {event.family && <p className="mt-1 text-ink-500">{event.family}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-ink-700">
          <span className="flex items-center gap-2"><CalendarIcon className="h-4 w-4 text-peach-500" />{formatDate(event.date)}</span>
          <span className="flex items-center gap-2"><PinIcon className="h-4 w-4 text-peach-500" />{event.venue}, {event.location}</span>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <p className="text-lg leading-relaxed text-ink-700">{event.description}</p>

          <div className="mt-6 grid max-w-sm grid-cols-2 gap-4">
            <div className="rounded-2xl bg-peach-50 p-4 text-center">
              <PhotoIcon className="mx-auto h-5 w-5 text-peach-500" />
              <p className="mt-1 font-display text-2xl font-semibold">{event.photoCount.toLocaleString('en-IN')}</p>
              <p className="text-xs text-ink-500">Photographs</p>
            </div>
            <div className="rounded-2xl bg-peach-50 p-4 text-center">
              <PlayIcon className="mx-auto h-5 w-5 text-peach-500" />
              <p className="mt-1 font-display text-2xl font-semibold">{event.videoCount ?? 0}</p>
              <p className="text-xs text-ink-500">Videos</p>
            </div>
          </div>

          {event.ceremonies?.length > 0 && (
            <div className="mt-8">
              <h2 className="font-semibold">Ceremonies captured</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {event.ceremonies.map((c) => (
                  <li key={c} className="rounded-full bg-skin-100 px-4 py-1.5 text-sm text-ink-700">{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="card text-center lg:sticky lg:top-24">
            <h2 className="font-display text-2xl font-semibold">Find your photos</h2>
            {ready ? (
              <>
                <p className="mt-3 text-ink-700">
                  Take a selfie and we’ll search all {event.photoCount.toLocaleString('en-IN')} photographs for you.
                </p>
                <Link to={`/event/${event.id}/scan`} className="btn-primary mt-5 w-full">
                  <CameraIcon className="h-5 w-5" /> Scan my face
                </Link>
                {previous && (
                  <Link to={`/event/${event.id}/photos`} className="btn-soft mt-3 w-full py-3">
                    View my {previous.matches.length} matches again
                  </Link>
                )}
                <p className="mt-4 text-xs text-ink-500">Works best in good light, facing the camera, without sunglasses.</p>
              </>
            ) : (
              <>
                <p className="mt-3 text-ink-700">The studio is still preparing this album. Face search opens once it’s ready.</p>
                {event.indexingProgress != null && (
                  <div className="mt-5">
                    <div className="h-2.5 overflow-hidden rounded-full bg-peach-100">
                      <div className="h-full rounded-full bg-peach-500" style={{ width: `${event.indexingProgress}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-ink-500">{event.indexingProgress}% ready</p>
                  </div>
                )}
                <button disabled className="btn-primary mt-5 w-full"><CameraIcon className="h-5 w-5" /> Opening soon</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
