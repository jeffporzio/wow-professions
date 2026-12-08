import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Footer } from './Footer';
import { HouseBar } from './HouseBar';

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <header className="top">
        <Link to="/" className="brand">Forever Alchemy Profits</Link>
        <nav className="tabs">
          <NavLink to="/" end>Crafting</NavLink>
          <NavLink to="/gathering">Gathering</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
      </header>
      <HouseBar />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
