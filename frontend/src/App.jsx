import React from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import FrontPage from "./pages/FrontPage.jsx";
import BonusQuestions from "./pages/BonusQuestions.jsx";
import AdminBonus from "./pages/AdminBonus.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Matches from "./pages/Matches.jsx";
import Standings from "./pages/Standings.jsx";
import Team from "./pages/Team.jsx";
import Tip from "./pages/Tip.jsx";
import PlayerGuesses from "./pages/PlayerGuesses.jsx";
import Scores from "./pages/Scores.jsx";
import AdminScores from "./pages/AdminScores.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import ResetPasswordConfirm from "./pages/ResetPasswordConfirm.jsx"

function App() {
  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar /> {/* Always visible */}

      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/reset-password/confirm" element={<ResetPasswordConfirm />} />
        {/* Front page: logged-in users only */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <FrontPage />
            </ProtectedRoute>
          }
        />

        {/* Matches page: public */}
        <Route path="/matches" element={<Matches />} />

        {/* Group tables of the tournament */}
        <Route
          path="/standings"
          element={
            <ProtectedRoute>
              <Standings />
            </ProtectedRoute>
          }
        />

        {/* One team: its players and matches */}
        <Route
          path="/teams/:code"
          element={
            <ProtectedRoute>
              <Team />
            </ProtectedRoute>
          }
        />

        {/* Tip step by step */}
        <Route
          path="/tip"
          element={
            <ProtectedRoute>
              <Tip />
            </ProtectedRoute>
          }
        />

        {/* Leaderboard: logged-in users only */}
        <Route
          path="/scores"
          element={
            <ProtectedRoute>
              <Scores />
            </ProtectedRoute>
          }
        />

        {/* One player's guesses for matches that have started */}
        <Route
          path="/scores/:username"
          element={
            <ProtectedRoute>
              <PlayerGuesses />
            </ProtectedRoute>
          }
        />

        {/* Admin-only scores */}
        <Route
          path="/adminscores"
          element={
            <ProtectedRoute staffOnly={true}>
              <AdminScores />
            </ProtectedRoute>
          }
        />

        {/* Bonus Questions */}
        <Route
          path="/bonus"
          element={
            <ProtectedRoute>
              <BonusQuestions />
            </ProtectedRoute>
          }
        />

        {/* Admin bonus questions */}
        <Route
          path="/adminbonus"
          element={
            <ProtectedRoute staffOnly={true}>
              <AdminBonus />
            </ProtectedRoute>
          }
        />

        {/* Catch-all: redirect to front page */}
        <Route
          path="*"
          element={
            <ProtectedRoute>
              <FrontPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}

export default App;
