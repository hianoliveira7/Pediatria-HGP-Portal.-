import React, { useEffect } from 'react';
import VentilatorAppView from '../src/components/VentilatorAppView';
import { ThemeProvider } from '../src/context/ThemeContext';
import { audioEngine } from '../src/services/audioEngine';

interface VMSimulatorViewProps {
  onBack: () => void;
}

export const VMSimulatorView: React.FC<VMSimulatorViewProps> = ({ onBack }) => {
  useEffect(() => {
    audioEngine.startSimulatorAmbiance();
    return () => {
      audioEngine.stopAll();
    };
  }, []);

  const handleBack = () => {
    audioEngine.stopAll();
    onBack();
  };

  return (
    <ThemeProvider>
      <div className="fixed inset-0 z-50 bg-[#050505] flex flex-col">
        <VentilatorAppView onBack={handleBack} />
      </div>
    </ThemeProvider>
  );
};

export default VMSimulatorView;
