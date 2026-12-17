import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { signInAnon, onUserReady } from "./lib/firebase";
import useCards from "./hooks/useCards";
import Layout from "./components/Layout";
import Courses from "./components/Courses";
import GenerateCards from "./components/GenerateCards";
import StudySession from "./components/StudySession";
import Progress from "./components/Progress";
import Account from "./components/Account";
import Logo from "./assets/Logo.svg?react";
import { Loader } from "lucide-react";
import Dashboard from "./components/Dashboard";


function App() {
  const [userId, setUserId] = useState(null);
  const { cards, dueCards, generating, getCourseNames, previewGeneratedCards, saveGeneratedCards, updateCardSRS, getLastStudiedCard, getLastStudiedCardByCourse, deleteCard, deleteCourse } = useCards(userId);

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        await signInAnon();
      } catch (err) {
        console.error("Anonymous sign-in failed:", err);
      }

      onUserReady((user) => {
        setUserId(user ? user.uid : null);
      });
    };

    initializeAuth();
  }, []);

  if (!userId) return <div style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    gap: "8px",
  }}>
    <Logo />
    <Loader
      size={24} strokeWidth={1.5} color="#aaa" className="spin"
    />
  </div>;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={
            <Dashboard
              cards={cards}
              dueCards={dueCards}
              getCourseNames={getCourseNames}
              getLastStudiedCard={getLastStudiedCard}
              userId={userId}
            />
          } />
          <Route path="courses" element={
            <Courses
              cards={cards}
              dueCards={dueCards}
              getCourseNames={getCourseNames}
              deleteCard={deleteCard}
              deleteCourse={deleteCourse}
            />
          } />
          <Route path="generate" element={
            <GenerateCards
              previewGeneratedCards={previewGeneratedCards}
              saveGeneratedCards={saveGeneratedCards}
              generating={generating}
            />
          } />
          {/* <Route path="study" element={<div style={{ color: 'white' }}>Study Page</div>} /> */}
          <Route path="study" element={
            <StudySession
              dueCards={dueCards}
              cards={cards}
              updateCardSRS={updateCardSRS}
              getLastStudiedCard={getLastStudiedCard}
              getLastStudiedCardByCourse={getLastStudiedCardByCourse}
            />
          } />
          <Route path="account" element={
            <Account userId={userId} cards={cards} deleteCard={deleteCard} />
          } />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

