import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { EventResponse } from '../types';
import { eventService } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { EVENT_IMAGES, getEventImageUrl } from '../utils/eventImages';
import { useToast } from '../context/ToastContext';
import {
  Calendar,
  MapPin,
  ArrowRight,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Send,
  CheckCircle2
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [emailInput, setEmailInput] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const { showToast } = useToast();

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

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    setSubscribed(true);
    showToast(`Subscribed! Updates will be sent to ${emailInput}`, 'success');
    setEmailInput('');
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
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="bg-white text-slate-900 overflow-x-hidden">
      {/* ---------------------------------------------------------------------- */}
      {/* 1. Hero Section (Full-width Photographic with Magenta/Coral Gradient) */}
      {/* ---------------------------------------------------------------------- */}
      <section className="relative min-h-[580px] lg:min-h-[660px] flex items-center justify-center overflow-hidden">
        {/* Background Image with Gradient Overlay */}
        <div className="absolute inset-0 z-0">
          <img
            src={EVENT_IMAGES.heroBackdrop}
            alt="EventFlow Hero"
            className="w-full h-full object-cover object-center filter brightness-95"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-rose-700/90 via-pink-600/85 to-amber-500/80 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center text-white">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-widest bg-white/20 backdrop-blur-md text-white mb-6 border border-white/25">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Discover &bull; Connect &bull; Experience</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.1] mb-6">
            Discover Events That <br className="hidden sm:inline" />
            <span className="text-white drop-shadow-md">Inspire You</span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-xl font-normal text-white/90 mb-10 leading-relaxed drop-shadow-xs">
            Inspiration, education, and networking with guaranteed concurrency-safe reservations and real-time seat allocation.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/events"
              className="w-full sm:w-auto px-8 py-4 rounded-md text-sm font-bold uppercase tracking-wider bg-slate-950 hover:bg-slate-900 text-white shadow-xl hover:shadow-2xl transition-all hover:scale-[1.02]"
            >
              Explore Events
            </Link>

            <Link
              to="/register"
              className="w-full sm:w-auto px-8 py-4 rounded-md text-sm font-bold uppercase tracking-wider bg-transparent hover:bg-white/15 text-white border-2 border-white shadow-lg transition-all hover:scale-[1.02]"
            >
              Become an Organizer
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 2. Editorial About Section (2-Column Clean Editorial Layout)          */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 lg:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 leading-snug tracking-tight">
              The Premier Platform for Live Experiences & Concurrency-Safe Reservations
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-5 text-slate-600 text-base leading-relaxed">
            <p>
              EventFlow is built for organizations and attendees who value reliability, speed, and fairness. We believe that securing a seat at a high-demand summit, design exhibition, or technical masterclass should never be fraught with booking conflicts, expired holds, or phantom availability.
            </p>
            <p>
              Powered by PostgreSQL transactional row-level isolation and strict idempotency mechanisms, EventFlow delivers guaranteed seat integrity for organizers and a seamless, modern discovery experience for attendees.
            </p>
            <div className="pt-2">
              <Link
                to="/events"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-600 hover:text-rose-700 transition-colors group"
              >
                <span>Explore All Current Events</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 3. Featured Showcase (Deep Charcoal Section with Floating Card)       */}
      {/* ---------------------------------------------------------------------- */}
      <section className="bg-[#0B0F15] py-20 lg:py-28 text-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Event Photograph with Carousel Controls */}
            <div className="lg:col-span-7 relative group">
              <div className="aspect-16/10 rounded-xl overflow-hidden shadow-2xl border border-slate-800">
                <img
                  src={getEventImageUrl(featuredEvent.title, featuredEvent.id)}
                  alt={featuredEvent.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>

              {/* Carousel Arrows */}
              <div className="absolute bottom-4 left-4 flex gap-1 z-20">
                <button
                  onClick={prevFeatured}
                  aria-label="Previous featured event"
                  className="w-10 h-10 bg-rose-600 hover:bg-rose-700 text-white rounded-l-md flex items-center justify-center transition-colors shadow-lg"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={nextFeatured}
                  aria-label="Next featured event"
                  className="w-10 h-10 bg-rose-500 hover:bg-rose-600 text-white rounded-r-md flex items-center justify-center transition-colors shadow-lg"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Right: Floating White Editorial Card */}
            <div className="lg:col-span-5 lg:-ml-12 z-20">
              <div className="bg-white text-slate-900 rounded-xl p-8 sm:p-10 shadow-2xl border border-slate-100 space-y-4">
                <span className="inline-block px-3 py-1 rounded-sm text-[10px] font-extrabold uppercase tracking-widest bg-rose-600 text-white">
                  OUR NEXT EVENT
                </span>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                  {featuredEvent.title}
                </h3>

                <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                  {featuredEvent.description}
                </p>

                <div className="pt-2 pb-1 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="font-semibold text-slate-800">{formatDate(featuredEvent.startTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{featuredEvent.venue}</span>
                  </div>
                </div>

                <div className="pt-2">
                  <AvailabilityBadge inventory={featuredEvent.inventory} />
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <Link
                    to={`/events/${featuredEvent.id}`}
                    className="inline-flex items-center gap-2 text-sm font-bold text-rose-600 hover:text-rose-700 transition-colors group"
                  >
                    <span>View Event Details & Reserve</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 4. Upcoming Events Date Preview                                        */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="max-w-2xl mx-auto mb-14">
          <span className="inline-block px-3 py-1 rounded-sm text-[10px] font-extrabold uppercase tracking-widest bg-rose-600 text-white mb-3">
            SAVE THE DATE
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Upcoming Events
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-2">
            Ensure you have our upcoming event dates in your calendar.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 text-left">
          {events.slice(0, 3).map((event) => (
            <div
              key={event.id}
              className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2">
                  {formatDate(event.startTime)}
                </p>
                <h3 className="text-lg font-bold text-slate-900 leading-snug mb-2 line-clamp-1">
                  {event.title}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-3 mb-4 leading-relaxed">
                  {event.description}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <AvailabilityBadge inventory={event.inventory} />
                <Link
                  to={`/events/${event.id}`}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 group"
                >
                  <span>Reserve</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 5. Community Testimonials Section                                      */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 lg:py-24 bg-slate-50 relative overflow-hidden border-y border-slate-200">
        {/* Subtle Watermark Background */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-5">
          <span className="text-[12vw] font-black uppercase tracking-widest text-slate-900">
            EXPERIENCE
          </span>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {/* Testimonial 1 */}
            <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-sm border border-slate-200/80 space-y-6">
              <p className="text-base sm:text-lg text-slate-800 italic leading-relaxed">
                &ldquo;EventFlow transformed our annual summit. Concurrency safety meant 500 tickets sold out in 4 minutes without a single duplicate reservation or database conflict.&rdquo;
              </p>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-sm border border-rose-200">
                  AP
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Ananya Patel</h4>
                  <p className="text-xs text-slate-500">Director of Events, CloudNext</p>
                </div>
              </div>
            </div>

            {/* Testimonial 2 */}
            <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-sm border border-slate-200/80 space-y-6">
              <p className="text-base sm:text-lg text-slate-800 italic leading-relaxed">
                &ldquo;The two-minute TTL hold countdown gave our attendees peace of mind. They could complete their registration knowing their seat was strictly reserved in real-time.&rdquo;
              </p>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 font-bold flex items-center justify-center text-sm border border-amber-200">
                  MR
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Marcus Reed</h4>
                  <p className="text-xs text-slate-500">Principal Architect, SystemsTech</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 6. Spotlight / Highlights Section with Split Color Backdrop           */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-20 lg:py-28 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-14">
            <span className="inline-block px-3 py-1 rounded-sm text-[10px] font-extrabold uppercase tracking-widest bg-rose-600 text-white mb-3">
              SPOTLIGHT
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Event Highlights
            </h2>
          </div>

          {/* Cards over vibrant gradient backdrop ribbon */}
          <div className="relative">
            {/* Background gradient decorative ribbon */}
            <div className="absolute top-1/2 left-0 right-0 h-44 bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 rounded-2xl -translate-y-1/2 -z-10 shadow-lg" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {/* Card 1 */}
              <div className="bg-white rounded-xl overflow-hidden shadow-lg border border-slate-200 flex flex-col group hover:-translate-y-1 transition-transform duration-300">
                <div className="aspect-16/10 overflow-hidden">
                  <img
                    src={EVENT_IMAGES.glassFacade}
                    alt="Architecture & Design"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-base mb-2">
                      High-Capacity Architecture Summits
                    </h4>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-4">
                      Explore multi-track technological gatherings focusing on distributed consensus, microservices, and scale.
                    </p>
                  </div>
                  <div className="text-[11px] font-semibold text-rose-600 flex items-center justify-between pt-3 border-t border-slate-100">
                    <span>By EventFlow Editorial</span>
                    <Link to="/events" className="hover:underline">Read More &rarr;</Link>
                  </div>
                </div>
              </div>

              {/* Card 2 */}
              <div className="bg-white rounded-xl overflow-hidden shadow-lg border border-slate-200 flex flex-col group hover:-translate-y-1 transition-transform duration-300">
                <div className="aspect-16/10 overflow-hidden">
                  <img
                    src={EVENT_IMAGES.neonInterior}
                    alt="Creative Masterclasses"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-base mb-2">
                      Creative Design & UI Engineering
                    </h4>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-4">
                      Hands-on masterclasses in modern design systems, fluid motion, and responsive frontend architecture.
                    </p>
                  </div>
                  <div className="text-[11px] font-semibold text-rose-600 flex items-center justify-between pt-3 border-t border-slate-100">
                    <span>By Studio Insights</span>
                    <Link to="/events" className="hover:underline">Read More &rarr;</Link>
                  </div>
                </div>
              </div>

              {/* Card 3 */}
              <div className="bg-white rounded-xl overflow-hidden shadow-lg border border-slate-200 flex flex-col group hover:-translate-y-1 transition-transform duration-300">
                <div className="aspect-16/10 overflow-hidden">
                  <img
                    src={EVENT_IMAGES.honeycombCeiling}
                    alt="Exclusive Gatherings"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-base mb-2">
                      Exclusive Engineering Masterclasses
                    </h4>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-4">
                      Intimate cohorts with industry leaders exploring real-world engineering and zero-downtime deployments.
                    </p>
                  </div>
                  <div className="text-[11px] font-semibold text-rose-600 flex items-center justify-between pt-3 border-t border-slate-100">
                    <span>By Tech Forum</span>
                    <Link to="/events" className="hover:underline">Read More &rarr;</Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 7. Platform Call to Action Banner                                     */}
      {/* ---------------------------------------------------------------------- */}
      <section className="py-16 text-center max-w-4xl mx-auto px-4">
        <span className="inline-block px-3 py-1 rounded-sm text-[10px] font-extrabold uppercase tracking-widest bg-rose-600 text-white mb-3">
          STAY IN THE FLOW
        </span>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
          Get exclusive access to our events and happenings.
        </h2>
        <p className="text-sm text-slate-600 mb-8 max-w-lg mx-auto">
          Limited seats are allocated on a first-come, first-served basis with real-time seat lock protection.
        </p>
        <Link
          to="/events"
          className="inline-block px-8 py-3.5 rounded-md text-xs font-bold uppercase tracking-wider bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-900/20 hover:shadow-lg transition-all"
        >
          Explore Upcoming Events
        </Link>
      </section>

      {/* ---------------------------------------------------------------------- */}
      {/* 8. Dual-Action Community & Organizer Banner                            */}
      {/* ---------------------------------------------------------------------- */}
      <section className="bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            {/* Left: Email Subscription */}
            <div className="space-y-4">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Join Our EventFlow Community
              </h3>
              <p className="text-xs sm:text-sm text-white/90 max-w-md">
                Be the first to know about new event releases, keynote speakers, and limited seat reservations.
              </p>

              {subscribed ? (
                <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-md px-4 py-2.5 rounded-lg text-xs font-semibold text-white">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>You are subscribed to EventFlow notifications!</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex max-w-md gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Your email address"
                    className="flex-1 px-4 py-2.5 rounded-md bg-white text-slate-900 text-xs font-medium placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-slate-950"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-md bg-slate-950 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors shrink-0 shadow-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Join</span>
                  </button>
                </form>
              )}
            </div>

            {/* Right: Become a Member / Organizer */}
            <div className="space-y-4 md:border-l md:border-white/25 md:pl-10">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Host an Event on EventFlow
              </h3>
              <p className="text-xs sm:text-sm text-white/90 max-w-md">
                Manage inventory with real-time hold protection, automatic seat expiration, and verified attendee tracking.
              </p>
              <div>
                <Link
                  to="/register"
                  className="inline-block px-6 py-3 rounded-md bg-slate-950 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wider shadow-md transition-colors"
                >
                  Become an Organizer
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
