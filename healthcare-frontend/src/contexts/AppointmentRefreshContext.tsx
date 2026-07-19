import React, { createContext, useContext, useCallback, useState } from 'react';

interface AppointmentRefreshContextType {
  triggerRefresh: () => void;
  refreshCount: number;
}

const AppointmentRefreshContext = createContext<AppointmentRefreshContextType | undefined>(undefined);

export const AppointmentRefreshProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [refreshCount, setRefreshCount] = useState(0);

  const triggerRefresh = useCallback(() => {
    setRefreshCount((prev) => prev + 1);
  }, []);

  return (
    <AppointmentRefreshContext.Provider value={{ triggerRefresh, refreshCount }}>
      {children}
    </AppointmentRefreshContext.Provider>
  );
};

export const useAppointmentRefresh = () => {
  const context = useContext(AppointmentRefreshContext);
  if (context === undefined) {
    throw new Error('useAppointmentRefresh must be used within AppointmentRefreshProvider');
  }
  return context;
};
