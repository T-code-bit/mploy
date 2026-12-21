import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarPlus,
  ExternalLink,
  MapPin,
  Share2,
  Sparkles,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { copyEventLink, downloadEventIcs } from "@/components/events/event-actions";
import {
  eventDateBadge,
  eventLocationLabel,
  formatEventRange,
  isUpcoming,
  type MployEvent,
} from "@/lib/events";

const EventCard = ({ event }: { event: MployEvent }) => {
  const badge = eventDateBadge(event.start_at);
  const upcoming = isUpcoming(event);
  return (
    <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
      <div className="relative">
        {event.image_url ? (
          <img
            src={event.image_url}
            alt=""
            loading="lazy"
            className="h-44 w-full object-cover"
          />
        ) : (
          <div className="flex h-44 w-full items-center justify-center bg-gradient-primary">
            <div className="text-center text-primary-foreground">
              <p className="font-display text-5xl font-bold leading-none">{badge.day}</p>
              <p className="mt-1 text-sm font-semibold uppercase tracking-widest">
                {badge.month} {badge.year}
              </p>
            </div>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {event.category && <Badge>{event.category}</Badge>}
          {event.is_featured && upcoming && (
            <Badge variant="secondary">
              <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" /> Featured
            </Badge>
          )}
          {!upcoming && <Badge variant="outline" className="bg-background/80">Past event</Badge>}
        </div>
        {event.image_url && (
          <div className="absolute bottom-3 right-3 rounded-xl bg-background/90 px-2.5 py-1 text-center shadow">
            <p className="font-display text-lg font-bold leading-none">{badge.day}</p>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {badge.month} {badge.year}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold leading-snug">
          <Link to={`/events/${event.slug}`} className="hover:text-primary">
            {event.title}
          </Link>
        </h3>
        <p className="mt-2 text-sm font-medium text-foreground/80">
          {formatEventRange(event)}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          {event.is_online ? (
            <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {eventLocationLabel(event)}
        </p>
        {event.description && (
          <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
            {event.description}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          {upcoming && event.registration_url && (
            <Button asChild size="sm" className="rounded-xl bg-gradient-primary text-primary-foreground">
              <a href={event.registration_url} target="_blank" rel="noopener noreferrer">
                Register <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Button>
          )}
          <Button asChild size="sm" variant="outline" className="rounded-xl">
            <Link to={`/events/${event.slug}`}>
              Details <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
          {upcoming && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="rounded-xl"
              onClick={() => downloadEventIcs(event)}
              aria-label={`Add ${event.title} to your calendar`}
            >
              <CalendarPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Calendar
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-xl"
            onClick={() => void copyEventLink(event)}
            aria-label={`Copy link to ${event.title}`}
          >
            <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Share
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default EventCard;
