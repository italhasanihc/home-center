/* =====================================================================
   App.jsx
   ---------------------------------------------------------------------
   Root layout. Wraps the page in the LanguageProvider, then sequences:
       Navbar → Hero → Atelier → Rooms → Planner → Footer

   Section rhythm (dark = warm ink, light = bone/paper):
       Hero (dark) → Atelier (dark) → Rooms (light) → Planner (light)
       → Footer (dark)

   The Room Planner is the primary product experience.
   ===================================================================== */

import { LanguageProvider } from './i18n/LanguageContext';
import Navbar from './components/Navbar';
import Hero from './sections/Hero';
import Atelier from './sections/Atelier';
import Rooms from './sections/Rooms';
import Planner from './sections/Planner';
import Footer from './sections/Footer';

export default function App() {
  return (
    <LanguageProvider>
      <Navbar />
      <main>
        <Hero />
        <Atelier />
        <Rooms />
        <Planner />
      </main>
      <Footer />
    </LanguageProvider>
  );
}
