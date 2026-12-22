import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => (
  <section className="bg-paper py-20 lg:py-28">
    <div className="mx-auto max-w-2xl px-4 text-center space-y-5">
      <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-peg">404 // Page Not Found</p>
      <h1 className="font-display text-4xl sm:text-5xl font-bold text-navy">
        This survey point does not exist.
      </h1>
      <p className="text-base text-ink-muted">
        The page you requested could not be found. Return to the home page or contact S.R. Associates directly.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-md bg-navy px-5 py-3 text-sm font-semibold text-paper hover:bg-navy-soft transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
        <Link
          to="/contact"
          className="inline-flex items-center gap-2 rounded-md bg-peg px-5 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors"
        >
          Get a free quote
        </Link>
      </div>
    </div>
  </section>
);
