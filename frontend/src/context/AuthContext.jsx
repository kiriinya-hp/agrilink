import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, getRedirectResult, onAuthStateChanged } from '../firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = 
        localStorage.getItem('AgriShamba_user') || 
        localStorage.getItem('agrilink_user') || 
        localStorage.getItem('AgriShamba_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    return (
      localStorage.getItem('AgriShamba_token') || 
      localStorage.getItem('agrilink_token') || 
      localStorage.getItem('AgriShamba_token') || 
      null
    );
  });
  const [loading, setLoading] = useState(true);

  // Validate session and process Google Redirect Result or Email Verification on app launch
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      // 0. Process Email Verification Link Redirect / URL query params
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const verifyStatus = urlParams.get('verify_status');
        const urlToken = urlParams.get('token');
        const verifyEmail = urlParams.get('verify_email');
        const verifyCode = urlParams.get('code');

        if (urlToken && (verifyStatus === 'success' || verifyStatus === 'already_verified')) {
          try {
            const res = await fetch('/api/auth/me', {
              headers: { Authorization: `Bearer ${urlToken}` }
            });
            const data = await res.json();
            if (data.success && isMounted) {
              setToken(urlToken);
              setUser(data.user);
              localStorage.setItem('AgriShamba_token', urlToken);
              localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
              sessionStorage.setItem('AgriShamba_email_verified_banner', verifyStatus);
              const cleanUrl = window.location.pathname;
              window.history.replaceState({}, document.title, cleanUrl);
              setLoading(false);
              return;
            }
          } catch (e) {
            console.warn('[Auth] Verification token restore error:', e);
          }
        } else if (verifyEmail && verifyCode) {
          try {
            const res = await fetch('/api/auth/verify-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: verifyEmail, code: verifyCode })
            });
            const data = await res.json();
            if (data.success && isMounted) {
              setToken(data.token);
              setUser(data.user);
              localStorage.setItem('AgriShamba_token', data.token);
              localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
              sessionStorage.setItem('AgriShamba_email_verified_banner', 'success');
              const cleanUrl = window.location.pathname;
              window.history.replaceState({}, document.title, cleanUrl);
              setLoading(false);
              return;
            }
          } catch (e) {
            console.warn('[Auth] Direct query verification error:', e);
          }
        }
      }

      // 1. Process Google OAuth redirect result if returning from accounts.google.com
      if (typeof window !== 'undefined' && auth) {
        try {
          const result = await getRedirectResult(auth);
          if (result && result.user && isMounted) {
            console.log('[Auth] Google Redirect successful for:', result.user.email);
            const gUser = {
              email: result.user.email,
              displayName: result.user.displayName,
              photoURL: result.user.photoURL,
              uid: result.user.uid,
              phoneNumber: result.user.phoneNumber
            };
            const savedRole = sessionStorage.getItem('AgriShamba_google_role') || 'FARMER';
            const savedRef = sessionStorage.getItem('AgriShamba_google_ref') || null;

            const res = await fetch('/api/auth/google-login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: gUser.email,
                name: gUser.displayName,
                phoneNumber: gUser.phoneNumber || null,
                role: savedRole,
                referralCode: savedRef || undefined
              })
            });
            const data = await res.json();
            if (data.success && isMounted) {
              setToken(data.token);
              setUser(data.user);
              localStorage.setItem('AgriShamba_token', data.token);
              localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
              sessionStorage.removeItem('AgriShamba_google_role');
              sessionStorage.removeItem('AgriShamba_google_ref');
              setLoading(false);
              return;
            }
          }
        } catch (redirectErr) {
          console.warn('[Google Redirect Auth Result]:', redirectErr.message);
        }
      }

      // 2. Validate existing token session
      if (token && isMounted) {
        try {
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.status === 401 || res.status === 403) {
            if (isMounted) logout();
          } else {
            const data = await res.json();
            if (data.success && isMounted) {
              setUser(data.user);
              localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
            } else if (isMounted) {
              logout();
            }
          }
        } catch {
          // Keep offline cached user if server is restarting
        }
      }

      if (isMounted) {
        setLoading(false);
      }
    }

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  // Continuous Firebase Auth Listener: Catches completed Google OAuth popups and redirects automatically
  useEffect(() => {
    if (typeof window === 'undefined' || !auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      const existingToken = localStorage.getItem('AgriShamba_token') || localStorage.getItem('agrilink_token');
      if (existingToken) {
        try {
          const meRes = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${existingToken}` }
          });
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData.success) return; // Active session is still valid
          }
        } catch {
          // Network/offline — avoid overwriting cached session
          return;
        }
        // Existing token is expired or invalid — clear it so Google sync can issue a fresh session
        localStorage.removeItem('AgriShamba_token');
        localStorage.removeItem('agrilink_token');
        localStorage.removeItem('AgriShamba_user');
      }

      try {
        console.log('[Auth] Detected signed-in Google user via onAuthStateChanged:', fbUser.email);
        const savedRole = sessionStorage.getItem('AgriShamba_google_role') || 'FARMER';
        const savedRef = sessionStorage.getItem('AgriShamba_google_ref') || null;

        const res = await fetch('/api/auth/google-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: fbUser.email,
            name: fbUser.displayName,
            phoneNumber: fbUser.phoneNumber || null,
            role: savedRole,
            referralCode: savedRef || undefined
          })
        });
        const data = await res.json();
        if (data.success) {
          setToken(data.token);
          setUser(data.user);
          localStorage.setItem('AgriShamba_token', data.token);
          localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
          sessionStorage.removeItem('AgriShamba_google_role');
          sessionStorage.removeItem('AgriShamba_google_ref');
          setLoading(false);
        }
      } catch (err) {
        console.warn('[onAuthStateChanged] Google sync warning:', err);
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async (identifier, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('AgriShamba_token', data.token);
    localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
    return data.user;
  };

  const adminLogin = async (identifier, password) => {
    const res = await fetch('/api/auth/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('AgriShamba_token', data.token);
    localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
    return data.user;
  };

  const register = async (formData) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data;
  };

  const verifyRegistration = async (email, code) => {
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('AgriShamba_token', data.token);
    localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
    return data.user;
  };

  const verifyFirebasePhone = async (email, phoneNumber) => {
    const res = await fetch('/api/auth/verify-firebase-phone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phoneNumber })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('AgriShamba_token', data.token);
    localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
    return data.user;
  };

  const loginWithGoogle = async (googleUser, selectedRole = 'FARMER', referralCode = null) => {
    const res = await fetch('/api/auth/google-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: googleUser.email,
        name: googleUser.displayName,
        phoneNumber: googleUser.phoneNumber || null,
        role: selectedRole,
        referralCode: referralCode || undefined
      })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('AgriShamba_token', data.token);
    localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
    return data.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('AgriShamba_token');
    localStorage.removeItem('AgriShamba_user');
    localStorage.removeItem('agrilink_token');
    localStorage.removeItem('agrilink_user');
    localStorage.removeItem('AgriShamba_token');
    localStorage.removeItem('AgriShamba_user');
  };

  const refreshUser = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
      }
    } catch (err) {
      console.error('Refresh user error:', err);
    }
  };

  const updateProfile = async (profileData) => {
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(profileData)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    setUser(data.user);
    localStorage.setItem('AgriShamba_user', JSON.stringify(data.user));
    return data.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, loginWithGoogle, adminLogin, register, verifyRegistration, verifyFirebasePhone, logout, refreshUser, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
