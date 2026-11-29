import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { EventResponse } from '../types';
import { eventService } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { EVENT_IMAGES, getEventImageUrl } from '../utils/eventImages';
import {
  Calendar,
  MapPin,
  ArrowRight,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    eventService.getEvents(0, 6).then((res) => {
      if (mounted && res && Array.isArray(res.content)) {
        setEvents(res.content);
      }
    }).catch((err) => {
      console.warn('Failed to load home page events:', err);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const featuredEvent = events[featuredIndex] || events[0] || {
    id: 1,
    title: 'Global Cloud & AI Summit 2026',
    description: 'The premier conference for distributed systems, cloud computing, and high-concurrency architectures.',
    venue: 'Convention Center Hall A, San Francisco, CA',
    startTime: '2026-12-06T09:00:00Z',
    endTime: '2026-12-07T18:00:00Z',
    capacity: 100,
    availableSeats: 100,
    heldSeats: 0,
    bookedSeats: 0,
    inventory: {
      id: 1,
      eventId: 1,
      capacity: 100,
      availableSeats: 100,
      heldSeats: 0,
      bookedSeats: 0,
      version: 0,
    },
    organizer: { id: 1, email: 'organizer@eventflow.com', name: 'Sarah Connor', firstName: 'Sarah', lastName: 'Connor' },
    createdAt: new Date().toISOString(),
  };

  const nextFeatured = () => {
    if (events.length > 0) {
      setFeaturedIndex((prev) => (prev + 1) % events.length);
    }
  };

  const prevFeatured = () => {
    if (events.length > 0) {
      setFeaturedIndex((prev) => (prev - 1 + events.length) % events.length);
    }
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="bg-white text-gray-900 overflow-x-hidden selection:bg-rose-100 selection:text-rose-900">
      {/* ---------------------------------------------------------------------- */}
      {/* 1. Hero Section (Clean, Spacious, Product-Focused SaaS Hero)          */}
      {/* ---------------------------------------------------------------------- */}
      <section className="pt-16 pb-20 sm:pt-20 sm:pb-24 border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Subtle Tagline Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium text-gray-600 bg-gray-50 border border-gray-200/80 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
            <span>Discover &bull; Connect &bull; Experience</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-gray-900 tracking-tight leading-[1.12] max-w-3xl mx-auto mb-6">
            Discover Events That Inspire You
          </h1>

          {/* Supporting Text */}
          <p className="max-w-2xl mx-auto text-base sm:text-lg text-gray-600 leading-relaxed mb-8">
            A modern event reservation platform engineered for high-concurrency access. Reserve limited-capacity seats with guaranteed allocation and real-time inventory integrity.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-14">
            <Link
              to="/events"
              className="w-full sm:w-auto px-6 py-3 rounded-lg text-sm font-semibold text-white bg-gray-900 hover:bg-black transition-colors shadow-xs"
            >
              Explore Events
            </Link>

            <Link
              to="/register"
              className="w-full sm:w-auto px-6 py-3 rounded-lg text-sm font-semibold text-gray-700 hover:text-gray-900 bg-white border border-gray-300 hover:border-gray-400 transition-colors shadow-xs"
            >
              Become an Organizer
            </Link>
          </div>

          {/* Framed Hero Photography */}
          <div className="relative rounded-2xl border border-gray-200/90 overflow-hidden shadow-xs bg-gray-900 aspect-[21/9] sm:aspect-[2.3/1] max-w-5xl mx-auto">
            <img
              src={EVENT_IMAGES.heroBackdrop}
              alt="Conference and Gathering"
              className="w-full h-full object-cover object-center filter brightness-[0.92]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-gray-950/70 via-transparent to-transparent flex items-end p-6 sm:p-8">
              <div className="text-left text-white max-w-lg">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                  Featured Experience
                </span>
                <p className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
                  High-Capacity Summits &amp; Executive Gatherings
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 2. Platform Introduction (Two-Column Clean Editorial Layout)          */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 lg:py-24 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight leading-snug">
              The modern platform for live experiences and guaranteed reservations.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-4 text-gray-600 text-sm sm:text-base leading-relaxed">
            <p>
              EventFlow is built for organizations and attendees who value reliability, fairness, and speed. We eliminate booking conflicts and phantom availability through transactional seat allocation.
            </p>
            <p>
              Backed by PostgreSQL row-level locks, automatic two-minute hold release timers, and strict idempotency handling, every ticket confirmed on EventFlow is mathematically protected against overselling.
            </p>
            <div className="pt-1">
              <Link
                to="/events"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E11D48] hover:text-rose-700 transition-colors group"
              >
                <span>Browse current event listings</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 3. Featured Event Section (Refined, Restrained Horizontal Card)        */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-16 bg-[#F8FAFC] border-y border-gray-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
                Showcase
              </span>
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight mt-1">
                Featured Event
              </h2>
            </div>

            {/* Carousel Controls */}
            {events.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={prevFeatured}
                  aria-label="Previous featured event"
                  className="p-2 rounded-md border border-gray-300 bg-white text-gray-600 hover:text-gray-900 hover:border-gray-400 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={nextFeatured}
                  aria-label="Next featured event"
                  className="p-2 rounded-md border border-gray-300 bg-white text-gray-600 hover:text-gray-900 hover:border-gray-400 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Clean Split Card */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto">
              <img
                src={getEventImageUrl(featuredEvent.title, featuredEvent.id)}
                alt={featuredEvent.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#E11D48]">
                  Our Next Event
                </span>

                <h3 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight leading-snug">
                  {featuredEvent.title}
                </h3>

                <p className="text-xs sm:text-sm text-gray-600 line-clamp-3 leading-relaxed">
                  {featuredEvent.description}
                </p>

                <div className="space-y-2 text-xs text-gray-500 pt-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{formatDate(featuredEvent.startTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span className="truncate">{featuredEvent.venue}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <AvailabilityBadge inventory={featuredEvent.inventory} />
                <Link
                  to={`/events/${featuredEvent.id}`}
                  className="px-4 py-2 rounded-md text-xs font-semibold text-white bg-gray-900 hover:bg-black transition-colors"
                >
                  View Details &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 4. Upcoming Events (Clean, Consistent Proportions)                    */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 lg:py-24 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
              Schedule
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mt-1">
              Upcoming Events
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Browse upcoming limited-capacity events with live seat reservation.
            </p>
          </div>

          <Link
            to="/events"
            className="text-xs font-semibold text-gray-900 hover:text-black flex items-center gap-1 group shrink-0"
          >
            <span>View all events</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {events.slice(0, 3).map((event) => (
            <div
              key={event.id}
              className="bg-white border border-gray-200 hover:border-gray-300 rounded-xl overflow-hidden shadow-xs hover:shadow-sm transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="aspect-[16/10] overflow-hidden bg-gray-100">
                  <img
                    src={getEventImageUrl(event.title, event.id)}
                    alt={event.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#E11D48]">
                      {formatDate(event.startTime)}
                    </span>
                    <span className="text-gray-400 text-[11px] truncate max-w-[140px]">
                      {event.venue}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-gray-900 leading-snug line-clamp-1">
                    {event.title}
                  </h3>

                  <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                    {event.description}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-gray-100 flex items-center justify-between">
                <AvailabilityBadge inventory={event.inventory} />
                <Link
                  to={`/events/${event.id}`}
                  className="text-xs font-semibold text-gray-900 hover:text-[#E11D48] transition-colors"
                >
                  Reserve &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 5. Testimonials (Restrained Two-Column SaaS Quotes)                    */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 bg-[#F8FAFC] border-y border-gray-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl mx-auto text-center mb-14">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
              Community
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mt-1">
              Trusted by Organizers and Attendees
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200/90 shadow-xs space-y-4">
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                &ldquo;EventFlow transformed our annual summit. Concurrency safety meant 500 tickets sold out in minutes without a single duplicate reservation or database conflict.&rdquo;
              </p>
              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-900">Ananya Patel</p>
                <p className="text-[11px] text-gray-500">Director of Events, CloudNext</p>
              </div>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200/90 shadow-xs space-y-4">
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                &ldquo;The two-minute TTL hold countdown gave our attendees peace of mind. They could complete registration knowing their seat was strictly reserved in real-time.&rdquo;
              </p>
              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-900">Marcus Reed</p>
                <p className="text-[11px] text-gray-500">Principal Architect, SystemsTech</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 6. Event Highlights (Editorial 3-Column Grid)                         */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-12">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
            Spotlight
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mt-1">
            Event Highlights
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Curated gatherings across technology, design, and engineering.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col justify-between group">
            <div>
              <div className="aspect-[16/10] overflow-hidden bg-gray-100">
                <img
                  src={EVENT_IMAGES.glassFacade}
                  alt="High-Capacity Architecture"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-5 space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  High-Capacity Architecture Summits
                </h3>
                <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                  Multi-track technological gatherings focusing on distributed consensus, microservices, and scale.
                </p>
              </div>
            </div>
            <div className="p-5 pt-0">
              <Link to="/events" className="text-xs font-medium text-[#E11D48] hover:underline">
                Explore summits &rarr;
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col justify-between group">
            <div>
              <div className="aspect-[16/10] overflow-hidden bg-gray-100">
                <img
                  src={EVENT_IMAGES.neonInterior}
                  alt="Design & UI"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-5 space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  Creative Design &amp; UI Engineering
                </h3>
                <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                  Hands-on masterclasses in modern design systems, fluid motion, and responsive frontend architecture.
                </p>
              </div>
            </div>
            <div className="p-5 pt-0">
              <Link to="/events" className="text-xs font-medium text-[#E11D48] hover:underline">
                Explore masterclasses &rarr;
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col justify-between group">
            <div>
              <div className="aspect-[16/10] overflow-hidden bg-gray-100">
                <img
                  src={EVENT_IMAGES.honeycombCeiling}
                  alt="Engineering Cohorts"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-5 space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  Exclusive Engineering Masterclasses
                </h3>
                <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                  Intimate cohorts with industry leaders exploring real-world reliability and zero-downtime deployments.
                </p>
              </div>
            </div>
            <div className="p-5 pt-0">
              <Link to="/events" className="text-xs font-medium text-[#E11D48] hover:underline">
                Explore cohorts &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 7. Final Call to Action (Minimal, Restrained SaaS CTA)                */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 bg-[#F8FAFC] border-t border-gray-200/80 text-center">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
            Get Started
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 tracking-tight">
            Ready to experience your next event?
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-xl mx-auto leading-relaxed">
            Discover limited-capacity summits and reserve your seat with guaranteed concurrency safety and instant confirmation.
          </p>
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/events"
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-xs font-semibold text-white bg-gray-900 hover:bg-black transition-colors"
            >
              Explore All Events
            </Link>
            <Link
              to="/register"
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-xs font-semibold text-gray-700 hover:text-gray-900 bg-white border border-gray-300 hover:border-gray-400 transition-colors"
            >
              Become an Organizer
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
