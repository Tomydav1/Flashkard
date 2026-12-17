import { useState, useEffect } from "react";
import { signInAnon, onUserReady } from "../lib/firebase";


const useAuth = () => {
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unsubscribe = onUserReady(async (user) => {
      if (user) {
        setUserId(user.uid);
        setLoading(false);
      } else {
        // No session — sign in anonymously (first visit or after page reload)
        try {
          await signInAnon();
          // onAuthStateChanged fires again with the new user — handled above
        } catch (err) {
          console.error("Anonymous sign-in failed:", err);
          setError(err.message || "Failed to start session. Please refresh.");
          setLoading(false);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  return { userId, loading, error };
};

export default useAuth;