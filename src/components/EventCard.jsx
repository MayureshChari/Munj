import { Link } from 'react-router-dom';
import { formatDate } from '../lib/download';
import { ArrowRight, CalendarIcon, PinIcon } from './Icons';

export default function EventCard({ event, index = 0 }) {
  const indexing = event.status !== 'ready';
  return (
    <Link to={`/event/${event.id}`} className="group block animate-rise focus:outline-none" style={{ animationDelay: `${index * 80}ms` }}>
      <div className="overflow-hidden rounded-3xl border border-skin-100 bg-white shadow-soft transition duration-300 group-hover:-translate-y-1 group-focus-visible:ring-2 group-focus-visible:ring-peach-400">
        <div className="relative aspect-[4/3] overflow-hidden">
          <img src={event.coverUrl} alt={`${event.title} of ${event.celebrant}`} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          <span className="absolute left-3 top-3 rounded-full bg-cream-50/95 px-3 py-1 text-xs font-medium text-ink-700">
            {indexing ? `Preparing${event.indexingProgress ? ` · ${event.indexingProgress}%` : ''}` : `${event.photoCount.toLocaleString('en-IN')} photos`}
          </span>
        </div>
        <div className="space-y-2 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-peach-600">{event.title}</p>
          <h3 className="font-display text-xl font-semibold">{event.celebrant}</h3>
          {event.family && <p className="text-sm text-ink-500">{event.family}</p>}
          <div className="space-y-1 pt-1 text-sm text-ink-700">
            <p className="flex items-center gap-2"><CalendarIcon className="h-4 w-4 text-peach-500" />{formatDate(event.date)}</p>
            <p className="flex items-start gap-2"><PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-peach-500" /><span>{event.venue} · {event.location}</span></p>
          </div>
          <p className="flex items-center justify-end gap-1 pt-2 text-sm font-medium text-peach-600 transition group-hover:gap-2">
            {indexing ? 'View details' : 'Find my photos'} <ArrowRight className="h-4 w-4" />
          </p>
        </div>
      </div>
    </Link>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-skin-100 bg-white">
      <div className="skeleton aspect-[4/3]" />
      <div className="space-y-2 p-5">
        <div className="skeleton h-3 w-1/3 rounded" />
        <div className="skeleton h-5 w-2/3 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
      </div>
    </div>
  );
}
