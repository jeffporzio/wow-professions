import { UMBRAL_HOME } from '../prices/umbral';

export function Footer() {
  return (
    <footer className="footer">
      <a href={UMBRAL_HOME} target="_blank" rel="noreferrer">Data by Umbral Market</a>
      {' · '}
      Recipe sources from{' '}
      <a href="https://warcraft.wiki.gg/" target="_blank" rel="noreferrer">warcraft.wiki.gg</a>{' '}
      (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA</a>)
    </footer>
  );
}
