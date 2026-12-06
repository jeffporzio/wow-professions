import { HashRouter, Route, Routes } from 'react-router-dom';
import { RecipeDetail } from '../pages/RecipeDetail';
import { RecipeList } from '../pages/RecipeList';
import { MarketProvider } from './market';

export function App() {
  return (
    <MarketProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<RecipeList />} />
          <Route path="/recipe/:spellId" element={<RecipeDetail />} />
          <Route path="*" element={<RecipeList />} />
        </Routes>
      </HashRouter>
    </MarketProvider>
  );
}
