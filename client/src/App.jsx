import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { AdminProvider } from './context/AdminContext';
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import AdminPinModal from './components/layout/AdminPinModal';
import Toast from './components/common/Toast';
import CurrentTournamentView from './components/tournament/CurrentTournamentView';
import PlayersView from './components/players/PlayersView';
import WallOfChampionsView from './components/champions/WallOfChampionsView';
import TournamentHistoryView from './components/history/TournamentHistoryView';
import HeadToHeadView from './components/stats/HeadToHeadView';
import BulletinBoardView from './components/bulletin/BulletinBoardView';
import ChessClockView from './components/clock/ChessClockView';
import PlayerProfileModal from './components/players/PlayerProfileModal';
import PgnViewerModal from './components/pgn/PgnViewerModal';

function AppShell() {
  const [activeTab, setActiveTab] = useState('current');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profilePlayerId, setProfilePlayerId] = useState(null);
  const [pgnGame, setPgnGame] = useState(null);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Slim Top Header: Logo on Left, VI|EN + Theme + Admin on Right */}
      <Navbar
        onGoHome={() => setActiveTab('current')}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      {/* Left Sidebar + Main Content */}
      <div className="flex flex-1 min-w-0 w-full">
        <Sidebar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="max-w-[1280px] mx-auto w-full">
            {activeTab === 'current' && (
              <CurrentTournamentView
                onOpenPgnViewer={(g) => setPgnGame(g)}
                onOpenPlayerProfile={(id) => setProfilePlayerId(id)}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'players' && (
              <PlayersView onOpenPlayerProfile={(id) => setProfilePlayerId(id)} />
            )}

            {activeTab === 'champions' && (
              <WallOfChampionsView onOpenPlayerProfile={(id) => setProfilePlayerId(id)} />
            )}

            {activeTab === 'history' && (
              <TournamentHistoryView
                onOpenPgnViewer={(g) => setPgnGame(g)}
                onOpenPlayerProfile={(id) => setProfilePlayerId(id)}
              />
            )}

            {activeTab === 'h2h' && (
              <HeadToHeadView
                onOpenPlayerProfile={(id) => setProfilePlayerId(id)}
                onOpenPgnViewer={(g) => setPgnGame(g)}
              />
            )}

            {activeTab === 'bulletin' && <BulletinBoardView />}

            {activeTab === 'clock' && <ChessClockView />}
          </div>
        </main>
      </div>

      {/* Global Modals */}
      <PlayerProfileModal
        playerId={profilePlayerId}
        onClose={() => setProfilePlayerId(null)}
        onOpenPgnViewer={(g) => setPgnGame(g)}
      />

      <PgnViewerModal game={pgnGame} onClose={() => setPgnGame(null)} />

      <AdminPinModal />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AdminProvider>
          <AppShell />
        </AdminProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
