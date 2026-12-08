import { HashRouter, Route, Routes } from 'react-router-dom';
import { Gathering } from '../pages/Gathering';
import { RecipeDetail } from '../pages/RecipeDetail';
import { RecipeList } from '../pages/RecipeList';
import { SettingsPage } from '../pages/SettingsPage';
import { MarketProvider } from './market';

export function App() {
  return (
    <MarketProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<RecipeList />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/gathering" element={<Gathering />} />
          <Route path="/recipe/:spellId" element={<RecipeDetail />} />
          <Route path="*" element={<RecipeList />} />
        </Routes>
      </HashRouter>
    </MarketProvider>
  );
}
