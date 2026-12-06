import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from './Footer';
import { HouseBar } from './HouseBar';

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <header className="top">
        <Link to="/" className="brand">Forever Alchemy Profits</Link>
      </header>
      <HouseBar />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
