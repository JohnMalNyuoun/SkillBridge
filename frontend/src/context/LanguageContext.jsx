import { useState } from 'react';
import { setHtmlDirection } from '../i18n/i18n';
import { LanguageContext } from './LanguageContextValue';

const getInitialLanguage = () => {
  if (typeof window === 'undefined') return 'en';
  const role = window.localStorage.getItem('fh_user_role');
  const key = role === 'organisation'
    ? 'fh_language_org'
    : role === 'admin'
      ? 'fh_language_admin'
      : 'fh_language_youth';
  const savedLanguage = window.sessionStorage.getItem(key)
    || window.localStorage.getItem(key)
    || 'en';
  setHtmlDirection(savedLanguage);
  return savedLanguage;
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(getInitialLanguage);
  const [isLoading] = useState(false);

  const getLanguageStorageKey = () => {
    const role = localStorage.getItem('fh_user_role');
    if (role === 'organisation') return 'fh_language_org';
    if (role === 'admin') return 'fh_language_admin';
    return 'fh_language_youth';
  };

  const setLanguage = (lang) => {
    setLanguageState(lang);
    setHtmlDirection(lang);
    
    // Save to both sessionStorage and localStorage
    const key = getLanguageStorageKey();
    
    sessionStorage.setItem(key, lang);
    localStorage.setItem(key, lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, isLoading }}>
      {children}
    </LanguageContext.Provider>
  );
};
