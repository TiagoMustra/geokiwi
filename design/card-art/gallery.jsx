import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Home from '/src/components/Home.jsx';
import { LocaleContext } from '/src/i18n/LocaleContext.jsx';
import { readLocale } from '/src/i18n/locale.js';
import NightBackdrop from '/src/night/NightBackdrop.jsx';
import '/src/styles.css';
import '/src/themes.css';
import '/src/progress.css';
import '/src/kiwi.css';
import '/src/play.css';
import '/src/islands.css';
import '/src/game-cards.css';
import '/src/night/night.css';
import './gallery.css';

const locale = readLocale();
const en = locale === 'en';
const onRest = () => {};
document.documentElement.lang = en ? 'en' : 'pt-PT';
document.title = en ? 'Game card backgrounds · GeoKiwi' : 'Fundos dos cartões · GeoKiwi';

function Gallery() {
  const [territories, setTerritories] = useState(false);
  const [districts, setDistricts] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const showPreview = () => setAnnouncement(en ? 'Game card preview' : 'Pré-visualização do cartão');

  return <div className="app scenic-app retro-app card-art-gallery">
    <Home initialCategory="regionais" scores={{}} difficulty="normal"
      includeTerritories={territories} setIncludeTerritories={setTerritories}
      districtSelection={districts} onDistrictSelectionChange={setDistricts}
      onStart={showPreview} onResume={showPreview} onExtraStart={showPreview} onChallengeStart={showPreview} />
    <p className="card-art-status" role="status">{announcement}</p>
    <NightBackdrop view="home" locale={locale} onRest={onRest} />
  </div>;
}

createRoot(document.getElementById('root')).render(
  <LocaleContext.Provider value={{ locale }}><Gallery /></LocaleContext.Provider>,
);
